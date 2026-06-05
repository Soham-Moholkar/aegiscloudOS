import http from "node:http";
import { URL } from "node:url";

import { createAegisAICore } from "../../packages/sdk-ai-core/dist/index.js";
import { createAegisBillingMetering } from "../../packages/sdk-billing-metering/dist/index.js";
import { createAegisNodeClient } from "../../packages/sdk-node/dist/index.js";
import { createAegisRecsys } from "../../packages/sdk-recsys/dist/index.js";
import { initAegisWeb } from "../../packages/sdk-web/dist/index.js";

const backendUrl = process.env.AEGISCLOUD_BACKEND_URL ?? "http://127.0.0.1:8101";
let telemetryQueue = Promise.resolve();

const siteConfigs = [
  {
    slug: "retail-storefront",
    title: "Retail Storefront Test Site",
    port: Number(process.env.AEGISCLOUD_RETAIL_PORT ?? 9301),
    userEmail: "client@acme.demo",
    userPassword: "demo-client-123",
    projectSlug: "storefront-pulse",
    serviceName: "retail-storefront-web",
    providerRegion: "us-east-1",
    countryCode: "US",
    routes: ["/", "/shop", "/checkout", "/recommendations", "/account", "/error-lab"],
  },
  {
    slug: "ops-control",
    title: "Operations Control Test Site",
    port: Number(process.env.AEGISCLOUD_OPS_PORT ?? 9302),
    userEmail: "ops@aegiscloud.demo",
    userPassword: "demo-ops-123",
    projectSlug: "cloud-autopilot",
    serviceName: "ops-control-web",
    providerRegion: "eu-west-1",
    countryCode: "IE",
    routes: ["/", "/deployments", "/costs", "/security", "/automation", "/incident-lab"],
  },
];

function jsonResponse(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload, null, 2));
}

function htmlResponse(res, html) {
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(html);
}

function enqueueTelemetry(task) {
  const run = telemetryQueue.then(task, task);
  telemetryQueue = run.catch(() => undefined);
  return run;
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${backendUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  const text = await response.text();
  let payload = {};
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = { detail: text };
  }
  if (!response.ok) {
    throw new Error(`${options.method ?? "GET"} ${path} failed: ${response.status} ${text}`);
  }
  return payload;
}

async function login(config) {
  return apiRequest("/api/v1/portal-auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: config.userEmail,
      password: config.userPassword,
      project_slug: config.projectSlug,
    }),
  });
}

async function createApiKey(sessionToken, context, keyKind, label, scopes) {
  return apiRequest("/api/v1/auth/api-keys", {
    method: "POST",
    headers: { "X-Session-Token": sessionToken },
    body: JSON.stringify({
      tenant_id: context.tenant_id,
      workspace_id: context.workspace_id,
      project_id: context.project_id,
      environment_id: context.environment_id,
      key_kind: keyKind,
      label,
      scopes,
    }),
  });
}

async function postOtlpTrace(site, route, correlationId) {
  const now = BigInt(Date.now()) * 1_000_000n;
  const spanId = Math.random().toString(16).slice(2, 18).padEnd(16, "0");
  const childSpanId = Math.random().toString(16).slice(2, 18).padEnd(16, "0");
  const traceId = correlationId.replace(/[^a-f0-9]/gi, "").slice(0, 32).padEnd(32, "0");
  const end = now + 72_000_000n;
  await apiRequest("/api/v1/telemetry/otlp/traces", {
    method: "POST",
    headers: { "X-Aegis-Key": site.secretKey },
    body: JSON.stringify({
      resource_spans: [
        {
          resource: {
            attributes: [
              { key: "service.name", value: { stringValue: site.config.serviceName } },
              { key: "deployment.environment", value: { stringValue: "local-test" } },
            ],
          },
          scopeSpans: [
            {
              scope: { name: "aegiscloud-local-test-sites", version: "1.0.0" },
              spans: [
                {
                  traceId,
                  spanId,
                  name: `GET ${route}`,
                  kind: 2,
                  startTimeUnixNano: now.toString(),
                  endTimeUnixNano: end.toString(),
                  attributes: [
                    { key: "http.route", value: { stringValue: route } },
                    { key: "service.name", value: { stringValue: site.config.serviceName } },
                    { key: "region", value: { stringValue: site.config.providerRegion } },
                  ],
                  status: { code: 1 },
                },
                {
                  traceId,
                  spanId: childSpanId,
                  parentSpanId: spanId,
                  name: "call recommendation-service",
                  kind: 3,
                  startTimeUnixNano: (now + 8_000_000n).toString(),
                  endTimeUnixNano: (end - 12_000_000n).toString(),
                  attributes: [
                    { key: "dependency.name", value: { stringValue: "recommendation-service" } },
                    { key: "process.name", value: { stringValue: `${site.config.slug}-worker` } },
                  ],
                  status: { code: route.includes("error") || route.includes("incident") ? 2 : 1 },
                },
              ],
            },
          ],
        },
      ],
    }),
  });
}

