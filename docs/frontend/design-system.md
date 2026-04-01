# Frontend Design System

The visual system is defined primarily in `src/app/globals.css` and then reinforced by shared UI components under `src/components/ui/*`.

## Overall Visual Direction

The product uses a dark, operator-console style rather than a generic SaaS light theme:

- black and near-black surfaces
- cool steel-blue primary accents
- restrained teal accent color for positive signal
- muted red for destructive state
- soft glass and control-room panel layering
- serif display typography for headings, technical sans for UI copy, mono for code and install commands

The goal is not neon futurism. The goal is controlled seriousness.

## Typography

| Token | Value | Role |
| --- | --- | --- |
| `--font-plex-sans` | `"IBM Plex Sans", "Segoe UI", "Helvetica Neue", Arial, sans-serif` | primary UI and paragraph font |
| `--font-plex-mono` | `"IBM Plex Mono", "SFMono-Regular", "Cascadia Code", "Roboto Mono", monospace` | install commands, code, technical values |
| `--font-instrument-serif` | `"Instrument Serif", "Iowan Old Style", "Palatino Linotype", Georgia, serif` | hero and section headings |

Typography behavior:

- body copy is readable, technical, and measured
- large headings use the display serif to create an editorial product-briefing tone
- code blocks and snippets rely on the mono stack for operational credibility
- headings use tighter letter spacing through `letter-spacing: -0.04em`

## Core Color Tokens

| Token | Value | Meaning / Usage |
| --- | --- | --- |
| `--background` | `#000000` | page background anchor |
| `--foreground` | `#edf2f7` | primary text color |
| `--card` | `#020406` | card base |
| `--card-foreground` | `#edf3f6` | text on cards |
| `--popover` | `#04070a` | dialog / popover background |
| `--popover-foreground` | `#edf3f6` | text inside overlays |
| `--primary` | `#7c9ec4` | main accent, highlights, active state |
| `--primary-foreground` | `#020406` | text on primary actions |
| `--secondary` | `#090d11` | muted secondary button and badge surface |
| `--secondary-foreground` | `#dbe7f3` | text on secondary surfaces |
| `--muted` | `#070b0f` | secondary low-contrast surface |
| `--muted-foreground` | `#93a0ad` | subdued body text and helper labels |
| `--accent` | `#66aea6` | positive signal, checkmarks, supportive accent |
| `--accent-foreground` | `#020406` | text on accent background |
| `--destructive` | `#c96464` | destructive or error signaling |
| `--destructive-foreground` | `#020406` | text on destructive surface |
| `--border` | `#10161d` | panel, card, and control borders |
| `--input` | `#0a1015` | input background |
| `--ring` | `#88a9cc` | focus ring color |
| `--surface` | `#02060a` | default elevated surface |
| `--surface-muted` | `#05090d` | lower-contrast internal surface |
| `--surface-strong` | `#091017` | stronger elevated surface for active states |
| `--grid-line` | `rgba(255, 255, 255, 0.04)` | subtle grid overlay line |

## Chart Palette

| Token | Value | Typical use |
| --- | --- | --- |
| `--chart-1` | `#88a9cc` | primary series |
| `--chart-2` | `#6fb9b0` | secondary series |
| `--chart-3` | `#d3a36f` | tertiary or warning-like series |
| `--chart-4` | `#72879c` | comparison or baseline series |
| `--chart-5` | `#e5edf5` | very light contrast series |

Chart components in `dashboard-surface-view.tsx` also hard-code a matching pie array:

- `#88a9cc`
- `#6fb9b0`
- `#d3a36f`
- `#72879c`
- `#e5edf5`

## Surface Treatment

### Background

The background is not flat black. `globals.css` layers:

- a top radial steel-blue glow
- a top-right teal glow
- a vertical black-to-deep-black gradient
- a subtle fixed grid overlay
- an additional top and bottom vignette effect

This creates depth without making the app feel noisy.

