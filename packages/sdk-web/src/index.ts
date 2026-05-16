import {
  browserErrorSchema,
  funnelStepSchema,
  telemetryBatchSchema,
  telemetryEventSchema,
  webRoutePerformanceSchema,
  webSessionSummarySchema,
} from "@aegiscloud/contracts";
import type {
  BrowserErrorInput,
  JsonObject,
  QueueOverflowStrategy,
  TelemetryEventOptions,
  TelemetryEventPayload,
  TelemetryIngestResponse,
  WebClientConfig,
  WebRoutePerformanceInput,
  WebSessionSummaryInput,
  FunnelStepInput,
  DroppedEventReason,
} from "@aegiscloud/shared-types";
import {
  buildApiUrl,
  chunkArray,
  clampInteger,
  createCorrelationId,
  mergeContextIntoProperties,
  normalizeRetryPolicy,
  postJson,
  toErrorMessage,
  toIsoTimestamp,
  type ResolvedRetryPolicy,
} from "@aegiscloud/shared-utils";

const WEB_INGEST_PATH = "/api/v1/telemetry/web";

type ResolvedWebConfig = Omit<WebClientConfig, "retry"> & {
  batchSize: number;
  flushIntervalMs: number;
  timeoutMs: number;
  maxQueueSize: number;
  overflowStrategy: QueueOverflowStrategy;
  autoFlushOnPageHide: boolean;
  enabled: boolean;
  respectDoNotTrack: boolean;
  persistQueue: boolean;
  storageKey: string;
  retry: ResolvedRetryPolicy;
};

function createStorageKey(config: WebClientConfig): string {
  return (
    config.storageKey ??
    [
      "aegiscloud",
      "sdk-web",
      config.tenantId,
      config.workspaceId,
      config.projectId,
      config.environmentId ?? "default",
    ].join(":")
  );
}

