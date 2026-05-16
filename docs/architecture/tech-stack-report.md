# AegisCloud Tech Stack Report

This report maps the technology choices in the repository as verified from source files, package manifests, and runtime configuration. It covers the frontend, backend, SDKs, local operations, test stack, and the main integration boundaries.

## Source Files Used

- Root JavaScript and workspace config: [`package.json`](../../package.json), [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml), [`tsconfig.json`](../../tsconfig.json), [`tsconfig.base.json`](../../tsconfig.base.json), [`next.config.ts`](../../next.config.ts), [`eslint.config.mjs`](../../eslint.config.mjs), [`postcss.config.mjs`](../../postcss.config.mjs), [`vitest.config.ts`](../../vitest.config.ts), [`playwright.config.ts`](../../playwright.config.ts)
- Root Python config: [`pyproject.toml`](../../pyproject.toml), [`requirements.lock`](../../requirements.lock)
- Runtime and launch scripts: [`scripts/run-project.ps1`](../../scripts/run-project.ps1), [`scripts/run-playwright.mjs`](../../scripts/run-playwright.mjs)
- Frontend entrypoints: [`src/app/layout.tsx`](../../src/app/layout.tsx), [`src/app/app/layout.tsx`](../../src/app/app/layout.tsx), [`src/app/globals.css`](../../src/app/globals.css)
- Frontend security/client helpers: [`src/lib/backend-api.ts`](../../src/lib/backend-api.ts), [`src/lib/app-session.ts`](../../src/lib/app-session.ts), [`src/lib/route-security.ts`](../../src/lib/route-security.ts)
- Backend entrypoints: [`apps/api/app/main.py`](../../apps/api/app/main.py), [`apps/api/app/core/config.py`](../../apps/api/app/core/config.py), [`apps/api/app/core/security.py`](../../apps/api/app/core/security.py), [`apps/api/app/db/session.py`](../../apps/api/app/db/session.py), [`apps/api/app/db/base.py`](../../apps/api/app/db/base.py), [`apps/api/alembic/env.py`](../../apps/api/alembic/env.py)
- SDK/package manifests and source under [`packages/`](../../packages/)
- Worker/runtime manifests and source under [`apps/worker`](../../apps/worker/) and [`apps/agent-runtime`](../../apps/agent-runtime/)
- Repository routing summary from [Endpoint And Flow Map](endpoint-flow-map.md)

## Executive Summary

AegisCloud is a mixed TypeScript and Python monorepo. The public website and authenticated console run on Next.js 16 and React 19. The control-plane API runs on FastAPI with Pydantic v2, SQLAlchemy 2, Alembic, Redis-backed rate limiting with local fallback, and Uvicorn. First-party TypeScript SDK packages share contracts, types, and utility helpers through a pnpm workspace. A small Python SDK is packaged separately under `packages/sdk-python`.

The architecture is organized into four main layers:

1. Browser and Next.js application routes under `src/app`.
2. Next.js route handlers under `src/app/api`, used as a frontend boundary for session, CSRF, origin checks, and backend proxy calls.
3. FastAPI control-plane routes under `apps/api/app/api/routers`, mounted at `/api/v1`.
4. Domain services and SQLAlchemy models under `services`, plus reusable SDK packages under `packages`.

## Repository Shape

| Area | Primary Technology | Purpose |
| --- | --- | --- |
| `src/` | Next.js, React, TypeScript, Tailwind CSS | Marketing pages, authenticated app shell, UI components, API route handlers, and backend client helpers. |
| `apps/api/` | FastAPI, Pydantic, SQLAlchemy, Alembic | Control-plane API, route registration, runtime validation, security middleware, database sessions, and tests. |
| `services/` | Python, SQLAlchemy | Domain services for auth, billing, telemetry, portal, observability, orchestration, providers, MCP, audit, runtime graph, projects, tenants, and workspaces. |
| `packages/` | TypeScript packages, Python SDK | SDK contracts, shared types, shared utilities, web SDK, Node SDK, AI/recsys/billing SDK helpers, and Python telemetry client. |
| `apps/worker/` | TypeScript | In-memory worker queue and job processing primitives. |
| `apps/agent-runtime/` | TypeScript | Planner, executor, verifier, checkpoint, and agent runtime cycle primitives. |
| `scripts/` | PowerShell, Node.js | Local launch automation and Playwright orchestration. |
| `docs/` | Markdown and generated artifacts | Central documentation hub, architecture docs, SDK docs, operations docs, reports, prompts, and generated graphs. |

