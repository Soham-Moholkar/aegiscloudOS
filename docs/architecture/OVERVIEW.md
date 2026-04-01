# AegisCloud OS Architecture Overview

For the new subsystem-oriented documentation set, start at [../README.md](../README.md). This file remains useful as a historical architecture note and high-level evolution summary.

## Intent

This repository now evolves from a website-only codebase into a mixed monorepo that contains:
- the existing Next.js website at repo root
- a FastAPI control-plane backend under `apps/api`
- supporting execution runtimes under `apps/worker` and `apps/agent-runtime`
- cross-language SDK packages under `packages/*`
- domain-oriented backend modules under `services/*`

## Foundational decisions

- Keep the website in place to avoid breaking the completed frontend phases.
- Use Python for the API, persistence, and control-plane domain logic.
- Use TypeScript packages for browser and Node SDKs plus shared contracts.
- Use a Python package for the first-party Python SDK.
- Keep contracts explicit and typed rather than hiding shape definitions inside ad hoc handlers.

## Domain map

- `services/auth`: sessions, API keys, key hashing, and key validation.
- `services/tenants`: tenant entities and lifecycle helpers.
- `services/workspaces`: workspace grouping under a tenant.
- `services/projects`: projects, environments, and ownership mode.
- `services/telemetry`: event ingestion, normalization, and querying.
- `services/analytics`: dashboard-facing query logic.
- `services/billing`: cost records, invoices, line items, fees, and reporting.
- `services/savings`: savings attribution and baseline abstractions.
- `services/orchestration`: action plans, execution, verification, and interfaces.
- `services/runtime_graph`: runtime graph nodes and edges.
- `services/policies`: policy evaluation scaffolding.
- `services/audit`: audit event recording.
- `services/deployments`: deployment-linked operational metadata.
- `services/providers`: provider capability registration and connector interfaces.
- `services/mcp`: MCP server registration and domain linkage.

## Expected runtime boundaries

- `apps/api` exposes the control-plane HTTP API and OpenAPI contract.
- `apps/worker` will process deferred jobs such as aggregation, retries, and action execution.
- `apps/agent-runtime` will host orchestration adapters and action planner/executor scaffolding.

## Current implemented API surface

- Foundation and auth: tenant or workspace bootstrap, session issuance, and publishable or secret API key creation.
- Telemetry and analytics: browser, server, and custom ingest plus dashboard overview queries.
- Billing: cost records, savings baselines, savings records, invoices, billing overview, and internal reporting queries.
- Runtime graph: persisted nodes and edges plus snapshot retrieval for a project.
- Provider registry: provider-domain capability registration and listing.
- MCP registry: MCP server registration and listing.
- Orchestration: action plans, action executions, action verifications, plan listing, and orchestration overview queries.
- Portal auth and client app queries: demo-backed portal login, portal context resolution, authenticated dashboard page documents, communication thread writes, and audit export.

## Phase 11 foundation notes

- Runtime graph records are now first-class relational models, not diagram-only marketing artifacts.
- Provider and MCP registries establish the connector boundary that later worker and agent-runtime processes can execute against.
- Orchestration records preserve risk level, approval state, execution status, and verification state so later automation does not need schema churn.
- Audit events are recorded for every sensitive Phase 11 write path to preserve operator accountability.

## Phase 12 authenticated app notes

- The public website remains the marketing and explainer surface. The real client-facing product now lives under `/login` and `/app/*`.
- Portal views are backed by the FastAPI control plane rather than static website-only content.
- Communication is now a persisted domain with `communication_threads` and `communication_messages`, seeded demo conversations, and audited write paths.
- The portal shell adds workspace, project, environment, date-range, compare, search, live-refresh, notification, and command-palette controls without disturbing the public site chrome.
- Synthetic-load foundations now exist under `demo/synthetic-load`, including a target app, a mode-aware load generator, and compose profiles for baseline, burst, and anomaly traffic.

## Phase 13 additions

- Demo portal accounts now resolve to real `identity_users`, `auth_roles`, `permission_definitions`, and `workspace_memberships`, so demo access and future real-user access share the same session shape.
- The authenticated app now consumes typed `/api/v1/portal-data/*` section APIs rather than relying only on a generic page-document layer.
- `/api/v1/portal-data/stream` provides a live-update boundary for portal notifications and section refresh.
- Public SDK delivery is now a real product surface: `/sdk`, `/sdk/packages`, and `/sdk/packages/[slug]` sit on top of generated starter bundles created from the actual workspace package files.
- API-key throttling now treats Redis as the preferred runtime dependency while preserving an in-memory fallback for tests and local development.

