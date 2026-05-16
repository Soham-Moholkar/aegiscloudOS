# @aegiscloud/sdk-web

Browser telemetry SDK for AegisCloud OS.

## Included

- `initAegisWeb`
- `AegisWebClient`
- `createRouteTracker`
- batched `trackEvent` and `trackPageView`
- `trackRoutePerformance`, `trackBrowserError`, `trackSessionSummary`
- `trackFunnelStep` for frontend conversion flow instrumentation
- retry-aware flushes into `/api/v1/telemetry/web`
- bounded queues with `maxQueueSize` and `overflowStrategy`
- concurrent-flush deduplication
- best-effort lifecycle flushes with `keepalive` on page hide and tab backgrounding
- optional persisted queue recovery across refreshes
- `enabled`, `respectDoNotTrack`, and drop or flush callbacks for consent-aware instrumentation

## Example

```ts
import { createRouteTracker, initAegisWeb } from "@aegiscloud/sdk-web";

const aegis = initAegisWeb({
  publishableKey: "pk_live_xxx",
  baseUrl: "http://127.0.0.1:8100",
  tenantId: "tenant_123",
  workspaceId: "workspace_growth",
  projectId: "project_checkout",
  batchSize: 5,
  maxQueueSize: 100,
  timeoutMs: 8_000,
  overflowStrategy: "drop-oldest",
  autoFlushOnPageHide: true,
  persistQueue: true,
  respectDoNotTrack: true,
  debug: true,
});

await aegis.trackPageView("/pricing", {
  release: "2026.03.11",
  experiment: "hero-v2",
});
await aegis.trackRoutePerformance({
  route: window.location.pathname,
  latencyMs: 184,
  navigationType: "initial-load",
});
await aegis.trackFunnelStep({
  funnel: "contact-demo",
  step: "request-submitted",
  status: "completed",
});

const onRouteChange = createRouteTracker(aegis, () => window.location.pathname);
window.addEventListener("popstate", () => void onRouteChange());
```

## Reliability notes

- `batchSize` controls when the queue flushes immediately.
- `flushIntervalMs` controls the fallback timed flush when the queue is not yet full.
- `maxQueueSize` bounds memory growth in noisy browser sessions.
- `overflowStrategy` can be `drop-oldest`, `drop-newest`, or `throw`.
- `timeoutMs` applies a request timeout per flush attempt.
- Retries use exponential backoff with optional jitter via the shared `retry` policy.
- `persistQueue` stores unsent events in `localStorage` and restores them on the next client instance.
- `setTrackingEnabled(false)` disables new tracking without tearing down the client.
