# Frontend Pages And Routing

This file maps the page structure of the Next.js application in detail.

## Public Routes

| Route | Source file | Main structure | Purpose |
| --- | --- | --- | --- |
| `/` | `src/app/page.tsx` | hero, trust highlights, mode comparison, capability grid, action loop, SDK breadth, dashboard preview, billing example, CTA | Main product landing page |
| `/product` | `src/app/product/page.tsx` | `PageIntro`, product narrative cards, control plane vs data plane, runtime graph entities, automation loop, action policy table, CTA | Explains product mechanics |
| `/solutions` | `src/app/solutions/page.tsx` | `PageIntro`, workload-fit cards, operational levers, CTA | Explains solution fit by workload |
| `/platform` | `src/app/platform/page.tsx` | `PageIntro`, architecture stack, mode comparison, credential lifecycle, runtime graph scope, rollback steps, CTA | Explains system architecture |
| `/sdk` | `src/app/sdk/page.tsx` | `PageIntro`, package grid, chooser table, adoption notes, public vs app install split, starter bundle anatomy, CTA | Public SDK hub |
| `/sdk/packages` | `src/app/sdk/packages/page.tsx` | `PageIntro`, package index grid | Package directory page |
| `/sdk/packages/[slug]` | `src/app/sdk/packages/[slug]/page.tsx` | `PageIntro`, install card, capabilities grid, starter bundle contents, docs notes, CTA | Package detail page |
| `/observability` | `src/app/observability/page.tsx` | `PageIntro`, dashboard views, observability console preview, command center, CTA | Shows dashboard and console story |
| `/pricing` | `src/app/pricing/page.tsx` | `PageIntro`, pricing components, mode framing, savings example, FAQ, CTA | Explains commercial model |
| `/security` | `src/app/security/page.tsx` | `PageIntro`, trust pillars, credential lifecycle, compliance notes, accountability cards, CTA | Explains trust and security posture |
| `/about` | `src/app/about/page.tsx` | `PageIntro`, mission cards, stack problems, difference points, CTA | Company vision and positioning |
| `/contact` | `src/app/contact/page.tsx` | `PageIntro`, conversation tracks, `ContactForm`, supporting cards, CTA | Lead capture and qualification |
| `/login` | `src/app/login/page.tsx` | portal login form and auth entry point | Auth gateway into the portal |
| `/privacy` | `src/app/privacy/page.tsx` | legal content page | Privacy policy |
| `/terms` | `src/app/terms/page.tsx` | legal content page | Terms of service |

## Shared Public Page Composition Patterns

### `PageIntro`

Used across most top-level product pages.

- left side: eyebrow, title, description, primary CTA, secondary CTA
- right side: stat cards
- typography: display serif for headings, Plex Sans for body copy
- surface treatment: dark glass-like cards with border and shadow

### `SectionHeading`

Used before nearly every major content block.

- eyebrow badge
- large serif heading
- supporting paragraph
- optional right-side action/aside

### `CtaBand`

Used as the closing section on many pages.

- compact CTA strip
- primary and secondary actions
- keeps the end of every page conversion-oriented

## Portal Routes

The portal uses a thin route surface:

- `/app` redirects to `/app/overview`
- `/app/[section]` is the actual dynamic page route

The valid section keys are defined in `src/lib/app-portal.ts`.

