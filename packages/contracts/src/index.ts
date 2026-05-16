import { z } from "zod";

import type { JsonValue } from "@aegiscloud/shared-types";

export const ownershipModeSchema = z.enum(["mode_a", "mode_b"]);
export const apiKeyKindSchema = z.enum(["publishable", "secret"]);
export const telemetrySourceSchema = z.enum(["web", "server", "custom"]);
export const billingEventKindSchema = z.enum([
  "usage",
  "platform_fee",
  "ops_fee",
  "commission",
]);

const timestampInputSchema = z.union([z.string().datetime(), z.date()]);
const literalSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

export const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([literalSchema, z.array(jsonValueSchema), z.record(z.string(), jsonValueSchema)]),
);

export const jsonObjectSchema = z.record(z.string(), jsonValueSchema);

export const retryPolicySchema = z.object({
  retries: z.number().int().min(0).default(2),
  delayMs: z.number().int().min(0).default(250),
  maxDelayMs: z.number().int().min(0).default(5_000),
  backoffMultiplier: z.number().min(1).default(2),
  jitterRatio: z.number().min(0).max(1).default(0),
});

export const clientScopeSchema = z.object({
  tenantId: z.string().min(1),
  workspaceId: z.string().min(1),
  projectId: z.string().min(1),
  environmentId: z.string().min(1).optional(),
});

export const telemetryEventSchema = z.object({
  eventName: z.string().min(1).max(120),
  source: telemetrySourceSchema,
  occurredAt: timestampInputSchema,
  properties: jsonObjectSchema.default({}),
  correlationId: z.string().min(1).max(120).optional(),
  sessionId: z.string().min(1).max(120).optional(),
  requestId: z.string().min(1).max(120).optional(),
});

export const telemetryBatchSchema = clientScopeSchema.extend({
  events: z.array(telemetryEventSchema).min(1),
});

export const metricInputSchema = z.object({
  name: z.string().min(1),
  value: z.number().finite(),
  unit: z.string().min(1).default("count"),
  tags: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const billingUsageEventSchema = z.object({
  meter: z.string().min(1),
  quantity: z.number().nonnegative(),
  unit: z.string().min(1),
  modeAwareKind: billingEventKindSchema.default("usage"),
  category: z.string().min(1).optional(),
  budgetName: z.string().min(1).optional(),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const tokenUsageSchema = z.object({
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative().optional(),
});

export const toolCallMetadataSchema = z.object({
  toolName: z.string().min(1),
  latencyMs: z.number().nonnegative().optional(),
  status: z.enum(["success", "error", "cancelled"]).optional(),
  metadata: jsonObjectSchema.default({}),
});

export const aiCoreEventSchema = z.object({
  modelProvider: z.string().min(1),
  modelName: z.string().min(1),
  latencyMs: z.number().nonnegative(),
  promptVersionTag: z.string().min(1).optional(),
  costEstimateUsd: z.number().nonnegative().optional(),
  qualityScore: z.number().min(0).max(1).optional(),
  fallbackReason: z.string().min(1).optional(),
  cacheMetadata: jsonObjectSchema.default({}).optional(),
  providerComparisonTag: z.string().min(1).optional(),
  tokenUsage: tokenUsageSchema.optional(),
  toolCalls: z.array(toolCallMetadataSchema).default([]),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const recsysEventSchema = z.object({
  entityId: z.string().min(1),
  rankingVersion: z.string().min(1),
  experimentTag: z.string().min(1).optional(),
  cohortTag: z.string().min(1).optional(),
  segment: z.string().min(1).optional(),
  featureFreshnessSeconds: z.number().nonnegative().optional(),
  embeddingFreshnessSeconds: z.number().nonnegative().optional(),
  upliftPercent: z.number().finite().optional(),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const conversionEventSchema = recsysEventSchema.extend({
  value: z.number().nonnegative(),
  currency: z.string().min(3).max(3).optional(),
});

export const billingMeterRecordSchema = z.object({
  meter: z.string().min(1),
  quantity: z.number().nonnegative(),
  unit: z.string().min(1),
  pricingKey: z.string().min(1).optional(),
  modeAwareKind: billingEventKindSchema.default("usage"),
  category: z.string().min(1).optional(),
  forecastWindow: z.string().min(1).optional(),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const webRoutePerformanceSchema = z.object({
  route: z.string().min(1),
  latencyMs: z.number().nonnegative(),
  navigationType: z.string().min(1).optional(),
  apdexScore: z.number().min(0).max(1).optional(),
  activeUsers: z.number().int().nonnegative().optional(),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const browserErrorSchema = z.object({
  message: z.string().min(1),
  level: z.enum(["error", "warning"]).default("error"),
  route: z.string().min(1).optional(),
  source: z.string().min(1).optional(),
  stack: z.string().min(1).optional(),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const webSessionSummarySchema = z.object({
  sessionDurationMs: z.number().nonnegative(),
  pageViews: z.number().int().nonnegative(),
  customEvents: z.number().int().nonnegative().default(0),
  bounce: z.boolean().default(false),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const funnelStepSchema = z.object({
  funnel: z.string().min(1),
  step: z.string().min(1),
  status: z.enum(["entered", "completed", "abandoned"]).default("entered"),
  value: z.number().nonnegative().optional(),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const serviceHealthSchema = z.object({
  serviceName: z.string().min(1),
  status: z.enum(["healthy", "degraded", "down"]),
  latencyMs: z.number().nonnegative().optional(),
  dependencyName: z.string().min(1).optional(),
  errorRate: z.number().min(0).max(1).optional(),
  region: z.string().min(1).optional(),
  processName: z.string().min(1).optional(),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const deploymentAnnotationSchema = z.object({
  deploymentId: z.string().min(1),
  version: z.string().min(1),
  status: z.enum(["started", "completed", "rolled_back"]),
  environment: z.string().min(1).optional(),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const incidentMarkerSchema = z.object({
  incidentId: z.string().min(1),
  severity: z.enum(["low", "medium", "high", "critical"]),
  title: z.string().min(1),
  status: z.enum(["opened", "monitoring", "resolved"]),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const budgetEventSchema = z.object({
  budgetName: z.string().min(1),
  thresholdPercent: z.number().min(0).max(100),
  currentSpend: z.number().nonnegative(),
  plannedSpend: z.number().nonnegative().optional(),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const forecastMarkerSchema = z.object({
  forecastName: z.string().min(1),
  forecastWindow: z.string().min(1),
  estimatedAmount: z.number().nonnegative(),
  currency: z.string().min(3).max(3).optional(),
  metadata: jsonObjectSchema.default({}),
  occurredAt: timestampInputSchema.optional(),
  correlationId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const actionPlanSchema = z.object({
  actionType: z.string().min(1),
  riskLevel: z.enum(["low", "medium", "high", "critical"]),
  approvalState: z.enum(["pending", "approved", "rejected", "not-required"]),
  targetRef: z.string().min(1),
});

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
