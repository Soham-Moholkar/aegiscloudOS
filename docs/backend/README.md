# Backend Architecture

The backend is a FastAPI control plane that sits behind the frontend portal and the SDK ingestion flows.

## Main Entry Point

- `apps/api/app/main.py`

This file creates the FastAPI app, validates runtime configuration, installs middleware, optionally initializes the database in local/test contexts, and mounts all routers.

## Backend Layers

### 1. API Layer

Location:

- `apps/api/app/api/routers/*`

Responsibilities:

- expose HTTP endpoints
- validate query/path/body inputs through Pydantic schemas
- enforce dependency-driven auth and permissions
- translate service outputs into response models

### 2. Dependency And Security Layer

Location:

- `apps/api/app/api/dependencies.py`
- `apps/api/app/core/config.py`
- `apps/api/app/core/security.py`
- `apps/api/app/core/correlation.py`

Responsibilities:

- load environment-backed settings
- enforce setup-mode access rules
- enforce session-token and API-key requirements
- resolve workspace and permission context
- apply CORS, trusted hosts, request size limits, and security headers
- stamp correlation IDs

### 3. Service Layer

Location:

- `services/*`

Responsibilities:

- hold domain logic away from HTTP handlers
- create and query DB-backed entities
- assemble portal page documents and dashboard surfaces
- record audit events and communication history
- seed demo contexts for local evaluation

### 4. Persistence Layer

Location:

- `services/*/models.py`
- `services/database.py`
- `apps/api/app/db/*`
- `apps/api/alembic/*`

Responsibilities:

- SQLAlchemy declarative models
- DB session creation
- metadata registration
- Alembic schema migration history

### 5. Runtime Boundaries

Location:

- `apps/worker`
- `apps/agent-runtime`

Responsibilities:

- represent deferred processing and execution boundaries
- keep worker queue and agent lifecycle contracts explicit in code, even before full infrastructure exists

## Request Lifecycle

Typical authenticated portal request:

1. Browser calls a Next.js route handler or a server component route.
2. Next.js forwards to FastAPI with `X-Session-Token`.
3. FastAPI dependency layer validates the session and permissions.
4. Router calls a service-layer function.
5. Service queries SQLAlchemy models and optional demo-seeded context.
6. Router returns typed response model.
7. Next.js renders the result into the portal UI.

Typical SDK ingest request:

1. SDK sends a telemetry batch to `/api/v1/telemetry/web`, `/server`, or `/custom`.
2. `X-Aegis-Key` is validated and rate-limited.
3. Telemetry service stores events.
4. Dashboard and portal services later aggregate those events into summaries, charts, tables, and feeds.

## Service Map

| Service directory | Responsibility |
| --- | --- |
| `services/auth` | sessions, API keys, identity users, roles, memberships, token validation |
| `services/tenants` | tenant creation and lookup |
| `services/workspaces` | workspace creation and tenant grouping |
| `services/projects` | project and environment bootstrapping, ownership mode |
| `services/telemetry` | event ingestion, event query, rate limiting |
| `services/analytics` | lightweight dashboard overview aggregation |
| `services/billing` | cost records, invoices, reporting, mode-aware policy |
| `services/savings` | savings baselines and savings records |
| `services/runtime_graph` | runtime graph nodes, edges, snapshots |
| `services/providers` | provider capability registry and connector metadata |
| `services/mcp` | MCP server registration and listing |
| `services/orchestration` | action plans, executions, verifications, orchestration overview |
| `services/communication` | communication threads and messages |
| `services/audit` | audit event recording |
| `services/portal` | portal context, portal page documents, typed dashboard surfaces, live envelopes |
| `services/demo` | demo account resolution and seeded project/workload data |
| `services/database.py` | base ORM classes and shared DB mixins |
| `services/utils.py` | shared backend utility helpers |

## Portal-Specific Backend Design

The backend exposes two related but different portal layers:

### `portal`

Files:

- `apps/api/app/api/routers/portal.py`
- `services/portal/service.py`

Purpose:

- builds higher-level page documents
- exposes communication writes and audit export
- resolves current portal context

### `portal-data`

Files:

- `apps/api/app/api/routers/portal_data.py`
- `services/portal/surfaces.py`

Purpose:

- returns more typed dashboard-oriented surfaces
- powers charts, database explorer, packages, runtime graph, and live stream refresh
- supports SSE updates through `/stream`

## Demo And Seed Strategy

The backend is designed to be demoable even before real tenant onboarding is finished.

`services/demo/service.py`:

- defines demo accounts
- creates or reuses demo tenant/workspace/project/environment structures
- seeds identities, API keys, telemetry, billing, runtime graph, orchestration, communication, and audit data

That file is large because it behaves as a data factory for believable portal states.

## Security Model

Important backend protections already present:

- setup-gated foundation bootstrap and generic session issuance
- permission-aware portal read/write behavior
- context access checks for tenant/workspace/project/environment alignment
- trusted host middleware
- origin allowlists via CORS
- request body size limits
- response security headers
- production validation that disables docs and auto table creation unless explicitly configured otherwise

## Data And Infra Notes

- Local default database: SQLite at `tmp/aegiscloud-controlplane.db`
- Production direction: PostgreSQL-compatible relational database
- Rate limiting: Redis preferred, in-memory fallback available for tests/local use
- Migrations: Alembic under `apps/api/alembic`
- Live updates: Server-sent events through `/api/v1/portal-data/stream`

## Related Docs

- [`api-surface.md`](api-surface.md)
- [`../diagrams/README.md`](../diagrams/README.md)
- [`../security/README.md`](../security/README.md)
