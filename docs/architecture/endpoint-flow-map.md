# Endpoint And Flow Map

Source verified on 2026-04-26 from `.repo-intel/map.md`, `.repo-intel/index.json`, Next.js route files, `src/lib/backend-api.ts`, `apps/api/app/main.py`, FastAPI routers, and the service/model import hubs.

## Counts

| Surface | Count | Source pattern |
| --- | ---: | --- |
| Next.js pages | 17 | `src/app/**/page.tsx`, excluding `src/app/api` |
| Next.js API endpoints | 27 | `src/app/api/**/route.ts` exported HTTP handlers |
| FastAPI endpoints | 85 | `apps/api/app/api/routers/*.py` decorators |

## Main Runtime Graph

```mermaid
flowchart TD
    Browser["Browser"] --> PublicPages["Public Next pages<br/>src/app/*"]
    Browser --> PortalPages["Authenticated console<br/>/login and /app/*"]
    Browser --> NextApi["Next API handlers<br/>src/app/api/*"]

    PortalPages --> SessionCookie["aegis_portal_session cookie"]
    PortalPages --> BackendClient["src/lib/backend-api.ts"]
    NextApi --> SecurityHelpers["route-security + app-session"]
    NextApi --> BackendClient

    BackendClient --> FastAPI["FastAPI app<br/>apps/api/app/main.py"]
    SDKs["SDK packages<br/>sdk-web, sdk-node, sdk-python, ai, recsys, billing"] --> FastAPI
    SyntheticLoad["demo/synthetic-load"] --> FastAPI

    FastAPI --> Dependencies["dependencies.py<br/>DB, session, API key, permissions"]
    FastAPI --> Routers["apps/api/app/api/routers/*"]
    Routers --> Services["services/* domain layer"]
    Services --> Models["SQLAlchemy models<br/>services/*/models.py"]
    Models --> DB["SQLite/Postgres via apps/api/app/db/session.py"]
    Dependencies --> RateLimit["Redis or in-memory rate limiter"]
```

