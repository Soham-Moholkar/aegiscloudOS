# Frontend Architecture

The frontend is a single Next.js App Router application that serves both the public marketing website and the authenticated product portal.

## Core Idea

The repo does not split the website and app into separate frontend codebases. Instead:

- public routes live directly under `src/app/*`
- authenticated product routes live under `src/app/app/*`
- browser-facing mutation routes live under `src/app/api/*`
- shared UI primitives, layout shells, and product panels live under `src/components/*`
- page copy and structured content live under `src/content/*`
- frontend helper logic lives under `src/lib/*`

That structure keeps brand, product explanation, download surfaces, and authenticated operations in one App Router tree.

## Rendering Model

### Public Site

- Mostly server components
- Composed from `PageIntro`, `SectionHeading`, `CtaBand`, cards, tables, and content files
- Wrapped by `src/app/layout.tsx`, which loads `RootFrame`
- `RootFrame` decides whether to render the public header/footer or leave the page inside the portal shell

### Authenticated Portal

- Server-rendered outer layout in `src/app/app/layout.tsx`
- Session token read from cookies through `src/lib/app-session.ts`
- Portal context fetched server-side through `src/lib/backend-api.ts`
- Dynamic section route at `src/app/app/[section]/page.tsx`
- Client-heavy panels for search, live updates, chart interactions, message posting, API-key creation, and database exploration

## Frontend Directory Responsibilities

### `src/app/`

- route definitions
- root layout
- route handlers
- metadata routes such as sitemap, robots, and social-image endpoints

### `src/components/layout/`

- `root-frame.tsx`: chooses public vs portal chrome
- `site-header.tsx`: public sticky header and mobile navigation
- `site-footer.tsx`: public footer and legal links
- `page-scaffold.tsx`: generic scaffold used for planned/static explanatory pages

### `src/components/sections/`

Reusable editorial/product-story building blocks used by the public site:

- hero/page-intro blocks
- CTA bands
- FAQ lists
- action-loop visualization
- architecture-stack visualization
- observability and dashboard preview panels
- contact form section

### `src/components/app/`

Portal-specific product UI:

- sidebar and topbar
- login and logout controls
- integrations panel
- communication workspace
- database explorer
- live-bridge client
- dashboard surface renderer

### `src/components/ui/`

UI primitives and wrappers built on top of Tailwind, Base UI, and shared utility helpers:

- buttons, cards, badges, tabs, sheets, dialogs
- command palette
- chart wrappers
- tables, inputs, textareas, skeletons, tooltips

### `src/content/`

Structured content for public pages:

- `home.ts`
- `product.ts`
- `platform.ts`
- `sdk.ts` and `sdk-catalog.ts`
- `pricing.ts`
- `security.ts`
- `solutions.ts`
- `about.ts`
- `contact.ts`
- `observability.ts`
- `site.ts` for navigation and page metadata structure

### `src/lib/`

Frontend-side application helpers:

- portal session access
- backend fetch wrapper and backend candidate resolution
- CSRF helpers
- portal route typing
- SDK bundle assembly
- app navigation metadata
- page metadata helpers

## Important Frontend Flows

### Public Page Flow

1. Route file under `src/app/*/page.tsx` loads structured content and reusable sections.
2. `RootFrame` adds `SiteHeader` and `SiteFooter`.
3. Styling comes from `src/app/globals.css` plus shared UI components.

### Portal Read Flow

1. `src/app/app/layout.tsx` checks session cookie.
2. It calls `fetchPortalContext()` from `src/lib/backend-api.ts`.
3. `src/app/app/[section]/page.tsx` validates the section slug.
4. The page calls `fetchPortalContext()` and `fetchDashboardSurface()`.
5. `DashboardSurfaceView` renders summary cards, charts, tables, packages, runtime graph, alerts, and feed blocks.

### Portal Write Flow

1. Client component uses `csrfFetch()` from `src/lib/browser-csrf.ts`.
2. Request hits a Next route handler under `src/app/api/*`.
3. `src/lib/route-security.ts` checks same-origin and CSRF token alignment.
4. Route handler reads the session cookie and forwards the request to FastAPI.
5. UI refreshes after success.

## Files To Read Next

- [`pages-and-routing.md`](pages-and-routing.md)
- [`design-system.md`](design-system.md)
- [`../architecture/diagrams.md`](../architecture/diagrams.md)
