import { AsyncLocalStorage } from "node:async_hooks";

import {
  billingUsageEventSchema,
  deploymentAnnotationSchema,
  incidentMarkerSchema,
  metricInputSchema,
  serviceHealthSchema,
  telemetryBatchSchema,
  telemetryEventSchema,
} from "@aegiscloud/contracts";
import type {
  BillingUsageInput,
  DeploymentAnnotationInput,
  IncidentMarkerInput,
  JsonObject,
  MetricInput,
  NodeClientConfig,
  QueueOverflowStrategy,
  RequestContext,
  ServiceHealthInput,
  TelemetryEventOptions,
  TelemetryEventPayload,
  TelemetryIngestResponse,
  DroppedEventReason,
} from "@aegiscloud/shared-types";
import {
  buildApiUrl,
  clampInteger,
  createCorrelationId,
  estimateJsonByteLength,
  mergeContextIntoProperties,
  normalizeRetryPolicy,
  postJson,
  toErrorMessage,
  toIsoTimestamp,
  type ResolvedRetryPolicy,
} from "@aegiscloud/shared-utils";

const SERVER_INGEST_PATH = "/api/v1/telemetry/server";

type ResolvedNodeConfig = Omit<NodeClientConfig, "retry"> & {
  batchSize: number;
  flushIntervalMs: number;
  timeoutMs: number;
  maxQueueSize: number;
  maxBatchBytes: number;
  overflowStrategy: QueueOverflowStrategy;
  enableProcessLifecycleFlush: boolean;
  retry: ResolvedRetryPolicy;
};

function resolveConfig(config: NodeClientConfig): ResolvedNodeConfig {
  const secretKey = config.secretKey?.trim();
  if (!secretKey) {
    throw new Error("A secret key is required for the Node SDK.");
  }

  const batchSize = clampInteger(config.batchSize ?? 20, 1, 500);
  const flushIntervalMs = clampInteger(config.flushIntervalMs ?? 1_000, 50, 60_000);
  const timeoutMs = clampInteger(config.timeoutMs ?? 10_000, 250, 60_000);
  const maxQueueSize = clampInteger(config.maxQueueSize ?? Math.max(batchSize * 10, 100), 1, 10_000);
  const maxBatchBytes = clampInteger(config.maxBatchBytes ?? 128_000, 1, 1_000_000);

  return {
    ...config,
    secretKey,
    batchSize,
    flushIntervalMs,
    timeoutMs,
    maxQueueSize,
    maxBatchBytes,
    overflowStrategy: config.overflowStrategy ?? "drop-oldest",
    enableProcessLifecycleFlush: config.enableProcessLifecycleFlush ?? false,
    retry: normalizeRetryPolicy(config.retry),
  };
}

function toApiEvent(event: {
  eventName: string;
  occurredAt: string | Date;
  properties: JsonObject;
  correlationId?: string;
  requestId?: string;
  sessionId?: string;
}) {
  return {
    event_name: event.eventName,
    occurred_at: toIsoTimestamp(event.occurredAt),
    properties: event.properties,
    correlation_id: event.correlationId,
    request_id: event.requestId,
    session_id: event.sessionId,
  };
}

function buildEventBatches(
  events: TelemetryEventPayload[],
  batchSize: number,
  maxBatchBytes: number,
): TelemetryEventPayload[][] {
  const batches: TelemetryEventPayload[][] = [];
  let currentBatch: TelemetryEventPayload[] = [];
  let currentBytes = 0;

  for (const event of events) {
    const eventBytes = estimateJsonByteLength(toApiEvent(event));
    const shouldStartNewBatch =
      currentBatch.length > 0 &&
      (currentBatch.length >= batchSize || currentBytes + eventBytes > maxBatchBytes);

    if (shouldStartNewBatch) {
      batches.push(currentBatch);
      currentBatch = [];
      currentBytes = 0;
    }

    currentBatch.push(event);
    currentBytes += eventBytes;
  }

  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }

  return batches;
}

