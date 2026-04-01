# API Docs

For the newer backend walkthrough and grouped endpoint inventory, see [../backend/README.md](../backend/README.md) and [../backend/api-surface.md](../backend/api-surface.md).

## Run locally

```bash
python -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port 8100
```

OpenAPI and Swagger UI are exposed at:
- `/openapi.json`
- `/docs`

In production, docs are disabled by default and only the versioned API surface remains public.

Reusable live smoke:

```bash
python apps/api/scripts/smoke_orchestration_foundation.py
```

Portal synthetic-load verification:

```bash
python apps/api/scripts/verify_portal_synthetic_load.py
```

## Current endpoint groups

- `GET /health`
- `POST /api/v1/foundation/bootstrap`
- `POST /api/v1/auth/sessions`
- `POST /api/v1/auth/api-keys`
- `POST /api/v1/telemetry/web`
- `POST /api/v1/telemetry/server`
- `POST /api/v1/telemetry/custom`
- `GET /api/v1/dashboard/overview`
- `GET /api/v1/dashboard/events`
- `POST /api/v1/billing/cost-records`
- `POST /api/v1/billing/savings-baselines`
- `POST /api/v1/billing/savings-records`
- `POST /api/v1/billing/invoices`
- `GET /api/v1/billing/overview`
- `GET /api/v1/billing/invoices`
- `GET /api/v1/billing/internal-report`
- `POST /api/v1/runtime-graph/nodes`
- `POST /api/v1/runtime-graph/edges`
- `GET /api/v1/runtime-graph`
- `POST /api/v1/providers/capabilities`
- `GET /api/v1/providers/capabilities`
- `POST /api/v1/mcp/servers`
- `GET /api/v1/mcp/servers`
- `POST /api/v1/orchestration/action-plans`
- `POST /api/v1/orchestration/action-executions`
- `POST /api/v1/orchestration/action-verifications`
- `GET /api/v1/orchestration/action-plans`
- `GET /api/v1/orchestration/overview`
- `POST /api/v1/portal-auth/login`
- `GET /api/v1/portal-auth/me`
- `POST /api/v1/portal-auth/logout`
- `GET /api/v1/portal/context`
- `GET /api/v1/portal/overview`
- `GET /api/v1/portal/operations`
- `GET /api/v1/portal/cloud-autopilot`
- `GET /api/v1/portal/ai-intelligence`
- `GET /api/v1/portal/finance`
- `GET /api/v1/portal/orchestration`
- `GET /api/v1/portal/security`
- `GET /api/v1/portal/audit`
- `GET /api/v1/portal/audit/export`
- `GET /api/v1/portal/integrations`
- `GET /api/v1/portal/communication`
- `POST /api/v1/portal/communication/threads`
- `POST /api/v1/portal/communication/threads/{thread_id}/messages`
- `GET /api/v1/portal-data/overview`
- `GET /api/v1/portal-data/operations`
- `GET /api/v1/portal-data/cloud-autopilot`
- `GET /api/v1/portal-data/ai-intelligence`
- `GET /api/v1/portal-data/finance`
- `GET /api/v1/portal-data/orchestration`
- `GET /api/v1/portal-data/security`
- `GET /api/v1/portal-data/audit`
- `GET /api/v1/portal-data/integrations`
- `GET /api/v1/portal-data/communication`
- `GET /api/v1/portal-data/stream`
- `GET /api/v1/observe/home`
- `GET /api/v1/observe/problems`
- `GET /api/v1/observe/problems/{problem_id}`
- `GET /api/v1/observe/services`
- `GET /api/v1/observe/services/{service_id}`
- `GET /api/v1/observe/traces`
- `GET /api/v1/observe/traces/{trace_id}`
- `GET /api/v1/observe/topology`
- `GET /api/v1/observe/processes`
- `GET /api/v1/observe/infra`
- `GET /api/v1/observe/infra/kubernetes`
- `GET /api/v1/observe/infra/cloud`
- `GET /api/v1/observe/logs`
- `GET /api/v1/observe/map`
- `GET /api/v1/observe/dashboards`
- `GET /api/v1/observe/dashboards/{dashboard_id}`
- `POST /api/v1/observe/dashboards`
- `PATCH /api/v1/observe/dashboards/{dashboard_id}`
- `POST /api/v1/observe/dashboards/{dashboard_id}/clone`
- `POST /api/v1/observe/dashboards/{dashboard_id}/widgets`
- `PATCH /api/v1/observe/dashboards/{dashboard_id}/widgets/{widget_id}`
- `DELETE /api/v1/observe/dashboards/{dashboard_id}/widgets/{widget_id}`
- `POST /api/v1/observe/dashboards/{dashboard_id}/pin`
- `GET /api/v1/observe/notebooks`
- `GET /api/v1/observe/notebooks/{notebook_id}`

