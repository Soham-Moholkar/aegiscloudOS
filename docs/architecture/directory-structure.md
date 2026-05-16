# Directory Structure

This file is the repo inventory guide.

Documentation was reorganized so the full human documentation set lives under
`docs/`. Root/app/package README files are now lightweight pointers back into
this folder. For the current documentation taxonomy, start with
[`../README.md`](../README.md).

The tree below is intentionally broad. It includes almost all source-relevant files and folders, while excluding heavy generated or cache directories such as:

- `node_modules`
- `dist`
- `.next*`
- `tmp`
- `logs`
- `test-results`
- Python and tooling caches

## Near-Complete Source Tree

```text
|-- apps
|   |-- agent-runtime
|   |   |-- src
|   |   |   \-- index.ts
|   |   |-- package.json
|   |   |-- README.md
|   |   \-- tsconfig.json
|   |-- api
|   |   |-- alembic
|   |   |   |-- versions
|   |   |   |   |-- 20260311_01_foundation.py
|   |   |   |   |-- 20260311_02_telemetry_foundation.py
|   |   |   |   |-- 20260311_03_billing_foundation.py
|   |   |   |   |-- 20260311_04_orchestration_foundation.py
|   |   |   |   |-- 20260312_05_portal_communication.py
|   |   |   |   \-- 20260312_06_identity_memberships.py
|   |   |   |-- env.py
|   |   |   \-- script.py.mako
|   |   |-- app
|   |   |   |-- api
|   |   |   |   |-- routers
|   |   |   |   |   |-- __init__.py
|   |   |   |   |   |-- auth.py
|   |   |   |   |   |-- billing.py
|   |   |   |   |   |-- dashboard.py
|   |   |   |   |   |-- foundation.py
|   |   |   |   |   |-- health.py
|   |   |   |   |   |-- mcp.py
|   |   |   |   |   |-- orchestration.py
|   |   |   |   |   |-- portal.py
|   |   |   |   |   |-- portal_auth.py
|   |   |   |   |   |-- portal_data.py
|   |   |   |   |   |-- providers.py
|   |   |   |   |   |-- runtime_graph.py
|   |   |   |   |   \-- telemetry.py
|   |   |   |   |-- __init__.py
|   |   |   |   |-- dependencies.py
|   |   |   |   \-- schemas.py
|   |   |   |-- core
|   |   |   |   |-- __init__.py
|   |   |   |   |-- config.py
|   |   |   |   |-- correlation.py
|   |   |   |   \-- security.py
|   |   |   |-- db
|   |   |   |   |-- __init__.py
|   |   |   |   |-- base.py
|   |   |   |   \-- session.py
|   |   |   |-- __init__.py
|   |   |   \-- main.py
|   |   |-- scripts
|   |   |   |-- smoke_orchestration_foundation.py
|   |   |   \-- verify_portal_synthetic_load.py
|   |   |-- tests
|   |   |   |-- conftest.py
|   |   |   |-- test_billing_api.py
|   |   |   |-- test_foundation_api.py
|   |   |   |-- test_health.py
|   |   |   |-- test_migrations.py
|   |   |   |-- test_orchestration_api.py
|   |   |   |-- test_portal_api.py
|   |   |   |-- test_rate_limit.py
|   |   |   |-- test_schema_compatibility.py
|   |   |   |-- test_security_boundaries.py
|   |   |   \-- test_telemetry_api.py
|   |   |-- alembic.ini
|   |   \-- README.md
|   \-- worker
|       |-- src
|       |   \-- index.ts
|       |-- package.json
|       |-- README.md
|       \-- tsconfig.json
|-- demo
|   \-- synthetic-load
|       |-- load-generator
|       |   |-- Dockerfile
|       |   |-- generator.py
|       |   \-- requirements.txt
|       |-- target-app
|       |   |-- app.py
|       |   |-- Dockerfile
|       |   \-- requirements.txt
|       |-- .env.example
|       |-- docker-compose.yml
|       \-- README.md
|-- design
|   \-- prompts
|       |-- phase-4-assets.md
|       |-- phase-9-sdk-assets.md
|       \-- README.md
|-- docs
|   |-- api
|   |   \-- README.md
|   |-- architecture
|   |   \-- OVERVIEW.md
|   |-- backend
|   |   |-- api-surface.md
|   |   \-- README.md
|   |-- billing
|   |   \-- README.md
|   |-- diagrams
|   |   \-- README.md
|   |-- directory-structure
|   |   \-- README.md
|   |-- frontend
|   |   |-- design-system.md
|   |   |-- pages-and-routing.md
|   |   \-- README.md
|   |-- operations
|   |   \-- README.md
|   |-- sdk
|   |   \-- OVERVIEW.md
|   |-- sdk-modules
|   |   \-- README.md
|   |-- security
|   |   \-- README.md
|   |-- phase-0-foundation.md
|   \-- README.md
|-- packages
|   |-- contracts
|   |   |-- src
|   |   |   \-- index.ts
|   |   |-- package.json
|   |   |-- README.md
|   |   \-- tsconfig.json
|   |-- sdk-ai-core
|   |   |-- examples
|   |   |   \-- basic.ts
|   |   |-- src
|   |   |   \-- index.ts
|   |   |-- tests
|   |   |   \-- index.test.ts
|   |   |-- package.json
|   |   |-- README.md
|   |   \-- tsconfig.json
|   |-- sdk-billing-metering
|   |   |-- examples
|   |   |   \-- basic.ts
|   |   |-- src
|   |   |   \-- index.ts
|   |   |-- tests
|   |   |   \-- index.test.ts
|   |   |-- package.json
|   |   |-- README.md
|   |   \-- tsconfig.json
|   |-- sdk-node
|   |   |-- examples
|   |   |   \-- basic.ts
|   |   |-- src
|   |   |   \-- index.ts
|   |   |-- tests
|   |   |   \-- index.test.ts
|   |   |-- package.json
|   |   |-- README.md
|   |   \-- tsconfig.json
|   |-- sdk-python
|   |   |-- examples
|   |   |   \-- basic.py
|   |   |-- src
|   |   |   \-- aegiscloud_sdk
|   |   |       |-- __init__.py
|   |   |       |-- client.py
|   |   |       \-- types.py
|   |   |-- tests
|   |   |   \-- test_client.py
|   |   |-- pyproject.toml
|   |   \-- README.md
|   |-- sdk-recsys
|   |   |-- examples
|   |   |   \-- basic.ts
|   |   |-- src
|   |   |   \-- index.ts
|   |   |-- tests
|   |   |   \-- index.test.ts
|   |   |-- package.json
|   |   |-- README.md
|   |   \-- tsconfig.json
|   |-- sdk-web
|   |   |-- examples
|   |   |   \-- basic.ts
|   |   |-- src
|   |   |   \-- index.ts
|   |   |-- tests
|   |   |   \-- index.test.ts
|   |   |-- package.json
|   |   |-- README.md
|   |   \-- tsconfig.json
|   |-- shared-types
|   |   |-- src
|   |   |   \-- index.ts
|   |   |-- package.json
|   |   |-- README.md
|   |   \-- tsconfig.json
|   \-- shared-utils
|       |-- src
|       |   \-- index.ts
|       |-- package.json
|       |-- README.md
|       \-- tsconfig.json
|-- public
|   |-- file.svg
|   |-- globe.svg
|   |-- next.svg
|   |-- vercel.svg
|   \-- window.svg
|-- scripts
|   \-- run-playwright.mjs
|-- services
|   |-- analytics
|   |   |-- __init__.py
|   |   \-- service.py
|   |-- audit
|   |   |-- __init__.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- auth
|   |   |-- __init__.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- billing
|   |   |-- __init__.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- communication
|   |   |-- models.py
|   |   \-- service.py
|   |-- demo
|   |   \-- service.py
|   |-- deployments
|   |   \-- __init__.py
|   |-- mcp
|   |   |-- __init__.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- orchestration
|   |   |-- __init__.py
|   |   |-- interfaces.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- policies
|   |   \-- __init__.py
|   |-- portal
|   |   |-- service.py
|   |   \-- surfaces.py
|   |-- projects
|   |   |-- __init__.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- providers
|   |   |-- __init__.py
|   |   |-- interfaces.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- runtime_graph
|   |   |-- __init__.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- runtime-graph
|   |   \-- README.md
|   |-- savings
|   |   |-- __init__.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- telemetry
|   |   |-- __init__.py
|   |   |-- models.py
|   |   |-- rate_limit.py
|   |   \-- service.py
|   |-- tenants
|   |   |-- __init__.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- workspaces
|   |   |-- __init__.py
|   |   |-- models.py
|   |   \-- service.py
|   |-- __init__.py
|   |-- database.py
|   \-- utils.py
|-- src
|   |-- app
|   |   |-- about
|   |   |   \-- page.tsx
|   |   |-- api
|   |   |   |-- app
|   |   |   |   |-- api-keys
|   |   |   |   |   \-- route.ts
|   |   |   |   |-- audit
|   |   |   |   |   \-- export
|   |   |   |   |       \-- route.ts
|   |   |   |   |-- communication
|   |   |   |   |   \-- threads
|   |   |   |   |       |-- [threadId]
|   |   |   |   |       |   \-- messages
|   |   |   |   |       |       \-- route.ts
|   |   |   |   |       \-- route.ts
|   |   |   |   |-- live
|   |   |   |   |   \-- route.ts
|   |   |   |   \-- sdk-bundle
|   |   |   |       \-- route.ts
|   |   |   |-- app-auth
|   |   |   |   |-- csrf
|   |   |   |   |   \-- route.ts
|   |   |   |   |-- login
|   |   |   |   |   \-- route.ts
|   |   |   |   \-- logout
|   |   |   |       \-- route.ts
|   |   |   |-- contact
|   |   |   |   \-- route.ts
|   |   |   \-- sdk-bundles
|   |   |       \-- [slug]
|   |   |           \-- route.ts
|   |   |-- app
|   |   |   |-- [section]
|   |   |   |   \-- page.tsx
|   |   |   |-- layout.tsx
|   |   |   |-- loading.tsx
|   |   |   \-- page.tsx
|   |   |-- contact
|   |   |   \-- page.tsx
|   |   |-- login
|   |   |   \-- page.tsx
|   |   |-- observability
|   |   |   \-- page.tsx
|   |   |-- platform
|   |   |   \-- page.tsx
|   |   |-- pricing
|   |   |   \-- page.tsx
|   |   |-- privacy
|   |   |   \-- page.tsx
|   |   |-- product
|   |   |   \-- page.tsx
|   |   |-- sdk
|   |   |   |-- packages
|   |   |   |   |-- [slug]
|   |   |   |   |   \-- page.tsx
|   |   |   |   \-- page.tsx
|   |   |   \-- page.tsx
|   |   |-- security
|   |   |   \-- page.tsx
|   |   |-- solutions
|   |   |   \-- page.tsx
|   |   |-- terms
|   |   |   \-- page.tsx
|   |   |-- favicon.ico
|   |   |-- globals.css
|   |   |-- layout.tsx
|   |   |-- opengraph-image.tsx
|   |   |-- page.tsx
|   |   |-- robots.ts
|   |   |-- sitemap.ts
|   |   \-- twitter-image.tsx
|   |-- components
|   |   |-- app
|   |   |   |-- app-sidebar.tsx
|   |   |   |-- app-topbar.tsx
|   |   |   |-- communication-panel.tsx
|   |   |   |-- copy-button.tsx
|   |   |   |-- dashboard-surface-view.tsx
|   |   |   |-- database-explorer-panel.tsx
|   |   |   |-- integrations-panel.tsx
|   |   |   |-- login-form.tsx
|   |   |   |-- logout-button.tsx
|   |   |   |-- portal-live-bridge.tsx
|   |   |   |-- portal-page-view.tsx
|   |   |   \-- portal-state.tsx
|   |   |-- layout
|   |   |   |-- page-scaffold.tsx
|   |   |   |-- root-frame.tsx
|   |   |   |-- site-footer.tsx
|   |   |   \-- site-header.tsx
|   |   |-- sections
|   |   |   |-- action-loop.tsx
|   |   |   |-- architecture-stack.tsx
|   |   |   |-- capability-grid.tsx
|   |   |   |-- code-block.tsx
|   |   |   |-- contact-form.tsx
|   |   |   |-- cta-band.tsx
|   |   |   |-- dashboard-preview.tsx
|   |   |   |-- faq-list.tsx
|   |   |   |-- lazy-dashboard-preview.tsx
|   |   |   |-- mode-comparison.tsx
|   |   |   |-- observability-console.tsx
|   |   |   |-- page-intro.tsx
|   |   |   \-- section-heading.tsx
|   |   \-- ui
|   |       |-- accordion.tsx
|   |       |-- badge.tsx
|   |       |-- breadcrumb.tsx
|   |       |-- button.tsx
|   |       |-- calendar.tsx
|   |       |-- card.tsx
|   |       |-- chart.tsx
|   |       |-- command.tsx
|   |       |-- dialog.tsx
|   |       |-- drawer.tsx
|   |       |-- input.tsx
|   |       |-- popover.tsx
|   |       |-- resizable.tsx
|   |       |-- scroll-area.tsx
|   |       |-- separator.tsx
|   |       |-- sheet.tsx
|   |       |-- skeleton.tsx
|   |       |-- sonner.tsx
|   |       |-- table.tsx
|   |       |-- tabs.tsx
|   |       |-- textarea.tsx
|   |       \-- tooltip.tsx
|   |-- content
|   |   |-- about.ts
|   |   |-- contact.ts
|   |   |-- home.ts
|   |   |-- observability.ts
|   |   |-- platform.ts
|   |   |-- pricing.ts
|   |   |-- product.ts
|   |   |-- sdk.ts
|   |   |-- sdk-catalog.ts
|   |   |-- security.ts
|   |   |-- site.ts
|   |   \-- solutions.ts
|   \-- lib
|       |-- app-navigation.ts
|       |-- app-portal.ts
|       |-- app-session.ts
|       |-- backend-api.ts
|       |-- browser-csrf.ts
|       |-- button-styles.ts
|       |-- dashboard-types.ts
|       |-- metadata.ts
|       |-- portal-types.ts
|       |-- route-security.ts
|       |-- sdk-bundles.ts
|       |-- security-constants.ts
|       \-- utils.ts
|-- tests
|   |-- smoke.spec.ts
|   \-- worker-runtime.test.ts
|-- .gitignore
|-- 00_MASTER_PROMPT_AEGISCLOUD_WEBSITE.md
|-- 01_PHASED_EXECUTION_PROMPTS.md
|-- 02_CODex_EXECUTION_RULES.md
|-- 03_PROJECT_CONTEXT_SYSTEM.md
|-- AegisCloud Design Director.md
|-- components.json
|-- eslint.config.mjs
|-- next.config.ts
|-- next-env.d.ts
|-- package.json
|-- playwright.config.ts
|-- pnpm-lock.yaml
|-- pnpm-workspace.yaml
|-- postcss.config.mjs
|-- PROJECT_CONTEXT.md
|-- pyproject.toml
|-- README.md
|-- requirements.lock
|-- TASKS.md
|-- tsconfig.base.json
|-- tsconfig.json
\-- vitest.config.ts
```

## How To Read This Tree

### `src/`

The root frontend app. This is where public pages, portal pages, route handlers, shared UI, and frontend helper libraries live.

### `apps/api/`

The FastAPI control plane. Read this after `src/` if you want to trace any portal or SDK request end to end.

### `services/`

The real backend domain logic. Router files mostly delegate into these modules.

### `packages/`

The SDK and shared package family. This folder is important both for external integrators and for the public `/sdk` surfaces.

### `apps/worker/` and `apps/agent-runtime/`

These are small today, but architecturally important. They show the intended deferred-execution and agent-runtime boundaries.

### `demo/`

Synthetic load tooling used to create realistic signals for the portal and demos.

### `docs/`

Documentation, both older phase notes and the new detailed subsystem reports.

## Important Interpretation Notes

- `services/runtime_graph` is the importable Python package.
- `services/runtime-graph/README.md` exists as a compatibility/documentation pointer.
- The repo includes both public and authenticated frontend concerns in one Next.js app.
- The portal depends heavily on the backend; it is not a static mock UI.
- The SDK packages are first-class code, tests, examples, and documentation, not placeholder folders.
