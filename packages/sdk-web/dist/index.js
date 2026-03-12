import { telemetryBatchSchema, telemetryEventSchema } from "@aegiscloud/contracts";
import { buildApiUrl, chunkArray, createCorrelationId, postJson, toIsoTimestamp } from "@aegiscloud/shared-utils";
const WEB_INGEST_PATH = "/api/v1/telemetry/web";
function resolveConfig(config) {
    return {
        ...config,
        batchSize: config.batchSize ?? 10,
        flushIntervalMs: config.flushIntervalMs ?? 2_000,
        retry: {
            retries: config.retry?.retries ?? 2,
            delayMs: config.retry?.delayMs ?? 250,
        },
    };
}
function toApiEvent(event) {
    return {
        event_name: event.eventName,
        occurred_at: toIsoTimestamp(event.occurredAt),
        properties: event.properties,
        correlation_id: event.correlationId,
        request_id: event.requestId,
        session_id: event.sessionId,
    };
}
export class AegisWebClient {
    config;
    queue = [];
    flushTimer;
    constructor(config) {
        if (!config.publishableKey) {
            throw new Error("A publishable key is required for the web SDK.");
        }
        this.config = resolveConfig(config);
    }
    async trackEvent(eventName, properties = {}, options = {}) {
        const event = telemetryEventSchema.parse({
            eventName,
            source: "web",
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
    async trackPageView(route, properties = {}) {
        await this.trackEvent("page_view", { path: route, ...properties });
    }
    createRouteTracker(resolvePath, baseProperties = {}) {
        let lastPath;
        return async () => {
            const currentPath = resolvePath();
            if (!currentPath || currentPath === lastPath) {
                return;
            }
            lastPath = currentPath;
            await this.trackPageView(currentPath, baseProperties);
        };
    }
    getPendingCount() {
        return this.queue.length;
    }
    async flush() {
        this.clearFlushTimer();
        if (this.queue.length === 0) {
            return {
                accepted: 0,
                source: "web",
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
                const response = await postJson(buildApiUrl(this.config.baseUrl, WEB_INGEST_PATH), {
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
                    retry: this.config.retry,
                });
                totalAccepted += response.accepted;
            }
            catch (error) {
                const remaining = batches.slice(index).flat();
                this.queue.unshift(...remaining);
                this.ensureFlushTimer();
                throw error;
            }
        }
        this.debug("flushed queue", { accepted: totalAccepted });
        return {
            accepted: totalAccepted,
            source: "web",
            projectId: this.config.projectId,
        };
    }
    async shutdown() {
        await this.flush();
        this.clearFlushTimer();
    }
    clearFlushTimer() {
        if (this.flushTimer) {
            clearTimeout(this.flushTimer);
            this.flushTimer = undefined;
        }
    }
    ensureFlushTimer() {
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
    debug(message, context) {
        if (!this.config.debug) {
            return;
        }
        console.info("[AegisWeb]", message, context ?? {});
    }
}
export function initAegisWeb(config) {
    return new AegisWebClient(config);
}
export function createRouteTracker(client, resolvePath, baseProperties = {}) {
    return client.createRouteTracker(resolvePath, baseProperties);
}
//# sourceMappingURL=index.js.map