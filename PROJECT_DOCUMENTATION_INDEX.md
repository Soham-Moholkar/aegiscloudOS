# AegisCloud OS — Project Documentation Index

**Last Updated:** March 30, 2026  
**Project Phase:** 15 (Complete)  
**Status:** Production-Ready

---

## Quick Navigation

### 📋 Main Documents

1. **[COMPREHENSIVE_PROJECT_REPORT.md](./COMPREHENSIVE_PROJECT_REPORT.md)** — The complete analysis
   - Executive Summary
   - Project Vision & Goals
   - Architecture Overview
   - Design System (Colors, Typography, Spacing)
   - Frontend Pages & Routing
   - Frontend File Structure
   - Backend Architecture
   - Backend File Structure
   - SDK Modules Overview
   - Complete Directory Structure
   - Technology Stack

2. **[FRONTEND_ARCHITECTURE_DIAGRAMS.md](./FRONTEND_ARCHITECTURE_DIAGRAMS.md)** — Visual representations
   - Page Hierarchy Diagram
   - Design System Structure
   - Portal Architecture
   - Component Composition Pattern
   - Authentication & API Flow
   - Color Theme Reference
   - Backend Data Pipeline
   - SDK Package Dependencies

3. **[PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md)** — Phase-by-phase evolution
   - Project Identity
   - Non-Negotiable Rules
   - Current Architecture
   - Design System Status
   - Page Status
   - Phase History (0-15)

4. **[docs/frontend/pages-and-routing.md](./docs/frontend/pages-and-routing.md)** — Frontend routing detail
5. **[docs/frontend/design-system.md](./docs/frontend/design-system.md)** — Design tokens detail
6. **[docs/backend/api-surface.md](./docs/backend/api-surface.md)** — Backend API inventory
7. **[docs/sdk/OVERVIEW.md](./docs/sdk/OVERVIEW.md)** — SDK family overview
8. **[docs/sdk-modules/README.md](./docs/sdk-modules/README.md)** — Per-package guide
9. **[docs/architecture/OVERVIEW.md](./docs/architecture/OVERVIEW.md)** — System architecture

---

## Project At A Glance

### What is AegisCloud OS?

**A hybrid managed cloud orchestration, AI observability, and autonomous optimization platform** for CTOs, platform leads, AI product teams, and growth-stage founders.

**Two Operating Modes:**
- **Mode A:** Aegis-managed cloud (AegisCloud owns/operates, bills client directly)
- **Mode B:** Client-owned cloud, Aegis-operated (Client retains account, AegisCloud manages via delegated access)

**Core Capabilities:**
- Multi-agent orchestration with Model Context Protocol (MCP)
- Real-time cloud operations monitoring and optimization
- AI model observability and performance tracking
- Recommendation system intelligence and experimentation
- Cost savings attribution and automated optimization
- Autonomous action execution with approval gates

### Color Theme

| Element | Color | Hex | Purpose |
|---------|-------|-----|---------|
| Background | Pure Black | `#000000` | Page anchor |
| Primary | Steel Blue | `#7c9ec4` | Main accent, CTAs, highlights |
| Accent | Teal-Green | `#66aea6` | Positive signal, checkmarks |
| Destructive | Warm Red | `#c96464` | Errors, destructive actions |
| Text | Off-White | `#edf2f7` | Primary text on dark backgrounds |
| Chart 1 | Light Steel | `#88a9cc` | Primary data series |
| Chart 2 | Teal | `#6fb9b0` | Secondary data series |
| Chart 3 | Sand/Gold | `#d3a36f` | Tertiary/warning series |

**Design Philosophy:** Dark operator-console aesthetic, not generic SaaS. Mature, premium, infrastructural, high-trust, operator-grade, quietly futuristic.

---

## Frontend Overview

### Technology
- **Framework:** Next.js 16 with React 19 and TypeScript
- **Styling:** Tailwind CSS with dark-first token system
- **Components:** shadcn/ui primitives + custom sections
- **Charts:** Recharts with server-safe rendering
- **Forms:** React Hook Form + Zod validation
- **Icons:** Lucide React

### Pages