## Package Management And Workspace

The JavaScript side uses pnpm workspaces. The workspace includes every folder under `packages/*`, plus `apps/worker` and `apps/agent-runtime`. The root package is private and named `aegiscloud-os-site`.

Important root scripts:

| Script | What It Does |
| --- | --- |
| `pnpm dev` | Starts Next.js development mode with `NEXT_DIST_DIR=.next-web-dev`. |
| `pnpm build` | Builds the Next.js frontend into `.next-web`. |
| `pnpm start` | Starts the built Next.js app from `.next-web`. |
| `pnpm run:local` | Runs `scripts/run-project.ps1`, which starts both the FastAPI API and Next.js frontend. |
| `pnpm lint` | Runs ESLint across the repo. |
| `pnpm typecheck` | Type-checks the root frontend TypeScript project. |
| `pnpm sdk:build` | Builds all `@aegiscloud/*` workspace packages. |
| `pnpm sdk:typecheck` | Builds and type-checks SDK/workspace packages. |
| `pnpm sdk:test` | Runs Vitest. |
| `pnpm backend:test` | Runs Pytest for `apps/api/tests` and `packages/sdk-python/tests`. |
| `pnpm test:e2e` | Builds the frontend and runs Playwright through `scripts/run-playwright.mjs`. |
| `pnpm qa:full` | Runs lint, frontend build, typecheck, SDK checks, backend tests, and E2E tests. |

The pnpm workspace explicitly ignores built dependency scripts for `sharp` and `unrs-resolver`.

## Languages And Runtime Targets

| Language/Runtime | Where Used | Configuration |
| --- | --- | --- |
| TypeScript | Frontend, route handlers, SDKs, worker, agent runtime, tests | Root `tsconfig.json` for Next.js; `tsconfig.base.json` for packages/apps. |
| JavaScript ESM | Config and orchestration scripts | `eslint.config.mjs`, `postcss.config.mjs`, `scripts/run-playwright.mjs`. |
| Python 3.12+ | FastAPI API, domain services, Python SDK, tests, Alembic | `pyproject.toml` sets `requires-python = ">=3.12"`. |
| PowerShell | Local Windows launch automation | `scripts/run-project.ps1` starts API and web servers, writes logs and runtime manifest. |

The TypeScript package base targets ES2022 with `module` and `moduleResolution` set to `NodeNext`, strict mode enabled, declaration output enabled, source maps enabled, and `noUncheckedIndexedAccess` enabled. The root Next.js app targets ES2017, uses `moduleResolution: "bundler"`, has strict mode enabled, and maps `@/*` to `src/*`.

## Frontend Stack

The frontend uses:

- Next.js `16.1.6`
- React `19.2.3`
- React DOM `19.2.3`
- TypeScript `^5`
- Tailwind CSS `^4`
- `@tailwindcss/postcss` through `postcss.config.mjs`
- `tw-animate-css`
- shadcn-style component conventions through `components.json`
- Lucide icons through `lucide-react`

The application uses the Next.js App Router. Public pages live under `src/app`, including the landing page, product, platform, observability, pricing, SDK, security, solutions, about, contact, privacy, terms, and login surfaces. The authenticated console lives under `/app` through `src/app/app/layout.tsx`, `src/app/app/page.tsx`, and `src/app/app/[...slug]/page.tsx`.

The root layout configures site metadata and wraps the app with shared UI providers:

- `RootFrame` for the shared site frame.
- `TooltipProvider` for UI tooltips.
- `Toaster` from the Sonner integration.
- Global CSS from `src/app/globals.css`.