export class AegisNodeClient {
  private readonly config: ResolvedNodeConfig;
  private readonly queue: TelemetryEventPayload[] = [];
  private readonly requestContextStore = new AsyncLocalStorage<RequestContext>();
  private flushTimer: ReturnType<typeof setTimeout> | undefined;
  private flushInFlight: Promise<TelemetryIngestResponse> | undefined;
  private droppedCount = 0;
  private readonly beforeExitHandler?: () => void;

  constructor(config: NodeClientConfig) {
    this.config = resolveConfig(config);

    if (this.config.enableProcessLifecycleFlush) {
      this.beforeExitHandler = () => {
        if (this.queue.length > 0) {
          void this.flush().catch(() => undefined);
        }
      };
      process.on("beforeExit", this.beforeExitHandler);
    }
  }

  createRequestCorrelationId(prefix = "corr"): string {
    return createCorrelationId(prefix);
  }

  createRequestContext(overrides: Partial<RequestContext> = {}): RequestContext {
    return {
      ...this.config.defaultEntityContext,
      correlationId: overrides.correlationId ?? this.createRequestCorrelationId(),
      requestId: overrides.requestId,
      sessionId: overrides.sessionId,
      tenantId: overrides.tenantId ?? this.config.tenantId,
      workspaceId: overrides.workspaceId ?? this.config.workspaceId,
      projectId: overrides.projectId ?? this.config.projectId,
      environmentId: overrides.environmentId ?? this.config.environmentId,
      ...overrides,
    };
  }

  runWithRequestContext<T>(
    context: Partial<RequestContext>,
    callback: () => T,
  ): T {
    return this.requestContextStore.run(this.createRequestContext(context), callback);
  }

  getRequestContext(): RequestContext | undefined {
    return this.requestContextStore.getStore();
  }

  buildCorrelationHeaders(correlationId = this.createRequestCorrelationId()): Record<string, string> {
    return {
      "X-Correlation-ID": correlationId,
    };
  }

  async trackEvent(
    eventName: string,
    properties: JsonObject = {},
    options: TelemetryEventOptions = {},
  ): Promise<void> {
    const activeContext = this.requestContextStore.getStore();
    const resolvedOptions: TelemetryEventOptions = {
      ...(activeContext ?? {}),
      ...options,
    };

    const event = telemetryEventSchema.parse({
      eventName,
      source: "server",
      occurredAt: resolvedOptions.occurredAt ?? new Date(),
      properties: mergeContextIntoProperties(
        properties,
        this.config.defaultEntityContext,
        activeContext,
        resolvedOptions,
      ),
      correlationId: resolvedOptions.correlationId,
      requestId: resolvedOptions.requestId,
      sessionId: resolvedOptions.sessionId,
    });

    const accepted = this.enqueueEvent({
      eventName: event.eventName,
      source: event.source,
      occurredAt: toIsoTimestamp(event.occurredAt),
      properties: event.properties,
      correlationId: event.correlationId,
      requestId: event.requestId,
      sessionId: event.sessionId,
    });

    if (!accepted) {
      return;
    }

    this.debug("queued event", { eventName, pending: this.queue.length });

    if (resolvedOptions.flush || this.queue.length >= this.config.batchSize) {
      await this.flush();
      return;
    }

    this.ensureFlushTimer();
  }

  async trackMetric(input: MetricInput): Promise<void> {
    const metric = metricInputSchema.parse(input);
    await this.trackEvent(
      "metric.recorded",
      {
        metricName: metric.name,
        value: metric.value,
        unit: metric.unit,
        ...metric.tags,
      },
      {
        occurredAt: metric.occurredAt,
        correlationId: metric.correlationId,
        requestId: metric.requestId,
        sessionId: metric.sessionId,
      },
    );
  }

  async trackApiLatency(
    route: string,
    latencyMs: number,
    input: Omit<MetricInput, "name" | "value"> = {},
  ): Promise<void> {
    await this.trackMetric({
      ...input,
      name: "api.latency_ms",
      value: latencyMs,
      unit: input.unit ?? "ms",
      tags: {
        route,
        ...(input.tags ?? {}),
      },
    });
  }