## Request Flow Graph

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js
    participant C as backend-api.ts
    participant A as FastAPI
    participant S as services/*
    participant D as Database

    B->>N: GET /app or /app/[...slug]
    N->>N: Read session cookie
    N->>C: fetchPortalContext / fetchObserve*
    C->>A: GET /api/v1/portal/context and /api/v1/observe/*
    A->>S: Build context, observe payload, or portal surface
    S->>D: Query scoped records and demo/control-plane data
    D-->>S: Rows
    S-->>A: Typed response payload
    A-->>C: JSON
    C-->>N: Parsed typed data
    N-->>B: Render console

    B->>N: POST/PATCH/DELETE /api/app/*
    N->>N: Same-origin + CSRF + session checks
    N->>C: Mutation helper
    C->>A: /api/v1/* backend write
    A->>S: Validate context, write, audit
    S->>D: Persist records
    A-->>N: JSON
    N-->>B: JSON
```

## Backend Service Graph

```mermaid
flowchart LR
    Main["apps/api/app/main.py"] --> Health["health router"]
    Main --> Foundation["foundation router"]
    Main --> Auth["auth + portal_auth routers"]
    Main --> Telemetry["telemetry + dashboard routers"]
    Main --> Billing["billing router"]
    Main --> Runtime["runtime_graph router"]
    Main --> Providers["providers + mcp routers"]
    Main --> Orchestration["orchestration router"]
    Main --> Portal["portal + portal_data routers"]
    Main --> Observe["observe router"]

    Foundation --> ProjectsSvc["services/projects"]
    Auth --> AuthSvc["services/auth"]
    Auth --> DemoSvc["services/demo"]
    Telemetry --> TelemetrySvc["services/telemetry"]
    Telemetry --> AnalyticsSvc["services/analytics"]
    Billing --> BillingSvc["services/billing"]
    Billing --> SavingsSvc["services/savings"]
    Runtime --> RuntimeSvc["services/runtime_graph"]
    Providers --> ProviderSvc["services/providers"]
    Providers --> McpSvc["services/mcp"]
    Orchestration --> OrchSvc["services/orchestration"]
    Portal --> PortalSvc["services/portal"]
    Portal --> CommSvc["services/communication"]
    Observe --> ObserveConsole["services/observability/console_service.py"]
    Observe --> ObserveSvc["services/observability/service.py"]

    AuthSvc --> Audit["services/audit"]
    BillingSvc --> Audit
    RuntimeSvc --> Audit
    ProviderSvc --> Audit
    McpSvc --> Audit
    OrchSvc --> Audit
    CommSvc --> Audit

    ProjectsSvc --> DB["Database"]
    AuthSvc --> DB
    TelemetrySvc --> DB
    AnalyticsSvc --> DB
    BillingSvc --> DB
    SavingsSvc --> DB
    RuntimeSvc --> DB
    ProviderSvc --> DB
    McpSvc --> DB
    OrchSvc --> DB
    PortalSvc --> DB
    CommSvc --> DB
    ObserveConsole --> DB
    ObserveSvc --> DB
    Audit --> DB
```

## Auth And Boundary Rules

| Boundary | Enforced in | Notes |
| --- | --- | --- |
| Next mutation CSRF and same-origin | `src/lib/route-security.ts` and `src/lib/app-mutation-route.ts` | Most browser writes call local `/api/app/*` routes first. |
| Portal session cookie | `src/lib/app-session.ts` | Next reads `aegis_portal_session` and passes it as `X-Session-Token` to FastAPI. |
| Backend session auth | `apps/api/app/api/dependencies.py` | `require_auth_session` validates `X-Session-Token`. |
| Backend permission checks | `require_permission(...)` in `dependencies.py` | Portal reads use `portal:read`; writes use `portal:write`; audit export uses `audit:export`; API-key creation uses `admin:keys`. |
| API key auth | `require_api_key(...)` in `dependencies.py` | `X-Aegis-Key`; publishable keys for web ingest, secret keys for trusted ingest/read APIs. |
| API-key scope/context | `assert_api_key_context_access(...)` | Prevents cross-project ingest/read and enforces `ingest:web` or `ingest:server` where configured. |
| Session context writes | `assert_context_access(...)` | Used by sensitive session-authenticated backend writes. |
| Backend runtime hardening | `apps/api/app/core/security.py` | Installed from `apps/api/app/main.py` with trusted host, CORS, body-size, and header protections. |

## Next.js Page Routes

| Route | Source | Role |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | Public home page. |
| `/about` | `src/app/about/page.tsx` | Public about page. |
| `/contact` | `src/app/contact/page.tsx` | Public contact page and contact form. |
| `/login` | `src/app/login/page.tsx` | Portal login page. |
| `/observability` | `src/app/observability/page.tsx` | Public observability page. |
| `/platform` | `src/app/platform/page.tsx` | Public platform page. |
| `/pricing` | `src/app/pricing/page.tsx` | Public pricing page. |
| `/privacy` | `src/app/privacy/page.tsx` | Public privacy page. |
| `/product` | `src/app/product/page.tsx` | Public product page. |
| `/sdk` | `src/app/sdk/page.tsx` | SDK overview page. |
| `/sdk/packages` | `src/app/sdk/packages/page.tsx` | SDK package catalog. |
| `/sdk/packages/[slug]` | `src/app/sdk/packages/[slug]/page.tsx` | SDK package detail. |
| `/security` | `src/app/security/page.tsx` | Public security page. |
| `/solutions` | `src/app/solutions/page.tsx` | Public solutions page. |
| `/terms` | `src/app/terms/page.tsx` | Public terms page. |
| `/app` | `src/app/app/page.tsx` | Authenticated observe home. |
| `/app/[...slug]` | `src/app/app/[...slug]/page.tsx` | Authenticated observe/tool catch-all. |

## Authenticated App Route To Backend Map

`src/components/app/observe-route-content.tsx` is the main router for `/app/*`.

| App route | Backend call |
| --- | --- |
| `/app` | `GET /api/v1/observe/home` |
| `/app/problems` | `GET /api/v1/observe/problems` |
| `/app/problems/[problem_id]` | `GET /api/v1/observe/problems/{problem_id}` |
| `/app/services` | `GET /api/v1/observe/services` |
| `/app/services/[service_id]` | `GET /api/v1/observe/services/{service_id}` |
| `/app/traces` | `GET /api/v1/observe/traces` |
| `/app/traces/[trace_id]` | `GET /api/v1/observe/traces/{trace_id}` |
| `/app/topology` | `GET /api/v1/observe/topology` |
| `/app/processes` | `GET /api/v1/observe/processes` |
| `/app/infra` | `GET /api/v1/observe/infra` |
| `/app/infra/kubernetes` | `GET /api/v1/observe/infra/kubernetes` |
| `/app/infra/cloud` | `GET /api/v1/observe/infra/cloud` |
| `/app/logs` | `GET /api/v1/observe/logs` |
| `/app/map` | `GET /api/v1/observe/map` |
| `/app/dashboards` | `GET /api/v1/observe/dashboards` |
| `/app/dashboards/[dashboard_id]` | `GET /api/v1/observe/dashboards/{dashboard_id}` |
| `/app/notebooks` | `GET /api/v1/observe/notebooks` |
| `/app/notebooks/[notebook_id]` | `GET /api/v1/observe/notebooks/{notebook_id}` |
| `/app/tools/automation` | `GET /api/v1/portal-data/cloud-autopilot` |
| `/app/tools/ai` | `GET /api/v1/portal-data/ai-intelligence` |
| `/app/tools/finance` | `GET /api/v1/portal-data/finance` |
| `/app/tools/orchestration` | `GET /api/v1/portal-data/orchestration` |
| `/app/tools/integrations` | `GET /api/v1/portal-data/integrations` |
| `/app/tools/database` | `GET /api/v1/portal-data/database` |
| `/app/tools/security` | `GET /api/v1/portal-data/security` |
| `/app/tools/audit` | `GET /api/v1/portal-data/audit`; export via `GET /api/app/audit/export` |
| `/app/tools/communication` | `GET /api/v1/portal-data/communication` |

Legacy app slugs in `src/lib/app-navigation.ts` redirect into the newer observe/tool routes.

## Next.js API Endpoints

| Method | Path | Source | Boundary / upstream |
| --- | --- | --- | --- |
| `GET` | `/api/app-auth/csrf` | `src/app/api/app-auth/csrf/route.ts` | Issues browser-readable CSRF cookie. |
| `POST` | `/api/app-auth/login` | `src/app/api/app-auth/login/route.ts` | CSRF; calls `POST /api/v1/portal-auth/login`; sets session cookie. |
| `POST` | `/api/app-auth/logout` | `src/app/api/app-auth/logout/route.ts` | CSRF + session; calls `POST /api/v1/portal-auth/logout`; clears session cookie. |
| `POST` | `/api/app/api-keys` | `src/app/api/app/api-keys/route.ts` | CSRF + session; calls `POST /api/v1/auth/api-keys`. |
| `GET` | `/api/app/audit/export` | `src/app/api/app/audit/export/route.ts` | Session; proxies CSV from `GET /api/v1/portal/audit/export`. |
| `POST` | `/api/app/billing/cost-records` | `src/app/api/app/billing/cost-records/route.ts` | `proxyAppMutation`; calls `POST /api/v1/billing/cost-records`. |
| `POST` | `/api/app/billing/invoices` | `src/app/api/app/billing/invoices/route.ts` | `proxyAppMutation`; calls `POST /api/v1/billing/invoices`. |
| `POST` | `/api/app/billing/savings-baselines` | `src/app/api/app/billing/savings-baselines/route.ts` | `proxyAppMutation`; calls `POST /api/v1/billing/savings-baselines`. |
| `POST` | `/api/app/billing/savings-records` | `src/app/api/app/billing/savings-records/route.ts` | `proxyAppMutation`; calls `POST /api/v1/billing/savings-records`. |
| `POST` | `/api/app/communication/threads` | `src/app/api/app/communication/threads/route.ts` | CSRF + session; calls `POST /api/v1/portal/communication/threads`. |
| `POST` | `/api/app/communication/threads/[threadId]/messages` | `src/app/api/app/communication/threads/[threadId]/messages/route.ts` | CSRF + session; calls `POST /api/v1/portal/communication/threads/{thread_id}/messages`. |
| `GET` | `/api/app/live` | `src/app/api/app/live/route.ts` | Session; proxies SSE from `GET /api/v1/portal-data/stream`. |
| `POST` | `/api/app/mcp/servers` | `src/app/api/app/mcp/servers/route.ts` | `proxyAppMutation`; calls `POST /api/v1/mcp/servers`. |
| `POST` | `/api/app/observe/dashboards` | `src/app/api/app/observe/dashboards/route.ts` | CSRF + session; calls `POST /api/v1/observe/dashboards`. |
| `PATCH` | `/api/app/observe/dashboards/[dashboardId]` | `src/app/api/app/observe/dashboards/[dashboardId]/route.ts` | CSRF + session; calls `PATCH /api/v1/observe/dashboards/{dashboard_id}`. |
| `POST` | `/api/app/observe/dashboards/[dashboardId]/clone` | `src/app/api/app/observe/dashboards/[dashboardId]/clone/route.ts` | CSRF + session; calls `POST /api/v1/observe/dashboards/{dashboard_id}/clone`. |
| `POST` | `/api/app/observe/dashboards/[dashboardId]/pin` | `src/app/api/app/observe/dashboards/[dashboardId]/pin/route.ts` | CSRF + session; calls `POST /api/v1/observe/dashboards/{dashboard_id}/pin`. |
| `POST` | `/api/app/observe/dashboards/[dashboardId]/widgets` | `src/app/api/app/observe/dashboards/[dashboardId]/widgets/route.ts` | CSRF + session; calls `POST /api/v1/observe/dashboards/{dashboard_id}/widgets`. |
| `PATCH` | `/api/app/observe/dashboards/[dashboardId]/widgets/[widgetId]` | `src/app/api/app/observe/dashboards/[dashboardId]/widgets/[widgetId]/route.ts` | CSRF + session; calls `PATCH /api/v1/observe/dashboards/{dashboard_id}/widgets/{widget_id}`. |
| `DELETE` | `/api/app/observe/dashboards/[dashboardId]/widgets/[widgetId]` | `src/app/api/app/observe/dashboards/[dashboardId]/widgets/[widgetId]/route.ts` | CSRF + session; calls `DELETE /api/v1/observe/dashboards/{dashboard_id}/widgets/{widget_id}`. |
| `POST` | `/api/app/orchestration/action-executions` | `src/app/api/app/orchestration/action-executions/route.ts` | `proxyAppMutation`; calls `POST /api/v1/orchestration/action-executions`. |
| `POST` | `/api/app/orchestration/action-plans` | `src/app/api/app/orchestration/action-plans/route.ts` | `proxyAppMutation`; calls `POST /api/v1/orchestration/action-plans`. |
| `POST` | `/api/app/orchestration/action-verifications` | `src/app/api/app/orchestration/action-verifications/route.ts` | `proxyAppMutation`; calls `POST /api/v1/orchestration/action-verifications`. |
| `POST` | `/api/app/providers/capabilities` | `src/app/api/app/providers/capabilities/route.ts` | `proxyAppMutation`; calls `POST /api/v1/providers/capabilities`. |
| `GET` | `/api/app/sdk-bundle` | `src/app/api/app/sdk-bundle/route.ts` | Local SDK bundle response. |
| `POST` | `/api/contact` | `src/app/api/contact/route.ts` | Local contact intake; optional webhook forwarding. |
| `GET` | `/api/sdk-bundles/[slug]` | `src/app/api/sdk-bundles/[slug]/route.ts` | Local generated SDK archive download. |

## FastAPI Endpoints

All FastAPI routers except `health.py` are mounted under `settings.api_v1_prefix`, currently `/api/v1`.

### Health

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `GET` | `/health` | None | `health_check` |

### Foundation

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `POST` | `/api/v1/foundation/bootstrap` | Setup access | `bootstrap_foundation`; `services.projects.bootstrap_project_stack`; audit event |

### Auth

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/sessions` | Setup access | `create_auth_session`; `services.auth.create_session`; audit event |
| `POST` | `/api/v1/auth/api-keys` | Session + `admin:keys` | `create_project_api_key`; `services.auth.issue_api_key`; audit event |

### Portal Auth

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `POST` | `/api/v1/portal-auth/login` | Demo-mode login payload | `portal_login`; `services.demo.authenticate_demo_account`; `services.auth.create_session` |
| `GET` | `/api/v1/portal-auth/me` | Session + `portal:read` | `portal_me`; `services.portal.build_portal_context_payload` |
| `POST` | `/api/v1/portal-auth/logout` | Session | `portal_logout`; audit event |

### Telemetry

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `POST` | `/api/v1/telemetry/web` | Publishable API key + `ingest:web` | `ingest_web_telemetry`; `services.telemetry.ingest_events` |
| `POST` | `/api/v1/telemetry/server` | Secret API key + `ingest:server` | `ingest_server_telemetry`; `services.telemetry.ingest_events`; audit event |
| `POST` | `/api/v1/telemetry/custom` | Secret API key + `ingest:server` | `ingest_custom_telemetry`; `services.telemetry.ingest_events`; audit event |
| `POST` | `/api/v1/telemetry/otlp/traces` | Secret API key + `ingest:server` | `ingest_otlp_traces`; maps OTLP JSON spans into telemetry events; audit event |

### Dashboard

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `GET` | `/api/v1/dashboard/overview` | Secret API key scoped to project | `get_dashboard_overview`; `services.analytics.build_dashboard_overview` |
| `GET` | `/api/v1/dashboard/events` | Secret API key scoped to project | `list_dashboard_events`; `services.telemetry.fetch_project_events` |

### Billing

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `POST` | `/api/v1/billing/cost-records` | Session + context access | `create_cost_record_endpoint`; `services.billing.create_cost_record`; audit event |
| `POST` | `/api/v1/billing/savings-baselines` | Session + context access | `create_savings_baseline_endpoint`; `services.savings.create_baseline_model`; audit event |
| `POST` | `/api/v1/billing/savings-records` | Session + context access | `create_savings_record_endpoint`; `services.savings.create_savings_record`; audit event |
| `POST` | `/api/v1/billing/invoices` | Session + context access | `create_invoice_endpoint`; `services.billing.create_invoice`; audit event |
| `GET` | `/api/v1/billing/overview` | Secret API key scoped to project | `get_billing_overview`; `services.billing.build_billing_overview` |
| `GET` | `/api/v1/billing/invoices` | Secret API key scoped to project | `get_billing_invoices`; `services.billing.list_invoices` |
| `GET` | `/api/v1/billing/internal-report` | Secret API key scoped to project | `get_internal_billing_report`; `services.billing.build_internal_billing_report` |

### Runtime Graph

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `POST` | `/api/v1/runtime-graph/nodes` | Session + context access | `create_runtime_graph_node_endpoint`; `services.runtime_graph.create_runtime_graph_node`; audit event |
| `POST` | `/api/v1/runtime-graph/edges` | Session + context access | `create_runtime_graph_edge_endpoint`; `services.runtime_graph.create_runtime_graph_edge`; audit event |
| `GET` | `/api/v1/runtime-graph` | Secret API key scoped to project | `get_runtime_graph`; `services.runtime_graph.get_runtime_graph_snapshot` |

### Providers

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `POST` | `/api/v1/providers/capabilities` | Session + context access | `create_provider_capability_endpoint`; `services.providers.register_provider_capability`; audit event |
| `GET` | `/api/v1/providers/capabilities` | Secret API key scoped to project | `get_provider_capabilities`; `services.providers.list_provider_capabilities` |

### MCP

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `POST` | `/api/v1/mcp/servers` | Session + context access | `create_mcp_server_endpoint`; `services.mcp.register_mcp_server`; audit event |
| `GET` | `/api/v1/mcp/servers` | Secret API key scoped to project | `get_mcp_servers`; `services.mcp.list_mcp_servers` |

### Orchestration

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `POST` | `/api/v1/orchestration/action-plans` | Session + context access | `create_action_plan_endpoint`; `services.orchestration.create_action_plan`; audit event |
| `POST` | `/api/v1/orchestration/action-executions` | Session + context access | `create_action_execution_endpoint`; `services.orchestration.create_action_execution`; audit event |
| `POST` | `/api/v1/orchestration/action-verifications` | Session + context access | `create_action_verification_endpoint`; `services.orchestration.create_action_verification`; audit event |
| `GET` | `/api/v1/orchestration/action-plans` | Secret API key scoped to project | `get_action_plans`; `services.orchestration.list_action_plans` |
| `GET` | `/api/v1/orchestration/overview` | Secret API key scoped to project | `get_orchestration_overview`; `services.orchestration.build_orchestration_overview` |

### Portal Page Documents

The router has a `portal:read` dependency for every route. Communication writes add `portal:write`; audit export adds `audit:export`.

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `GET` | `/api/v1/portal/context` | Session + `portal:read` | `get_portal_context`; `services.portal.build_portal_context_payload` |
| `GET` | `/api/v1/portal/features` | Session + `portal:read` | `get_portal_features`; `services.portal.feature_map.build_portal_feature_map` |
| `GET` | `/api/v1/portal/overview` | Session + `portal:read` | `get_portal_overview`; `services.portal.build_portal_page` |
| `GET` | `/api/v1/portal/operations` | Session + `portal:read` | `get_operations_page`; `services.portal.build_portal_page` |
| `GET` | `/api/v1/portal/cloud-autopilot` | Session + `portal:read` | `get_cloud_autopilot_page`; `services.portal.build_portal_page` |
| `GET` | `/api/v1/portal/ai-intelligence` | Session + `portal:read` | `get_ai_intelligence_page`; `services.portal.build_portal_page` |
| `GET` | `/api/v1/portal/finance` | Session + `portal:read` | `get_finance_page`; `services.portal.build_portal_page` |
| `GET` | `/api/v1/portal/orchestration` | Session + `portal:read` | `get_orchestration_page`; `services.portal.build_portal_page` |
| `GET` | `/api/v1/portal/security` | Session + `portal:read` | `get_security_page`; `services.portal.build_portal_page` |
| `GET` | `/api/v1/portal/audit` | Session + `portal:read` | `get_audit_page`; `services.portal.build_portal_page` |
| `GET` | `/api/v1/portal/audit/export` | Session + `portal:read` + `audit:export` | `export_audit_page`; CSV export from portal audit page |
| `GET` | `/api/v1/portal/integrations` | Session + `portal:read` | `get_integrations_page`; `services.portal.build_portal_page` |
| `GET` | `/api/v1/portal/database` | Session + `portal:read` | `get_database_page`; `services.portal.build_portal_page` |
| `GET` | `/api/v1/portal/communication` | Session + `portal:read` | `get_communication_page`; `services.portal.build_portal_page` |
| `POST` | `/api/v1/portal/communication/threads` | Session + `portal:write` + context access | `create_communication_thread_endpoint`; `services.communication.create_thread`; audit event |
| `POST` | `/api/v1/portal/communication/threads/{thread_id}/messages` | Session + `portal:write` + context access | `create_communication_message_endpoint`; `services.communication.post_message`; audit event |

### Portal Data Surfaces

The router has a `portal:read` dependency for every route.

| Method | Path | Auth | Handler / service |
| --- | --- | --- | --- |
| `GET` | `/api/v1/portal-data/overview` | Session + `portal:read` | `get_overview_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/operations` | Session + `portal:read` | `get_operations_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/cloud-autopilot` | Session + `portal:read` | `get_cloud_autopilot_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/ai-intelligence` | Session + `portal:read` | `get_ai_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/finance` | Session + `portal:read` | `get_finance_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/orchestration` | Session + `portal:read` | `get_orchestration_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/database` | Session + `portal:read` | `get_database_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/security` | Session + `portal:read` | `get_security_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/audit` | Session + `portal:read` | `get_audit_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/integrations` | Session + `portal:read` | `get_integrations_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/communication` | Session + `portal:read` | `get_communication_surface`; `services.portal.surfaces.build_dashboard_surface` |
| `GET` | `/api/v1/portal-data/stream` | Session + `portal:read` | `stream_portal_events`; `services.portal.surfaces.build_live_envelope`; SSE |

### Observe

All observe endpoints require a valid backend session. Read payloads are assembled mostly in `services/observability/console_service.py`; dashboard mutations use `services/observability/service.py`.

| Method | Path | Handler / service |
| --- | --- | --- |
| `GET` | `/api/v1/observe/home` | `get_home`; `build_home_payload` |
| `GET` | `/api/v1/observe/problems` | `get_problems`; `build_problems_payload` |
| `GET` | `/api/v1/observe/problems/{problem_id}` | `get_problem_detail`; `build_problem_detail_payload` |
| `GET` | `/api/v1/observe/services` | `get_services`; `build_services_payload` |
| `GET` | `/api/v1/observe/services/{service_id}` | `get_service_detail`; `build_service_detail_payload` |
| `GET` | `/api/v1/observe/traces` | `get_traces`; `build_traces_payload` |
| `GET` | `/api/v1/observe/traces/{trace_id}` | `get_trace_detail`; `build_trace_detail_payload` |
| `GET` | `/api/v1/observe/topology` | `get_topology`; `build_topology_payload` |
| `GET` | `/api/v1/observe/processes` | `get_processes`; `build_processes_payload` |
| `GET` | `/api/v1/observe/infra` | `get_infra`; `build_infra_payload` |
| `GET` | `/api/v1/observe/infra/kubernetes` | `get_infra_kubernetes`; `build_infra_kubernetes_payload` |
| `GET` | `/api/v1/observe/infra/cloud` | `get_infra_cloud`; `build_infra_cloud_payload` |
| `GET` | `/api/v1/observe/logs` | `get_logs`; `build_logs_payload` |
| `GET` | `/api/v1/observe/map` | `get_map`; `build_map_payload` |
| `GET` | `/api/v1/observe/dashboards` | `get_dashboards`; `build_dashboards_payload` |
| `GET` | `/api/v1/observe/dashboards/{dashboard_id}` | `get_dashboard_detail`; `build_dashboard_detail_payload` |
| `GET` | `/api/v1/observe/notebooks` | `get_notebooks`; `build_notebooks_payload` |
| `GET` | `/api/v1/observe/notebooks/{notebook_id}` | `get_notebook_detail`; `build_notebook_detail_payload` |
| `POST` | `/api/v1/observe/dashboards` | `post_dashboard`; `create_dashboard`; then `build_dashboard_detail_payload` |
| `PATCH` | `/api/v1/observe/dashboards/{dashboard_id}` | `patch_dashboard`; `update_dashboard`; then `build_dashboard_detail_payload` |
| `POST` | `/api/v1/observe/dashboards/{dashboard_id}/clone` | `post_dashboard_clone`; `clone_dashboard`; then `build_dashboard_detail_payload` |
| `POST` | `/api/v1/observe/dashboards/{dashboard_id}/widgets` | `post_dashboard_widget`; `create_dashboard_widget`; then `build_dashboard_detail_payload` |
| `PATCH` | `/api/v1/observe/dashboards/{dashboard_id}/widgets/{widget_id}` | `patch_dashboard_widget`; `update_dashboard_widget`; then `build_dashboard_detail_payload` |
| `DELETE` | `/api/v1/observe/dashboards/{dashboard_id}/widgets/{widget_id}` | `remove_dashboard_widget`; `delete_dashboard_widget`; then `build_dashboard_detail_payload` |
| `POST` | `/api/v1/observe/dashboards/{dashboard_id}/pin` | `post_pin_widget`; `pin_widget_to_dashboard`; then `build_dashboard_detail_payload` |

## SDK And Direct Backend Paths

| Caller | Source | Direct backend paths |
| --- | --- | --- |
| Web SDK | `packages/sdk-web/src/index.ts` | `POST /api/v1/telemetry/web` with publishable `X-Aegis-Key` |
| Node SDK | `packages/sdk-node/src/index.ts` | `POST /api/v1/telemetry/server` with secret `X-Aegis-Key` |
| Python SDK | `packages/sdk-python/src/aegiscloud_sdk/client.py` | `POST /api/v1/telemetry/server`; `POST /api/v1/telemetry/custom` |
| AI SDK | `packages/sdk-ai-core/src/index.ts` | Emits `ai.model.invocation` into any `TelemetrySink`, normally Node/Web SDK |
| Recommendation SDK | `packages/sdk-recsys/src/index.ts` | Emits `recsys.*` events into any `TelemetrySink`, normally Node/Web SDK |
| Billing metering SDK | `packages/sdk-billing-metering/src/index.ts` | Emits `billing.*` events into any `TelemetrySink`, normally Node/Web SDK |
| Synthetic load generator | `demo/synthetic-load/load-generator/generator.py` | Calls login, API-key issue, telemetry, billing, communication, and orchestration endpoints directly |

## Data Model Hub

`apps/api/app/db/base.py` imports every SQLAlchemy model so migrations and `Base.metadata.create_all(...)` see the whole schema.

| Domain | Tables |
| --- | --- |
| Tenancy/project | `tenants`, `workspaces`, `projects`, `project_environments` |
| Auth | `identity_users`, `permission_definitions`, `auth_roles`, `workspace_memberships`, `auth_sessions`, `api_keys` |
| Telemetry/audit | `telemetry_events`, `audit_events` |
| Billing/savings | `cost_records`, `invoices`, `invoice_line_items`, `savings_baseline_models`, `savings_records` |
| Runtime/orchestration | `runtime_graph_nodes`, `runtime_graph_edges`, `action_plans`, `action_executions`, `action_verifications` |
| Providers/MCP | `provider_domain_capabilities`, `mcp_server_registrations` |
| Portal communication | `communication_threads`, `communication_messages` |
| Observe console | `observe_dashboards`, `observe_dashboard_widgets`, `observe_notebooks`, `observe_graph_snapshots`, `observe_graph_nodes`, `observe_graph_edges`, `observe_region_stats`, `observe_process_links` |

## File-By-File Reading Order

Use this order when walking the codebase manually.

1. `AGENTS.md`, `.repo-intel/map.md`, `.repo-intel/index.json`
2. `package.json`, `next.config.ts`, `pnpm-workspace.yaml`, `pyproject.toml`
3. `src/app/layout.tsx`, public `src/app/**/page.tsx`, `src/components/layout/*`
4. `src/app/app/layout.tsx`, `src/app/app/page.tsx`, `src/app/app/[...slug]/page.tsx`
5. `src/lib/app-navigation.ts`, `src/components/app/observe-route-content.tsx`, `src/lib/backend-api.ts`
6. `src/lib/app-session.ts`, `src/lib/route-security.ts`, `src/lib/app-mutation-route.ts`, `src/lib/browser-csrf.ts`
7. `src/app/api/**/route.ts`
8. `apps/api/app/main.py`, `apps/api/app/core/config.py`, `apps/api/app/core/security.py`
9. `apps/api/app/api/dependencies.py`, `apps/api/app/api/schemas.py`, `apps/api/app/api/observe_schemas.py`
10. `apps/api/app/api/routers/*.py`
11. `services/*/service.py`, `services/*/models.py`, `services/portal/surfaces.py`, `services/observability/console_service.py`
12. `apps/api/app/db/base.py`, `apps/api/app/db/session.py`, `apps/api/alembic/versions/*.py`
13. `packages/*/src`, starting with SDKs that call telemetry directly
14. `apps/worker/src/index.ts`, `apps/agent-runtime/src/index.ts`
15. `apps/api/tests/*`, `tests/*`, package-level tests

## Maintenance Notes

- Add new browser pages under `src/app/**/page.tsx` and update the page-route table.
- Add new Next API handlers under `src/app/api/**/route.ts` and record whether they are local-only or proxy to FastAPI.
- Add new FastAPI routes in `apps/api/app/api/routers/*` and make sure `apps/api/app/main.py` mounts the router.
- Keep `src/lib/backend-api.ts` as the frontend-to-backend routing hub for portal calls.
- After endpoint or docs edits in this repo, refresh repo-intel only for touched files with `python .agents/skills/repo-intel/scripts/refresh_repo_intel.py`.