### Shadows

| Token | Value | Use |
| --- | --- | --- |
| `--shadow-panel` | `0 0 0 1px rgba(255, 255, 255, 0.04), 0 32px 90px rgba(0, 0, 0, 0.58)` | standard elevated panel |
| `--shadow-lift` | `0 20px 60px rgba(0, 0, 0, 0.42)` | lifted controls and hero accents |

The panels deliberately feel heavy and physical rather than flat.

### Radius

| Token | Value |
| --- | --- |
| `--radius` | `1rem` |
| `--radius-sm` | `calc(var(--radius) - 0.35rem)` |
| `--radius-md` | `calc(var(--radius) - 0.2rem)` |
| `--radius-lg` | `var(--radius)` |
| `--radius-xl` | `calc(var(--radius) + 0.5rem)` |

Practical result:

- primary cards are usually in the `1rem` to `1.75rem` range
- top-level panels often use oversized rounded corners
- badges and pills are far rounder, often effectively capsule-shaped

## Layout Widths

The stylesheet defines custom max widths that shape page rhythm:

| Utility | Width |
| --- | --- |
| `.max-w-7xl` | `92rem` |
| `.max-w-5xl` | `76rem` |
| `.max-w-3xl` | `58rem` |
| `.max-w-2xl` | `50rem` |
| `.max-w-lg` | `34rem` |
| `.max-w-sm` | `28rem` |

This supports wide editorial sections and large dashboards while still keeping text blocks readable.

## Component-Level Styling Patterns

### Buttons

Defined in `src/components/ui/button.tsx` and `src/lib/button-styles.ts`.

Key traits:

- rounded, compact, technical controls
- primary buttons use `--primary`
- outline buttons use `border-border` plus dark background
- focus rings use `--ring`
- small interaction motion through `active:translate-y-px`

### Cards

Defined in `src/components/ui/card.tsx`.

Key traits:

- rounded-xl default card primitive
- ring-based border plus additional per-instance border classes
- frequently combined with custom backgrounds such as `bg-surface/78` or gradient overlays
- often paired with `shadow-panel` and `backdrop-blur`

### Badges

Defined in `src/components/ui/badge.tsx`.

Key traits:

- small capsule labels
- used heavily for section eyebrows, status, runtime, key type, and dashboard state
- outline and secondary variants appear everywhere

### Charts

Defined in `src/components/ui/chart.tsx` and used inside `dashboard-surface-view.tsx`.

Key traits:

- chart wrapper panels reuse the same panel treatment as the rest of the portal
- legend pills match the palette tokens
- tooltips use dark glass styling with soft borders and deep shadow

## Public Site Styling Patterns

- Sticky public header with translucent dark backdrop
- Large serif page titles
- Dense but readable text blocks
- Border-rich cards instead of flat white marketing tiles
- CTA buttons appear in clusters, not isolated floating elements

## Portal Styling Patterns

The portal is slightly darker and more product-like than the public site.

Important portal-specific colors:

- shell background: `#000103`
- sidebar background: `#010409` with `92%` opacity
- topbar background: `#02060b` with `82%` opacity

Portal-specific UX language:

- narrow sidebar with grouped navigation labels
- operator-console topbar with filters and command palette
- summary cards, charts, tables, runtime graph cards, and right-rail alerts
- sticky right rail on wider layouts

## Interaction Properties

- `scroll-behavior: smooth`
- `color-scheme: dark`
- `::selection` uses translucent teal
- anchor transitions use roughly `160ms`
- layout surfaces rely on blur and opacity layering instead of bright contrast shifts

## What The Palette Communicates

- steel blue primary: trust, system state, technical focus
- teal accent: confirmed or positive signal
- muted gray-blue text: supporting information, not dead text
- warm amber and muted red: attention, risk, error, or destructive state
- deep black surfaces: seriousness and operational density

The visual language is consistent with the product story: this is meant to feel like a control plane, not a generic startup template.