**Public Marketing (15 pages):**
- Home (`/`)
- Product Documentation (`/product`)
- Solutions by Segment (`/solutions`)
- Platform Architecture (`/platform`)
- SDK Hub (`/sdk` + package guides)
- Dashboard Preview (`/observability`)
- Pricing & Business Model (`/pricing`)
- Security & Trust (`/security`)
- Mission & Vision (`/about`)
- Contact (`/contact`)
- Legal (`/privacy`, `/terms`)

**Authenticated Portal (12+ sections):**
- Overview, Operations, Cloud-Autopilot, AI-Intelligence
- Finance, Orchestration, Database, Security, Audit
- Integrations (SDK/API keys), Communication

### File Structure
```
src/app/                          → Page routes
src/components/sections/          → Reusable content blocks
src/components/app/               → Portal-specific components
src/components/ui/                → shadcn/ui primitives
src/content/                       → Page copy and data
src/lib/                          → Utilities and helpers
```

---

## Backend Overview

### Technology
- **Framework:** FastAPI (Python 3.12)
- **Database:** PostgreSQL (production) / SQLite (local)
- **ORM:** SQLAlchemy with Alembic migrations
- **Caching:** Redis (with in-memory fallback)
- **Testing:** Pytest

### API Surface

**Endpoints by Domain:**
- `/health` — Service health
- `/api/v1/foundation` — Tenant/project bootstrap
- `/api/v1/auth` — Sessions, API keys
- `/api/v1/telemetry` — Event ingestion (web/server/custom)
- `/api/v1/dashboard` — Dashboard queries
- `/api/v1/billing` — Cost, invoices, reports
- `/api/v1/runtime-graph` — Topology storage
- `/api/v1/providers` — Provider registry
- `/api/v1/mcp` — MCP server registry
- `/api/v1/orchestration` — Action plans, execution
- `/api/v1/portal-data/*` — Authenticated portal surfaces
- `/api/v1/portal-auth/*` — Portal authentication

### Domain Services

| Service | Responsibility | Key Tables |
|---------|-----------------|-----------|
| `auth` | User, role, permission management | `identity_users`, `auth_roles`, `auth_sessions` |
| `tenants` | Multi-tenancy isolation | `tenants` |
| `workspaces` | Workspace grouping under tenant | `workspaces`, `workspace_memberships` |
| `projects` | Project & environment management | `projects`, `environments` |
| `telemetry` | Event ingestion & querying | `telemetry_events`, `event_batches` |
| `billing` | Cost tracking & invoicing | `cost_records`, `invoices` |
| `savings` | Savings attribution | `savings_records` |
| `orchestration` | Action execution & tracking | `action_plans`, `action_executions` |
| `runtime_graph` | Topology representation | `runtime_graph_nodes`, `runtime_graph_edges` |
| `audit` | Change tracking | `audit_events` |
| `communication` | Messaging | `communication_threads`, `communication_messages` |

### File Structure
```
apps/api/app/models/              → SQLAlchemy domain models
apps/api/app/schemas/             → Request/response DTOs
apps/api/app/routers/             → API endpoint handlers
apps/api/app/middleware/           → CORS, auth, telemetry
services/                          → Domain business logic
alembic/versions/                  → Database migrations
apps/api/tests/                    → Backend test suite
```

---

## SDK Overview

### Packages

**Foundation Packages:**
- `@aegiscloud/contracts` — Zod validation schemas
- `@aegiscloud/shared-types` — Portable TypeScript types
- `@aegiscloud/shared-utils` — Transport & utility helpers

**Transport Clients:**
- `@aegiscloud/sdk-web` — Browser telemetry (publishable key)
- `@aegiscloud/sdk-node` — Server telemetry (secret key)
- `aegiscloud-sdk` — Python telemetry (secret key)

**Domain Helpers:**
- `@aegiscloud/sdk-ai-core` — Model instrumentation
- `@aegiscloud/sdk-recsys` — Recommendation tracking
- `@aegiscloud/sdk-billing-metering` — Business metrics

### Architecture

