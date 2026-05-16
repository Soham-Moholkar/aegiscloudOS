# AegisCloud Frontend Page Architecture Diagrams

## 1. Frontend Page Hierarchy

```mermaid
graph TD
    ROOT["<b>AegisCloud OS Website</b><br/>Root Layout & Design System"]
    
    ROOT --> PUBLIC["<b>PUBLIC MARKETING</b><br/>Visitor-Facing Pages"]
    ROOT --> AUTH["<b>AUTHENTICATED</b><br/>Operator Portal"]
    
    PUBLIC --> HERO["<b>/ Home</b><br/>Hero, Value Props, Trust<br/>Modes, Capabilities, SDK"]
    PUBLIC --> PRODUCT["<b>/product</b><br/>Product Mechanics<br/>Control Plane, Runtime Graph<br/>Automation Loop"]
    PUBLIC --> SOLUTIONS["<b>/solutions</b><br/>Segment-Specific<br/>SaaS, AI, Recsys, E-commerce"]
    PUBLIC --> PLATFORM["<b>/platform</b><br/>Architecture Deep-Dive<br/>Stack, Modes, Lifecycle<br/>Credential Flow"]
    PUBLIC --> SDK["<b>/sdk</b><br/>SDK Hub & Integration<br/>Package Map, Guides<br/>Starter Bundles"]
    PUBLIC --> OBSERVABILITY["<b>/observability</b><br/>Dashboard Preview<br/>Charts, Console, Metrics"]
    PUBLIC --> PRICING["<b>/pricing</b><br/>Business Model<br/>Mode A vs B, Savings<br/>FAQ"]
    PUBLIC --> SECURITY["<b>/security</b><br/>Trust & Compliance<br/>Credential Lifecycle<br/>Audit Trail"]
    PUBLIC --> ABOUT["<b>/about</b><br/>Mission & Vision<br/>Why Now, Differentiation"]
    PUBLIC --> CONTACT["<b>/contact</b><br/>Lead Capture<br/>Qualification Form"]
    PUBLIC --> LEGAL["<b>/privacy, /terms</b><br/>Legal Pages"]
    
    SDK --> PKGDIR["<b>/sdk/packages</b><br/>Package Directory"]
    PKGDIR --> PKGDETAIL["<b>/sdk/packages/[slug]</b><br/>Individual Package Guide<br/>Install, Capabilities<br/>Starter Bundle"]
    
    AUTH --> SHELL["<b>Portal Shell</b><br/>Sidebar + Topbar + Content"]
    SHELL --> OVERVIEW["<b>/app/overview</b><br/>Cross-Domain Summary"]
    SHELL --> OPS["<b>/app/operations</b><br/>Traffic & Incidents"]
    SHELL --> AUTOPILOT["<b>/app/cloud-autopilot</b><br/>Automation & Savings"]
    SHELL --> AI["<b>/app/ai-intelligence</b><br/>Model Monitoring"]
    SHELL --> FINANCE["<b>/app/finance</b><br/>Billing Dashboard"]
    SHELL --> ORCHESTRATION["<b>/app/orchestration</b><br/>Runtime Graph"]
    SHELL --> DATABASE["<b>/app/database</b><br/>Data Explorer"]
    SHELL --> SECURITY_PORTAL["<b>/app/security</b><br/>Auth & Policy"]
    SHELL --> AUDIT["<b>/app/audit</b><br/>Change History"]
    SHELL --> INTEGRATIONS["<b>/app/integrations</b><br/>SDK & API Keys"]
    SHELL --> COMMUNICATION["<b>/app/communication</b><br/>Messages"]
    
    style ROOT fill:#000000,stroke:#7c9ec4,color:#edf2f7,stroke-width:2px
    style PUBLIC fill:#020406,stroke:#7c9ec4,color:#edf2f7
    style AUTH fill:#020406,stroke:#66aea6,color:#edf2f7
    style SHELL fill:#05090d,stroke:#66aea6,color:#edf2f7
    style HERO fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style PRODUCT fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style SOLUTIONS fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style PLATFORM fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style SDK fill:#0a1015,stroke:#88a9cc,color:#edf2f7
```

