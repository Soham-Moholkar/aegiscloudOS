import { createAegisNodeClient } from "@aegiscloud/sdk-node";
import { createAegisAICore } from "@aegiscloud/sdk-ai-core";

const aegis = createAegisNodeClient({
  secretKey: "sk_live_xxx",
  baseUrl: "http://127.0.0.1:8100",
  tenantId: "tenant_123",
  workspaceId: "workspace_ops",
  projectId: "project_ranking",
});

await aegis.trackApiLatency("/api/rank", 128, {
  correlationId: aegis.createRequestCorrelationId(),
});
await aegis.trackServiceHealth({
  serviceName: "ranking-api",
  status: "healthy",
  latencyMs: 128,
  dependencyName: "redis",
});
await aegis.annotateDeployment({
  deploymentId: "dep_live_20260312",
  version: "2026.03.12-1",
  status: "completed",
  environment: "production",
});

await aegis.recordUsage({
  meter: "requests",
  quantity: 3,
  unit: "request",
});

const ai = createAegisAICore(aegis);
await ai.trackModelEvent({
  modelProvider: "openai",
  modelName: "gpt-5",
  latencyMs: 412,
  promptVersionTag: "support-v4",
  qualityScore: 0.93,
});