  async recordUsage(input: BillingUsageInput): Promise<void> {
    const usage = billingUsageEventSchema.parse(input);
    await this.trackEvent(
      "billing.usage",
      {
        meter: usage.meter,
        quantity: usage.quantity,
        unit: usage.unit,
        modeAwareKind: usage.modeAwareKind,
        ...(usage.category ? { category: usage.category } : {}),
        ...(usage.budgetName ? { budgetName: usage.budgetName } : {}),
        ...usage.metadata,
      },
      {
        occurredAt: usage.occurredAt,
        correlationId: usage.correlationId,
        requestId: usage.requestId,
        sessionId: usage.sessionId,
      },
    );
  }

  async trackServiceHealth(input: ServiceHealthInput): Promise<void> {
    const event = serviceHealthSchema.parse(input);
    await this.trackEvent(
      "service.health",
      {
        serviceName: event.serviceName,
        status: event.status,
        ...(event.latencyMs !== undefined ? { latencyMs: event.latencyMs } : {}),
        ...(event.dependencyName ? { dependencyName: event.dependencyName } : {}),
        ...(event.errorRate !== undefined ? { errorRate: event.errorRate } : {}),
        ...(event.region ? { region: event.region } : {}),
        ...(event.processName ? { processName: event.processName } : {}),
        ...event.metadata,
      },
      {
        occurredAt: event.occurredAt,
        correlationId: event.correlationId,
        requestId: event.requestId,
        sessionId: event.sessionId,
      },
    );
  }

  async annotateDeployment(input: DeploymentAnnotationInput): Promise<void> {
    const event = deploymentAnnotationSchema.parse(input);
    await this.trackEvent(
      "deployment.annotation",
      {
        deploymentId: event.deploymentId,
        version: event.version,
        status: event.status,
        ...(event.environment ? { environment: event.environment } : {}),
        ...event.metadata,
      },
      {
        occurredAt: event.occurredAt,
        correlationId: event.correlationId,
        requestId: event.requestId,
        sessionId: event.sessionId,
      },
    );
  }

  async markIncident(input: IncidentMarkerInput): Promise<void> {
    const event = incidentMarkerSchema.parse(input);
    await this.trackEvent(
      "incident.marker",
      {
        incidentId: event.incidentId,
        severity: event.severity,
        title: event.title,
        status: event.status,
        ...event.metadata,
      },
      {
        occurredAt: event.occurredAt,
        correlationId: event.correlationId,
        requestId: event.requestId,
        sessionId: event.sessionId,
      },
    );
  }

  getPendingCount(): number {
    return this.queue.length;
  }

  getDroppedCount(): number {
    return this.droppedCount;
  }

  async flush(): Promise<TelemetryIngestResponse> {
    this.clearFlushTimer();

    let totalAccepted = 0;
    if (this.flushInFlight) {
      try {
        const response = await this.flushInFlight;
        totalAccepted += response.accepted;
      } catch (error) {
        this.handleFlushError(error);
        throw error;
      }
    }

    if (this.queue.length === 0) {
      return this.createResponse(totalAccepted);
    }

    this.flushInFlight = this.flushPendingQueue().finally(() => {
      this.flushInFlight = undefined;
    });
    try {
      const response = await this.flushInFlight;
      totalAccepted += response.accepted;
    } catch (error) {
      this.handleFlushError(error);
      throw error;
    }

    return this.createResponse(totalAccepted);
  }

  async shutdown(): Promise<void> {
    if (this.beforeExitHandler) {
      process.off("beforeExit", this.beforeExitHandler);
    }
    await this.flush();
    this.clearFlushTimer();
  }

