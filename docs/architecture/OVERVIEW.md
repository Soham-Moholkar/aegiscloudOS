# AegisCloud OS Architecture Overview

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

## Storage direction

- Primary relational store: PostgreSQL in production, SQLite fallback for local tests.
- Redis is the preferred rate-limiting and short-lived coordination backend, with an in-memory fallback for tests.
- Alembic migrations remain the authoritative schema history for the API service.