## 2. Design System Structure

```mermaid
graph LR
    TOKENS["<b>Design Tokens</b><br/>globals.css<br/>Colors, Typography<br/>Spacing, Radius<br/>Shadows, Gradients"]
    
    TOKENS --> COLORS["<b>Color System</b><br/>Primary: #7c9ec4<br/>Accent: #66aea6<br/>Destructive: #c96464<br/>Chart: 5-series palette"]
    
    TOKENS --> TYPO["<b>Typography</b><br/>IBM Plex Sans (body)<br/>IBM Plex Mono (code)<br/>Instrument Serif (display)"]
    
    TOKENS --> SURFACES["<b>Surfaces & Depth</b><br/>Dark background<br/>Steel-blue glow<br/>Teal accent glow<br/>Grid overlay<br/>Vignette edges"]
    
    TOKENS --> SHADCN["<b>shadcn/ui</b><br/>Base Components<br/>Button, Card, Table<br/>Dialog, Input, Tabs<br/>Accordion, Form"]
    
    SHADCN --> SECTIONS["<b>Reusable Sections</b><br/>PageIntro<br/>SectionHeading<br/>CtaBand<br/>CapabilityGrid<br/>ModeComparison<br/>ActionLoop<br/>DashboardPreview"]
    
    SECTIONS --> LAYOUT["<b>Page Layouts</b><br/>Marketing pages<br/>Portal shell<br/>Portal sections"]
    
    style TOKENS fill:#000000,stroke:#7c9ec4,color:#edf2f7,stroke-width:2px
    style COLORS fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style TYPO fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style SURFACES fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style SHADCN fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style SECTIONS fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style LAYOUT fill:#05090d,stroke:#6fb9b0,color:#edf2f7
```

## 3. Portal Architecture

```mermaid
graph TD
    SHELL["<b>Portal Shell</b><br/>src/app/app/layout.tsx"]
    
    SHELL --> SESSION["<b>Session Check</b><br/>Validate JWT/Cookie<br/>Load User Context"]
    
    SESSION --> TOP["<b>AppTopbar</b><br/>Workspace Selector<br/>Project Selector<br/>Environment Selector"]
    TOP --> RANGE["Date Range<br/>Compare Mode<br/>Live Toggle"]
    RANGE --> CONTROLS["Search<br/>Command Palette<br/>Notifications<br/>Refresh"]
    
    SESSION --> SIDEBAR["<b>AppSidebar</b><br/>Navigation Groups:<br/>OBSERVE | OPERATE | ACCESS"]
    SIDEBAR --> OBSERVE["📊 Observe<br/>Overview, Operations<br/>AI-Intelligence, Finance"]
    SIDEBAR --> OPERATE["⚙️ Operate<br/>Cloud-Autopilot<br/>Orchestration<br/>Deployments"]
    SIDEBAR --> ACCESS["🔐 Access<br/>Security, Audit<br/>Integrations<br/>Communication"]
    
    SESSION --> CONTENT["<b>Main Content Area</b><br/>DashboardSurfaceView"]
    CONTENT --> CARDS["Summary Cards<br/>KPI Tiles<br/>Status Indicators"]
    CONTENT --> CHARTS["Recharts<br/>Time-Series<br/>Pie/Bar Charts<br/>Server-Safe Fallbacks"]
    CONTENT --> TABLES["shadcn Tables<br/>Sortable<br/>Filterable<br/>Paginated"]
    CONTENT --> SPECIAL["Specialized Views<br/>Runtime Graph<br/>Database Explorer<br/>Messages Panel"]
    
    SESSION --> LIVE["<b>PortalLiveBridge</b><br/>SSE Stream Listener<br/>/api/v1/portal-data/stream<br/>Auto-Refresh Logic"]
    
    style SHELL fill:#000000,stroke:#7c9ec4,color:#edf2f7,stroke-width:2px
    style SESSION fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style TOP fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style SIDEBAR fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style CONTENT fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style LIVE fill:#05090d,stroke:#d3a36f,color:#edf2f7
```