  private enqueueEvent(event: TelemetryEventPayload): boolean {
    if (this.queue.length < this.config.maxQueueSize) {
      this.queue.push(event);
      return true;
    }

    this.droppedCount += 1;
    switch (this.config.overflowStrategy) {
      case "drop-oldest":
        this.queue.shift();
        this.queue.push(event);
        this.handleDroppedEvent(event.eventName, "overflow-drop-oldest");
        return true;
      case "drop-newest":
        this.handleDroppedEvent(event.eventName, "overflow-drop-newest");
        return false;
      case "throw":
        throw new Error(`Aegis Node telemetry queue overflowed at ${this.config.maxQueueSize} events.`);
    }
  }

  private async flushPendingQueue(): Promise<TelemetryIngestResponse> {
    if (this.queue.length === 0) {
      return this.createResponse(0);
    }

    const queuedEvents = this.queue.splice(0, this.queue.length);
    const batches = buildEventBatches(queuedEvents, this.config.batchSize, this.config.maxBatchBytes);
    let totalAccepted = 0;

    for (const [index, batchEvents] of batches.entries()) {
      const correlationId = batchEvents[0]?.correlationId ?? createCorrelationId();

      try {
        const batch = telemetryBatchSchema.parse({
          tenantId: this.config.tenantId,
          workspaceId: this.config.workspaceId,
          projectId: this.config.projectId,
          environmentId: this.config.environmentId,
          events: batchEvents,
        });

        const response = await postJson<TelemetryIngestResponse>(
          buildApiUrl(this.config.baseUrl, SERVER_INGEST_PATH),
          {
            body: {
              tenant_id: batch.tenantId,
              workspace_id: batch.workspaceId,
              project_id: batch.projectId,
              environment_id: batch.environmentId,
              events: batch.events.map(toApiEvent),
            },
            headers: this.buildRequestHeaders(correlationId),
            fetcher: this.config.fetcher,
            retry: this.config.retry,
            timeoutMs: this.config.timeoutMs,
          },
        );

        totalAccepted += response.accepted;
      } catch (error) {
        const remaining = batches.slice(index).flat();
        this.queue.unshift(...remaining);
        this.ensureFlushTimer();
        throw error;
      }
    }

    this.handleFlushSuccess(totalAccepted);
    return this.createResponse(totalAccepted);
  }

  private buildRequestHeaders(correlationId: string): Record<string, string> {
    return {
      ...(this.config.defaultHeaders ?? {}),
      "X-Aegis-Key": this.config.secretKey,
      "X-Correlation-ID": correlationId,
    };
  }

  private handleDroppedEvent(eventName: string, reason: DroppedEventReason): void {
    this.debug("dropped event", {
      eventName,
      reason,
      droppedCount: this.droppedCount,
    });
    this.config.onDrop?.({
      eventName,
      reason,
      droppedCount: this.droppedCount,
      pendingCount: this.queue.length,
    });
  }

  private handleFlushSuccess(accepted: number): void {
    this.debug("flushed queue", { accepted });
    this.config.onFlushSuccess?.({
      accepted,
      pendingCount: this.queue.length,
      keepalive: false,
    });
  }

  private handleFlushError(error: unknown): void {
    this.debug("flush failed", {
      error: toErrorMessage(error),
    });
    this.config.onFlushError?.({
      error,
      pendingCount: this.queue.length,
      keepalive: false,
    });
  }

  private createResponse(accepted: number): TelemetryIngestResponse {
    return {
      accepted,
      source: "server",
      projectId: this.config.projectId,
    };
  }

  private clearFlushTimer(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = undefined;
    }
  }

  private ensureFlushTimer(): void {
    if (this.flushTimer || this.queue.length === 0) {
      return;
    }

    this.flushTimer = setTimeout(() => {
      void this.flush().catch(() => undefined);
    }, this.config.flushIntervalMs);

    if (typeof this.flushTimer === "object" && this.flushTimer && "unref" in this.flushTimer) {
      this.flushTimer.unref();
    }
  }

  private debug(message: string, context?: Record<string, unknown>): void {
    if (!this.config.debug) {
      return;
    }

    console.info("[AegisNode]", message, context ?? {});
  }
}

export function createAegisNodeClient(config: NodeClientConfig): AegisNodeClient {
  return new AegisNodeClient(config);
}
