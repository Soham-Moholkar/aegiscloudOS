import type { BillingUsageInput, JsonObject, MetricInput, NodeClientConfig, TelemetryEventOptions, TelemetryIngestResponse } from "@aegiscloud/shared-types";
export declare class AegisNodeClient {
    private readonly config;
    private readonly queue;
    private flushTimer;
    constructor(config: NodeClientConfig);
    createRequestCorrelationId(prefix?: string): string;
    buildCorrelationHeaders(correlationId?: string): Record<string, string>;
    trackEvent(eventName: string, properties?: JsonObject, options?: TelemetryEventOptions): Promise<void>;
    trackMetric(input: MetricInput): Promise<void>;
    trackApiLatency(route: string, latencyMs: number, input?: Omit<MetricInput, "name" | "value">): Promise<void>;
    recordUsage(input: BillingUsageInput): Promise<void>;
    getPendingCount(): number;
    flush(): Promise<TelemetryIngestResponse>;
    shutdown(): Promise<void>;
    private clearFlushTimer;
    private ensureFlushTimer;
    private debug;
}
export declare function createAegisNodeClient(config: NodeClientConfig): AegisNodeClient;
//# sourceMappingURL=index.d.ts.map