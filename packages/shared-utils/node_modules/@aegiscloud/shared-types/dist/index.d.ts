export type OwnershipMode = "mode_a" | "mode_b";
export type ApiKeyKind = "publishable" | "secret";
export type TelemetrySource = "web" | "server" | "custom";
export type BillingEventKind = "usage" | "platform_fee" | "ops_fee" | "commission";
export type RiskLevel = "low" | "medium" | "high" | "critical";
export type ApprovalState = "pending" | "approved" | "rejected" | "not-required";
export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export interface JsonObject {
    [key: string]: JsonValue;
}
export interface ClientScope {
    tenantId: string;
    workspaceId: string;
    projectId: string;
    environmentId?: string;
}
export interface RetryPolicy {
    retries: number;
    delayMs: number;
    maxDelayMs?: number;
    backoffMultiplier?: number;
    jitterRatio?: number;
}
export type QueueOverflowStrategy = "drop-oldest" | "drop-newest" | "throw";
export type DroppedEventReason = "overflow-drop-oldest" | "overflow-drop-newest" | "tracking-disabled";
export interface DroppedEventNotice {
    eventName: string;
    reason: DroppedEventReason;
    droppedCount: number;
    pendingCount: number;
}
export interface FlushSuccessNotice {
    accepted: number;
    pendingCount: number;
    keepalive: boolean;
}
export interface FlushErrorNotice {
    error: unknown;
    pendingCount: number;
    keepalive: boolean;
}
export interface RequestContext {
    correlationId: string;
    requestId?: string;
    sessionId?: string;
    tenantId?: string;
    workspaceId?: string;
    projectId?: string;
    environmentId?: string;
    region?: string;
    countryCode?: string;
    city?: string;
    latitude?: number;
    longitude?: number;
    providerRegion?: string;
    entityType?: string;
    entityId?: string;
    parentEntityId?: string;
    serviceName?: string;
    processName?: string;
    hostName?: string;
    clusterName?: string;
    route?: string;
    topologyTags?: string[];
}
export interface BaseClientConfig extends ClientScope {
    baseUrl?: string;
    batchSize?: number;
    flushIntervalMs?: number;
    timeoutMs?: number;
    maxQueueSize?: number;
    overflowStrategy?: QueueOverflowStrategy;
    debug?: boolean;
    retry?: Partial<RetryPolicy>;
    onDrop?: (notice: DroppedEventNotice) => void;
    onFlushSuccess?: (notice: FlushSuccessNotice) => void;
    onFlushError?: (notice: FlushErrorNotice) => void;
}
export interface WebClientConfig extends BaseClientConfig {
    publishableKey: string;
    fetcher?: typeof fetch;
    autoFlushOnPageHide?: boolean;
    enabled?: boolean;
    respectDoNotTrack?: boolean;
    persistQueue?: boolean;
    storageKey?: string;
    defaultGeoContext?: Partial<RequestContext>;
}
export interface NodeClientConfig extends BaseClientConfig {
    secretKey: string;
    fetcher?: typeof fetch;
    defaultHeaders?: Record<string, string>;
    maxBatchBytes?: number;
    enableProcessLifecycleFlush?: boolean;
    defaultEntityContext?: Partial<RequestContext>;
}
export interface TelemetryEventOptions extends Partial<RequestContext> {
    occurredAt?: Date | string;
    flush?: boolean;
}
export interface TelemetryEventPayload {
    eventName: string;
    source: TelemetrySource;
    occurredAt: string;
    properties: JsonObject;
    correlationId?: string;
    requestId?: string;
    sessionId?: string;
}
export interface TelemetryBatchPayload extends ClientScope {
    events: TelemetryEventPayload[];
}
export interface TelemetryIngestResponse {
    accepted: number;
    source: TelemetrySource;
    projectId: string;
}
export interface MetricInput extends Partial<RequestContext> {
    name: string;
    value: number;
    unit?: string;
    tags?: JsonObject;
    occurredAt?: Date | string;
}
export interface BillingUsageInput extends Partial<RequestContext> {
    meter: string;
    quantity: number;
    unit: string;
    modeAwareKind?: BillingEventKind;
    category?: string;
    budgetName?: string;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface TokenUsage {
    inputTokens: number;
    outputTokens: number;
    totalTokens?: number;
}
export interface ToolCallMetadata {
    toolName: string;
    latencyMs?: number;
    status?: "success" | "error" | "cancelled";
    metadata?: JsonObject;
}
export interface AICoreEventInput extends Partial<RequestContext> {
    modelProvider: string;
    modelName: string;
    latencyMs: number;
    promptVersionTag?: string;
    costEstimateUsd?: number;
    qualityScore?: number;
    fallbackReason?: string;
    cacheMetadata?: JsonObject;
    providerComparisonTag?: string;
    tokenUsage?: TokenUsage;
    toolCalls?: ToolCallMetadata[];
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface RecsysEventInput extends Partial<RequestContext> {
    entityId: string;
    rankingVersion: string;
    experimentTag?: string;
    cohortTag?: string;
    segment?: string;
    featureFreshnessSeconds?: number;
    embeddingFreshnessSeconds?: number;
    upliftPercent?: number;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface ConversionEventInput extends RecsysEventInput {
    value: number;
    currency?: string;
}
export interface BillingMeterRecordInput extends Partial<RequestContext> {
    meter: string;
    quantity: number;
    unit: string;
    pricingKey?: string;
    modeAwareKind?: BillingEventKind;
    category?: string;
    forecastWindow?: string;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface WebRoutePerformanceInput extends Partial<RequestContext> {
    route: string;
    latencyMs: number;
    navigationType?: string;
    apdexScore?: number;
    activeUsers?: number;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface BrowserErrorInput extends Partial<RequestContext> {
    message: string;
    level?: "error" | "warning";
    route?: string;
    source?: string;
    stack?: string;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface WebSessionSummaryInput extends Partial<RequestContext> {
    sessionDurationMs: number;
    pageViews: number;
    customEvents?: number;
    bounce?: boolean;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface FunnelStepInput extends Partial<RequestContext> {
    funnel: string;
    step: string;
    status?: "entered" | "completed" | "abandoned";
    value?: number;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface ServiceHealthInput extends Partial<RequestContext> {
    serviceName: string;
    status: "healthy" | "degraded" | "down";
    latencyMs?: number;
    dependencyName?: string;
    errorRate?: number;
    region?: string;
    processName?: string;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface DeploymentAnnotationInput extends Partial<RequestContext> {
    deploymentId: string;
    version: string;
    status: "started" | "completed" | "rolled_back";
    environment?: string;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface IncidentMarkerInput extends Partial<RequestContext> {
    incidentId: string;
    severity: RiskLevel;
    title: string;
    status: "opened" | "monitoring" | "resolved";
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface GraphEdgeInput extends Partial<RequestContext> {
    sourceEntityId: string;
    targetEntityId: string;
    relationship: string;
    direction?: "directed" | "bidirectional";
    weight?: number;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface BudgetEventInput extends Partial<RequestContext> {
    budgetName: string;
    thresholdPercent: number;
    currentSpend: number;
    plannedSpend?: number;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface ForecastMarkerInput extends Partial<RequestContext> {
    forecastName: string;
    forecastWindow: string;
    estimatedAmount: number;
    currency?: string;
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface TelemetrySink {
    trackEvent(eventName: string, properties?: JsonObject, options?: TelemetryEventOptions): Promise<void> | void;
}
export interface DashboardMetric {
    label: string;
    value: number;
    delta?: number;
    unit?: string;
}
export interface RuntimeGraphLink {
    parentId: string;
    childId: string;
    relationship: string;
}
//# sourceMappingURL=index.d.ts.map