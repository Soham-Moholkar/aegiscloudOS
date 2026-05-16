# AegisCloud OS

AegisCloud OS is a mixed monorepo for a **Managed Ops OS**: a control plane that connects observability, FinOps, AI and recommendation monitoring, managed cloud operations, approvals, and audit history into one accountable operating loop.

This repository is not only a public website. It contains:

- a public Next.js product site
- an authenticated `/app/*` operator console
- a FastAPI control plane
- SQLAlchemy and Alembic-backed domain services
- first-party SDK packages for browser, Node, Python, AI, recommendation, and billing signals
- worker and agent-runtime boundaries that define future execution infrastructure

The strongest market fit is not "another dashboard." AegisCloud should be positioned as the operating layer for teams that need to turn telemetry, model behavior, release risk, cloud cost, approvals, and managed execution into one reviewable workflow.

## Executive Product Positioning

### What AegisCloud OS Is

AegisCloud OS is best understood as a managed operations control plane for SaaS, AI, recommendation, ecommerce, and cost-sensitive cloud teams. It gives operators and clients a shared place to understand:

- what is running
- what changed
- what broke or drifted
- what it costs
- what action is proposed
- whether the action is safe to automate or needs approval
- what happened after execution
- how the result affects audit and savings attribution

### What It Is Not

AegisCloud OS is not positioned as:

- a pure observability backend like Datadog, Dynatrace, New Relic, Grafana, Elastic, or Honeycomb
- a pure FinOps tool like Harness Cloud Cost Management, CloudZero, Vantage, CAST AI, or Kubecost/OpenCost
- a pure LLM observability product like Datadog LLM Observability, W&B Weave, LangSmith, or Arize Phoenix
- a generic managed-services wrapper with manual reporting only

The product sits between those categories. The durable wedge is the managed operations loop: observe, correlate, decide, approve, execute, verify, audit, and attribute savings.

### Why Managed Ops OS Is The Best Fit

Pure observability vendors are strong at data collection, topology, tracing, anomaly detection, and AI-assisted investigation. Pure FinOps vendors are strong at allocation, recommendations, budgets, forecasting, and Kubernetes/cloud cost controls. Managed cloud providers are strong at human-backed operations, SLAs, incident response, and account stewardship.

AegisCloud's most defensible position is to combine these concerns for teams that do not want another passive tool. The product should own the handoff from signal to action while keeping policy, approval, rollback posture, and auditability visible.

## Best-Case Use Scenario

The best-case use case is a growth-stage company running a SaaS or AI-heavy product with rising cloud spend, a small platform team, and meaningful operational risk. The team has enough complexity that Datadog-style dashboards, cloud-native cost tools, and ad hoc runbooks are no longer enough, but it is not ready to build a full internal SRE, FinOps, MLOps, and platform-automation organization.

AegisCloud fits when the company needs one operating loop for:

- service health and incident response
- release, rollback, and deployment risk
- AI/RAG/model latency, quality, cost, and drift
- recommendation or personalization behavior
- infrastructure and Kubernetes/cloud posture
- billing, savings, and commercial attribution
- approval-aware automation and audit history

## Who Can Confidently Use This

The current repository is strongest for pilots, internal demos, architecture evaluation, SDK evaluation, and controlled proof-of-concept deployments. It is not yet ready for a fully self-serve enterprise production launch without the production gaps listed below.

Company profiles that can confidently evaluate or pilot this workflow:

| Company profile | Why it fits | Best first workflow |
| --- | --- | --- |
| B2B SaaS with meaningful cloud spend and a small platform team | Needs better incident, release, cost, and accountability loops without hiring a full operations org immediately | Instrument web/server telemetry, connect portal views, track incidents and savings |
| AI/RAG/agent product team | Needs model cost, latency, quality, safety, and deployment health in the same operating context | Use AI SDK helpers and correlate model events with service and deployment signals |
| Ecommerce or personalization company | Recommendation quality and conversion-sensitive infra need shared monitoring and cost context | Use recommendation SDK events, funnel signals, and cost/savings surfaces |
| Startup under DevOps pressure | Wants managed operations before building mature SRE, FinOps, and MLOps functions | Start with Mode A or Mode B pilot, synthetic load, SDK bundles, and dashboard review |
| MSP, cloud consultancy, or internal platform team | Needs a repeatable client-facing control plane for operational evidence, approvals, and reports | Use AegisCloud as a client operations portal and audit/savings ledger |
| Cost-sensitive Kubernetes/cloud team | Needs waste detection, savings evidence, and guarded remediation workflows | Start with billing, savings, runtime graph, and orchestration plan surfaces |