## 4. Component Composition Pattern

```mermaid
graph TD
    PAGE["<b>Page Component</b><br/>src/app/[route]/page.tsx"]
    
    PAGE --> INTRO["<b>PageIntro</b><br/>Eyebrow Badge<br/>Display Serif Title<br/>Description<br/>Stats Cards<br/>Primary/Secondary CTA"]
    
    PAGE --> SECTION1["<b>Section Block</b>"]
    SECTION1 --> HEADING["<b>SectionHeading</b><br/>Eyebrow<br/>Serif Title<br/>Description<br/>Optional Aside"]
    HEADING --> CONTENT1["Content Component<br/>Grid | Cards | List<br/>Tables | Code Blocks"]
    
    PAGE --> SECTION2["<b>Another Section</b>"]
    SECTION2 --> CONTENT2["Content Component"]
    
    PAGE --> CTA["<b>CtaBand</b><br/>Closing CTA Strip<br/>Primary + Secondary Action"]
    
    PAGE --> FOOTER["<b>Footer</b><br/>Links, Legal, Social"]
    
    style PAGE fill:#000000,stroke:#7c9ec4,color:#edf2f7,stroke-width:2px
    style INTRO fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style SECTION1 fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style HEADING fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style CONTENT1 fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style SECTION2 fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style CTA fill:#05090d,stroke:#d3a36f,color:#edf2f7
```

## 5. Authentication & API Flow

```mermaid
graph LR
    VISITOR["<b>Visitor</b><br/>Browser"]
    
    VISITOR -->|Browse| PUBLIC["Public Pages<br/>/, /product<br/>/sdk, /pricing"]
    
    VISITOR -->|Click Login| LOGIN["/login Form"]
    LOGIN -->|POST| CSRF["<b>GET CSRF Token</b><br/>/api/app-auth/csrf<br/>Issue cookie"]
    
    CSRF -->|User Enters Creds| CREDS["<b>POST Login</b><br/>/api/app-auth/login<br/>CSRF validated"]
    
    CREDS -->|Backend Check| BACKEND["<b>FastAPI</b><br/>/api/v1/auth/sessions<br/>Validate user"]
    
    BACKEND -->|Success| SESSION["<b>Set Session Cookie</b><br/>X-Session-Token<br/>JWT payload"]
    
    SESSION -->|Redirect| PORTAL["<b>Portal /app/*</b><br/>Session verified"]
    
    PORTAL -->|Request| PORTAL_API["<b>FastAPI Portal Routes</b><br/>/api/v1/portal-data/*<br/>Session required"]
    
    PORTAL_API -->|Return Typed Data| RENDER["<b>DashboardSurfaceView</b><br/>Render with real data"]
    
    style VISITOR fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style PUBLIC fill:#08070b,stroke:#7c9ec4,color:#edf2f7
    style LOGIN fill:#08070b,stroke:#7c9ec4,color:#edf2f7
    style CSRF fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style CREDS fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style BACKEND fill:#05090d,stroke:#66aea6,color:#edf2f7
    style SESSION fill:#05090d,stroke:#d3a36f,color:#edf2f7
    style PORTAL fill:#0a1015,stroke:#7c9ec4,color:#edf2f7
    style PORTAL_API fill:#05090d,stroke:#66aea6,color:#edf2f7
    style RENDER fill:#05090d,stroke:#6fb9b0,color:#edf2f7
```

## 6. Color Theme Reference

