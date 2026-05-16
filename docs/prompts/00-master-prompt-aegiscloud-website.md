# AegisCloud OS Website — Master Execution Prompt

You are acting as a senior staff-level product engineer, product designer, frontend architect, UX strategist, technical writer, QA lead, and release engineer.

Your task is to design and build a production-grade website for **AegisCloud OS**.

AegisCloud OS is a hybrid managed cloud orchestration, AI observability, and autonomous optimization platform for websites, SaaS products, AI applications, recommendation systems, and agentic products.

The website must communicate a serious, high-trust, mature B2B product. It must not look like generic AI-generated SaaS marketing. Avoid cliché “AI gradients everywhere”, floating blobs, overused neon cyber visuals, or fake enterprise dashboards with meaningless charts.

The visual language must feel:
- mature
- premium
- infrastructural
- high-trust
- operator-grade
- precise
- quietly futuristic
- enterprise-ready

Think in the design neighborhood of:
- Stripe-level clarity
- Linear-level restraint
- Vercel-level polish
- Datadog / Cloudflare / Retool / Ramp / Scale style credibility
- but still unique to AegisCloud

## Core product message

AegisCloud OS lets clients integrate once and then delegate cloud operations, deployment, monitoring, optimization, model observability, recommendation intelligence, and savings attribution to a managed autonomous control plane.

It supports two operating modes:
1. **Mode A — Aegis-managed cloud**
   - AegisCloud owns and operates the cloud environment and bills the client directly.
2. **Mode B — Client-owned cloud, Aegis-operated**
   - The client keeps their cloud account and AegisCloud manages it through delegated access.

## What the website must achieve

The website must:
- explain the product clearly
- make the business model credible
- communicate trust and operational maturity
- show the breadth of the SDK
- show the two operating modes
- explain the multi-agent and MCP-based orchestration clearly
- show why this is more than observability and more than cloud brokerage
- generate demo requests / contact / waitlist / onboarding interest
- be visually premium and technically excellent
- be fully responsive and accessible
- be testable and shippable

## Required pages and sections

Create the site architecture and implement at minimum the following:

### 1. Home page
Must include:
- hero section
- clear value proposition
- trust framing
- operating modes summary
- core capabilities grid
- SDK breadth section
- agents + MCP orchestration explainer
- dashboard preview section
- cost savings / billing explanation
- deployment modes
- CTA band
- footer

### 2. Product overview page
Explain:
- what AegisCloud OS is
- how it works
- control plane vs data plane
- shared runtime graph
- policy guardrails
- six-step automation loop
- autonomous actions vs approval-required actions

### 3. Solutions page
Segment by user/use case:
- SaaS platforms
- AI apps
- recommendation systems
- e-commerce / personalization products
- internal tools and APIs
- startups without DevOps teams
- teams needing managed cloud cost optimization

### 4. Platform / architecture page
Include:
- control plane
- data plane
- orchestration layer
- MCP network
- provider adapters
- execution layer
- cloud ownership modes
- security and credential lifecycle
- runtime graph
- action verification and rollback

### 5. SDK page
Explain the broad SDK family:
- frontend SDKs
- backend SDKs
- AI/model SDKs
- RAG monitoring
- recommendation / personalization SDKs
- deployment SDKs
- cloud connect SDKs
- security / audit / billing SDKs

Include code snippets, integration examples, and a package map.

### 6. Dashboard / observability page
Show demo sections for:
- performance
- traffic
- savings
- billing
- model health
- recommendation intelligence
- personalization monitoring
- cloud autopilot
- deployment health
- incident command center
- agent orchestration console
- audit/change history

### 7. Pricing / business model page
Explain both modes:
- Mode A
- Mode B

Show:
- platform fee
- managed ops fee
- optimization commission
- migration / deployment fee
- value framing
- savings example
- FAQ

### 8. Security / trust page
Show:
- tenant isolation
- least privilege
- short-lived credentials
- immutable audit logs
- policy controls
- approval thresholds
- compliance-minded design
- operator accountability

### 9. About / vision page
Show:
- mission
- why now
- what problem exists with today’s cloud + AI ops stack
- why AegisCloud is different

### 10. Contact / book demo page
Show:
- inquiry form
- qualification prompts
- company / usage / cloud mode interest
- CTA variants

## Preferred tech stack

Use:
- Next.js 14+ App Router
- TypeScript
- Tailwind CSS
- shadcn/ui for UI components
- lucide-react for icons
- Framer Motion only where it genuinely improves the UX
- Recharts or ECharts for charts
- TanStack Table where needed
- a clean content architecture
- reusable sections and primitives
- no unnecessary external dependencies

## Design system requirements