async function emitRouteTelemetry(site, route) {
  const correlationId = site.nodeClient.createRequestCorrelationId(site.config.slug);
  const latencyMs = route.includes("checkout") || route.includes("incident") ? 730 : 180 + route.length * 8;
  const status = route.includes("error") || route.includes("incident") ? "degraded" : "healthy";

  await site.webClient.trackPageView(route, {
    site: site.config.slug,
    title: site.config.title,
    route,
    region: site.config.countryCode,
  });
  await site.webClient.trackRoutePerformance({
    route,
    latencyMs,
    apdexScore: status === "healthy" ? 0.94 : 0.58,
    activeUsers: 42 + route.length,
    correlationId,
    metadata: { localTestSite: site.config.slug },
  });
  await site.nodeClient.trackEvent(
    "api.latency",
    {
      route,
      latency_ms: latencyMs,
      p95_ms: latencyMs + 120,
      p99_ms: latencyMs + 280,
      status_code: status === "healthy" ? 200 : 503,
      requests: 80 + route.length * 3,
      service_health: status,
      dependency_health: status,
      region: site.config.providerRegion,
      provider_region: site.config.providerRegion,
      device: "local-test",
      serviceName: site.config.serviceName,
      processName: `${site.config.slug}-web-process`,
    },
    { correlationId, flush: true },
  );
  await site.nodeClient.trackServiceHealth({
    serviceName: site.config.serviceName,
    status,
    latencyMs,
    dependencyName: route.includes("recommendations") ? "recommendation-service" : "database",
    errorRate: status === "healthy" ? 0.01 : 0.12,
    region: site.config.providerRegion,
    processName: `${site.config.slug}-web-process`,
    correlationId,
    metadata: {
      route,
      clusterName: `${site.config.slug}-cluster`,
      hostName: `${site.config.slug}-host-01`,
      topologyTags: ["local-test", site.config.projectSlug],
    },
  });
  await postOtlpTrace(site, route, correlationId);

  if (route.includes("error") || route.includes("incident")) {
    await site.webClient.trackBrowserError({
      message: `Synthetic ${site.config.title} browser warning`,
      level: "warning",
      route,
      correlationId,
      metadata: { localTestSite: site.config.slug },
    });
    await site.nodeClient.markIncident({
      incidentId: `${site.config.slug}-${Date.now()}`,
      severity: "high",
      title: `${site.config.title} synthetic incident`,
      status: "opened",
      correlationId,
      metadata: {
        route,
        blast_radius: site.config.serviceName,
        region: site.config.providerRegion,
      },
    });
  }
}

