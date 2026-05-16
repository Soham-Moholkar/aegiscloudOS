import { z } from "zod";
import type { JsonValue } from "@aegiscloud/shared-types";
export declare const ownershipModeSchema: z.ZodEnum<{
    mode_a: "mode_a";
    mode_b: "mode_b";
}>;
export declare const apiKeyKindSchema: z.ZodEnum<{
    publishable: "publishable";
    secret: "secret";
}>;
export declare const telemetrySourceSchema: z.ZodEnum<{
    web: "web";
    server: "server";
    custom: "custom";
}>;
export declare const billingEventKindSchema: z.ZodEnum<{
    usage: "usage";
    platform_fee: "platform_fee";
    ops_fee: "ops_fee";
    commission: "commission";
}>;
export declare const jsonValueSchema: z.ZodType<JsonValue>;
export declare const jsonObjectSchema: z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>;
export declare const retryPolicySchema: z.ZodObject<{
    retries: z.ZodDefault<z.ZodNumber>;
    delayMs: z.ZodDefault<z.ZodNumber>;
    maxDelayMs: z.ZodDefault<z.ZodNumber>;
    backoffMultiplier: z.ZodDefault<z.ZodNumber>;
    jitterRatio: z.ZodDefault<z.ZodNumber>;
}, z.core.$strip>;
export declare const clientScopeSchema: z.ZodObject<{
    tenantId: z.ZodString;
    workspaceId: z.ZodString;
    projectId: z.ZodString;
    environmentId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const telemetryEventSchema: z.ZodObject<{
    eventName: z.ZodString;
    source: z.ZodEnum<{
        web: "web";
        server: "server";
        custom: "custom";
    }>;
    occurredAt: z.ZodUnion<readonly [z.ZodString, z.ZodDate]>;
    properties: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    correlationId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const telemetryBatchSchema: z.ZodObject<{
    tenantId: z.ZodString;
    workspaceId: z.ZodString;
    projectId: z.ZodString;
    environmentId: z.ZodOptional<z.ZodString>;
    events: z.ZodArray<z.ZodObject<{
        eventName: z.ZodString;
        source: z.ZodEnum<{
            web: "web";
            server: "server";
            custom: "custom";
        }>;
        occurredAt: z.ZodUnion<readonly [z.ZodString, z.ZodDate]>;
        properties: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
        correlationId: z.ZodOptional<z.ZodString>;
        sessionId: z.ZodOptional<z.ZodString>;
        requestId: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export declare const metricInputSchema: z.ZodObject<{
    name: z.ZodString;
    value: z.ZodNumber;
    unit: z.ZodDefault<z.ZodString>;
    tags: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const billingUsageEventSchema: z.ZodObject<{
    meter: z.ZodString;
    quantity: z.ZodNumber;
    unit: z.ZodString;
    modeAwareKind: z.ZodDefault<z.ZodEnum<{
        usage: "usage";
        platform_fee: "platform_fee";
        ops_fee: "ops_fee";
        commission: "commission";
    }>>;
    category: z.ZodOptional<z.ZodString>;
    budgetName: z.ZodOptional<z.ZodString>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const tokenUsageSchema: z.ZodObject<{
    inputTokens: z.ZodNumber;
    outputTokens: z.ZodNumber;
    totalTokens: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>;
export declare const toolCallMetadataSchema: z.ZodObject<{
    toolName: z.ZodString;
    latencyMs: z.ZodOptional<z.ZodNumber>;
    status: z.ZodOptional<z.ZodEnum<{
        success: "success";
        error: "error";
        cancelled: "cancelled";
    }>>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
}, z.core.$strip>;
export declare const aiCoreEventSchema: z.ZodObject<{
    modelProvider: z.ZodString;
    modelName: z.ZodString;
    latencyMs: z.ZodNumber;
    promptVersionTag: z.ZodOptional<z.ZodString>;
    costEstimateUsd: z.ZodOptional<z.ZodNumber>;
    qualityScore: z.ZodOptional<z.ZodNumber>;
    fallbackReason: z.ZodOptional<z.ZodString>;
    cacheMetadata: z.ZodOptional<z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>>;
    providerComparisonTag: z.ZodOptional<z.ZodString>;
    tokenUsage: z.ZodOptional<z.ZodObject<{
        inputTokens: z.ZodNumber;
        outputTokens: z.ZodNumber;
        totalTokens: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    toolCalls: z.ZodDefault<z.ZodArray<z.ZodObject<{
        toolName: z.ZodString;
        latencyMs: z.ZodOptional<z.ZodNumber>;
        status: z.ZodOptional<z.ZodEnum<{
            success: "success";
            error: "error";
            cancelled: "cancelled";
        }>>;
        metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    }, z.core.$strip>>>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const recsysEventSchema: z.ZodObject<{
    entityId: z.ZodString;
    rankingVersion: z.ZodString;
    experimentTag: z.ZodOptional<z.ZodString>;
    cohortTag: z.ZodOptional<z.ZodString>;
    segment: z.ZodOptional<z.ZodString>;
    featureFreshnessSeconds: z.ZodOptional<z.ZodNumber>;
    embeddingFreshnessSeconds: z.ZodOptional<z.ZodNumber>;
    upliftPercent: z.ZodOptional<z.ZodNumber>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const conversionEventSchema: z.ZodObject<{
    entityId: z.ZodString;
    rankingVersion: z.ZodString;
    experimentTag: z.ZodOptional<z.ZodString>;
    cohortTag: z.ZodOptional<z.ZodString>;
    segment: z.ZodOptional<z.ZodString>;
    featureFreshnessSeconds: z.ZodOptional<z.ZodNumber>;
    embeddingFreshnessSeconds: z.ZodOptional<z.ZodNumber>;
    upliftPercent: z.ZodOptional<z.ZodNumber>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
    value: z.ZodNumber;
    currency: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const billingMeterRecordSchema: z.ZodObject<{
    meter: z.ZodString;
    quantity: z.ZodNumber;
    unit: z.ZodString;
    pricingKey: z.ZodOptional<z.ZodString>;
    modeAwareKind: z.ZodDefault<z.ZodEnum<{
        usage: "usage";
        platform_fee: "platform_fee";
        ops_fee: "ops_fee";
        commission: "commission";
    }>>;
    category: z.ZodOptional<z.ZodString>;
    forecastWindow: z.ZodOptional<z.ZodString>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const webRoutePerformanceSchema: z.ZodObject<{
    route: z.ZodString;
    latencyMs: z.ZodNumber;
    navigationType: z.ZodOptional<z.ZodString>;
    apdexScore: z.ZodOptional<z.ZodNumber>;
    activeUsers: z.ZodOptional<z.ZodNumber>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const browserErrorSchema: z.ZodObject<{
    message: z.ZodString;
    level: z.ZodDefault<z.ZodEnum<{
        error: "error";
        warning: "warning";
    }>>;
    route: z.ZodOptional<z.ZodString>;
    source: z.ZodOptional<z.ZodString>;
    stack: z.ZodOptional<z.ZodString>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const webSessionSummarySchema: z.ZodObject<{
    sessionDurationMs: z.ZodNumber;
    pageViews: z.ZodNumber;
    customEvents: z.ZodDefault<z.ZodNumber>;
    bounce: z.ZodDefault<z.ZodBoolean>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const funnelStepSchema: z.ZodObject<{
    funnel: z.ZodString;
    step: z.ZodString;
    status: z.ZodDefault<z.ZodEnum<{
        entered: "entered";
        completed: "completed";
        abandoned: "abandoned";
    }>>;
    value: z.ZodOptional<z.ZodNumber>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const serviceHealthSchema: z.ZodObject<{
    serviceName: z.ZodString;
    status: z.ZodEnum<{
        healthy: "healthy";
        degraded: "degraded";
        down: "down";
    }>;
    latencyMs: z.ZodOptional<z.ZodNumber>;
    dependencyName: z.ZodOptional<z.ZodString>;
    errorRate: z.ZodOptional<z.ZodNumber>;
    region: z.ZodOptional<z.ZodString>;
    processName: z.ZodOptional<z.ZodString>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const deploymentAnnotationSchema: z.ZodObject<{
    deploymentId: z.ZodString;
    version: z.ZodString;
    status: z.ZodEnum<{
        completed: "completed";
        started: "started";
        rolled_back: "rolled_back";
    }>;
    environment: z.ZodOptional<z.ZodString>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const incidentMarkerSchema: z.ZodObject<{
    incidentId: z.ZodString;
    severity: z.ZodEnum<{
        low: "low";
        medium: "medium";
        high: "high";
        critical: "critical";
    }>;
    title: z.ZodString;
    status: z.ZodEnum<{
        opened: "opened";
        monitoring: "monitoring";
        resolved: "resolved";
    }>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const budgetEventSchema: z.ZodObject<{
    budgetName: z.ZodString;
    thresholdPercent: z.ZodNumber;
    currentSpend: z.ZodNumber;
    plannedSpend: z.ZodOptional<z.ZodNumber>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const forecastMarkerSchema: z.ZodObject<{
    forecastName: z.ZodString;
    forecastWindow: z.ZodString;
    estimatedAmount: z.ZodNumber;
    currency: z.ZodOptional<z.ZodString>;
    metadata: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>>;
    occurredAt: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodDate]>>;
    correlationId: z.ZodOptional<z.ZodString>;
    requestId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const actionPlanSchema: z.ZodObject<{
    actionType: z.ZodString;
    riskLevel: z.ZodEnum<{
        low: "low";
        medium: "medium";
        high: "high";
        critical: "critical";
    }>;
    approvalState: z.ZodEnum<{
        pending: "pending";
        approved: "approved";
        rejected: "rejected";
        "not-required": "not-required";
    }>;
    targetRef: z.ZodString;
}, z.core.$strip>;
export type TelemetryEventInput = z.infer<typeof telemetryEventSchema>;
export type TelemetryBatchInput = z.infer<typeof telemetryBatchSchema>;
export type MetricInput = z.infer<typeof metricInputSchema>;
export type BillingUsageEventInput = z.infer<typeof billingUsageEventSchema>;
export type AICoreEvent = z.infer<typeof aiCoreEventSchema>;
export type RecsysEvent = z.infer<typeof recsysEventSchema>;
export type ConversionEvent = z.infer<typeof conversionEventSchema>;
export type BillingMeterRecord = z.infer<typeof billingMeterRecordSchema>;
export type WebRoutePerformance = z.infer<typeof webRoutePerformanceSchema>;
export type BrowserErrorEvent = z.infer<typeof browserErrorSchema>;
export type WebSessionSummary = z.infer<typeof webSessionSummarySchema>;
export type FunnelStepEvent = z.infer<typeof funnelStepSchema>;
export type ServiceHealthEvent = z.infer<typeof serviceHealthSchema>;
export type DeploymentAnnotation = z.infer<typeof deploymentAnnotationSchema>;
export type IncidentMarker = z.infer<typeof incidentMarkerSchema>;
export type BudgetEvent = z.infer<typeof budgetEventSchema>;
export type ForecastMarker = z.infer<typeof forecastMarkerSchema>;
export type ActionPlanInput = z.infer<typeof actionPlanSchema>;
//# sourceMappingURL=index.d.ts.map