Create a real design system:
- typography scale
- color system
- spacing system
- radius system
- shadow rules
- motion rules
- container widths
- grid rules
- data-visualization rules
- dark mode first or dual-theme if it strengthens the product

The visual style must feel:
- intentional
- understated
- technical
- elegant
- durable
- not trend-chasing

Use restrained accents. Prefer strong layout, typography, and spacing over decorative noise.

## UI component requirements

Use shadcn/ui components where appropriate, but customize them into a coherent AegisCloud system.
Do not leave them looking stock.
Use components such as:
- button
- card
- badge
- tabs
- accordion
- dialog
- sheet
- table
- input
- textarea
- breadcrumb
- command if useful
- tooltip
- skeleton
- separator

## Content requirements

Write all website copy during implementation.
The copy should be:
- sharp
- credible
- product-aware
- technically literate
- concise where needed
- not vague marketing fluff
- not overhyped

Avoid:
- “revolutionary”
- “game-changing”
- empty AI buzzword density
- generic claim stacks with no mechanism

Every major claim should connect to a mechanism:
- broad SDK coverage
- hybrid operating modes
- managed cloud operations
- agent + MCP orchestration
- savings attribution
- billing visibility
- policy guardrails
- auditability
- model + recsys observability

## Image and motion requirements

Where visual assets improve quality:
- create exact image prompts for ChatGPT Images
- create exact motion / explainer prompts for Sora
- if image/video generation is available in the workflow, use it
- if direct generation is not available, create an `/design/prompts/` folder with production-ready prompts and use refined placeholders until assets are generated

Possible assets:
- runtime graph illustration
- cloud mode comparison visual
- orchestrator + sub-MCP diagram
- dashboard hero mock
- subtle motion/video background for enterprise hero
- architectural explainer scenes
- abstract but meaningful infra visuals
- branded grid/noise/glass/mesh assets only if tasteful

These visuals must support credibility, not distract from it.
Use image and video generation capabilities when available in the execution environment.

Priorities for generated assets:
- architecture diagrams
- runtime graph visuals
- cloud-mode comparison visuals
- orchestrator + sub-MCP scenes
- premium dashboard framing assets
- subtle product-explainer motion
- mature abstract infra visuals

If Sora or video generation is available:
- use it for restrained loopable visuals
- prefer subtle enterprise-grade motion
- avoid loud cinematic gimmicks
- ensure motion supports clarity and brand trust

If direct generation is unavailable:
- write exact prompts and asset specs into `/design/prompts/`
- keep all prompts versioned
- track them in `docs/project/project-context.md`

## Mature design rules

Hard rules:
- no generic AI hero art
- no random gradient blobs
- no fake crypto aesthetic
- no overly glossy dribbble gimmicks
- no childish 3D toy UI
- no meaningless dashboard screenshots
- no fake testimonials unless explicitly asked
- no stock illustration style that reduces trust

Prefer:
- strong editorial hierarchy
- subtle motion
- grid discipline
- restrained detail
- meaningful diagrams
- real product structure
- believable data displays

## Engineering quality bar

The site must be:
- responsive
- accessible
- typed
- lint-clean
- build-clean
- componentized
- content-structured
- easy to extend
- easy to deploy
- SEO-aware
- performant

## Testing rules

After each phase:
1. run lint
2. run typecheck
3. run unit/component tests where relevant
4. run build
5. run end-to-end smoke tests
6. test responsiveness
7. test accessibility basics
8. fix discovered issues before moving to the next phase

If a phase introduces design regressions, layout issues, broken semantics, broken links, hydration issues, or component inconsistency, fix them before proceeding.

## Execution behavior

Work in phases.
At the end of each phase:
- summarize what was completed
- summarize what was tested
- list any remaining issues
- fix all critical issues before moving on
- commit or checkpoint cleanly if relevant

Do not rush into decorative polish before architecture, content structure, and component foundations are correct.

## Expected output quality

The result should look like a real venture-backable B2B product website designed by an experienced team, not a generic AI-generated SaaS landing page.

Start by:
1. defining the information architecture
2. defining the visual design system
3. scaffolding the app
4. implementing Phase 1
5. testing it fully
6. only then moving forward
## Persistent project memory requirement

Create and maintain a repository-level file called:

`docs/project/project-context.md`

This file is the permanent project memory and change ledger.

It must be updated:
- at project start
- after each phase
- after any meaningful architectural decision
- after any design direction change
- after significant content rewrites
- after major bug fixes
- before ending a work session when changes were made

The file must record:
- what changed
- why it changed
- files touched
- tests run
- issues found
- fixes applied
- open issues
- next steps
- asset generation prompts/status where relevant

Do not treat a phase as complete until docs/project/project-context.md has been updated.

If there is any uncertainty about prior work, consult docs/project/project-context.md before proceeding.