## Auth expectations

- `POST /api/v1/foundation/bootstrap` and `POST /api/v1/auth/sessions` are setup-gated. In production they stay disabled unless setup mode is explicitly enabled with a valid setup token.
- Session-authenticated writes use `X-Session-Token`.
- Publishable-key ingest uses `X-Aegis-Key` with a publishable key.
- Secret-key reads and server-side ingest use `X-Aegis-Key` with a secret key.
- Typed portal-data reads also use `X-Session-Token` and inherit the same demo-account or future real-user session model.
- Portal write and export flows are permission-checked against role and membership state, not only UI assumptions.

## Phase 11 smoke flow

1. Bootstrap a tenant, workspace, project, and environment with `/api/v1/foundation/bootstrap`.
2. Create a session with `/api/v1/auth/sessions`.
3. Issue a secret key with `/api/v1/auth/api-keys`.
4. Register runtime graph nodes and edges.
5. Register provider capabilities and MCP servers.
6. Create an action plan, then record execution and verification.
7. Query `/api/v1/runtime-graph` and `/api/v1/orchestration/overview` to confirm persisted state.

## Phase 12 portal flow

1. Log in through `/api/v1/portal-auth/login` with a demo portal account.
2. Use the returned `X-Session-Token` on `/api/v1/portal/context` and any `/api/v1/portal/*` page endpoint.
3. Create threads or messages through the communication endpoints to exercise the authenticated write path.
4. Export audit data with `/api/v1/portal/audit/export` only when the resolved role still carries `audit:export`.
5. Run synthetic load so `/api/v1/portal/overview` and `/api/v1/portal/operations` receive changing chart series instead of only seeded data.

## Phase 13 portal-data flow

1. Log in through `/api/v1/portal-auth/login` with a demo account and capture the session token.
2. Read `/api/v1/portal-data/*` for typed overview, operations, finance, orchestration, security, integrations, and communication surfaces.
3. Subscribe the authenticated app to `/api/v1/portal-data/stream` for live refresh behavior.
4. Use `/api/v1/portal-data/integrations` together with the public `/api/sdk-bundles/*` downloads to move from evaluation to installation.

## Phase 16 observability flow

1. Log in through `/api/v1/portal-auth/login` with a demo account and capture the session token.
2. Read `/api/v1/observe/home`, `/api/v1/observe/problems`, `/api/v1/observe/services`, `/api/v1/observe/traces`, `/api/v1/observe/topology`, `/api/v1/observe/processes`, `/api/v1/observe/infra`, `/api/v1/observe/infra/kubernetes`, `/api/v1/observe/infra/cloud`, `/api/v1/observe/logs`, and `/api/v1/observe/map` for the full clone-style observability console.
3. Use `/api/v1/observe/dashboards` and `/api/v1/observe/dashboards/{dashboard_id}` for saved dashboards, widget-library discovery, and persisted layout state.
4. Create, clone, pin, and reorder dashboard widgets through the observe dashboard mutation routes.
5. Use `/api/v1/observe/notebooks` and `/api/v1/observe/notebooks/{notebook_id}` for the read-only investigation notebook surfaces linked from the console.