async function emitFeatureTelemetry(site) {
  const now = Date.now();
  for (const route of site.config.routes) {
    await emitRouteTelemetry(site, route);
  }

  await site.ai.trackModelEvent({
    modelProvider: "openai",
    modelName: "gpt-local-test-router",
    latencyMs: 620,
    promptVersionTag: `${site.config.slug}-prompt-v1`,
    costEstimateUsd: 0.42,
    qualityScore: 0.91,
    providerComparisonTag: "local-two-site",
    tokenUsage: { inputTokens: 420, outputTokens: 160 },
    toolCalls: [{ toolName: "dashboard.telemetry.check", latencyMs: 85, status: "success" }],
    serviceName: site.config.serviceName,
    route: "/ai",
    metadata: { localTestSite: site.config.slug, cacheHitRate: 0.44, fallbackRate: 0.03 },
  });

  await site.recsys.trackImpression({
    entityId: `${site.config.slug}-hero-slot`,
    rankingVersion: "local-v1",
    experimentTag: "two-site-local",
    segment: "high-intent",
    featureFreshnessSeconds: 45,
    serviceName: site.config.serviceName,
    metadata: { route: "/recommendations" },
  });
  await site.recsys.trackClick({
    entityId: `${site.config.slug}-hero-slot`,
    rankingVersion: "local-v1",
    experimentTag: "two-site-local",
    segment: "high-intent",
    metadata: { route: "/recommendations" },
  });
  await site.recsys.trackConversion({
    entityId: `${site.config.slug}-hero-slot`,
    rankingVersion: "local-v1",
    experimentTag: "two-site-local",
    segment: "high-intent",
    value: 89,
    currency: "USD",
    metadata: { route: "/checkout" },
  });
  await site.recsys.trackFreshness({
    entityId: `${site.config.slug}-ranking`,
    rankingVersion: "local-v1",
    featureFreshnessSeconds: 36,
    embeddingFreshnessSeconds: 82,
    metadata: { route: "/recommendations" },
  });
  await site.recsys.trackExperimentOutcome({
    entityId: `${site.config.slug}-experiment`,
    rankingVersion: "local-v1",
    upliftPercent: 8.4,
    experimentTag: "two-site-local",
    metadata: { route: "/recommendations" },
  });

  await site.billing.recordUsage({
    meter: "local-test-request",
    quantity: 128,
    unit: "request",
    category: "compute",
    serviceName: site.config.serviceName,
    metadata: { localTestSite: site.config.slug },
  });
  await site.billing.recordMeter({
    meter: "local-test-ai-token",
    quantity: 580,
    unit: "token",
    pricingKey: "ai-local",
    category: "model_provider",
    forecastWindow: "daily",
    metadata: { localTestSite: site.config.slug },
  });
  await site.billing.recordBudgetAlert({
    budgetName: `${site.config.slug}-local-budget`,
    thresholdPercent: 75,
    currentSpend: 840,
    plannedSpend: 1000,
    metadata: { localTestSite: site.config.slug },
  });
  await site.billing.recordForecastMarker({
    forecastName: `${site.config.slug}-forecast`,
    forecastWindow: "7d",
    estimatedAmount: 1240,
    currency: "USD",
    metadata: { localTestSite: site.config.slug },
  });

  await site.nodeClient.annotateDeployment({
    deploymentId: `${site.config.slug}-${now}`,
    version: "local-test-1.0.0",
    status: "completed",
    environment: "local",
    metadata: { route: "/deployments", region: site.config.providerRegion },
  });
  await site.nodeClient.trackEvent("cloud.optimization.suggested", {
    risk_score: 0.28,
    expected_savings_usd: 980,
    ownership_mode: "mode_b",
    rollback_status: "ready",
    route: "/automation",
    region: site.config.providerRegion,
  }, { flush: true });
  await site.nodeClient.trackEvent("security.suspicious_usage", {
    summary: "Synthetic suspicious publishable key pattern for local dashboard testing.",
    severity: "medium",
    region: site.config.countryCode,
    route: "/security",
  }, { flush: true });
  await site.nodeClient.trackEvent("communication.alert", {
    title: `${site.config.title} local alert`,
    channel: "communication",
    route: "/incident-lab",
  }, { flush: true });
  await site.webClient.trackFunnelStep({
    funnel: `${site.config.slug}-checkout`,
    step: "complete-local-test",
    status: "completed",
    value: 89,
    metadata: { localTestSite: site.config.slug },
  });
  await site.webClient.trackSessionSummary({
    sessionDurationMs: 184000,
    pageViews: site.config.routes.length,
    customEvents: 12,
    bounce: false,
    metadata: { localTestSite: site.config.slug },
  });

  await site.webClient.flush();
  await site.nodeClient.flush();
}