```mermaid
graph LR
    DARK["<b>Dark Foundations</b><br/>#000000 - Pure Black<br/>#020406 - Cards<br/>#0a1015 - Input"]
    
    PRIMARY["<b>Primary Accent</b><br/>#7c9ec4<br/>Steel Blue<br/>Highlights<br/>CTAs<br/>Active State"]
    
    ACCENT["<b>Signal Accent</b><br/>#66aea6<br/>Teal-Green<br/>Positive<br/>Checkmarks<br/>Supportive"]
    
    DATA["<b>Data Palette</b><br/>Chart 1: #88a9cc<br/>Chart 2: #6fb9b0<br/>Chart 3: #d3a36f<br/>Chart 4: #72879c<br/>Chart 5: #e5edf5"]
    
    TEXT["<b>Text Colors</b><br/>#edf2f7 - Primary<br/>#93a0ad - Muted<br/>#10161d - Border<br/>#c96464 - Destructive"]
    
    style DARK fill:#000000,stroke:#ffffff,color:#edf2f7,stroke-width:2px
    style PRIMARY fill:#7c9ec4,stroke:#edf2f7,color:#020406
    style ACCENT fill:#66aea6,stroke:#edf2f7,color:#020406
    style DATA fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style TEXT fill:#020406,stroke:#edf2f7,color:#edf2f7
```

## 7. Backend Data Pipeline

```mermaid
graph LR
    SDK_WEB["<b>Web SDK</b><br/>Browser Events<br/>Routes, Errors<br/>Funnel Steps"]
    SDK_NODE["<b>Node SDK</b><br/>Server Events<br/>API Latency<br/>Service Health"]
    SDK_PYTHON["<b>Python SDK</b><br/>Custom Events<br/>Metrics<br/>Pipeline Events"]
    
    SDK_WEB -->|Publish Key| TELEMETRY["<b>/api/v1/telemetry</b><br/>FastAPI Ingestion"]
    SDK_NODE -->|Secret Key| TELEMETRY
    SDK_PYTHON -->|Secret Key| TELEMETRY
    
    TELEMETRY -->|Validate| CONTRACTS["<b>Contracts</b><br/>Zod Schema<br/>Validation"]
    
    CONTRACTS -->|Parse| SERVICES["<b>Service Modules</b><br/>services/telemetry/"]
    
    SERVICES -->|Store| DB["<b>PostgreSQL</b><br/>telemetry_events<br/>event_batches"]
    
    SERVICES -->|Queue| QUEUE["<b>Event Queue</b><br/>For aggregation<br/>For analytics"]
    
    DB -->|Query| DASHBOARD["<b>Portal Dashboard</b><br/>/api/v1/portal-data/*<br/>Real-time metrics"]
    
    QUEUE -->|Async Jobs| WORKER["<b>Worker Process</b><br/>Aggregation<br/>Reporting"]
    
    style SDK_WEB fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style SDK_NODE fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style SDK_PYTHON fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style TELEMETRY fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style CONTRACTS fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style SERVICES fill:#05090d,stroke:#66aea6,color:#edf2f7
    style DB fill:#05090d,stroke:#d3a36f,color:#edf2f7
    style QUEUE fill:#05090d,stroke:#88a9cc,color:#edf2f7
    style DASHBOARD fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style WORKER fill:#05090d,stroke:#d3a36f,color:#edf2f7
```

## 8. SDK Package Dependencies