function resolveConfig(config: WebClientConfig): ResolvedWebConfig {
  const publishableKey = config.publishableKey?.trim();
  if (!publishableKey) {
    throw new Error("A publishable key is required for the web SDK.");
  }

  const batchSize = clampInteger(config.batchSize ?? 10, 1, 250);
  const flushIntervalMs = clampInteger(config.flushIntervalMs ?? 2_000, 100, 60_000);
  const timeoutMs = clampInteger(config.timeoutMs ?? 8_000, 250, 60_000);
  const maxQueueSize = clampInteger(config.maxQueueSize ?? Math.max(batchSize * 10, 100), 1, 10_000);

  return {
    ...config,
    publishableKey,
    batchSize,
    flushIntervalMs,
    timeoutMs,
    maxQueueSize,
    overflowStrategy: config.overflowStrategy ?? "drop-oldest",
    autoFlushOnPageHide: config.autoFlushOnPageHide ?? true,
    enabled: config.enabled ?? true,
    respectDoNotTrack: config.respectDoNotTrack ?? true,
    persistQueue: config.persistQueue ?? false,
    storageKey: createStorageKey(config),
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

function hasWindow(): boolean {
  return typeof window !== "undefined";
}

function hasDocument(): boolean {
  return typeof document !== "undefined";
}

function getDoNotTrackValue(): string | undefined {
  if (typeof navigator !== "undefined" && typeof navigator.doNotTrack === "string") {
    return navigator.doNotTrack;
  }

  const globalWindow = typeof window !== "undefined" ? (window as Window & { doNotTrack?: string }) : undefined;
  return globalWindow?.doNotTrack;
}

function getStorage(): Storage | undefined {
  if (typeof localStorage === "undefined") {
    return undefined;
  }

  try {
    return localStorage;
  } catch {
    return undefined;
  }
}

export class AegisWebClient {
  private readonly config: ResolvedWebConfig;
  private readonly queue: TelemetryEventPayload[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | undefined;
  private flushInFlight: Promise<TelemetryIngestResponse> | undefined;
  private droppedCount = 0;
  private trackingEnabled: boolean;
  private readonly pageHideHandler?: () => void;
  private readonly visibilityChangeHandler?: () => void;
  private readonly onlineHandler?: () => void;

  constructor(config: WebClientConfig) {
    this.config = resolveConfig(config);
    this.trackingEnabled = this.config.enabled;
    this.restorePersistedQueue();

    if (hasWindow() && this.config.autoFlushOnPageHide) {
      this.pageHideHandler = () => {
        this.flushOnLifecycleTransition();
      };
      window.addEventListener("pagehide", this.pageHideHandler);
    }

    if (hasDocument() && this.config.autoFlushOnPageHide) {
      this.visibilityChangeHandler = () => {
        if (document.visibilityState === "hidden") {
          this.flushOnLifecycleTransition();
        }
      };
      document.addEventListener("visibilitychange", this.visibilityChangeHandler);
    }

    if (hasWindow()) {
      this.onlineHandler = () => {
        if (this.queue.length > 0) {
          void this.flush().catch(() => undefined);
        }
      };
      window.addEventListener("online", this.onlineHandler);
    }
  }

  setTrackingEnabled(enabled: boolean): void {
    this.trackingEnabled = enabled;
    this.debug("tracking state updated", { enabled });
  }

  isTrackingEnabled(): boolean {
    if (!this.trackingEnabled) {
      return false;
    }

    if (!this.config.respectDoNotTrack) {
      return true;
    }

    const doNotTrack = getDoNotTrackValue();
    return doNotTrack !== "1" && doNotTrack !== "yes";
  }

  async trackEvent(
    eventName: string,
    properties: JsonObject = {},
    options: TelemetryEventOptions = {},
  ): Promise<void> {
    if (!this.isTrackingEnabled()) {
      this.droppedCount += 1;
      this.handleDroppedEvent(eventName, "tracking-disabled");
      return;
    }

    const event = telemetryEventSchema.parse({
      eventName,
      source: "web",
      occurredAt: options.occurredAt ?? new Date(),
      properties: mergeContextIntoProperties(properties, this.config.defaultGeoContext, options),
      correlationId: options.correlationId,
      requestId: options.requestId,
      sessionId: options.sessionId,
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

    if (options.flush || this.queue.length >= this.config.batchSize) {
      await this.flush();
      return;
    }

    this.ensureFlushTimer();
  }

  async trackPageView(route: string, properties: JsonObject = {}): Promise<void> {
    await this.trackEvent("page_view", { path: route, ...properties });
  }

  async trackRoutePerformance(input: WebRoutePerformanceInput): Promise<void> {
    const event = webRoutePerformanceSchema.parse(input);
    await this.trackEvent(
      "web.route_performance",
      {
        route: event.route,
        latencyMs: event.latencyMs,
        ...(event.navigationType ? { navigationType: event.navigationType } : {}),
        ...(event.apdexScore !== undefined ? { apdexScore: event.apdexScore } : {}),
        ...(event.activeUsers !== undefined ? { activeUsers: event.activeUsers } : {}),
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

  async trackBrowserError(input: BrowserErrorInput): Promise<void> {
    const event = browserErrorSchema.parse(input);
    await this.trackEvent(
      "web.browser_error",
      {
        message: event.message,
        level: event.level,
        ...(event.route ? { route: event.route } : {}),
        ...(event.source ? { source: event.source } : {}),
        ...(event.stack ? { stack: event.stack } : {}),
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

  async trackSessionSummary(input: WebSessionSummaryInput): Promise<void> {
    const event = webSessionSummarySchema.parse(input);
    await this.trackEvent(
      "web.session_summary",
      {
        sessionDurationMs: event.sessionDurationMs,
        pageViews: event.pageViews,
        customEvents: event.customEvents,
        bounce: event.bounce,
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

  async trackFunnelStep(input: FunnelStepInput): Promise<void> {
    const event = funnelStepSchema.parse(input);
    await this.trackEvent(
      "web.funnel_step",
      {
        funnel: event.funnel,
        step: event.step,
        status: event.status,
        ...(event.value !== undefined ? { value: event.value } : {}),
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

  createRouteTracker(resolvePath: () => string, baseProperties: JsonObject = {}): () => Promise<void> {
    let lastPath: string | undefined;

    return async () => {
      let currentPath: string;
      try {
        currentPath = resolvePath().trim();
      } catch (error) {
        this.debug("route resolver failed", {
          error: toErrorMessage(error),
        });
        return;
      }

      if (!currentPath || currentPath === lastPath) {
        return;
      }

      lastPath = currentPath;
      await this.trackPageView(currentPath, baseProperties);
    };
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
        this.handleFlushError(error, false);
        throw error;
      }
    }

    if (this.queue.length === 0) {
      return this.createResponse(totalAccepted);
    }

    this.flushInFlight = this.flushPendingQueue(false).finally(() => {
      this.flushInFlight = undefined;
    });
    try {
      const response = await this.flushInFlight;
      totalAccepted += response.accepted;
    } catch (error) {
      this.handleFlushError(error, false);
      throw error;
    }

    return this.createResponse(totalAccepted);
  }

  async shutdown(): Promise<void> {
    this.removeLifecycleHooks();
    await this.flush();
    this.clearFlushTimer();
  }

  private enqueueEvent(event: TelemetryEventPayload): boolean {
    if (this.queue.length < this.config.maxQueueSize) {
      this.queue.push(event);
      this.syncPersistedQueue();
      return true;
    }

    this.droppedCount += 1;
    switch (this.config.overflowStrategy) {
      case "drop-oldest":
        this.queue.shift();
        this.queue.push(event);
        this.syncPersistedQueue();
        this.handleDroppedEvent(event.eventName, "overflow-drop-oldest");
        return true;
      case "drop-newest":
        this.handleDroppedEvent(event.eventName, "overflow-drop-newest");
        return false;
      case "throw":
        throw new Error(`Aegis web telemetry queue overflowed at ${this.config.maxQueueSize} events.`);
    }
  }

  private async flushPendingQueue(keepalive: boolean): Promise<TelemetryIngestResponse> {
    if (this.queue.length === 0) {
      return this.createResponse(0);
    }

    const queuedEvents = this.queue.splice(0, this.queue.length);
    this.syncPersistedQueue();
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
          buildApiUrl(this.config.baseUrl, WEB_INGEST_PATH),
          {
            body: {
              tenant_id: batch.tenantId,
              workspace_id: batch.workspaceId,
              project_id: batch.projectId,
              environment_id: batch.environmentId,
              events: batch.events.map(toApiEvent),
            },
            headers: {
              "X-Aegis-Key": this.config.publishableKey,
              "X-Correlation-ID": correlationId,
            },
            fetcher: this.config.fetcher,
            keepalive,
            retry: this.config.retry,
            timeoutMs: this.config.timeoutMs,
          },
        );

        totalAccepted += response.accepted;
      } catch (error) {
        const remaining = batches.slice(index).flat();
        this.queue.unshift(...remaining);
        this.syncPersistedQueue();
        this.ensureFlushTimer();
        throw error;
      }
    }

    this.handleFlushSuccess(totalAccepted, keepalive);
    return this.createResponse(totalAccepted);
  }

  private flushOnLifecycleTransition(): void {
    if (this.queue.length === 0 || this.flushInFlight) {
      return;
    }

    this.clearFlushTimer();
    this.flushInFlight = this.flushPendingQueue(true)
      .catch((error) => {
        this.handleFlushError(error, true);
        return this.createResponse(0);
      })
      .finally(() => {
        this.flushInFlight = undefined;
      });
  }

  private restorePersistedQueue(): void {
    if (!this.config.persistQueue) {
      return;
    }

    const storage = getStorage();
    if (!storage) {
      return;
    }

    try {
      const raw = storage.getItem(this.config.storageKey);
      if (!raw) {
        return;
      }

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        storage.removeItem(this.config.storageKey);
        return;
      }

      const restoredEvents = parsed
        .map((candidate) => telemetryEventSchema.parse(candidate))
        .map(
          (event): TelemetryEventPayload => ({
            eventName: event.eventName,
            source: event.source,
            occurredAt: toIsoTimestamp(event.occurredAt),
            properties: event.properties,
            correlationId: event.correlationId,
            requestId: event.requestId,
            sessionId: event.sessionId,
          }),
        );

      if (restoredEvents.length > this.config.maxQueueSize) {
        const overflow = restoredEvents.length - this.config.maxQueueSize;
        this.droppedCount += overflow;
        this.queue.push(...restoredEvents.slice(-this.config.maxQueueSize));
      } else {
        this.queue.push(...restoredEvents);
      }

      this.syncPersistedQueue();
      this.debug("restored persisted queue", {
        restoredCount: this.queue.length,
      });
    } catch (error) {
      storage.removeItem(this.config.storageKey);
      this.debug("failed to restore persisted queue", {
        error: toErrorMessage(error),
      });
    }
  }

  private syncPersistedQueue(): void {
    if (!this.config.persistQueue) {
      return;
    }

    const storage = getStorage();
    if (!storage) {
      return;
    }

    try {
      if (this.queue.length === 0) {
        storage.removeItem(this.config.storageKey);
        return;
      }

      storage.setItem(this.config.storageKey, JSON.stringify(this.queue));
    } catch (error) {
      this.debug("failed to persist telemetry queue", {
        error: toErrorMessage(error),
      });
    }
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

  private handleFlushSuccess(accepted: number, keepalive: boolean): void {
    this.debug("flushed queue", { accepted, keepalive });
    this.config.onFlushSuccess?.({
      accepted,
      pendingCount: this.queue.length,
      keepalive,
    });
  }

  private handleFlushError(error: unknown, keepalive: boolean): void {
    this.debug("flush failed", {
      error: toErrorMessage(error),
      keepalive,
    });
    this.config.onFlushError?.({
      error,
      pendingCount: this.queue.length,
      keepalive,
    });
  }

  private removeLifecycleHooks(): void {
    if (hasWindow() && this.pageHideHandler) {
      window.removeEventListener("pagehide", this.pageHideHandler);
    }
    if (hasDocument() && this.visibilityChangeHandler) {
      document.removeEventListener("visibilitychange", this.visibilityChangeHandler);
    }
    if (hasWindow() && this.onlineHandler) {
      window.removeEventListener("online", this.onlineHandler);
    }
  }

  private createResponse(accepted: number): TelemetryIngestResponse {
    return {
      accepted,
      source: "web",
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
      void this.flush().catch((error) => {
        this.handleFlushError(error, false);
      });
    }, this.config.flushIntervalMs);
  }

  private debug(message: string, context?: Record<string, unknown>): void {
    if (!this.config.debug) {
      return;
    }

    console.info("[AegisWeb]", message, context ?? {});
  }
}

export function initAegisWeb(config: WebClientConfig): AegisWebClient {
  return new AegisWebClient(config);
}

export function createRouteTracker(
  client: AegisWebClient,
  resolvePath: () => string,
  baseProperties: JsonObject = {},
): () => Promise<void> {
  return client.createRouteTracker(resolvePath, baseProperties);
}
