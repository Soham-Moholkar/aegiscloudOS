import type { BillingUsageInput, DeploymentAnnotationInput, IncidentMarkerInput, JsonObject, MetricInput, NodeClientConfig, RequestContext, ServiceHealthInput, TelemetryEventOptions, TelemetryIngestResponse } from "@aegiscloud/shared-types";
export declare class AegisNodeClient {
    private readonly config;
    private readonly queue;
    private readonly requestContextStore;
    private flushTimer;
    private flushInFlight;
    private droppedCount;
    private readonly beforeExitHandler?;
    constructor(config: NodeClientConfig);
    createRequestCorrelationId(prefix?: string): string;
    createRequestContext(overrides?: Partial<RequestContext>): RequestContext;
    runWithRequestContext<T>(context: Partial<RequestContext>, callback: () => T): T;
    getRequestContext(): RequestContext | undefined;
    buildCorrelationHeaders(correlationId?: string): Record<string, string>;
    trackEvent(eventName: string, properties?: JsonObject, options?: TelemetryEventOptions): Promise<void>;
    trackMetric(input: MetricInput): Promise<void>;
    trackApiLatency(route: string, latencyMs: number, input?: Omit<MetricInput, "name" | "value">): Promise<void>;
    recordUsage(input: BillingUsageInput): Promise<void>;
    trackServiceHealth(input: ServiceHealthInput): Promise<void>;
    annotateDeployment(input: DeploymentAnnotationInput): Promise<void>;
    markIncident(input: IncidentMarkerInput): Promise<void>;
    getPendingCount(): number;
    getDroppedCount(): number;
    flush(): Promise<TelemetryIngestResponse>;
    shutdown(): Promise<void>;
    private enqueueEvent;
    private flushPendingQueue;
    private buildRequestHeaders;
    private handleDroppedEvent;
    private handleFlushSuccess;
    private handleFlushError;
    private createResponse;
    private clearFlushTimer;
    private ensureFlushTimer;
    private debug;
}
export declare function createAegisNodeClient(config: NodeClientConfig): AegisNodeClient;
//# sourceMappingURL=index.d.ts.map