The authenticated app layout checks for the `aegis_portal_session` cookie through `getAppSessionToken`. If no session is present, it redirects to `/login`. When a session exists, it calls `fetchPortalContext` and renders the app sidebar, topbar, and page content.

### UI And Styling Libraries

| Library | Use In This Repo |
| --- | --- |
| `@base-ui/react` | Low-level accessible UI primitives. |
| `class-variance-authority` | Variant-driven component class composition. |
| `clsx` | Conditional class joining. |
| `tailwind-merge` | Conflict-aware Tailwind class merging. |
| `cmdk` | Command palette / command menu primitives. |
| `react-day-picker` | Calendar/date picking UI. |
| `react-hook-form` | Form state management. |
| `@hookform/resolvers` | Schema resolver integration for forms. |
| `react-resizable-panels` | Resizable panel layouts in console-style UI. |
| `recharts` | Chart rendering. |
| `framer-motion` | Animation primitives. |
| `sonner` | Toast notifications. |
| `lucide-react` | Icon system. |
| `jszip` | Client-side ZIP bundle generation/handling. |
| `zod` | Runtime schema validation, also shared with SDK contracts. |

### Design System Configuration

`components.json` configures a TypeScript and React Server Components compatible component setup with:

- `style: "base-nova"`
- `rsc: true`
- `tsx: true`
- Tailwind CSS entrypoint at `src/app/globals.css`
- neutral base color
- CSS variable usage
- icon library set to `lucide`
- path aliases for components, utilities, hooks, lib, and UI modules

The global stylesheet uses Tailwind v4's CSS-first flow with `@import "tailwindcss"` and `@theme inline`. It defines dark, operator-console-oriented tokens for background, foreground, surface, border, chart colors, fonts, shadows, and radius.

## Frontend API Boundary

Next.js route handlers under `src/app/api` act as a frontend-controlled API layer. Their responsibilities include:

- issuing and checking CSRF tokens for authenticated app mutations;
- validating same-origin requests with `Origin` or `Referer`;
- reading and clearing the session cookie;
- forwarding selected app requests to the FastAPI control plane through `src/lib/backend-api.ts`;
- exposing SDK bundle and contact-related routes.

Important frontend security helpers:

| File | Role |
| --- | --- |
| `src/lib/app-session.ts` | Reads the `aegis_portal_session` cookie from Next.js server-side cookies. |
| `src/lib/route-security.ts` | Validates request origin, checks CSRF cookie/header pairs, issues CSRF cookies, and clears the app session cookie. |
| `src/lib/security-constants.ts` | Central constants for CSRF and session-related names. |
| `src/lib/backend-api.ts` | Central backend client used by app route handlers and app server components. |

The endpoint map documents the larger request graph in [Endpoint And Flow Map](endpoint-flow-map.md).

## Backend Stack

The backend control plane uses:

- FastAPI `>=0.104,<1`
- Uvicorn `>=0.24,<1`
- Pydantic `>=2.5,<3`
- Pydantic Settings `>=2.1,<3`
- SQLAlchemy `>=2.0,<3`
- Alembic `>=1.12,<2`
- Redis `>=5.2,<6`
- Email validation through `email-validator`

The FastAPI app is created in `apps/api/app/main.py`. It loads settings, validates runtime safety, creates the `FastAPI` instance, installs correlation and security middleware, optionally initializes database tables, and mounts router modules.

Mounted backend router groups include:

- health
- foundation
- auth
- telemetry
- dashboard
- billing
- runtime graph
- providers
- MCP
- orchestration
- portal auth
- portal
- portal data
- observe

The API prefix is configured through `AEGISCLOUD_API_V1_PREFIX` and defaults to `/api/v1`.

## Backend Configuration

Settings are managed through `pydantic-settings` in `apps/api/app/core/config.py`. All environment variables use the `AEGISCLOUD_` prefix.

Important settings:

| Setting | Default | Role |
| --- | --- | --- |
| `AEGISCLOUD_ENVIRONMENT` | `development` | Controls docs, auto table creation, demo mode, and production validation. |
| `AEGISCLOUD_DATABASE_URL` | `sqlite:///./tmp/aegiscloud-controlplane.db` | SQLAlchemy database URL. |
| `AEGISCLOUD_REDIS_URL` | `redis://localhost:6379/0` | Redis URL for rate limiting. |
| `AEGISCLOUD_API_SECRET` | development secret | Backend API/session secret. Must be changed in production. |
| `AEGISCLOUD_SESSION_TTL_MINUTES` | `480` | Session lifetime. |
| `AEGISCLOUD_PUBLISHABLE_RATE_LIMIT_PER_MINUTE` | `120` | Rate limit for publishable clients. |
| `AEGISCLOUD_SECRET_RATE_LIMIT_PER_MINUTE` | `240` | Rate limit for secret clients. |
| `AEGISCLOUD_DOCS_ENABLED` | environment-dependent | Enables `/docs` and `/openapi.json`. Disabled by default in production. |
| `AEGISCLOUD_AUTO_CREATE_TABLES` | environment-dependent | Auto-creates tables in development/test; must be disabled in production. |
| `AEGISCLOUD_DEMO_MODE` | environment-dependent | Enables demo behavior in development/test. |
| `AEGISCLOUD_SETUP_MODE` | `false` | Enables setup-token guarded bootstrap behavior. |
| `AEGISCLOUD_ALLOWED_ORIGINS` | local hosts plus example domain | Controls CORS origins. |
| `AEGISCLOUD_TRUSTED_HOSTS` | local/test/docker host names | Controls `TrustedHostMiddleware`. |
| `AEGISCLOUD_MAX_REQUEST_BODY_BYTES` | `1048576` | Rejects oversized request bodies. |
| `AEGISCLOUD_SQL_ECHO` | `false` | Enables SQL echo logging. |

Runtime validation blocks production startup if:

- the default development API secret is still configured;
- automatic table creation is enabled;
- API docs are enabled;
- setup mode is enabled without a setup token.

## Backend Security And Request Hardening

Backend hardening is installed in `apps/api/app/core/security.py`:

- `TrustedHostMiddleware` restricts accepted host headers.
- `CORSMiddleware` restricts browser origins, methods, and headers.
- requests larger than `max_request_body_bytes` return HTTP 413.
- response headers include `Permissions-Policy`, `Referrer-Policy`, `X-Content-Type-Options`, and `X-Frame-Options`.
- production responses include HSTS.

Correlation middleware in `apps/api/app/core/correlation.py` ensures every request receives an `X-Correlation-ID` response header. If the incoming request does not include one, the API generates a `corr_` UUID-based value.

## Data And Persistence

The persistence stack is SQLAlchemy 2 with Alembic migrations. The default development database is SQLite at `tmp/aegiscloud-controlplane.db`. The use of SQLAlchemy URLs means the same session code can point at a production database by changing `AEGISCLOUD_DATABASE_URL`.

Database setup:

- `apps/api/app/db/session.py` builds cached SQLAlchemy engines and session factories.
- SQLite engines are configured with foreign keys enabled, WAL journal mode, and a busy timeout.
- `initialize_database()` calls `Base.metadata.create_all()` for development/test auto-create mode.
- `ensure_sqlite_schema_compatibility()` patches older local SQLite `auth_sessions` tables if additive columns are missing.
- `apps/api/app/db/base.py` imports all SQLAlchemy models so metadata contains the full schema.
- Alembic reads `Base.metadata` from `apps/api/app/db/base.py` and uses the configured SQLAlchemy URL.

Domain model groups currently imported into metadata include:

- audit events
- API keys, auth sessions, users, roles, permissions, memberships
- cost records, invoices, invoice line items
- communication threads and messages
- MCP server registrations
- observe dashboards, widgets, graph nodes/edges/snapshots, notebooks, process links, region stats
- orchestration plans, executions, and verifications
- projects and project environments
- provider capabilities
- runtime graph nodes and edges
- savings baselines and records
- telemetry events
- tenants and workspaces

## Redis And Rate Limiting

Rate limiting lives in `services/telemetry/rate_limit.py`. The implementation is Redis-first:

