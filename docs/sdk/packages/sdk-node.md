# @aegiscloud/sdk-node

Server-side instrumentation SDK for AegisCloud OS.

## Included

- `createAegisNodeClient`
- custom event submission
- API latency helpers
- request-correlation helpers
- usage metering helpers
- service-health, deployment, and incident helpers
- batched flushes into `/api/v1/telemetry/server`
- bounded queues with configurable overflow handling
- concurrent flush deduplication and request timeouts
- async request-context propagation with `AsyncLocalStorage`
- byte-aware batch splitting for large event payloads

## Example

```ts
import { createAegisNodeClient } from "@aegiscloud/sdk-node";
import { createAegisAICore } from "@aegiscloud/sdk-ai-core";

const aegis = createAegisNodeClient({
  secretKey: "sk_live_xxx",
  baseUrl: "http://127.0.0.1:8100",
  tenantId: "tenant_123",
  workspaceId: "workspace_ops",
  projectId: "project_ranking",
  environmentId: "env_prod",
  batchSize: 20,
  maxQueueSize: 500,
  timeoutMs: 10_000,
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

await aegis.runWithRequestContext(
  {
    correlationId: aegis.createRequestCorrelationId(),
    requestId: "req_live_123",
  },
  async () => {
    await aegis.trackEvent("job.completed", { jobId: "job_123" });
  },
);

const ai = createAegisAICore(aegis);
await ai.trackModelEvent({
  modelProvider: "openai",
  modelName: "gpt-5",
  latencyMs: 412,
  promptVersionTag: "support-v4",
  qualityScore: 0.93,
});
```

## Reliability notes

- `createRequestContext()` now carries `environmentId` alongside tenant, workspace, and project scope.
- `maxQueueSize` and `overflowStrategy` protect long-lived workers from unbounded memory growth.
- Flush timers are `unref()`'d in Node so instrumentation does not keep short-lived scripts alive on its own.
- Concurrent `flush()` calls share the same in-flight transport work instead of duplicating requests.
- `maxBatchBytes` lets you split large event bodies even when event count stays below `batchSize`.
- `runWithRequestContext()` and `getRequestContext()` let request handlers propagate correlation IDs without manually threading them through every instrumentation call.
