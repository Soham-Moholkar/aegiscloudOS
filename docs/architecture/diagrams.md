# Diagrams

These Mermaid diagrams summarize the system structure and major request flows.

## 1. Monorepo System Diagram

```mermaid
flowchart LR
    U["User / Browser"] --> N["Next.js App<br/>src/app"]
    N --> P["Public Pages<br/>/, /product, /sdk, /pricing, ..."]
    N --> A["Authenticated Portal<br/>/login, /app/*"]
    A --> R["Next Route Handlers<br/>src/app/api/*"]
    R --> F["FastAPI Control Plane<br/>apps/api"]
    F --> S["Service Layer<br/>services/*"]
    S --> D["SQLAlchemy + Database"]
    S --> RL["Redis / In-memory Rate Limiter"]
    PKG["packages/* SDKs"] --> F
    W["apps/worker"] --> F
    AR["apps/agent-runtime"] --> F
    DEMO["demo/synthetic-load"] --> F
```

## 2. Frontend Route Model

```mermaid
flowchart TD
    ROOT["src/app/layout.tsx"] --> FRAME["RootFrame"]
    FRAME --> PUB["Public Chrome<br/>SiteHeader + SiteFooter"]
    FRAME --> PORTAL["Portal Chrome Bypass"]

    PUB --> HOME["/"]
    PUB --> PRODUCT["/product"]
    PUB --> PLATFORM["/platform"]
    PUB --> SDK["/sdk"]
    PUB --> SDKPKG["/sdk/packages/[slug]"]
    PUB --> OBS["/observability"]
    PUB --> PRICE["/pricing"]
    PUB --> SEC["/security"]
    PUB --> ABOUT["/about"]
    PUB --> CONTACT["/contact"]

    PORTAL --> LOGIN["/login"]
    PORTAL --> APPLAYOUT["/app/layout.tsx"]
    APPLAYOUT --> SIDEBAR["AppSidebar"]
    APPLAYOUT --> TOPBAR["AppTopbar"]
    APPLAYOUT --> SECTION["/app/[section]"]
    SECTION --> SURFACE["DashboardSurfaceView"]
    SECTION --> DB["DatabaseExplorerPanel"]
    SECTION --> INT["IntegrationsPanel"]
    SECTION --> COMM["CommunicationPanel"]
```

## 3. SDK Ingestion Flow

```mermaid
flowchart LR
    WEB["sdk-web"] --> TWEB["/api/v1/telemetry/web"]
    NODE["sdk-node"] --> TSERVER["/api/v1/telemetry/server"]
    PY["sdk-python"] --> TCUSTOM["/api/v1/telemetry/custom or server-side flows"]
    AI["sdk-ai-core"] --> NODE
    REC["sdk-recsys"] --> NODE
    BILL["sdk-billing-metering"] --> NODE
    TWEB --> FAST["FastAPI telemetry router"]
    TSERVER --> FAST
    TCUSTOM --> FAST
    FAST --> TELE["services/telemetry"]
    TELE --> DB["TelemetryEvent records"]
    DB --> PORTAL["services/portal/service.py"]
    DB --> SURF["services/portal/surfaces.py"]
    PORTAL --> UI["Portal summaries / charts / feeds"]
    SURF --> UI
```

## 4. Portal Read And Live Update Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Next as Next.js
    participant FastAPI
    participant Portal as services/portal
    participant DB as Database

    Browser->>Next: Request /app/overview
    Next->>Next: Read session cookie
    Next->>FastAPI: GET /api/v1/portal/context
    Next->>FastAPI: GET /api/v1/portal-data/overview
    FastAPI->>Portal: Build context + surface
    Portal->>DB: Query scoped records
    DB-->>Portal: Results
    Portal-->>FastAPI: Typed payload
    FastAPI-->>Next: JSON response
    Next-->>Browser: Render portal shell

    Browser->>Next: GET /api/app/live?live=1
    Next->>FastAPI: Proxy /api/v1/portal-data/stream
    FastAPI->>Portal: Build live envelope
    Portal->>DB: Poll latest markers
    DB-->>Portal: Latest ids / counters
    FastAPI-->>Next: SSE stream
    Next-->>Browser: portal_update / heartbeat events
```

## How To Use These

- Start with diagram 1 if you are new to the repo.
- Use diagram 2 when working on routing, shells, or page composition.
- Use diagram 3 when changing SDK contracts or ingest endpoints.
- Use diagram 4 when debugging portal rendering or live refresh behavior.

## Rendered Database ER Diagrams

Rendered database ER diagrams are generated from the SQLAlchemy model metadata and stored in:

`docs/architecture/generated-graphs/database/`

The folder contains PNG, SVG, and Mermaid source files for the full schema plus focused core identity, observability, and operations/finance/governance diagrams.