- `RedisRateLimiter` uses Redis counters with per-window keys.
- if Redis calls fail, it falls back to `InMemoryRateLimiter`;
- if a Redis client cannot be created, `get_rate_limiter()` falls back to in-memory rate limiting;
- the in-memory limiter tracks event timestamps per key with a lock.

This means local development can work without Redis, but production should provide Redis to avoid per-process rate-limit state.

## Domain Services

Backend domain logic is separated under `services/`. The main service areas are:

| Service Area | Purpose |
| --- | --- |
| `analytics` | Dashboard and event aggregation support. |
| `audit` | Audit event persistence. |
| `auth` | API key, session, identity, role, permission, and membership logic. |
| `billing` | Cost records, invoices, invoice line items, billing overview, and internal reporting. |
| `communication` | Portal communication threads and messages. |
| `demo` | Demo seeding and demo-mode data helpers. |
| `mcp` | MCP server registration logic. |
| `observability` | Observe console data, dashboards, topology, logs, traces, problems, notebooks, and graph-map support. |
| `orchestration` | Action plans, executions, verifications, and approval-aware workflows. |
| `portal` | Authenticated portal surfaces, feature map, context, and data documents. |
| `providers` | Provider domain capabilities and integration boundaries. |
| `projects` | Project and environment records. |
| `runtime_graph` | Runtime graph node and edge operations. |
| `savings` | Savings baselines and savings record calculations. |
| `telemetry` | Telemetry event ingestion and related queries. |
| `tenants` | Tenant records. |
| `workspaces` | Workspace records. |

## TypeScript SDK And Package Stack

The TypeScript SDKs are ESM packages with `main`, `types`, and `exports` pointing to `dist/index.js` and `dist/index.d.ts`. Each package uses `tsc -p tsconfig.json` for build and `tsc --noEmit` for type-checking. Testable SDK packages use Vitest.

| Package | Main Role | Key Dependencies |
| --- | --- | --- |
| `@aegiscloud/shared-types` | Shared TypeScript interfaces and union types for ownership mode, API key kind, telemetry source, retry policy, request context, telemetry payloads, billing, AI, recsys, web telemetry, graph links, and dashboard metrics. | None. |
| `@aegiscloud/contracts` | Zod runtime schemas and inferred types for telemetry events, metric input, billing events, AI model invocation events, recsys events, web performance events, incidents, forecasts, and action plans. | `@aegiscloud/shared-types`, `zod`. |
| `@aegiscloud/shared-utils` | Shared client utilities: retry handling, correlation IDs, timestamp normalization, API URL building, context/property merging, byte-length estimation, HTTP JSON posting, timeout errors, and HTTP errors. | `@aegiscloud/shared-types`. |
| `@aegiscloud/sdk-web` | Browser telemetry client with queueing, batching, optional localStorage persistence, page lifecycle flush, online flush, DNT respect, web route performance, browser error, session summary, funnel, and page view tracking. | contracts, shared-types, shared-utils. |
| `@aegiscloud/sdk-node` | Server telemetry client with AsyncLocalStorage request context, batching, retry, max batch bytes, metric recording, API latency, usage, service health, deployment annotation, and incident marker helpers. | contracts, shared-types, shared-utils. |
| `@aegiscloud/sdk-ai-core` | AI model telemetry helper that prepares `ai.model.invocation` events from validated AI core input. | contracts, shared-types. |
| `@aegiscloud/sdk-recsys` | Recommendation-system telemetry helper for impressions, clicks, conversions, freshness, and experiment outcome events. | contracts, shared-types. |
| `@aegiscloud/sdk-billing-metering` | Billing telemetry helper for usage, meter records, budget alerts, and forecast markers. | contracts, shared-types. |

The SDKs share a common pattern: validate with Zod contracts, normalize context and timestamps, prepare a named telemetry event, then send through either the web/node client or any object implementing the `TelemetrySink` interface.

## Python SDK Stack

The Python SDK lives in `packages/sdk-python` and is named `aegiscloud-sdk`. It requires Python 3.12 or newer and uses setuptools as the build backend.

