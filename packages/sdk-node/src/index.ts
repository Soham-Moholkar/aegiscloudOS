import {
  billingUsageEventSchema,
  metricInputSchema,
  telemetryBatchSchema,
  telemetryEventSchema,
} from "@aegiscloud/contracts";
import type {
  BillingUsageInput,
  JsonObject,
  MetricInput,
  NodeClientConfig,
  TelemetryEventOptions,
  TelemetryEventPayload,
  TelemetryIngestResponse,
} from "@aegiscloud/shared-types";
import { buildApiUrl, chunkArray, createCorrelationId, postJson, toIsoTimestamp } from "@aegiscloud/shared-utils";

const SERVER_INGEST_PATH = "/api/v1/telemetry/server";

type ResolvedNodeConfig = NodeClientConfig & {
  batchSize: number;
  flushIntervalMs: number;
  retry: {
    retries: number;
    delayMs: number;
  };
};

function resolveConfig(config: NodeClientConfig): ResolvedNodeConfig {
  return {
    ...config,
    batchSize: config.batchSize ?? 20,
    flushIntervalMs: config.flushIntervalMs ?? 1_000,
    retry: {
      retries: config.retry?.retries ?? 2,
      delayMs: config.retry?.delayMs ?? 250,
    },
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

export class AegisNodeClient {
  private readonly config: ResolvedNodeConfig;
  private readonly queue: TelemetryEventPayload[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(config: NodeClientConfig) {
    if (!config.secretKey) {
      throw new Error("A secret key is required for the Node SDK.");
    }

    this.config = resolveConfig(config);
  }

  createRequestCorrelationId(prefix = "corr"): string {
    return createCorrelationId(prefix);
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
    const event = telemetryEventSchema.parse({
      eventName,
      source: "server",
      occurredAt: options.occurredAt ?? new Date(),
      properties,
      correlationId: options.correlationId,
      requestId: options.requestId,
      sessionId: options.sessionId,
    });

    this.queue.push({
      eventName: event.eventName,
      source: event.source,
      occurredAt: toIsoTimestamp(event.occurredAt),
      properties: event.properties,
      correlationId: event.correlationId,
      requestId: event.requestId,
      sessionId: event.sessionId,
    });

    this.debug("queued event", { eventName, pending: this.queue.length });

    if (options.flush || this.queue.length >= this.config.batchSize) {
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

  getPendingCount(): number {
    return this.queue.length;
  }

  async flush(): Promise<TelemetryIngestResponse> {
    this.clearFlushTimer();

    if (this.queue.length === 0) {
      return {
        accepted: 0,
        source: "server",
        projectId: this.config.projectId,
      };
    }

    const queuedEvents = this.queue.splice(0, this.queue.length);
    const batches = chunkArray(queuedEvents, this.config.batchSize);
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
            headers: {
              ...this.config.defaultHeaders,
              "X-Aegis-Key": this.config.secretKey,
              "X-Correlation-ID": correlationId,
            },
            fetcher: this.config.fetcher,
            retry: this.config.retry,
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

    this.debug("flushed queue", { accepted: totalAccepted });

    return {
      accepted: totalAccepted,
      source: "server",
      projectId: this.config.projectId,
    };
  }

  async shutdown(): Promise<void> {
    await this.flush();
    this.clearFlushTimer();
  }

  private clearFlushTimer(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = undefined;
    }
  }

  private ensureFlushTimer(): void {
    if (this.flushTimer) {
      return;
    }

    this.flushTimer = setTimeout(() => {
      void this.flush().catch((error) => {
        this.debug("flush failed", {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    }, this.config.flushIntervalMs);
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