## Current Product Surface

### Public Site

The root Next.js app provides public pages for product explanation, platform positioning, SDKs, pricing, security, observability, solutions, contact, privacy, and terms.

Key routes include:

- `/`
- `/product`
- `/platform`
- `/observability`
- `/solutions`
- `/sdk`
- `/sdk/packages/*`
- `/pricing`
- `/security`
- `/contact`

### Authenticated Console

The authenticated app lives under `/login` and `/app/*`. The current console is observability-first and includes:

- `/app`: observability home
- `/app/problems`: problem list and investigation entry
- `/app/services`: service inventory and service detail
- `/app/traces`: trace explorer and trace detail
- `/app/topology`: dependency graph
- `/app/processes`: process communication surface
- `/app/infra`: hosts, Kubernetes, and cloud inventory
- `/app/logs`: log exploration
- `/app/map`: global experience and infrastructure map
- `/app/dashboards`: saved dashboards and builder
- `/app/notebooks`: read-only investigation notebooks
- `/app/tools/*`: automation, AI, finance, orchestration, integrations, database, security, audit, and communication tools

### Backend And SDK Surface

The FastAPI backend exposes control-plane APIs for:

- foundation bootstrap
- sessions and API keys
- telemetry ingestion, including first-party batches and HTTP JSON OTLP traces at `/api/v1/telemetry/otlp/traces`
- dashboard queries
- billing, invoices, savings, and reporting
- runtime graph nodes and edges
- provider and MCP registration
- orchestration action plans, executions, and verifications
- portal auth, context, page documents, communication, audit export, and typed observe surfaces

The SDK family includes:

- `@aegiscloud/sdk-web`
- `@aegiscloud/sdk-node`
- `aegiscloud-sdk` for Python
- `@aegiscloud/sdk-ai-core`
- `@aegiscloud/sdk-recsys`
- `@aegiscloud/sdk-billing-metering`
- shared contracts, types, and utilities

### OpenTelemetry Trace Ingestion

The first OpenTelemetry bridge is a backend-only HTTP JSON trace endpoint:

- path: `POST /api/v1/telemetry/otlp/traces`
- auth: secret API key in `X-Aegis-Key`
- required key scope: `ingest:server`
- context source: tenant, workspace, project, and environment are derived from the API key
- payload shape: OTLP JSON with top-level `resourceSpans`
- storage model: each OTLP span is mapped into `telemetry_events` as a server telemetry event named `otel.span.<span name>`

For an OpenTelemetry Collector, point the trace exporter endpoint at the deployed backend URL plus `/api/v1/telemetry/otlp/traces` and attach the `X-Aegis-Key` header with a project-scoped secret key. Metrics, logs, protobuf transport, and full collector deployment templates are still roadmap items.

## Architecture Check

### Implemented Architecture

1. Browser requests hit the root Next.js app.
2. Public routes render the marketing and documentation surface.
3. Authenticated `/app/*` routes fetch portal context and dashboard data from FastAPI.
4. Browser-side mutations go through Next.js route handlers in `src/app/api/*`.
5. Next.js mutation routes enforce same-origin and CSRF checks before backend calls.
6. FastAPI routers in `apps/api/app/api/routers/*` delegate to service modules in `services/*`.
7. SQLAlchemy models persist tenancy, sessions, API keys, telemetry, billing, runtime graph, orchestration, communication, audit, and observability records.
8. Redis is preferred for API-key rate limiting, with an in-memory fallback for local and test execution.
9. SDK packages emit browser, server, AI, recommendation, and billing signals into the control plane.
10. Worker and agent-runtime packages define execution boundaries, but durable execution infrastructure is still a later phase.

### Production-Grade Strengths

- clear monorepo boundaries across frontend, API, services, SDKs, and runtime packages
- typed FastAPI schemas and service-layer separation
- Alembic migration history
- setup-gated bootstrap and generic session issuance
- session-token and API-key auth paths
- permission-aware portal writes and audit export
- CSRF-protected Next.js mutation routes
- trusted-host, CORS, request-size, and response-header hardening
- Redis-first rate limiting with local fallback
- SDK batching, retry, queue, and transport foundations
- synthetic-load tooling for portal and telemetry evaluation
- documented local launcher and verification commands