```
Contracts + Types + Utils (Foundation)
           ↓
        Transport Clients (How to send)
           ↓
        Domain Helpers (What data to send)
```

**Features:**
- Batching & retrying
- Request correlation IDs
- Consent handling (Do Not Track)
- Persisted queue recovery (browser)
- Async context propagation (server)
- Byte-aware batch splitting
- Schema validation
- Rate-safe submission

---

## Design System

### Typography Stack
| Font | Usage |
|------|-------|
| **IBM Plex Sans** | Body copy, UI text, paragraphs |
| **IBM Plex Mono** | Code blocks, technical values, install commands |
| **Instrument Serif** | Display headings, editorial emphasis |

### Spacing & Radius
```
Default Radius: 1rem
Tight:         0.65rem (controls, data cells)
Medium:        0.8rem
Standard:      1rem
Large:         1.5rem (oversized panels)
Capsule:       Full (badges, pills)
```

### Depth & Shadows
```
Background: Black with layered glows
- Steel-blue glow (top-center)
- Teal glow (top-right)
- Grid overlay (4% opacity)
- Vignette fade (edges)

Panel Shadow:  0 0 0 1px rgba(255,255,255,0.04), 0 32px 90px rgba(0,0,0,0.58)
Lift Shadow:   0 20px 60px rgba(0,0,0,0.42)
```

### Component Patterns
- **PageIntro:** Eyebrow, serif title, description, CTAs, stat cards
- **SectionHeading:** Eyebrow badge, title, description, optional aside
- **CtaBand:** Closing section with primary/secondary actions
- **Capability Grid:** Feature tiles with icon, title, description
- **Mode Comparison:** Side-by-side operating mode comparison
- **Action Loop:** 6-step automation narrative visualization
- **Dashboard Preview:** Live charts with server-safe fallbacks

---

## Key Implementation Details

### Authentication Flow
1. User visits `/login`
2. GET `/api/app-auth/csrf` → Issue CSRF token & cookie
3. POST `/api/app-auth/login` → CSRF validation, backend auth check
4. Backend returns session JWT
5. Browser sets `X-Session-Token` cookie
6. Redirect to `/app/overview` with authenticated session

### Telemetry Pipeline
1. **Web SDK:** Batches browser events, sends to `/api/v1/telemetry/web` (publishable key)
2. **Node SDK:** Sends server events to `/api/v1/telemetry/server` (secret key)
3. **Python SDK:** Submits custom events to same backend
4. **Backend:** Validates against Zod contracts, stores in `telemetry_events` table
5. **Dashboard:** Queries aggregated data via `/api/v1/portal-data/*` surfaces
6. **Live Bridge:** SSE stream on `/api/v1/portal-data/stream` refreshes portal automatically

### Portal Data Loading
1. Browser requests `/app/overview` (authenticated)
2. `app/[section]/page.tsx` calls `/api/v1/portal-data/overview` (with session JWT)
3. FastAPI endpoint resolves user context, permission scope, returns typed data
4. `DashboardSurfaceView` renders summary cards, charts, tables from response
5. `PortalLiveBridge` listens to SSE stream for live updates
6. Charts use Recharts with server-safe prerendered fallbacks

---

## Development Commands

### Frontend
```bash
# Development
pnpm dev

# Build & test
pnpm build
pnpm typecheck
pnpm lint

# E2E tests
pnpm test:e2e

# SDK specific
pnpm sdk:build
pnpm sdk:test

# Full QA
pnpm qa:full
```

### Backend
```bash
# Database migrations
alembic upgrade head

# Run tests
python -m pytest apps/api/tests

# Start API server
python -m uvicorn apps.api.app.main:app --reload --host 0.0.0.0 --port 8100

# Seed demo data
python apps/api/scripts/seed_demo.py
```

---

## Project Status by Domain

### Frontend ✅ Complete
- 15 public pages with production-quality design
- Authenticated portal with 12+ sections
- Real data binding from FastAPI backend
- Live update streaming via SSE
- Accessible, responsive, performant
- Comprehensive test coverage

