# Backend API Surface

This file inventories the FastAPI endpoints by domain rather than by raw router file alone.

## Auth Headers And Access Modes

| Mechanism | Header / medium | Used by |
| --- | --- | --- |
| Setup access | `X-Aegis-Setup-Token` | guarded foundation/bootstrap and generic session minting |
| Session auth | `X-Session-Token` | portal reads, portal writes, authenticated product surfaces |
| Publishable API key | `X-Aegis-Key` | browser-safe SDK ingest |
| Secret API key | `X-Aegis-Key` | server-side ingest and trusted API flows |

## Health

### `GET /health`

- Router: `apps/api/app/api/routers/health.py`
- Purpose: basic service health response
- Auth: none

## Foundation

### Prefix: `/api/v1/foundation`

- Router: `foundation.py`
- Primary endpoint:
  - `POST /bootstrap`
- Purpose:
  - create tenant, workspace, project, and environment foundations
  - set ownership mode, provider, region, and slugs
- Access:
  - setup-gated

## Auth

### Prefix: `/api/v1/auth`

- Router: `auth.py`
- Endpoints:
  - `POST /sessions`
  - `POST /api-keys`
- Purpose:
  - create control-plane sessions
  - issue publishable or secret keys
- Access:
  - session issuance is setup-gated
  - API-key creation is authenticated and scoped

## Telemetry

### Prefix: `/api/v1/telemetry`

- Router: `telemetry.py`
- Endpoints:
  - `POST /web`
  - `POST /server`
  - `POST /custom`
- Purpose:
  - accept browser, server, and custom event batches
- Access:
  - API key required
  - publishable key for browser-safe ingest
  - secret key for server/custom ingest

## Dashboard

### Prefix: `/api/v1/dashboard`

- Router: `dashboard.py`
- Endpoints:
  - `GET /overview`
  - `GET /events`
- Purpose:
  - return simpler dashboard metrics and raw event listings
- Access:
  - trusted / authenticated backend usage

## Billing

### Prefix: `/api/v1/billing`

- Router: `billing.py`
- Endpoints:
  - `POST /cost-records`
  - `POST /savings-baselines`
  - `POST /savings-records`
  - `POST /invoices`
  - `GET /overview`
  - `GET /invoices`
  - `GET /internal-report`
- Purpose:
  - record cost and savings data
  - build invoices
  - expose billing overview and internal reporting surfaces

## Runtime Graph

### Prefix: `/api/v1/runtime-graph`

- Router: `runtime_graph.py`
- Endpoints:
  - `POST /nodes`
  - `POST /edges`
  - `GET /`
- Purpose:
  - persist runtime topology
  - retrieve graph snapshot by project

## Provider Registry

### Prefix: `/api/v1/providers`

- Router: `providers.py`
- Endpoints:
  - `POST /capabilities`
  - `GET /capabilities`
- Purpose:
  - register provider-domain capabilities
  - list connector capability metadata

## MCP Registry

### Prefix: `/api/v1/mcp`

- Router: `mcp.py`
- Endpoints:
  - `POST /servers`
  - `GET /servers`
- Purpose:
  - register MCP servers and expose their capability metadata

## Orchestration

### Prefix: `/api/v1/orchestration`

- Router: `orchestration.py`
- Endpoints:
  - `POST /action-plans`
  - `POST /action-executions`
  - `POST /action-verifications`
  - `GET /action-plans`
  - `GET /overview`
- Purpose:
  - represent approval-aware automation state
  - store execution and verification checkpoints
  - expose orchestration summary data

## Portal Auth

### Prefix: `/api/v1/portal-auth`

- Router: `portal_auth.py`
- Endpoints:
  - `POST /login`
  - `GET /me`
  - `POST /logout`
- Purpose:
  - log demo or future real users into the portal
  - return session plus resolved context

## Portal Page Documents

### Prefix: `/api/v1/portal`

- Router: `portal.py`
- Endpoints:
  - `GET /context`
  - `GET /overview`
  - `GET /operations`
  - `GET /cloud-autopilot`
  - `GET /ai-intelligence`
  - `GET /finance`
  - `GET /orchestration`
  - `GET /security`
  - `GET /audit`
  - `GET /audit/export`
  - `GET /integrations`
  - `GET /communication`
  - `POST /communication/threads`
  - `POST /communication/threads/{thread_id}/messages`
- Purpose:
  - resolve current portal context
  - build section-specific page documents
  - support communication writes
  - export audit history
- Access:
  - read endpoints require `portal:read`
  - communication writes require `portal:write`
  - audit export requires `audit:export`

## Typed Portal Data Surfaces

### Prefix: `/api/v1/portal-data`

- Router: `portal_data.py`
- Endpoints:
  - `GET /overview`
  - `GET /operations`
  - `GET /cloud-autopilot`
  - `GET /ai-intelligence`
  - `GET /finance`
  - `GET /orchestration`
  - `GET /database`
  - `GET /security`
  - `GET /audit`
  - `GET /integrations`
  - `GET /communication`
  - `GET /stream`
- Purpose:
  - expose typed dashboard surfaces for the portal UI
  - support runtime graph, charts, tables, database explorer, packages, and communication views
  - provide SSE live updates through `/stream`

## What The Next.js App Calls Most Often

The frontend does not directly use every backend route equally.

Most important frontend-facing backend flows:

- `POST /api/v1/portal-auth/login`
- `POST /api/v1/portal-auth/logout`
- `GET /api/v1/portal/context`
- `GET /api/v1/portal-data/{section}`
- `GET /api/v1/portal-data/stream`
- `POST /api/v1/auth/api-keys`
- `POST /api/v1/portal/communication/threads`
- `POST /api/v1/portal/communication/threads/{thread_id}/messages`

## Why There Are Two Portal Layers

- `portal` is page-document oriented and includes communication writes plus audit export helpers.
- `portal-data` is dashboard-surface oriented and optimized for charts, panels, packages, scoped database viewing, and live refresh.

That split makes the frontend more flexible:

- coarse-grained page documents remain possible
- richer typed dashboard surfaces can power the authenticated app without forcing every consumer to use the same response shape
