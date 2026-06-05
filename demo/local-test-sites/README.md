# Local Test Sites

This demo starts two local websites that feed telemetry into AegisCloud through the SDK packages.

## Sites

- Retail test site: `http://127.0.0.1:9301`
  - Logs in as `client@acme.demo`
  - Uses project slug `storefront-pulse`
- Operations test site: `http://127.0.0.1:9302`
  - Logs in as `ops@aegiscloud.demo`
  - Uses project slug `cloud-autopilot`

Each site creates its own publishable and secret API keys at startup, then uses:

- `@aegiscloud/sdk-web` for page views, route performance, browser errors, funnel steps, and session summaries.
- `@aegiscloud/sdk-node` for server telemetry, service health, deployment annotations, incidents, and API latency.
- `@aegiscloud/sdk-ai-core` for AI model invocation events.
- `@aegiscloud/sdk-recsys` for recommendation impressions, clicks, conversions, freshness, and experiment outcomes.
- `@aegiscloud/sdk-billing-metering` for usage, meter, budget, and forecast events.

## Start

Run the main dashboard/backend first, then run:

```powershell
.\scripts\start-local-test-sites.ps1
```

The script reads `.runtime/current-runtime.json` to find the current backend URL.

## Generate dashboard activity

Open either site and click **Generate dashboard telemetry**, or call:

```powershell
Invoke-WebRequest http://127.0.0.1:9301/__load?mode=full
Invoke-WebRequest http://127.0.0.1:9302/__load?mode=full
```

Then view the dashboard at `/app` with the matching demo user. The generated events are designed to exercise Home, Problems, Services, Traces, Topology, Processes, Infra, Kubernetes, Cloud, Logs, Map, Dashboards, AI Intelligence, Finance, Orchestration, Security, Audit, Communication, Integrations, and Database-facing telemetry paths.

