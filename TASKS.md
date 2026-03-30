# AegisCloud Tasks

## Completed
- Phase 0 through Phase 5: production website, QA pass, legal pages, metadata, and Playwright smoke suite.
- Phase 6: monorepo backend and SDK foundation.
- Phase 7: FastAPI control-plane foundation with auth, tenancy, migrations, and OpenAPI.
- Phase 8: telemetry ingestion, validation, storage, key validation, correlation IDs, and dashboard query APIs.
- Phase 9: real SDK implementations for web, node, python, AI, recsys, and billing metering packages.
- Phase 10: billing, savings, invoices, line items, and reporting foundation.
- Phase 11: orchestration, runtime graph, MCP/provider scaffolding, website reference updates, and final QA.
- Phase 12: authenticated `/app/*` client portal, `/login` entry, portal auth and communication APIs, public CTA updates, and synthetic-load foundations.
- Phase 13: black-to-graphite dashboard refinement, public SDK hub plus package-guide routes and starter bundles, identity and membership groundwork, typed portal-data APIs with live stream, Redis-first rate limiting, expanded SDK helper packages, stabilized browser verification with accessible communication workflows, denser `/sdk` layout, live demo-portal recovery for legacy local SQLite databases, a near-black density pass across the website and typed portal dashboard surfaces, and runtime log reorganization into `logs/servers/`.
- Phase 14: security-first hardening across the API and authenticated app, setup-gated foundation/session flows, backend permission and context enforcement, CSRF-protected Next mutation routes, security headers and boundary middleware, isolated demo tenant data, declared Python dependency and lock strategy, real worker/runtime boundary contracts, and expanded security regression coverage.
- Phase 14 addendum: SDK transport and reliability hardening across `sdk-web`, `sdk-node`, `sdk-python`, and shared transport utilities, including bounded queues, overflow strategies, deduplicated concurrent flushes, lifecycle-safe browser flushing, Python batch chunking plus retry handling, token auto-normalization in `sdk-ai-core`, restored `sdk-web/src` source ownership, and expanded SDK regression coverage.
- Phase 14 addendum: second SDK maturity pass covering consent-aware web tracking controls, persisted browser queue recovery, transport callbacks, async request-context propagation in the Node SDK, byte-aware Node batch splitting, typed Python retry and response errors, injectable Python transports, and expanded SDK regression coverage.
- Phase 15: denser operator-style authenticated portal shell, grouped navigation, Vercel-inspired surface hierarchy, and a typed read-only `/app/database` explorer with scoped table metadata and sample rows.
- Phase 15 addendum: upgraded the Docker synthetic-load stack with a website-like demo target, richer telemetry plus control-plane activity generation, new `ai-heavy` and `finance-heavy` profiles, a checked-in env example and README, stronger portal-surface verification, and safer local SQLite concurrency settings for synthetic demo runs.
- Phase 15 addendum: polished the authenticated portal shell with a smaller and calmer sidebar, tighter topbar control clusters, darker near-black portal styling, a featured-primary-chart layout, and more compact signal and timeline rails so `/app/*` feels less card-heavy and more like a refined cloud dashboard.
- Phase 15 addendum: runtime-verified the Docker synthetic-load baseline profile, fixed FastAPI trusted-host defaults for `host.docker.internal`, and ran the baseline stack against a dedicated synthetic API database so Docker load generation works without colliding with the live local portal.
- Phase 15 addendum: restored demo login while Docker synthetic load is active by adding local backend-port failover in the shared Next.js backend client, rebuilding the frontend, and pointing the live website at the Docker-fed synthetic API on `8102`.

## In Progress
- none.

## Upcoming
- implement real non-demo user authentication and SSO, durable worker execution, connector secret management, richer drill-down analytics, widget-level live updates, deeper join-aware database explorer coverage, and runtime-verify the remaining Docker synthetic-load profiles with a one-command runner.

## Persistent constraints
- Do not break the existing Next.js website.
- Keep public marketing/demo pages intact while the authenticated app evolves under `/app/*`.
- Treat `PROJECT_CONTEXT.md` as the source of continuity after every phase.
- Prefer serious, extendable foundations over fake demo logic.
- Use generated asset prompts when live image generation is blocked.
