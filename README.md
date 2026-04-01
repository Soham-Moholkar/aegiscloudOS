# AegisCloud OS Monorepo

AegisCloud OS is a mixed monorepo that combines a public Next.js product site, an authenticated operator portal, a FastAPI control plane, first-party SDK packages, and supporting runtime boundaries for workers and agents.

This repository is not only a website. The root Next.js app handles both the public marketing surface and the authenticated `/app/*` experience, while `apps/api` and `services/*` provide the backend control-plane logic that powers live portal data, API-key workflows, telemetry ingestion, billing, orchestration, and auditability.

## What Lives Here

- Public website: marketing, product explanation, SDK pages, pricing, security, and contact flows under `src/app/*`
- Authenticated console: `/login` plus the observability-first `/app/*` experience for home, problems, services, traces, topology, processes, infra, logs, map, dashboards, notebooks, and the preserved AegisCloud operational tools under `/app/tools/*`
- Backend API: FastAPI service under `apps/api`
- Service layer: domain-oriented Python modules under `services/*`
- SDK family: TypeScript and Python packages under `packages/*`
- Runtime boundaries: worker queue contract in `apps/worker` and agent execution contract in `apps/agent-runtime`
- Demo tooling: synthetic-load harness under `demo/synthetic-load`

## Architecture At A Glance

1. A visitor hits the root Next.js app.
2. Public routes render the marketing and documentation-friendly product story.
3. Authenticated routes under `/app/*` fetch portal context and dashboard surfaces from the FastAPI backend.
4. Browser-side mutations go through Next.js route handlers in `src/app/api/*`, which add same-origin and CSRF checks before calling the backend.
5. FastAPI routers in `apps/api/app/api/routers/*` delegate to the service layer in `services/*`.
6. SQLAlchemy models persist control-plane state, demo data, audit events, communication threads, runtime graph state, and billing records.
7. The SDK packages emit browser, server, AI, recommendation, and billing signals into `/api/v1/telemetry/*`.
8. Portal view models are composed in `services/portal/service.py` and `services/portal/surfaces.py`.

## Documentation Map

The repository now has a subsystem-oriented docs structure under [`docs/`](docs/README.md):

- [`docs/README.md`](docs/README.md): documentation hub and reading order
- [`docs/frontend/README.md`](docs/frontend/README.md): frontend architecture summary
- [`docs/frontend/pages-and-routing.md`](docs/frontend/pages-and-routing.md): detailed public, portal, and route-handler map
- [`docs/frontend/design-system.md`](docs/frontend/design-system.md): colors, typography, layout, and component styling
- [`docs/backend/README.md`](docs/backend/README.md): backend architecture, service boundaries, and security model
- [`docs/backend/api-surface.md`](docs/backend/api-surface.md): grouped endpoint inventory
- [`docs/sdk-modules/README.md`](docs/sdk-modules/README.md): package-by-package SDK documentation
- [`docs/directory-structure/README.md`](docs/directory-structure/README.md): curated full source tree and repo breakdown
- [`docs/diagrams/README.md`](docs/diagrams/README.md): Mermaid diagrams for system, routing, SDK ingestion, and live portal updates

Supporting legacy/reference docs remain available under:

- [`docs/architecture/OVERVIEW.md`](docs/architecture/OVERVIEW.md)
- [`docs/api/README.md`](docs/api/README.md)
- [`docs/sdk/OVERVIEW.md`](docs/sdk/OVERVIEW.md)
- [`docs/security/README.md`](docs/security/README.md)
- [`docs/billing/README.md`](docs/billing/README.md)
- [`docs/operations/README.md`](docs/operations/README.md)

## Monorepo Layout

