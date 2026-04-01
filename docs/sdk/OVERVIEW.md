# AegisCloud SDK Overview

For the newer package-by-package SDK report, see [../sdk-modules/README.md](../sdk-modules/README.md).

## Package family

- `@aegiscloud/sdk-web`: publishable-key browser client with batching, retries, page-view capture, route instrumentation helpers, route-performance markers, browser-error markers, session summaries, funnel helpers, and debug logging.
- `@aegiscloud/sdk-node`: secret-key server client with custom events, API latency helpers, request-context helpers, service-health signals, deployment annotations, incident markers, usage metering helpers, batching, and retries.
- `aegiscloud-sdk`: Python client with typed event and metric submission to the live FastAPI telemetry endpoints.
- `@aegiscloud/sdk-ai-core`: typed helpers for model invocations, token usage, prompt version tags, tool-call metadata, cost estimates, quality score, fallback reason, cache metadata, and provider comparison tags.
- `@aegiscloud/sdk-recsys`: typed helpers for impression, click, conversion, freshness, and experiment-outcome events with ranking-version, cohort, segment, freshness, and uplift metadata.
- `@aegiscloud/sdk-billing-metering`: typed helpers for usage, meter-record, budget-alert, and forecast-marker events with mode-aware billing metadata.
- `@aegiscloud/contracts`: zod contracts for telemetry, billing, AI, and recommendation payloads.
- `@aegiscloud/shared-types`: portable type layer for client config, event payloads, and cross-SDK domain models.
- `@aegiscloud/shared-utils`: retry, correlation, batching, timestamp normalization, and JSON POST helpers.

## Design principles

- Keep the wire format explicit.
- Separate publishable-key browser use from secret-key server use.
- Make correlation and batching first-class concepts.
- Keep the minimal happy path small while leaving room for richer transports later.
- Ensure examples stay aligned with the actual package exports.

## Phase 9 status

- The web and Node SDKs now post real batches into `/api/v1/telemetry/web` and `/api/v1/telemetry/server`.
- The Python SDK now submits typed events and metrics into the same control-plane foundation.
- AI core, recsys, and billing metering packages now ship typed event builders and sink adapters for the transport SDKs.
- Each SDK family now has checked-in tests and README examples.
- The transport SDKs now include bounded queues, retry normalization, request timeouts, overflow strategies, and deduplicated concurrent flush behavior so long-lived browser and server runtimes fail more predictably.
- The Python SDK now validates configuration eagerly, chunks large submissions, retries transient failures, and exposes a `submit_metrics()` convenience path for batched metric reporting.
- The web SDK now supports consent-aware disabling, `Do Not Track` respect, persisted queue recovery, and flush or drop callbacks so browser instrumentation can survive refreshes and stricter privacy modes.
- The Node SDK now supports async request-context propagation and byte-aware batch splitting so correlation metadata and large payloads stay manageable in real server handlers.

## Phase 12 and Phase 13 integration surface

- The authenticated portal now exposes a real integrations workspace at `/app/integrations`.
- That surface lists the real SDK packages, install commands, bundle download, quick-start snippets, and live API-key creation against the FastAPI backend.
- The public `/sdk` page remains the explainer and download surface, while `/app/integrations` is the operational install and key-management surface.
- `/sdk/packages` and `/sdk/packages/[slug]` now give each SDK family a public package guide with direct starter-bundle downloads.
- Starter-bundle downloads now sit beside a stricter control-plane security model, so setup-only and secret-key workflows are documented as protected backend capabilities instead of public defaults.

## Quick start

### Browser

```ts
import { initAegisWeb } from "@aegiscloud/sdk-web";

const aegis = initAegisWeb({
  publishableKey: "pk_live_xxx",
  baseUrl: "http://127.0.0.1:8100",
  tenantId: "tenant_123",
  workspaceId: "workspace_growth",
  projectId: "project_checkout",
});

await aegis.trackPageView("/pricing");
await aegis.trackRoutePerformance({
  route: "/pricing",
  latencyMs: 184,
});
```

### Node

```ts
import { createAegisNodeClient } from "@aegiscloud/sdk-node";

const aegis = createAegisNodeClient({
  secretKey: "sk_live_xxx",
  baseUrl: "http://127.0.0.1:8100",
  tenantId: "tenant_123",
  workspaceId: "workspace_ops",
  projectId: "project_ranking",
});

await aegis.trackApiLatency("/api/rank", 128);
await aegis.trackServiceHealth({
  serviceName: "ranking-api",
  status: "healthy",
});
```

### Python

```python
from aegiscloud_sdk import AegisClient, EventSubmission

client = AegisClient(
    secret_key="sk_live_xxx",
    base_url="http://127.0.0.1:8100",
    tenant_id="tenant_123",
    workspace_id="workspace_ml",
    project_id="project_recsys",
)

client.submit_event(EventSubmission(event_name="pipeline.completed"))
```
