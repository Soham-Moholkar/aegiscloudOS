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
}
export interface RequestContext {
    correlationId: string;
    requestId?: string;
    sessionId?: string;
    tenantId?: string;
    workspaceId?: string;
    projectId?: string;
}
export interface BaseClientConfig extends ClientScope {
    baseUrl?: string;
    batchSize?: number;
    flushIntervalMs?: number;
    debug?: boolean;
    retry?: Partial<RetryPolicy>;
}
export interface WebClientConfig extends BaseClientConfig {
    publishableKey: string;
    fetcher?: typeof fetch;
}
export interface NodeClientConfig extends BaseClientConfig {
    secretKey: string;
    fetcher?: typeof fetch;
    defaultHeaders?: Record<string, string>;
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
    tokenUsage?: TokenUsage;
    toolCalls?: ToolCallMetadata[];
    metadata?: JsonObject;
    occurredAt?: Date | string;
}
export interface RecsysEventInput extends Partial<RequestContext> {
    entityId: string;
    rankingVersion: string;
    experimentTag?: string;
    featureFreshnessSeconds?: number;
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