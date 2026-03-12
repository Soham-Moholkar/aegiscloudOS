# @aegiscloud/sdk-web

Browser telemetry SDK for AegisCloud OS.

## Included

- `initAegisWeb`
- `AegisWebClient`
- `createRouteTracker`
- batched `trackEvent` and `trackPageView`
- retry-aware flushes into `/api/v1/telemetry/web`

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
  debug: true,
});

await aegis.trackPageView("/pricing", {
  release: "2026.03.11",
  experiment: "hero-v2",
});

const onRouteChange = createRouteTracker(aegis, () => window.location.pathname);
window.addEventListener("popstate", () => void onRouteChange());
```
