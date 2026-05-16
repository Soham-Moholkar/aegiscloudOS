# Phase 9 Backend + SDK Asset Prompts

Live image generation is still blocked because `OPENAI_API_KEY` is not set. These prompts are prepared for the `imagegen` workflow and are aligned to the real backend/SDK foundations added in Phases 6-9.

## Asset 1: SDK topology hero

- use case: infographic-diagram
- asset type: SDK page supporting visual
- target size: 1792x1024
- prompt:

```text
Use case: infographic-diagram
Asset type: enterprise SDK topology visual for a platform landing page
Primary request: create a premium technical diagram showing the AegisCloud SDK family feeding one control plane
Scene/background: deep slate infrastructural backdrop with subtle grid depth and restrained atmospheric lighting
Subject: six labeled SDK lanes converging into a control plane core, with supporting shared-contract and shared-utils layers beneath
Style/medium: high-end product diagram, precise, editorial, enterprise, not cartoony
Composition/framing: wide horizontal composition, centered control plane core, clear left-to-right data flow, generous negative space for surrounding headline and caption
Lighting/mood: calm, technical, trustworthy, quietly futuristic
Color palette: deep slate, steel blue, muted teal, warm sand accent, minimal white linework
Text (verbatim): "sdk-web" "sdk-node" "sdk-python" "sdk-ai-core" "sdk-recsys" "sdk-billing-metering" "contracts" "shared-types" "shared-utils" "control plane"
Constraints: use legible diagram typography, no random charts, no stock-photo textures, no purple glow, no exaggerated sci-fi effects
Avoid: generic AI marketing art, busy neon, fake dashboards, cheesy holograms, clutter
```

## Asset 2: Telemetry ingestion strip

- use case: infographic-diagram
- asset type: observability/supporting architecture strip
- target size: 1600x900
- prompt:

```text
Use case: infographic-diagram
Asset type: telemetry ingestion strip for product and SDK documentation
Primary request: show browser telemetry, server telemetry, and custom events flowing through keyed ingest endpoints into validated storage and dashboard query surfaces
Scene/background: dark enterprise architecture board with soft depth and restrained linework
Subject: three ingress lanes labeled web, server, custom; validation and rate limiting stage; persisted event store; dashboard query outputs
Style/medium: polished technical illustration with exact labels and clean geometry
Composition/framing: left-to-right pipeline, each stage clearly separated, enough open space for caption overlays
Lighting/mood: precise, infrastructural, calm
Color palette: deep slate background, steel-blue path lines, muted teal validation nodes, warm sand data accents
Text (verbatim): "web" "server" "custom" "validation" "rate limit" "audit hooks" "telemetry_events" "dashboard queries"
Constraints: diagram should feel like a credible system map, not a generic SaaS funnel
Avoid: people, laptops, dashboards with fake charts, neon overload, 3D glassmorphism
```

## Asset 3: AI + recsys + billing signal collage

- use case: stylized-concept
- asset type: supporting section visual for SDK and platform pages
- target size: 1536x1024
- prompt:

```text
Use case: stylized-concept
Asset type: premium product collage showing AI, recommendation, and billing signals as one operating surface
Primary request: create an abstract-but-credible composition of model latency, ranking events, usage meters, and correlation lines unified into one system
Scene/background: dark textured control-room environment without literal people or screens
Subject: layered panels and signal traces representing model events, recommendation conversions, and metering records
Style/medium: premium semi-abstract technical render, editorial, sharp, mature
Composition/framing: asymmetrical but balanced composition with a central signal spine and three supporting domains
Lighting/mood: low-glare, precise, premium, no hype
Color palette: slate, steel blue, muted teal, sand accents, restrained white labels
Constraints: the image should feel serious and product-grade, not decorative filler
Avoid: superhero visuals, bright magenta, floating random cubes, cheap cyberpunk, gimmicky lens flares
```