### Current Production Gaps

These are verified source-level gaps. They should be treated as the next market-readiness backlog, not as shipped capability.

| Gap | Current state | Why it matters | Closure target |
| --- | --- | --- | --- |
| Frontend verification gate | `pnpm lint` now passes after removing the synchronous selected-region state update in the observe workbench, and Playwright now fails on serious console and chart sizing warnings | Keeps the authenticated console from regressing into broken route or chart states | Keep lint, typecheck, build, and authenticated route smoke tests green on every change |
| Contact intake persistence | `src/app/api/contact/route.ts` validates input, rate-limits callers, avoids raw PII logs, and can forward to `AEGISCLOUD_CONTACT_WEBHOOK_URL` | Enterprise intake still needs durable routing, retention, and auditability | Route to CRM, email workflow, ticketing, or database with redaction, retention policy, and audit history |
| Non-demo auth | Portal login is demo-mode driven; non-demo signup, password lifecycle, SSO, and admin lifecycle are pending | Enterprise buyers expect real identity and access management | Add production auth with OIDC/SAML/SSO, user admin, invite flow, MFA-ready session policy, and password lifecycle if local auth remains |
| API-key scope enforcement | Telemetry ingestion and dashboard, billing, runtime graph, provider, MCP, and orchestration reads now validate key project scope and required scopes | Prevents cross-project reads or writes with a valid key of the right kind | Keep the scoped API-key helper mandatory for every new key-backed endpoint and extend it where future routes add tenant/workspace/environment query context |
| Session write authorization | Billing, runtime graph, provider, MCP, and orchestration writes now enforce authenticated tenant/workspace/project context; portal writes already enforce membership-aware checks | Prevents authenticated subjects from writing outside their intended tenant/workspace/project | Keep `assert_context_access` or equivalent mandatory for every new session-authenticated write route |
| Durable execution | `apps/worker` and `apps/agent-runtime` are typed boundaries with in-memory/default behavior | Real automation needs durable queues, retries, leases, idempotency, and execution logs | Introduce durable queue backend, worker service, execution leases, retries, and dead-letter handling |
| Provider execution adapters | Provider, MCP, runtime graph, and orchestration registries exist, but real provider action adapters are not complete | A Managed Ops OS must safely execute cloud/deploy/model actions | Add provider adapter contracts, sandboxed execution, rollback hooks, and per-provider credential scopes |
| Connector secrets | Secret rotation, webhook signing, and connector secret management are documented as pending | Required for cloud, billing, CI/CD, model-provider, and ticketing integrations | Add encrypted secret storage, rotation, audit events, webhook signing, and least-privilege credential lifecycle |
| Cost integrations | Billing and savings models exist, but cloud billing API integrations and rigorous baselines remain early | FinOps competitors are strong on allocation, budgets, anomaly detection, and unit economics | Add AWS/Azure/GCP billing ingestion, Kubernetes allocation, budget policies, anomaly detection, and defensible baseline modeling |
| OpenTelemetry support | AegisCloud now accepts HTTP JSON OTLP trace batches at `/api/v1/telemetry/otlp/traces` and maps spans into project telemetry using the secret API-key scope | OpenTelemetry is the default standard for modern telemetry pipelines | Expand beyond the current trace foundation into collector guides, protobuf support, metrics/logs ingestion, auto-instrumentation docs, semantic-convention mapping, and migration guides |
| Legal and compliance posture | Privacy and terms pages are high-level placeholders | Enterprise deployment needs formal trust documentation | Add production privacy policy, terms, DPA, subprocessors, data retention, security whitepaper, and compliance roadmap |

## Market And Competitor Matrix

The table below uses official product sources and current public positioning. It is not a claim that AegisCloud has already matched these vendors.