| Portal route | Meaning | Special frontend behavior | Backend surface |
| --- | --- | --- | --- |
| `/app/overview` | Cross-domain summary view | standard `DashboardSurfaceView` | `/api/v1/portal-data/overview` |
| `/app/operations` | traffic, health, incidents, deploy telemetry | standard `DashboardSurfaceView` | `/api/v1/portal-data/operations` |
| `/app/cloud-autopilot` | automation, approvals, savings, rollback state | standard `DashboardSurfaceView` | `/api/v1/portal-data/cloud-autopilot` |
| `/app/ai-intelligence` | model and recommendation intelligence | standard `DashboardSurfaceView` | `/api/v1/portal-data/ai-intelligence` |
| `/app/finance` | billing, spend, savings | standard `DashboardSurfaceView` | `/api/v1/portal-data/finance` |
| `/app/orchestration` | runtime graph and action state | standard `DashboardSurfaceView` with runtime graph card | `/api/v1/portal-data/orchestration` |
| `/app/database` | scoped database explorer | `DatabaseExplorerPanel` rendered inside the dashboard surface | `/api/v1/portal-data/database` |
| `/app/security` | auth, policy, suspicious activity | standard `DashboardSurfaceView` | `/api/v1/portal-data/security` |
| `/app/audit` | change history and export | export link appears in page header | `/api/v1/portal-data/audit` |
| `/app/integrations` | SDK packages, bundles, install snippets, API-key creation | `IntegrationsPanel` rendered above dashboard content | `/api/v1/portal-data/integrations` |
| `/app/communication` | threads and messages | `CommunicationPanel` rendered above dashboard content | `/api/v1/portal-data/communication` |

## Portal Shell Files

| File | Role |
| --- | --- |
| `src/app/app/layout.tsx` | Checks session, loads context, renders sidebar and topbar |
| `src/app/app/page.tsx` | Redirects `/app` to `/app/overview` |
| `src/app/app/loading.tsx` | Portal loading state |
| `src/components/app/app-sidebar.tsx` | Section navigation grouped as Observe / Operate / Access |
| `src/components/app/app-topbar.tsx` | workspace, project, environment, range, compare, live toggle, search, command palette, notifications, refresh, logout |
| `src/components/app/dashboard-surface-view.tsx` | Main renderer for summary cards, charts, tables, runtime graph, package cards, and right rail |
| `src/components/app/portal-live-bridge.tsx` | Listens to the live SSE stream and coordinates refresh behavior |

## Next.js Route Handlers

These are browser-facing API routes inside the Next app, not the FastAPI control plane itself.

| Route | Source file | Purpose | Security note |
| --- | --- | --- | --- |
| `/api/app-auth/csrf` | `src/app/api/app-auth/csrf/route.ts` | Issue CSRF token and cookie | no-store, same-origin setup |
| `/api/app-auth/login` | `src/app/api/app-auth/login/route.ts` | Log in to portal and set session cookie | CSRF checked before backend login |
| `/api/app-auth/logout` | `src/app/api/app-auth/logout/route.ts` | Log out and clear session cookie | CSRF checked |
| `/api/app/api-keys` | `src/app/api/app/api-keys/route.ts` | Create portal API keys | requires session cookie plus CSRF |
| `/api/app/communication/threads` | `src/app/api/app/communication/threads/route.ts` | Create communication thread | requires session cookie plus CSRF |
| `/api/app/communication/threads/[threadId]/messages` | `src/app/api/app/communication/threads/[threadId]/messages/route.ts` | Post message to thread | requires session cookie plus CSRF |
| `/api/app/live` | `src/app/api/app/live/route.ts` | Proxy FastAPI SSE stream to browser | requires session cookie |
| `/api/app/sdk-bundle` | `src/app/api/app/sdk-bundle/route.ts` | Simple text bundle endpoint | public helper route |
| `/api/sdk-bundles/[slug]` | `src/app/api/sdk-bundles/[slug]/route.ts` | Build downloadable ZIP starter bundles | validates bundle slug |
| `/api/contact` | `src/app/api/contact/route.ts` | Validate and accept contact form payload | local validation only in current build |

## Metadata And Support Routes

| File | Role |
| --- | --- |
| `src/app/layout.tsx` | root metadata and app shell |
| `src/app/sitemap.ts` | sitemap generation |
| `src/app/robots.ts` | robots metadata |
| `src/app/opengraph-image.tsx` | Open Graph image generation |
| `src/app/twitter-image.tsx` | Twitter image generation |

## Where Page Text Comes From

Most public page copy is not embedded directly into giant JSX files. Instead:

- route files define the structure and layout
- `src/content/*.ts` defines the cards, stats, bullets, tables, and narrative fragments
- reusable section components render those arrays into consistent UI blocks

That split is important because it keeps page layout logic separate from content data.