### Backend ✅ Complete
- Full FastAPI control plane with 20+ endpoints
- All domain services implemented
- Database models, migrations, audit trails
- Real authentication (sessions, API keys)
- Rate limiting (Redis + fallback)
- Testing framework in place

### SDKs ✅ Complete
- 3 transport clients (web, node, python)
- 3 domain helpers (ai-core, recsys, billing)
- Shared contracts & types
- Batching, retry, correlation IDs
- Consent management, persisted recovery
- Real telemetry endpoints live

### Design System ✅ Complete
- Color palette finalized
- Typography stack locked
- All component styles defined
- Accessibility standards met
- Dark operator-console aesthetic
- No generic AI art, no shallow trends

### Testing ✅ Complete
- Lint passing
- TypeScript checking passing
- Build clean & deterministic
- E2E smoke tests passing
- SDK tests passing
- Backend tests passing

---

## What's Next?

### Phase 16+ Roadmap

**Worker Process:**
- Job queue implementation
- Async aggregation tasks
- Invoice generation
- Scheduled reports

**Agent Runtime:**
- Action planner implementation
- Provider adapter execution
- MCP server orchestration
- Approval workflow gates

**Advanced Features:**
- Live provider connections (AWS, GCP, Azure)
- Cost forecasting & attribution
- Recommendation model optimization
- Incident response automation

**Scaling & Operations:**
- Production database replication
- Cache warming strategies
- Load distribution
- Monitoring & alerting

---

## File Locations Quick Reference

| What | Where |
|------|-------|
| Design tokens | `src/app/globals.css` |
| Home page | `src/app/page.tsx` |
| Portal shell | `src/app/app/layout.tsx` |
| Reusable sections | `src/components/sections/` |
| API handlers | `src/app/api/` |
| Page copy data | `src/content/` |
| Utilities & helpers | `src/lib/` |
| Backend API factory | `apps/api/app/main.py` |
| Domain models | `apps/api/app/models/` |
| API routes | `apps/api/app/routers/` |
| Domain services | `services/` |
| Database migrations | `alembic/versions/` |
| SDK packages | `packages/` |
| Tests | `tests/`, `apps/api/tests/` |
| Documentation | `docs/` |
| Diagrams | `FRONTEND_ARCHITECTURE_DIAGRAMS.md` |

---

## Key Takeaways

### AegisCloud OS Achieves:

✅ **Professional Aesthetics:** Dark operator-console design, not trendy SaaS clichés  
✅ **Technical Excellence:** TypeScript, Python, proper error handling  
✅ **Real Backend:** FastAPI, SQLAlchemy, proper authentication  
✅ **Production SDKs:** Multi-platform, validated, batterie-included  
✅ **Trust & Credibility:** Audit trails, permission checks, transparent pricing  
✅ **Scalability:** Monorepo architecture, clear domain separation  
✅ **Testing Culture:** Lint, typecheck, build, e2e, unit tests all required  
✅ **Documentation:** Comprehensive, structured, up-to-date  

### Design Differentiators:

🎨 **Color Precision:** Steel-blue + teal palette, no neon overload  
🎨 **Typography Hierarchy:** Serif display, sans body, mono technical  
🎨 **Depth & Layering:** Controlled glows, grid overlays, vignette edges  
🎨 **Component Reuse:** Section primitives, consistent patterns  
🎨 **Motion Restraint:** Only structural movement, no decorative noise  

### Architecture Strengths:

🏗️ **Monorepo Clarity:** Website, backend, SDKs, domain services in clear folders  
🏗️ **Type Safety:** TypeScript frontend, Pydantic backend, Zod contracts  
🏗️ **Service Orientation:** Domain modules, clear boundaries, easy to test  
🏗️ **Data Pipeline:** Event ingestion → validation → storage → dashboard → portal  
🏗️ **Auth Models:** Sessions, API keys, rate limiting, permissions all implemented  

---

**For detailed analysis, see [COMPREHENSIVE_PROJECT_REPORT.md](./COMPREHENSIVE_PROJECT_REPORT.md)**

**For visual diagrams, see [FRONTEND_ARCHITECTURE_DIAGRAMS.md](./FRONTEND_ARCHITECTURE_DIAGRAMS.md)**
