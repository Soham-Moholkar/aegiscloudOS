# AegisCloud OS Monorepo

AegisCloud OS is a mixed monorepo that combines:
- the public Next.js marketing and SDK site at the repo root
- the authenticated `/app/*` client portal inside the same Next.js app
- a FastAPI control plane under `apps/api`
- TypeScript and Python SDK packages under `packages/*`
- worker and agent-runtime execution boundaries under `apps/worker` and `apps/agent-runtime`

## Repo layout

- `src/`: public site, authenticated app, route handlers, shared UI, and SDK download surfaces
- `apps/api/`: FastAPI app, routers, config, database session management, Alembic migrations, and API tests
- `apps/worker/`: typed worker queue and retry boundary
- `apps/agent-runtime/`: planner, executor, and verifier runtime boundary
- `packages/`: contracts, shared utilities and types, plus first-party SDKs
- `services/`: domain modules for auth, tenants, projects, telemetry, billing, orchestration, providers, MCP, portal, and demo seeding
- `docs/`: architecture, API, SDK, billing, operations, and security notes

## Local development

Frontend:

```bash
pnpm dev
```

Backend:

```bash
python -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port 8100
```

Important local env knobs:
- `AEGISCLOUD_BACKEND_URL`: Next.js server-side backend base URL
- `AEGISCLOUD_ENVIRONMENT`: `development`, `test`, `staging`, or `production`
- `AEGISCLOUD_API_SECRET`: required in production
- `AEGISCLOUD_SETUP_MODE` and `AEGISCLOUD_SETUP_TOKEN`: protect bootstrap and generic session minting
- `AEGISCLOUD_DEMO_MODE`: enables isolated demo-account login
- `AEGISCLOUD_ALLOWED_ORIGINS` and `AEGISCLOUD_TRUSTED_HOSTS`: API boundary controls

## Demo and product surfaces

- Public marketing and explainer pages remain outside `/app/*`.
- Authenticated client product routes live under `/app/*`, with `/login` as the entry point.
- Demo accounts remain supported, but they are isolated to dedicated demo tenant data and environment markers.

## Verification

Core checks:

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

## Security posture

- `POST /api/v1/foundation/bootstrap` and `POST /api/v1/auth/sessions` are setup-gated.
- Portal writes and export paths are permission-enforced in the FastAPI backend.
- Next.js mutating route handlers use same-origin plus CSRF protection.
- Security headers, trusted hosts, CORS allowlists, and request-size limits are enabled by default.

See [docs/security/README.md](docs/security/README.md) for the current hardening notes.
