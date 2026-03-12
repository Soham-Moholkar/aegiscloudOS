export const sdkIntroStats = [
  {
    label: "SDK packages",
    value: "6",
    detail: "Web, Node, Python, AI core, recsys, and billing metering packages now exist as real workspace modules.",
  },
  {
    label: "Transport path",
    value: "Live",
    detail: "Web and server SDKs now batch into the real FastAPI telemetry endpoints, while the same backend exposes billing, runtime graph, provider, MCP, and orchestration APIs.",
  },
  {
    label: "Adoption posture",
    value: "Incremental",
    detail: "Teams can start with page views or server events, then layer AI, recsys, and billing helpers on top.",
  },
];

export const sdkPrinciples = [
  {
    title: "Instrument product behavior",
    detail: "The transport SDKs ship one event model across browser, backend, AI, recommendation, and billing contexts.",
  },
  {
    title: "Keep key boundaries explicit",
    detail: "Publishable keys stay in browser-safe flows, while secret keys gate server telemetry, metrics, and metering.",
  },
  {
    title: "Share one contract layer",
    detail: "Contracts, shared types, and shared retry helpers keep the SDK family aligned as the control plane grows.",
  },
];

export const packageRows = [
  {
    package: "@aegiscloud/sdk-web",
    surface: "Browser telemetry",
    purpose: "Publishable-key client for page views, custom events, batching, retries, and route instrumentation.",
  },
  {
    package: "@aegiscloud/sdk-node",
    surface: "Backend services",
    purpose: "Secret-key client for custom events, API latency helpers, correlation headers, and usage metering.",
  },
  {
    package: "aegiscloud-sdk",
    surface: "Python services and jobs",
    purpose: "Typed Python client for event and metric submission into the same telemetry control plane.",
  },
  {
    package: "@aegiscloud/sdk-ai-core",
    surface: "Model and prompt monitoring",
    purpose: "Track provider, model, latency, token usage, prompt tags, tool calls, and cost-estimate metadata.",
  },
  {
    package: "@aegiscloud/sdk-recsys",
    surface: "Recommendation and personalization",
    purpose: "Capture impression, click, and conversion events with ranking version, experiment tags, and freshness fields.",
  },
  {
    package: "@aegiscloud/sdk-billing-metering",
    surface: "Billing and metering",
    purpose: "Emit shared usage and meter-record events with mode-aware commercial metadata for later billing services.",
  },
  {
    package: "@aegiscloud/contracts",
    surface: "Schema layer",
    purpose: "Shared zod contracts for telemetry, billing, AI core, and recsys event validation.",
  },
  {
    package: "@aegiscloud/shared-types + @aegiscloud/shared-utils",
    surface: "Shared foundations",
    purpose: "Portable types plus batching, retry, correlation, and JSON transport helpers used across the SDK family.",
  },
];

export const sdkSnippets = {
  web: `import { createRouteTracker, initAegisWeb } from "@aegiscloud/sdk-web";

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
window.addEventListener("popstate", () => void onRouteChange());`,
  node: `import { createAegisNodeClient } from "@aegiscloud/sdk-node";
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
  tokenUsage: { inputTokens: 320, outputTokens: 120, totalTokens: 440 },
});`,
  python: `from aegiscloud_sdk import AegisClient, EventSubmission, MetricSubmission

client = AegisClient(
    secret_key="sk_live_xxx",
    base_url="http://127.0.0.1:8100",
    tenant_id="tenant_123",
    workspace_id="workspace_ml",
    project_id="project_recsys",
)

client.submit_event(
    EventSubmission(
        event_name="recommendation.batch_completed",
        properties={"ranking_version": "ranker-v18", "items_scored": 1200},
    )
)

client.submit_metric(
    MetricSubmission(
        metric_name="pipeline.latency_ms",
        value=842,
        unit="ms",
        metadata={"job": "nightly-train"},
    )
)`,
};