## Security-first hardening additions

- Foundation bootstrap and generic session issuance are now setup-gated rather than open-by-default public workflows.
- Portal writes and audit export are enforced through backend permission resolution and context checks.
- Demo logins stay supported, but now resolve into dedicated demo tenant and environment paths rather than blending with general tenant assumptions.
- `apps/worker` and `apps/agent-runtime` now expose real queue and runtime-cycle contracts instead of type-only placeholders.

## Phase 16 observability console additions

- The authenticated product surface is now observability-first. The main navigation and route family live under `/app`, `/app/problems`, `/app/services`, `/app/traces`, `/app/topology`, `/app/infra`, `/app/logs`, `/app/dashboards`, and `/app/notebooks`.
- Legacy portal routes still resolve, but only through redirects into the new structure. AegisCloud-specific product areas such as automation, AI intelligence, finance, orchestration, integrations, database, security, audit, and communication now live under `/app/tools/*`.
- The backend now exposes a typed observability namespace at `/api/v1/observe/*` for home, problems, services, traces, topology, infra, logs, dashboards, and notebooks.
- Observe dashboards are now persisted entities with their own relational models, widgets, positions, variables, and pin targets. The first-pass mutation surface covers create, update, clone, add widget, reorder or resize metadata, delete widget, and pin-from-app behavior.
- The frontend no longer treats the primary authenticated experience as one generic dashboard-surface document. Instead, it uses route-specific observability views backed by typed contracts, while the older `portal-data` document model remains in place for the secondary tools area.
- The new console is intentionally adapter-driven: it reshapes telemetry, runtime-graph, audit, billing, communication, and seeded synthetic data into observability-specific payloads without requiring a full backend domain remap in the same phase.
- The public marketing and SDK routes remain unchanged in purpose and continue to sit outside the authenticated observability console.

## Phase 16 clone-workbench additions

- The authenticated console is now visually and structurally closer to the Dynatrace-style reference set: the left rail is thinner, the top command bar is denser, and the main working pages favor compact domain-grouped tiles, ranked tables, and full-canvas investigation surfaces over large generic card stacks.
- The primary route family now expands beyond the first observability pass to include `/app/processes`, `/app/infra/kubernetes`, `/app/infra/cloud`, and `/app/map`, alongside the core home, problems, services, traces, topology, infra, logs, dashboards, and notebooks routes.
- A second-generation adapter layer in `services/observability/console_service.py` now derives process communication, split infra boards, graph views, regional overlays, and map payloads from the existing observability snapshot plus the broader control-plane records.
- The graph workbench is now a first-class subsystem rather than a card. It supports system and ML graph modes, selected-node inspection, grouped entity views, relationship highlighting, and cross-links back into services, traces, problems, orchestration, and AI-oriented surfaces.
- Persisted graph and geography foundations now exist through relational models and migrations for graph snapshots, graph nodes, graph edges, region stats, and process links, which gives the console a stable place to grow beyond seeded adapters later.
- Shared SDK and request-context contracts now carry additive geography, entity-lineage, and topology-tag fields so browser, Node, AI, and recommendation signals can participate in graph- and map-aware analysis without breaking existing SDK consumers.
- The older tools area remains functional under `/app/tools/*`, but the main authenticated experience is now a dense observability clone rather than a generic portal.

## Phase 16 exact-match density additions

- The cloned shell now uses a much slimmer icon rail, flatter toolbar groups, tighter page gutters, and denser route headers so the authenticated app behaves more like an operator console and less like a generic SaaS dashboard.
- Dashboards and notebooks are now surfaced through the clone-workbench layer instead of relying only on the older observability UI, which keeps those routes aligned with the rest of the authenticated console while preserving current creation and builder behavior.
- Local backend resolution now prefers the active runtime manifest when available, which prevents the frontend from drifting onto stale local FastAPI instances during multi-port development and keeps new observe routes such as the global map bound to the correct backend.

## Storage direction

- Primary relational store: PostgreSQL in production, SQLite fallback for local tests.
- Redis is the preferred rate-limiting and short-lived coordination backend, with an in-memory fallback for tests.
- Alembic migrations remain the authoritative schema history for the API service.
