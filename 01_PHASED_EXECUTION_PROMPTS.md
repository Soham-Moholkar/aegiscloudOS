# AegisCloud OS Website — Phase Execution Prompts

Use the following phases in order. Do not skip testing after any phase.

---

## Phase 0 — Discovery, IA, and Design System

Goal:
Create the full website plan before building major UI.

Tasks:
- derive the final page map
- derive site navigation
- define user journeys
- define CTA strategy
- define reusable content blocks
- define component inventory
- define design tokens
- define chart and table styling rules
- define icon usage
- define motion principles
- define asset strategy
- define placeholder/content strategy
- define testing strategy
- define file/folder architecture

Deliverables:
- sitemap
- content architecture
- design system specification
- component inventory
- implementation plan
- folder structure plan

Testing:
- verify project scaffolding
- verify base app runs
- verify theme and tokens compile
- verify no broken imports
- verify starter routes work

Exit criteria:
- design system is locked enough to build confidently
- page map is clear
- no major architectural ambiguity remains

---

## Phase 1 — App Scaffold + Core Marketing Foundation

Goal:
Build the core shell and first polished experience.

Tasks:
- initialize Next.js project
- configure TypeScript, Tailwind, shadcn/ui
- create global layout
- create nav and footer
- create design tokens
- create core reusable sections
- implement homepage hero and above-the-fold sections
- implement trust/value proposition sections
- implement CTA patterns
- create responsive shell
- create dark mode if chosen

Testing:
- lint
- typecheck
- build
- smoke-test homepage
- test nav/footer responsiveness
- test keyboard navigation
- test contrast and semantic landmarks

Exit criteria:
- homepage shell is strong
- design looks mature
- reusable components are solid

---

## Phase 2 — Product, Platform, and SDK Pages

Goal:
Build the pages that explain the product deeply.

Tasks:
- implement Product page
- implement Platform / Architecture page
- implement SDK page
- create diagrams/visual sections
- add code blocks and package maps
- explain control plane, data plane, runtime graph
- explain modes A and B
- explain MCP orchestration and six-step loop

Testing:
- lint
- typecheck
- build
- content QA
- mobile layout QA
- code snippet formatting QA
- route and link QA
- accessibility QA for headings, lists, and code blocks

Exit criteria:
- product narrative is clear
- SDK breadth is convincing
- architecture communication is strong

---

## Phase 3 — Dashboard, Pricing, Security, and Solutions

Goal:
Build the conversion-critical pages and product credibility pages.

Tasks:
- implement Dashboard page with believable demo UI
- implement Pricing page
- implement Security / Trust page
- implement Solutions page
- implement business model explanation
- show savings examples
- show client outcomes
- create advanced charts/tables/cards
- ensure charts support the content rather than distract from it

Testing:
- lint
- typecheck
- build
- responsive dashboard testing
- chart rendering checks
- table overflow checks
- pricing-page accuracy review
- accessibility checks for data displays

Exit criteria:
- pricing/business model feels credible
- dashboard visuals look real
- trust posture is strong

---

## Phase 4 — Contact, About, Final Content, and Asset Pass

Goal:
Complete brand and conversion surfaces.

Tasks:
- implement About page
- implement Contact / Book Demo page
- refine home page with complete narrative
- generate or prepare prompts for images/video assets
- integrate tasteful assets if available
- refine microcopy
- refine empty states
- refine transitions
- add SEO metadata
- add social preview polish
- refine footer and legal placeholders

Testing:
- lint
- typecheck
- build
- form validation testing
- route crawl
- metadata checks
- broken-link checks
- content proofreading
- responsive QA across breakpoints

Exit criteria:
- full site content is present
- contact funnel is usable
- content polish is at production standard

---

## Phase 5 — QA, Performance, Accessibility, and Launch Readiness

Goal:
Make the site launch-ready.

Tasks:
- full visual pass
- consistency pass
- accessibility pass
- performance pass
- remove dead code
- optimize bundles/assets
- refine loading states
- fix layout edge cases
- add final documentation
- create deployment notes

Testing:
- full lint/typecheck/build
- Playwright smoke suite
- Lighthouse checks
- accessibility checks
- responsive checks
- no console errors
- no hydration issues
- no 404 internal links
- no visible unfinished placeholders unless explicitly intentional

Exit criteria:
- site is launch-ready
- design is cohesive
- UX is polished
- codebase is maintainable