The SDK has no third-party runtime dependencies declared in its package config. It uses the Python standard library for HTTP transport through `urllib.request`. The public client supports:

- single event submission;
- batch event submission;
- custom or server telemetry source selection;
- metric submission;
- metric batch submission;
- retryable HTTP status handling for 408, 425, 429, 500, 502, 503, and 504;
- exponential retry delay with jitter;
- typed dataclasses for event, metric, and ingest response payloads.

## Worker And Agent Runtime Apps

Two TypeScript workspace apps provide runtime primitives:

| App | Package Name | Role |
| --- | --- | --- |
| `apps/worker` | `@aegiscloud/worker` | In-memory worker queue, job envelopes, worker result types, default handlers, single-job execution, and queue draining. Job kinds include telemetry flush, billing rollup, notification fanout, action dispatch, and action retry. |
| `apps/agent-runtime` | `@aegiscloud/agent-runtime` | Agent runtime state machine primitives for planning, approval staging, execution, verification, checkpoint creation, and cycle orchestration. |

Both are private ESM TypeScript packages built with `tsc`.

## Testing And Quality Stack

| Tool | Config | Purpose |
| --- | --- | --- |
| ESLint 9 | `eslint.config.mjs` | Next.js Core Web Vitals and TypeScript linting. Ignores Next/build/temp outputs. |
| TypeScript | `tsconfig.json`, `tsconfig.base.json` | Strict frontend and package type checking. |
| Vitest | `vitest.config.ts` | Node-environment tests for SDKs and runtime primitives. Aliases package imports to source files. |
| Pytest | `pyproject.toml` | Backend API tests and Python SDK tests. |
| Ruff | `pyproject.toml` | Python linting for E/F/I/B/UP/N rules targeting Python 3.12. |
| MyPy | `pyproject.toml` | Python type checking with untyped function body checks and redundant/unused warning rules. |
| Playwright | `playwright.config.ts`, `scripts/run-playwright.mjs` | End-to-end browser tests against local FastAPI and built Next.js servers. |
| axe-core Playwright | root dependency | Accessibility checks from Playwright tests where used. |

Playwright uses port `8110` for the API and `3210` for the web app. The test API uses a SQLite database at `tmp/playwright-api.db`, enables auto table creation, sets test environment values, and waits for `/health`. The web server points `AEGISCLOUD_BACKEND_URL` at the test API.

## Local Development Runtime

The main local launcher is `scripts/run-project.ps1`, called by `pnpm run:local`. It:

- finds free API and web ports;
- creates `logs/servers` and `.runtime`;
- starts Uvicorn with `app.main:app`, `--app-dir apps/api`, reload enabled, and reload dirs for `apps/api` and `services`;
- sets development API env vars including docs, demo seeding, and auto table creation;
- starts Next.js dev mode with a per-port `NEXT_DIST_DIR`;
- sets `AEGISCLOUD_BACKEND_URL` for the frontend;
- waits for API `/health` and web `/login`;
- writes `.runtime/current-runtime.json` with URLs, ports, PIDs, logs, and demo accounts.

The default development backend URL is local loopback, while the app can select free ports around the preferred values.

## Security Headers And Browser Hardening

Both Next.js and FastAPI apply security headers.

Next.js headers from `next.config.ts` include:

- `Content-Security-Policy`
- `Permissions-Policy`
- `Referrer-Policy`
- `X-Content-Type-Options`
- `X-Frame-Options`
- production-only HSTS

The CSP allows self-origin defaults, HTTPS connections, local development HTTP/WebSocket connections, self/data fonts, self/data/blob/HTTPS images, no object sources, self forms, and no frame ancestors. It currently allows inline/eval scripts and inline styles, which is common for some framework/development compatibility but should be revisited for hardened production deployments.

FastAPI applies a similar header set through middleware and also restricts trusted hosts, CORS origins, accepted CORS methods, accepted request headers, and request body size.

## Runtime Data Flow

The primary runtime path is:

