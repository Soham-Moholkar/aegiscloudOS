# Repo Intel Map

- Generated: 2026-05-21T08:22:00+00:00
- Head commit: 713ed67acaf90e2c3ac35292ffcb4536e647bff8
- Indexed files: 351

## Purpose
- Thin repo-intel layer for a mixed monorepo with a Next.js frontend, a FastAPI control plane, backend domain services, and SDK packages.
- Use this map and `index.json` to route yourself to the right files quickly, then verify the real source before editing.

## Top-Level Structure
- `src/`: Next.js application routes, components, and frontend helpers.
- `apps/api/`: FastAPI control-plane app, routers, DB wiring, and tests.
- `services/`: backend domain services, models, and shared utilities.
- `packages/`: SDKs, contracts, and shared library modules.
- `scripts/`: local developer automation and launch scripts.
- `docs/`: human documentation and architecture guides.

## Likely Entry Points
- `AGENTS.md`: Project guidance that routes work through `.repo-intel` before broad exploration.
- `package.json`: Root workspace manifest for the monorepo scripts and frontend runtime.
- `src/app/layout.tsx`: Next.js layout for /.
- `src/app/app/layout.tsx`: Next.js layout for /app.
- `src/lib/backend-api.ts`: Frontend backend client with 31 observed API path(s).
- `apps/api/app/main.py`: FastAPI application entrypoint that installs middleware and mounts the control-plane routers.
- `services/portal/service.py`: Backend service logic for the portal domain.
- `services/telemetry/service.py`: Backend service logic for the telemetry domain.

## Major Domains / Modules
- Frontend app surface: `src/app`, `src/components`, and `src/lib`.
- Backend service domains: analytics, audit, auth, billing, communication, demo, deployments, host_ai, mcp, observability, orchestration, policies.
- Package modules: contracts, sdk-ai-core, sdk-billing-metering, sdk-node, sdk-python, sdk-recsys, sdk-web, shared-types, shared-utils.

## Key Request / Data Flows
- Browser routes and server components render from `src/app/*` and compose `src/components/*`.
- Next.js handlers in `src/app/api/*` enforce same-origin and session rules before proxying to backend helpers.
- `src/lib/backend-api.ts` centralizes many frontend-to-backend calls into `/api/v1/*` FastAPI routes.
- FastAPI routers in `apps/api/app/api/routers/*` delegate to `services/*` for persistence and domain logic.
- Database access concentrates around `apps/api/app/db/*`, `services/database.py`, and `services/*/models.py`.

## Route Surface
- Next.js pages (17): /, /about, /app, /app/[...slug], /contact, /login, /observability, /platform, /pricing, /privacy, /product, /sdk
- Next.js API handlers (31): DELETE /api/app/observe/dashboards/[dashboardId]/widgets/[widgetId], GET /api/app-auth/csrf, GET /api/app/audit/export, GET /api/app/live, GET /api/app/local-ai-monitor, GET /api/app/sdk-bundle, GET /api/sdk-bundles/[slug], PATCH /api/app/observe/dashboards/[dashboardId], PATCH /api/app/observe/dashboards/[dashboardId]/widgets/[widgetId], POST /api/app-auth/login
- FastAPI endpoints (89): DELETE /api/v1/observe/dashboards/{dashboard_id}/widgets/{widget_id}, GET /api/v1/billing/internal-report, GET /api/v1/billing/invoices, GET /api/v1/billing/overview, GET /api/v1/dashboard/events, GET /api/v1/dashboard/overview, GET /api/v1/mcp/servers, GET /api/v1/observe/dashboards, GET /api/v1/observe/dashboards/{dashboard_id}, GET /api/v1/observe/home, GET /api/v1/observe/infra, GET /api/v1/observe/infra/cloud

## Risky / Shared Areas
- `src/lib/app-session.ts` and `src/lib/route-security.ts`: request/session boundary checks.
- `src/lib/backend-api.ts`: shared client for portal and observe API paths.
- `apps/api/app/core/security.py`: backend boundary hardening and runtime validation.
- `apps/api/app/db/session.py` and `services/database.py`: persistence wiring.
- `services/auth/service.py`, `services/portal/service.py`, and `services/telemetry/service.py`: cross-cutting business logic.

## Suggested First Files To Inspect
- `AGENTS.md`: Project guidance that routes work through `.repo-intel` before broad exploration.
- `.repo-intel/map.md`: current human-readable routing overview.
- `package.json`: Root workspace manifest for the monorepo scripts and frontend runtime.
- `src/app/layout.tsx`: Next.js layout for /.
- `src/lib/backend-api.ts`: Frontend backend client with 31 observed API path(s).
- `apps/api/app/main.py`: FastAPI application entrypoint that installs middleware and mounts the control-plane routers.
- `apps/api/app/api/routers/portal.py`: FastAPI router with 16 endpoint(s); first route: GET /api/v1/portal/ai-intelligence.
- `services/portal/service.py`: Backend service logic for the portal domain.