| Category | Competitors | What they do well | What AegisCloud should do differently |
| --- | --- | --- | --- |
| Full-stack observability | [Datadog](https://www.datadoghq.com/), [Dynatrace](https://www.dynatrace.com/platform/observability/), [New Relic](https://newrelic.com/platform), [Grafana](https://grafana.com/), [Elastic Observability](https://www.elastic.co/observability), [Honeycomb](https://www.honeycomb.io/) | Metrics, logs, traces, topology, APM, dashboards, alerting, incident investigation, AI-assisted root cause | Focus on accountable managed actions, approval workflows, savings attribution, and client/operator governance instead of only observability depth |
| FinOps and cloud cost | [Harness Cloud Cost Management](https://www.harness.io/products/cloud-cost-management), [CloudZero](https://www.cloudzero.com/), [Vantage](https://www.vantage.sh/), [CAST AI](https://cast.ai/), [Kubecost/OpenCost](https://www.opencost.io/) | Cost allocation, budgets, anomaly detection, Kubernetes cost visibility, optimization recommendations, governance policies | Connect cost changes to release health, AI/recsys behavior, approvals, execution verification, and managed-ops accountability |
| AI observability and LLMOps | [Datadog LLM Observability](https://www.datadoghq.com/product/ai/llm-observability/), [W&B Weave](https://wandb.ai/site/weave/), [LangSmith](https://www.langchain.com/langsmith), [Arize Phoenix](https://arize.com/docs/phoenix) | LLM traces, prompt and agent debugging, evaluations, token cost, latency, safety, quality monitoring | Tie AI events to deployment, infra, cost, approval, rollback, and business outcome workflows |
| Managed cloud operations | [AWS Managed Services](https://aws.amazon.com/managed-services/features/accelerate-operations-plan/) and Rackspace-style managed providers | 24/7 operations, service desk, incident response, cost recommendations, reporting, account operations, human escalation | Provide a productized control plane that is transparent, multi-signal, approval-aware, and portable across Aegis-managed or client-owned clouds |
| Standards ecosystem | [OpenTelemetry](https://opentelemetry.io/docs/what-is-opentelemetry/) | Vendor-neutral telemetry APIs, SDKs, semantic conventions, collectors, and broad ecosystem support | Support OpenTelemetry instead of forcing proprietary instrumentation, while keeping AegisCloud SDKs for domain-specific AI, recsys, billing, and operations events |

## What Competitors Do That AegisCloud Does Not Yet Do

The biggest market gaps are:

- mature OpenTelemetry collector ingestion beyond the current HTTP JSON trace foundation
- automatic instrumentation and broad language/runtime coverage
- production-grade identity: SSO/OIDC/SAML, admin lifecycle, invites, MFA posture, and password lifecycle
- durable worker execution with retries, leases, idempotency, dead-letter queues, and replayable logs
- real provider execution adapters for cloud, CI/CD, incident tools, billing APIs, model providers, and ticketing systems
- encrypted connector-secret storage, rotation, webhook signing, and scoped credential policies
- cloud billing API ingestion for AWS, Azure, GCP, Kubernetes, and SaaS provider spend
- defensible savings baselines and unit economics that finance teams can review
- formal compliance package: privacy policy, terms, DPA, subprocessors, data retention, security whitepaper, and compliance roadmap
- broad API-key and session context enforcement for every future backend surface and connector route
- production deployment docs for scaling, backups, migrations, observability of AegisCloud itself, incident runbooks, and disaster recovery

## Market Gaps Closure Roadmap

### P0: Trust And Production Gate

Close these before claiming enterprise production readiness:

- keep `pnpm qa:full` green, including frontend route coverage and chart warning checks
- add production identity: SSO/OIDC/SAML, admin user management, invites, and session policy
- enforce scoped API-key context for every new key-backed endpoint
- enforce membership/context authorization for every new session-authenticated write route
- connect contact intake to durable CRM, email, ticketing, or database routing with retention policy
- finalize production privacy, terms, DPA, data retention, and security documentation

### P1: Managed Operations Execution

Close these before claiming autonomous or managed action execution:

- durable queue backend for `apps/worker`
- persistent execution leases, retries, idempotency keys, dead-letter records, and worker heartbeats
- provider adapter contracts for cloud, CI/CD, model providers, billing, alerting, and ticketing
- encrypted connector-secret storage and rotation
- webhook signing and inbound event verification
- approval workflow APIs that distinguish proposed, approved, executed, verified, rolled back, and rejected actions

### P2: Market Expansion And Competitive Parity

Close these to compete more directly with mature observability, FinOps, and AI observability platforms:

- expand OTLP from HTTP JSON traces into collector-ready protobuf, metrics, logs, and setup guides
- semantic-convention mapping for services, deployments, Kubernetes, cloud, gen AI, and MCP events
- cloud billing ingestion for AWS, Azure, GCP, and Kubernetes allocation
- anomaly detection, budget forecasting, unit economics, and savings baseline methodology
- richer AI/RAG evaluation workflows and online quality monitoring
- recommendation-system drift and business-impact attribution
- production self-observability for AegisCloud itself

## Monorepo Layout

| Path | Role |
| --- | --- |
| `src/` | Next.js App Router pages, route handlers, content, UI primitives, portal shell, and frontend helpers |
| `apps/api/` | FastAPI entrypoint, routers, schemas, DB setup, Alembic migrations, scripts, and API tests |
| `apps/worker/` | Worker queue and job execution contract |
| `apps/agent-runtime/` | Planner, executor, verifier runtime-cycle contract |
| `packages/` | SDK transport packages, domain helper packages, shared contracts, shared types, and utilities |
| `services/` | Backend domain logic for auth, telemetry, billing, orchestration, portal, demo data, communication, providers, runtime graph, and more |
| `demo/` | Synthetic-load tooling for portal and telemetry verification |
| `docs/` | Subsystem documentation and architecture guides |
| `tests/` | Playwright and runtime tests |
| `scripts/` | Local developer automation |

## Documentation Map

Start here:

1. [`../README.md`](../README.md)
2. [`../architecture/directory-structure.md`](../architecture/directory-structure.md)
3. [`../frontend/overview.md`](../frontend/overview.md)
4. [`../frontend/pages-and-routing.md`](../frontend/pages-and-routing.md)
5. [`../backend/overview.md`](../backend/overview.md)
6. [`../backend/api-surface.md`](../backend/api-surface.md)
7. [`../sdk/modules.md`](../sdk/modules.md)
8. [`../architecture/diagrams.md`](../architecture/diagrams.md)

Supporting reference docs:

- [`../architecture/overview.md`](../architecture/overview.md)
- [`../backend/api-notes.md`](../backend/api-notes.md)
- [`../sdk/overview.md`](../sdk/overview.md)
- [`../backend/security.md`](../backend/security.md)
- [`../backend/billing.md`](../backend/billing.md)
- [`../operations/local-operations.md`](../operations/local-operations.md)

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

Start both services with local port discovery and logs:

```bash
pnpm run:local
```

Windows wrapper:

```bash
Run-AegisCloud.cmd
```

## Important Environment Variables

| Variable | Purpose |
| --- | --- |
| `AEGISCLOUD_BACKEND_URL` | Backend base URL used by the Next.js app when proxying portal requests |
| `AEGISCLOUD_ENVIRONMENT` | `development`, `test`, `staging`, or `production` |
| `AEGISCLOUD_DATABASE_URL` | SQLAlchemy database URL for the control plane |
| `AEGISCLOUD_REDIS_URL` | Preferred Redis endpoint for rate limiting |
| `AEGISCLOUD_API_SECRET` | Required secret for production session and key signing |
| `AEGISCLOUD_SETUP_MODE` | Enables guarded bootstrap/session setup flows |
| `AEGISCLOUD_SETUP_TOKEN` | Required setup token when setup mode is enabled |
| `AEGISCLOUD_DEMO_MODE` | Enables seeded demo-account behavior |
| `AEGISCLOUD_ALLOWED_ORIGINS` | API CORS allowlist |
| `AEGISCLOUD_TRUSTED_HOSTS` | API trusted-host boundary |
| `AEGISCLOUD_CONTACT_WEBHOOK_URL` | Optional PII-safe contact intake routing destination |
| `AEGISCLOUD_CONTACT_WEBHOOK_TOKEN` | Optional bearer token for the contact intake webhook |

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

Current verification baseline from this repository state:

- `pnpm lint`: passed
- `pnpm typecheck`: passed
- `pnpm build`: passed
- `pnpm sdk:typecheck`: passed
- `pnpm sdk:test`: passed, 32 tests
- `pnpm backend:test`: passed, 29 tests, with one Alembic deprecation warning
- `pnpm test:e2e`: passed, 8 tests with authenticated route, mobile app, and chart warning checks
- `pnpm qa:full`: passed

## Implementation Boundary For This README

This README is intentionally explicit about what exists versus what should be built next. The current implementation closes several P0 reliability and trust gaps and adds a first OTLP trace ingestion foundation, but it does not claim that production identity, durable execution, full connector secrets, cloud billing integrations, full OpenTelemetry collector coverage, or formal compliance documents are complete. Future implementation work should treat the market-gap roadmap above as the production-hardening backlog.
