# Phase 0 Foundation

## Objective
Lock the information architecture, route strategy, design system direction, content structure, and testing discipline before the detailed marketing build begins.

## Sitemap
- `/` Home
- `/product` Product overview
- `/solutions` Solutions by audience and use case
- `/platform` Platform and architecture
- `/sdk` SDK family
- `/observability` Dashboard and observability
- `/pricing` Pricing and business model
- `/security` Security and trust
- `/about` About and vision
- `/contact` Contact and book demo

## Primary navigation
- Home
- Product
- Platform
- SDK
- Observability
- Pricing
- Security
- About
- Contact

## Secondary navigation and CTA strategy
- persistent header CTA: `Book demo`
- secondary CTA in high-intent sections: `See platform model`
- proof-oriented CTA on deep product pages: `Review architecture`
- bottom-of-page CTA bands later phases: `Talk through deployment mode`
- contact form qualification prompts: company stage, cloud ownership mode, primary workload, current ops bottleneck

## User journeys
- CTO / VP Engineering: confirm trust, operating model, and cost accountability within the first two screens.
- Platform lead: understand control plane boundaries, guardrails, delegated access, and rollback confidence.
- AI product lead: see model and recommendation observability tied to deployment and runtime operations.
- Founder / GM without deep infra staff: understand managed mode, migration help, and savings attribution without buzzword overload.

## Reusable content blocks
- editorial hero with two CTAs and proof strip
- capability grid with mechanism-backed descriptions
- dual-mode comparison section
- architecture explainer band
- product diagram panel
- chart and dashboard panel
- code sample or package map block
- FAQ accordion
- CTA band
- trust checklist block

## Component inventory
- shadcn foundation: button, badge, card, accordion, dialog, sheet, table, input, textarea, breadcrumb, tabs, tooltip, skeleton, separator
- custom layout primitives to create: section header, page hero, data panel, comparison grid, diagram card, code block, chart frame, KPI rail, footer columns
- later interactive pieces: mobile nav sheet, contact form validation, chart tabs, package map table, FAQ accordion groups

## Design system specification

### Typography
- primary: IBM Plex Sans
- technical: IBM Plex Mono
- editorial accent: Instrument Serif
- hierarchy direction: dense, high-trust body copy with selective serif emphasis rather than oversized startup headlines

### Color system
- background: deep slate-blue, not pure black
- primary: steel blue for callouts, controls, and chart anchors
- accent: muted teal for success and operator-positive states
- tertiary data accent: warm sand for savings or financial contrasts
- borders: visible but subdued, built for structured panels and dashboards

### Spacing and layout
- wide desktop containers with strong vertical breathing room
- compact spacing only inside data-heavy surfaces
- asymmetry allowed in hero and architecture sections when it increases scan quality

### Radius and shadow rules
- surfaces: medium-large radii
- controls: tighter than section containers
- shadows: layered and subtle; depth should read as infrastructure polish, not glow

### Motion principles
- use motion only for hierarchy reveals, chart transitions, or panel sequencing
- avoid autoplay spectacle and avoid decorative drift
- any motion asset must feel restrained and loop cleanly

### Chart and table styling
- believable ranges and labels only
- low-chroma palette with one clear highlight
- axis and grid lines must remain legible on dark surfaces
- tables must collapse gracefully on small screens and never rely on horizontal chaos

### Icon usage
- use lucide sparingly as structural signposts, not decoration
- keep icon stroke color aligned with the steel-blue accent or muted foreground

## Placeholder and content strategy
- Phase 0: route scaffolds with planned narrative bullets and phase ownership
- Phase 1 onward: replace scaffolds only when the full content block is ready
- no lorem ipsum; even placeholder content should describe real intent

## Asset strategy
- preferred generated assets: runtime graph, operating-mode comparison, orchestration diagram, restrained dashboard framing visual
- image generation path: use the installed `imagegen` skill if `OPENAI_API_KEY` is available and generation is practical in-session
- video generation path: use the installed `sora` skill for subtle loopable visuals if API access exists
- fallback: version exact prompts in `design/prompts/` and keep placeholders refined enough for launch-readiness

## Testing strategy
- every phase: `pnpm lint`, `pnpm typecheck`, `pnpm build`
- when routes or interactions change: browser smoke pass on desktop and mobile widths
- when forms/charts land: validation checks, overflow checks, accessibility checks, and interaction QA
- final phase: Playwright smoke suite, Lighthouse checks, console error review, internal-link crawl

## File and folder architecture
```text
/
  docs/project/project-context.md
  docs/
    phase-0-foundation.md
  design/
    prompts/
  public/
  src/
    app/
      about/
      contact/
      observability/
      platform/
      pricing/
      product/
      sdk/
      security/
      solutions/
      globals.css
      layout.tsx
      page.tsx
    components/
      layout/
      sections/
      ui/
    content/
      site.ts
    lib/
      utils.ts
```

## Implementation plan
1. Finish the scaffold, route stubs, navigation, and token system.
2. Build the homepage shell and core trust/value sections.
3. Build the explanatory product pages with diagrams and code.
4. Build the credibility pages with dashboard, pricing, security, and solutions.
5. Build the about/contact surfaces and asset prompts or generated assets.
6. Run final QA, performance, accessibility, and launch-readiness checks.