- `src/`: App Router pages, route handlers, content definitions, UI primitives, layout shells, and portal-facing helper libraries
- `apps/api/`: FastAPI entrypoint, routers, schemas, DB setup, Alembic migrations, scripts, and API tests
- `apps/worker/`: queue and job execution contract for deferred processing
- `apps/agent-runtime/`: planner/executor/verifier runtime-cycle contract
- `packages/`: SDK transport packages, domain helper packages, contracts, shared types, and utilities
- `services/`: backend domain logic for auth, telemetry, billing, orchestration, portal composition, demo data, communication, and more
- `demo/`: synthetic traffic tooling for portal verification
- `tests/`: Playwright and worker-runtime tests
- `scripts/`: repo-level automation helpers

## Frontend Summary

The frontend is organized around two shells:

- Public shell: `src/app/layout.tsx` wraps pages with `RootFrame`, which adds the public `SiteHeader` and `SiteFooter`.
- Portal shell: `src/app/app/layout.tsx` enforces session presence, fetches portal context, and renders `AppSidebar`, `AppTopbar`, and the authenticated surface.

The public pages are mostly server components that compose reusable content and section components. The portal is a hybrid model: the outer route is server-rendered, but key panels such as integrations, communication, database exploration, live refresh, and chart interactions are client components.

## Backend Summary

The backend is a FastAPI control plane rooted at `apps/api/app/main.py`. It mounts routers for health, foundation bootstrapping, auth, telemetry, dashboard queries, billing, runtime graph, providers, MCP servers, orchestration, portal auth, portal page documents, and typed portal dashboard surfaces.

Important backend characteristics:

- setup-gated bootstrap and generic session issuance
- permission-aware portal reads and writes
- session-token and API-key auth paths
- CORS, trusted-host, request-size, and response-header hardening
- SQLite default for local dev, production-ready migration path through Alembic
- Redis-preferred rate limiting with an in-memory fallback

## SDK Summary

The package family is split into shared foundations and runtime-specific clients:

- Shared foundations: `contracts`, `shared-types`, `shared-utils`
- Transport clients: `sdk-web`, `sdk-node`, `sdk-python`
- Domain helpers: `sdk-ai-core`, `sdk-recsys`, `sdk-billing-metering`

The public website exposes these packages through `/sdk` and `/sdk/packages/*`, while the authenticated portal exposes operational install flows, key creation, and bundle download actions through `/app/integrations`.

## Local Development

Install workspace dependencies:

```bash
pnpm install
pip install -r requirements.lock
```

Start the Next.js app:

```bash
pnpm dev
```

Start the FastAPI backend:

```bash
python -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port 8100
```

## Important Environment Variables

- `AEGISCLOUD_BACKEND_URL`: backend base URL used by the Next.js app when proxying portal requests
- `AEGISCLOUD_ENVIRONMENT`: `development`, `test`, `staging`, or `production`
- `AEGISCLOUD_DATABASE_URL`: SQLAlchemy database URL for the control plane
- `AEGISCLOUD_REDIS_URL`: preferred Redis endpoint for rate limiting
- `AEGISCLOUD_API_SECRET`: required secret for production session and key signing
- `AEGISCLOUD_SETUP_MODE` and `AEGISCLOUD_SETUP_TOKEN`: gates foundation bootstrap and generic session issuance
- `AEGISCLOUD_DEMO_MODE`: enables seeded demo-account behavior
- `AEGISCLOUD_ALLOWED_ORIGINS` and `AEGISCLOUD_TRUSTED_HOSTS`: API boundary controls

## Verification Commands

```bash
pnpm lint
pnpm build
pnpm typecheck
pnpm sdk:typecheck
pnpm sdk:test
pnpm backend:test
pnpm test:e2e
pnpm qa:full
```

## Best Reading Order For New Contributors

1. [`docs/README.md`](docs/README.md)
2. [`docs/directory-structure/README.md`](docs/directory-structure/README.md)
3. [`docs/frontend/README.md`](docs/frontend/README.md)
4. [`docs/backend/README.md`](docs/backend/README.md)
5. [`docs/sdk-modules/README.md`](docs/sdk-modules/README.md)
6. [`docs/diagrams/README.md`](docs/diagrams/README.md)