```mermaid
graph TD
    CONTRACTS["<b>@aegiscloud/contracts</b><br/>Zod Schemas<br/>Telemetry<br/>AI, Recsys, Billing"]
    TYPES["<b>@aegiscloud/shared-types</b><br/>TS Type Layer<br/>Interfaces<br/>Configs"]
    UTILS["<b>@aegiscloud/shared-utils</b><br/>HTTP, Retry<br/>Batch, Correlation<br/>Queue"]
    
    CONTRACTS --> WEB["<b>@aegiscloud/sdk-web</b><br/>Browser Client<br/>Publishable Key"]
    CONTRACTS --> NODE["<b>@aegiscloud/sdk-node</b><br/>Server Client<br/>Secret Key"]
    CONTRACTS --> PYTHON["<b>aegiscloud-sdk</b><br/>Python Client<br/>Secret Key"]
    
    TYPES --> WEB
    TYPES --> NODE
    TYPES --> PYTHON
    
    UTILS --> WEB
    UTILS --> NODE
    UTILS --> PYTHON
    
    WEB --> AI["<b>@aegiscloud/sdk-ai-core</b><br/>Model Events<br/>Token Tracking"]
    NODE --> AI
    PYTHON --> AI
    
    WEB --> RECSYS["<b>@aegiscloud/sdk-recsys</b><br/>Impressions<br/>Conversions<br/>Experiments"]
    NODE --> RECSYS
    
    WEB --> BILLING["<b>@aegiscloud/sdk-billing-metering</b><br/>Usage<br/>Meters<br/>Forecasts"]
    NODE --> BILLING
    
    style CONTRACTS fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style TYPES fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style UTILS fill:#0a1015,stroke:#88a9cc,color:#edf2f7
    style WEB fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style NODE fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style PYTHON fill:#05090d,stroke:#6fb9b0,color:#edf2f7
    style AI fill:#08070b,stroke:#d3a36f,color:#edf2f7
    style RECSYS fill:#08070b,stroke:#d3a36f,color:#edf2f7
    style BILLING fill:#08070b,stroke:#d3a36f,color:#edf2f7
```

---

## Color Theme Visualizations

### Primary Color Scheme

```
Background:  #000000 (Pure Black)
Primary:     #7c9ec4 (Steel Blue)       ← Main accent
Accent:      #66aea6 (Teal-Green)       ← Positive signal
Destructive: #c96464 (Warm Red)         ← Errors
Border:      #10161d (Dark Slate)
Text:        #edf2f7 (Off-White)
```

### Design Characteristics

- **Surface Treatment:** Dark operator-console style
- **Depth:** Layered with steel-blue and teal glows, grid overlay, vignette
- **Typography:** Instrument Serif (display), IBM Plex Sans (body), IBM Plex Mono (code)
- **Motion:** Restrained, structural, clarifies hierarchy
- **Radius:** 1rem default, 1.5rem oversized, capsule for pills
- **Shadows:** Heavy physical feel on key panels, layered depth

### Component Styling

- **Buttons:** Rounded, compact, technical controls with 'active:translate-y-px'
- **Cards:** Subtle shadows, generous radius, border accent
- **Forms:** Dark inputs, clear focus rings in primary color
- **Tables:** Data-dense, tight radius, operator-style typography
- **Charts:** Server-safe rendering, responsive fallbacks, data-first approach

---

## File Organization Summary

### Frontend Files by Layer (`src/`)

| Layer | Location | Purpose |
|-------|----------|---------|
| **Pages** | `src/app/**/page.tsx` | Route-specific page components |
| **Layouts** | `src/app/**/layout.tsx` | Shared layout wrappers |
| **API Routes** | `src/app/api/**/route.ts` | Next.js server route handlers |
| **Sections** | `src/components/sections/*.tsx` | Reusable content blocks |
| **Portal** | `src/components/app/*.tsx` | Authenticated app components |
| **UI** | `src/components/ui/*.tsx` | shadcn/ui primitives |
| **Content** | `src/content/*.ts` | Page data and copy |
| **Utilities** | `src/lib/*.ts` | Helper functions, metadata, SDK bundle logic |

### Backend Files by Domain (`apps/api/`, `services/`)

| Domain | Location | Purpose |
|--------|----------|---------|
| **Models** | `apps/api/app/models/*.py` | SQLAlchemy domain models |
| **Schemas** | `apps/api/app/schemas/*.py` | Request/response DTOs |
| **Routes** | `apps/api/app/routers/*.py` | FastAPI endpoint handlers |
| **Auth** | `services/auth/*.py` | User, role, permission logic |
| **Telemetry** | `services/telemetry/*.py` | Event ingestion & querying |
| **Billing** | `services/billing/*.py` | Cost, invoice, reporting |
| **Orchestration** | `services/orchestration/*.py` | Action plan execution |
| **Runtime Graph** | `services/runtime_graph/*.py` | Topology representation |

---

End of Diagram Documentation
