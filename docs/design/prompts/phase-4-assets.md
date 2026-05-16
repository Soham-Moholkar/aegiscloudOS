# Phase 4 Asset Prompts

Status:
- image generation: blocked in-session because `OPENAI_API_KEY` is not set
- video generation: blocked in-session because `OPENAI_API_KEY` is not set
- fallback: use these prompts as the versioned source of truth until live generation is available

## Prompt version
- version: `v1`
- date: `2026-03-11`

## Image prompts

### 1. Runtime graph visual
- use case: `infographic-diagram`
- asset type: homepage or product-page architecture visual
- prompt:
  `Use case: infographic-diagram
  Asset type: enterprise website architecture visual
  Primary request: a refined systems diagram showing a managed control plane connected to application services, cloud resources, model systems, recommendation pipelines, billing visibility, and audit history
  Style/medium: premium technical diagram for a B2B infrastructure company
  Composition/framing: wide horizontal layout with clear labeled zones, strong spacing discipline, and generous negative space
  Lighting/mood: calm, precise, high-trust
  Color palette: deep slate background, steel blue, muted teal, warm sand highlights
  Constraints: no neon cyber aesthetics, no blob gradients, no fake dashboards, no stock illustration style, no watermarks
  Avoid: clutter, excessive glow, overdecorated arrows, childish 3D elements`

### 2. Cloud mode comparison visual
- use case: `infographic-diagram`
- asset type: homepage operating-mode section
- prompt:
  `Use case: infographic-diagram
  Asset type: enterprise comparison visual
  Primary request: a side-by-side visual comparing two cloud operating modes, one where the platform provider owns and operates the environment and one where the client retains cloud-account ownership while the provider operates through delegated access
  Style/medium: sober enterprise systems illustration
  Composition/framing: balanced split layout with labeled columns, minimal iconography, and clear trust signals
  Lighting/mood: restrained, technical, premium
  Color palette: deep slate, steel blue, muted teal, pale neutral text
  Constraints: no cartoon clouds, no glowing AI motifs, no fake charts, no watermark
  Avoid: generic SaaS hero art, random gradients, noisy backgrounds`

### 3. Dashboard framing asset
- use case: `ui-mockup`
- asset type: subtle homepage or observability-page support visual
- prompt:
  `Use case: ui-mockup
  Asset type: enterprise dashboard support asset
  Primary request: a believable operator dashboard frame for cloud operations, AI observability, billing visibility, and audit history
  Style/medium: production-grade interface mockup with clean information hierarchy
  Composition/framing: wide monitor-like crop, understated depth, realistic panel structure
  Lighting/mood: calm, precise, high-trust
  Color palette: deep slate surfaces, steel blue charts, muted teal highlights, warm sand for savings callouts
  Constraints: no lorem ipsum, no fake crypto aesthetic, no exaggerated glow, no watermark
  Avoid: meaningless analytics widgets, noisy glassmorphism, colorful arcade palette`

## Video prompts

### 1. Enterprise hero loop
- use case: product teaser
- prompt:
  `Use case: enterprise website hero loop
  Primary request: a subtle loopable motion scene that suggests a managed control plane coordinating cloud operations, model health, deployment state, and savings attribution
  Scene/background: dark technical environment with layered panels and restrained spatial depth
  Subject: abstract system cards, signals, and diagram lines moving with precision
  Action: slow structural transitions between control plane, cloud mode, and audit views
  Camera: locked-off wide shot with minimal parallax
  Lighting/mood: quiet, premium, operator-grade
  Color palette: deep slate, steel blue, muted teal, warm sand accents
  Style/format: clean enterprise motion graphic
  Timing/beats: gentle four-second loop with no sudden movement
  Constraints: no cinematic spectacle, no neon sci-fi effects, no text overlays
  Avoid: flicker, fast camera motion, blob animation, glossy hype-video tropes`

### 2. Architecture explainer clip
- use case: product explainer
- prompt:
  `Use case: product explainer loop
  Primary request: a restrained animated architecture scene showing a control plane, MCP orchestration layer, provider adapters, execution controls, and audit ledger
  Scene/background: dark premium systems backdrop
  Subject: labeled architectural zones and clean connector motion
  Action: signal moves from telemetry collection to policy routing to execution to audit
  Camera: static composition with subtle push-in only if necessary
  Lighting/mood: calm, precise, trustworthy
  Color palette: deep slate, steel blue, muted teal, neutral text
  Style/format: enterprise motion design
  Timing/beats: four-second loop, one clear sequence
  Constraints: no people, no dialogue, no logos, no watermarks
  Avoid: flashy transitions, clutter, excessive arrow motion`
