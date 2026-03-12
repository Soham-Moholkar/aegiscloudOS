import type { JsonObject, TelemetryEventOptions, TelemetryIngestResponse, WebClientConfig } from "@aegiscloud/shared-types";
export declare class AegisWebClient {
    private readonly config;
    private readonly queue;
    private flushTimer;
    constructor(config: WebClientConfig);
    trackEvent(eventName: string, properties?: JsonObject, options?: TelemetryEventOptions): Promise<void>;
    trackPageView(route: string, properties?: JsonObject): Promise<void>;
    createRouteTracker(resolvePath: () => string, baseProperties?: JsonObject): () => Promise<void>;
    getPendingCount(): number;
    flush(): Promise<TelemetryIngestResponse>;
    shutdown(): Promise<void>;
    private clearFlushTimer;
    private ensureFlushTimer;
    private debug;
}
export declare function initAegisWeb(config: WebClientConfig): AegisWebClient;
export declare function createRouteTracker(client: AegisWebClient, resolvePath: () => string, baseProperties?: JsonObject): () => Promise<void>;
//# sourceMappingURL=index.d.ts.map