# API Docs

## Run locally

```bash
python -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port 8100
```

OpenAPI and Swagger UI are exposed at:
- `/openapi.json`
- `/docs`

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

## Auth expectations

- Session-authenticated writes use `X-Session-Token`.
- Publishable-key ingest uses `X-Aegis-Key` with a publishable key.
- Secret-key reads and server-side ingest use `X-Aegis-Key` with a secret key.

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
4. Export audit data with `/api/v1/portal/audit/export`.
5. Run synthetic load so `/api/v1/portal/overview` and `/api/v1/portal/operations` receive changing chart series instead of only seeded data.