function renderPage(site, route) {
  const links = site.config.routes
    .map((item) => `<a href="${item}">${item === "/" ? "Home" : item.slice(1)}</a>`)
    .join("");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${site.config.title}</title>
  <style>
    :root { color-scheme: dark; font-family: Inter, system-ui, Segoe UI, sans-serif; }
    body { margin: 0; min-height: 100vh; background: #09111f; color: #edf4ff; }
    main { max-width: 1040px; margin: 0 auto; padding: 48px 20px; }
    header { display: flex; justify-content: space-between; gap: 24px; align-items: flex-start; border-bottom: 1px solid #26364f; padding-bottom: 24px; }
    h1 { margin: 0 0 8px; font-size: clamp(32px, 5vw, 56px); line-height: 1; }
    p { color: #b8c6da; line-height: 1.6; }
    nav { display: flex; flex-wrap: wrap; gap: 8px; margin: 28px 0; }
    a, button { border: 1px solid #385174; border-radius: 8px; color: #edf4ff; background: #142238; padding: 10px 14px; text-decoration: none; font: inherit; cursor: pointer; }
    button { background: #1f6feb; border-color: #5b92ff; }
    section { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-top: 28px; }
    article { border: 1px solid #26364f; border-radius: 8px; padding: 18px; background: #0f1b2d; min-height: 120px; }
    code { color: #9fd3ff; }
    .status { margin-top: 16px; min-height: 24px; color: #9fd3ff; }
  </style>
</head>
<body>
  <main>
    <header>
      <div>
        <h1>${site.config.title}</h1>
        <p>Route <code>${route}</code> is instrumented against AegisCloud project <code>${site.context.project_slug}</code> for user <code>${site.config.userEmail}</code>.</p>
      </div>
      <button id="load">Generate dashboard telemetry</button>
    </header>
    <nav>${links}</nav>
    <section>
      <article><h2>Web</h2><p>Page views, route performance, browser warnings, funnels, and sessions.</p></article>
      <article><h2>Server</h2><p>API latency, service health, deployment markers, incidents, and traces.</p></article>
      <article><h2>AI and Recommendations</h2><p>Model invocation quality, provider metrics, ranking, freshness, and conversions.</p></article>
      <article><h2>Operations</h2><p>Billing, cloud optimization, security signals, and communication alerts.</p></article>
    </section>
    <p class="status" id="status"></p>
  </main>
  <script>
    document.getElementById("load").addEventListener("click", async () => {
      const status = document.getElementById("status");
      status.textContent = "Generating telemetry...";
      const response = await fetch("/__load?mode=full");
      const payload = await response.json();
      status.textContent = payload.ok ? "Telemetry generated. Refresh the dashboard." : "Telemetry generation failed.";
    });
  </script>
</body>
</html>`;
}

async function bootstrapSite(config) {
  const auth = await login(config);
  const context = auth.current_context;
  const publishable = await createApiKey(
    auth.session_token,
    context,
    "publishable",
    `${config.slug} local web SDK`,
    ["ingest:web"],
  );
  const secret = await createApiKey(
    auth.session_token,
    context,
    "secret",
    `${config.slug} local server SDK`,
    ["ingest:server", "metrics:write", "billing:write"],
  );
  const nodeClient = createAegisNodeClient({
    baseUrl: backendUrl,
    secretKey: secret.raw_key,
    tenantId: context.tenant_id,
    workspaceId: context.workspace_id,
    projectId: context.project_id,
    environmentId: context.environment_id,
    batchSize: 1,
    flushIntervalMs: 500,
    fetcher: fetch,
    defaultEntityContext: {
      serviceName: config.serviceName,
      entityType: "local-test-site",
      entityId: config.slug,
      providerRegion: config.providerRegion,
      countryCode: config.countryCode,
      clusterName: `${config.slug}-cluster`,
    },
  });
  const webClient = initAegisWeb({
    baseUrl: backendUrl,
    publishableKey: publishable.raw_key,
    tenantId: context.tenant_id,
    workspaceId: context.workspace_id,
    projectId: context.project_id,
    environmentId: context.environment_id,
    batchSize: 1,
    flushIntervalMs: 500,
    respectDoNotTrack: false,
    fetcher: fetch,
    defaultGeoContext: {
      countryCode: config.countryCode,
      providerRegion: config.providerRegion,
      serviceName: config.serviceName,
      entityId: config.slug,
    },
  });

  return {
    config,
    context,
    secretKey: secret.raw_key,
    publishableKey: publishable.raw_key,
    nodeClient,
    webClient,
    ai: createAegisAICore(nodeClient),
    recsys: createAegisRecsys(nodeClient),
    billing: createAegisBillingMetering(nodeClient),
  };
}

async function startSite(site) {
  const server = http.createServer(async (req, res) => {
    try {
      const requestUrl = new URL(req.url ?? "/", `http://127.0.0.1:${site.config.port}`);
      if (requestUrl.pathname === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }
      if (requestUrl.pathname === "/__health") {
        jsonResponse(res, 200, {
          ok: true,
          site: site.config.slug,
          user: site.config.userEmail,
          project_slug: site.context.project_slug,
          backendUrl,
        });
        return;
      }
      if (requestUrl.pathname === "/__config") {
        jsonResponse(res, 200, {
          site: site.config.slug,
          user: site.config.userEmail,
          project_slug: site.context.project_slug,
          context: site.context,
          backendUrl,
        });
        return;
      }
      if (requestUrl.pathname === "/__load") {
        void enqueueTelemetry(() => emitFeatureTelemetry(site)).catch((error) => {
          console.error(`${site.config.slug} telemetry generation failed`, error);
        });
        jsonResponse(res, 202, {
          ok: true,
          site: site.config.slug,
          queued: "full-dashboard-telemetry",
          routes: site.config.routes.length,
        });
        return;
      }

      await enqueueTelemetry(() => emitRouteTelemetry(site, requestUrl.pathname));
      htmlResponse(res, renderPage(site, requestUrl.pathname));
    } catch (error) {
      jsonResponse(res, 500, {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  await new Promise((resolve) => server.listen(site.config.port, "127.0.0.1", resolve));
  console.log(`${site.config.title}: http://127.0.0.1:${site.config.port}`);
}

const sites = [];
for (const config of siteConfigs) {
  sites.push(await bootstrapSite(config));
}
for (const site of sites) {
  await startSite(site);
}