1. Browser loads a public page or the authenticated `/app` console from Next.js.
2. Authenticated app routes check the session cookie and fetch portal context.
3. Client-side or server-side app code calls Next.js API handlers for app mutations and proxy-style actions.
4. Next.js route handlers apply origin and CSRF checks for mutating app requests.
5. `src/lib/backend-api.ts` calls FastAPI `/api/v1/*` endpoints.
6. FastAPI routers validate input with Pydantic schemas and dependency helpers.
7. Routers delegate business logic to `services/*`.
8. Services read/write through SQLAlchemy sessions and models.
9. Telemetry/rate-limited paths can use Redis for rate-limit counters, with local in-memory fallback.

The SDK runtime path is:

1. Application code initializes a web, node, Python, or specialized helper SDK.
2. SDK code validates/normalizes telemetry input.
3. SDK code batches or prepares events.
4. SDK sends JSON to `/api/v1/telemetry/web`, `/api/v1/telemetry/server`, or `/api/v1/telemetry/custom`.
5. Backend telemetry routes authenticate with `X-Aegis-Key`, apply rate limits, validate payloads, and persist/query telemetry events.

## Deployment And Infrastructure Footprint

This repository has strong local development and test automation, but production deployment infrastructure is intentionally light in the checked source:

- no root Dockerfile is used for the main app;
- no root `docker-compose.yml` is used for the main app;
- Docker assets exist under `demo/synthetic-load` for the synthetic-load demo target and generator;
- production/runtime configuration is environment-variable driven through Next.js, FastAPI settings, SQLAlchemy URLs, and Redis URLs.

The production deployment unit would likely need:

- a Node.js runtime for the Next.js frontend;
- a Python 3.12 runtime for FastAPI/Uvicorn;
- a production SQL database configured by `AEGISCLOUD_DATABASE_URL`;
- Redis configured by `AEGISCLOUD_REDIS_URL`;
- secure production values for API secret, setup token behavior, CORS origins, trusted hosts, and docs/auto-create flags.

## Notable Stack Strengths

- Clear separation between frontend, API, domain services, and SDK packages.
- Runtime contracts are shared through Zod and TypeScript types.
- Python backend uses modern FastAPI, Pydantic v2, SQLAlchemy 2, and Alembic.
- Local development launcher starts both API and web servers and writes a machine-readable runtime manifest.
- E2E tests launch realistic local API and web processes.
- SDKs have a consistent telemetry sink pattern across browser, Node, and specialized packages.
- Backend production validation catches unsafe defaults before startup.
- API request hardening is implemented on both the Next.js and FastAPI sides.

## Technical Gaps And Follow-Up Areas

- The main app does not include production deployment manifests in the root of the repo.
- Redis is optional at runtime because the limiter falls back to in-memory state; production should treat Redis as required for consistent distributed rate limiting.
- The Next.js CSP allows inline/eval script execution and inline styles; tighten this if production constraints allow it.
- SQLite compatibility code exists for local schema drift; production should rely on Alembic migrations instead of auto table creation.
- The SDK package sources and built `dist` artifacts are both present in the repo; update workflows should keep generated artifacts synchronized or decide whether to stop tracking them.
- Package-local `node_modules/@aegiscloud/*` entries appear to mirror workspace packages through the installed workspace layout; avoid editing those directly and edit the source package instead.

## Quick Reference

| Need | Start With |
| --- | --- |
| Run the full local app | `pnpm run:local` |
| Run frontend development only | `pnpm dev` |
| Build frontend | `pnpm build` |
| Run frontend linting | `pnpm lint` |
| Type-check frontend | `pnpm typecheck` |
| Build SDK packages | `pnpm sdk:build` |
| Type-check SDK packages | `pnpm sdk:typecheck` |
| Test SDK packages | `pnpm sdk:test` |
| Test backend and Python SDK | `pnpm backend:test` |
| Run E2E tests | `pnpm test:e2e` |
| Run all quality gates | `pnpm qa:full` |
| Inspect endpoint flow | [Endpoint And Flow Map](endpoint-flow-map.md) |
| Inspect backend API surface | [Backend API Surface](../backend/api-surface.md) |
| Inspect SDK docs | [SDK Modules](../sdk/modules.md) |
