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
