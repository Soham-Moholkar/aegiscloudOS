# AegisCloud Dashboard Page and Feature Report

## 1. Purpose of this report

This report documents every authenticated dashboard page currently exposed from the `/app` dashboard surface. It explains what each page does, how it works, where its data comes from, how it helps a developer or operator, and what parts of the codebase control the feature.

The dashboard is an authenticated operations console. It combines observability, infrastructure intelligence, automation, AI monitoring, financial operations, integrations, security, audit, communication, and database exploration into one workspace.

## 2. Dashboard architecture summary

The dashboard is built from three main layers:

1. Frontend routing and shell: `src/app/app` and `src/components/app/*`.
2. Frontend API client and app route proxies: `src/lib/backend-api.ts` and `src/app/api/app/*`.
3. FastAPI backend routers and domain builders: `apps/api/app/api/routers/*` and `services/*`.

The main dashboard navigation is defined in `src/lib/app-navigation.ts`. That file is the source of truth for visible sidebar entries, route labels, summaries, groups, and icons.

The shared route resolver is `src/components/app/observe-route-content.tsx`. It decides whether the current URL is an observability page, a tool page, or a legacy route redirect. It also fetches the correct backend payload and composes the correct page component.

The two major rendering systems are:

- `src/components/app/observe-console-workbench.tsx` for observability pages such as Home, Problems, Services, Traces, Topology, Infra, Logs, Map, Dashboards, and Notebooks.
- `src/components/app/dashboard-surface-view.tsx` for general portal tool surfaces such as AI Intelligence, Finance, Security, Audit, and Database.

The backend splits data in the same way:

- `apps/api/app/api/routers/observe.py` exposes `/api/v1/observe/*` endpoints.
- `services/observability/console_service.py` builds observability page payloads from the telemetry snapshot and saved dashboard state.
- `apps/api/app/api/routers/portal_data.py` exposes `/api/v1/portal-data/*` endpoints.
- `services/portal/surfaces.py` builds structured portal surfaces for tools and governance pages.

## 3. Shared dashboard shell

### 3.1 Navigation

The sidebar groups pages into three sections:

- Observe: Home, Problems, Services, Traces, Topology, Processes, Infra, Kubernetes, Cloud, Logs, Map, Dashboards, Notebooks.
- Tools: Automation, AI Intelligence, Finance, Orchestration, Integrations, Database.
- Govern: Security, Audit, Communication.

This makes the dashboard easier to scan because day-to-day diagnosis, platform tooling, and governance workflows are separated without requiring different apps.

### 3.2 Authentication and session handling

The dashboard reads the app session token before loading page data. If the user is not authenticated, the route resolver redirects to `/login`. Backend calls use the session token so FastAPI can enforce project, tenant, and permission boundaries.

Developer value:

- A developer can reason about access control from one place instead of every page implementing its own rules.
- Page fetches are consistent, which reduces accidental unauthenticated data access.
- Tool pages and observability pages share the same session boundary.

### 3.3 Query filters

Dashboard routes preserve query parameters such as environment, time range, search text, comparison mode, region, and live mode. The frontend builds a query string and passes it to the backend fetchers. This lets the same page render different slices of the same operating data.

Developer value:

- Query-driven state is shareable in a URL.
- Filtering behavior is easier to test because route state is explicit.
- New pages can reuse the same query handling pattern.

### 3.4 Live updates

When live mode is enabled, the dashboard uses a live bridge to connect the frontend to a streamed backend feed. The local frontend route proxies to backend live data so the page can receive status, events, and refresh signals without fully reloading the app.

Developer value:

- Live mode helps validate state changes while developing backend events.
- Operators can watch incidents and automation workflows progress without manual refresh.
- The bridge keeps live concerns separate from page rendering.

### 3.5 Tool surface renderer

`DashboardSurfaceView` renders reusable portal content blocks such as:

- Summary metrics.
- Chart sections.
- Tables.
- Runtime graph panels.
- Feeds and activity timelines.
- Insight cards.
- Export actions.
- Database explorer and package panels when a surface includes them.

Developer value:

- Tool pages can be added by creating structured backend data instead of designing every page from scratch.
- Common visual patterns stay consistent across Finance, AI, Security, Audit, and other surfaces.
- The same renderer supports future surfaces if their backend payload matches the existing contract.

## 4. Route and data flow map

| Page | Route | Main frontend renderer | Backend endpoint | Backend builder |
| --- | --- | --- | --- | --- |
| Home | `/app` | `ObserveHomeView` | `GET /api/v1/observe/home` | `build_home_payload` |
| Problems | `/app/problems` | `ProblemsView` | `GET /api/v1/observe/problems` | `build_problems_payload` |
| Problem Detail | `/app/problems/:id` | `ProblemDetailView` | `GET /api/v1/observe/problems/{id}` | `build_problem_detail_payload` |
| Services | `/app/services` | `ServicesView` | `GET /api/v1/observe/services` | `build_services_payload` |
| Service Detail | `/app/services/:id` | `ServiceDetailView` | `GET /api/v1/observe/services/{id}` | `build_service_detail_payload` |
| Traces | `/app/traces` | `TracesView` | `GET /api/v1/observe/traces` | `build_traces_payload` |
| Trace Detail | `/app/traces/:id` | `TraceDetailView` | `GET /api/v1/observe/traces/{id}` | `build_trace_detail_payload` |
| Topology | `/app/topology` | `TopologyView` | `GET /api/v1/observe/topology` | `build_topology_payload` |
| Processes | `/app/processes` | `ProcessesView` | `GET /api/v1/observe/processes` | `build_processes_payload` |
| Infra | `/app/infra` | `InfraView` | `GET /api/v1/observe/infra` | `build_infra_payload` |
| Kubernetes | `/app/infra/kubernetes` | `KubernetesView` | `GET /api/v1/observe/infra/kubernetes` | `build_infra_kubernetes_payload` |
| Cloud | `/app/infra/cloud` | `CloudView` | `GET /api/v1/observe/infra/cloud` | `build_infra_cloud_payload` |
| Logs | `/app/logs` | `LogsView` | `GET /api/v1/observe/logs` | `build_logs_payload` |
| Map | `/app/map` | `MapView` | `GET /api/v1/observe/map` | `build_map_payload` |
| Dashboards | `/app/dashboards` | `DashboardsView` | `GET /api/v1/observe/dashboards` | dashboard service state |
| Dashboard Detail | `/app/dashboards/:id` | `DashboardDetailView` | `GET /api/v1/observe/dashboards/{id}` | dashboard service state |
| Notebooks | `/app/notebooks` | `NotebooksView` | `GET /api/v1/observe/notebooks` | observability notebook payload |
| Notebook Detail | `/app/notebooks/:id` | `NotebookDetailView` | `GET /api/v1/observe/notebooks/{id}` | observability notebook payload |
| Automation | `/app/tools/automation` | `AutomationActionPanel` + `DashboardSurfaceView` | `GET /api/v1/portal-data/cloud-autopilot` | `_build_cloud_autopilot_surface` |
| AI Intelligence | `/app/tools/ai` | `DashboardSurfaceView` | `GET /api/v1/portal-data/ai-intelligence` | `_build_ai_surface` |
| Finance | `/app/tools/finance` | `FinanceActionPanel` + `DashboardSurfaceView` | `GET /api/v1/portal-data/finance` | `_build_finance_surface` |
| Orchestration | `/app/tools/orchestration` | `OrchestrationActionPanel` + `DashboardSurfaceView` | `GET /api/v1/portal-data/orchestration` | `_build_orchestration_surface` |
| Integrations | `/app/tools/integrations` | `IntegrationsPanel` + `DashboardSurfaceView` | `GET /api/v1/portal-data/integrations` | `_build_integrations_surface` |
| Database | `/app/tools/database` | `DatabaseExplorerPanel` + `DashboardSurfaceView` | `GET /api/v1/portal-data/database` | `_build_database_surface` |
| Security | `/app/tools/security` | `DashboardSurfaceView` | `GET /api/v1/portal-data/security` | `_build_security_surface` |
| Audit | `/app/tools/audit` | `DashboardSurfaceView` | `GET /api/v1/portal-data/audit` | `_build_audit_surface` |
| Communication | `/app/tools/communication` | `CommunicationPanel` + `DashboardSurfaceView` | `GET /api/v1/portal-data/communication` | `_build_communication_surface` |

## 5. Observe pages

### 5.1 Home

Route: `/app`

The Home page is the landing page for the authenticated console. It gives the fastest summary of the operating state: current problem posture, service health, hot spots, recent activity, and saved dashboard links.

What it does:

- Shows the current health of the monitored environment.
- Summarizes open problems and severity distribution.
- Highlights unhealthy services and infrastructure pressure.
- Provides quick entry points into deeper pages like Problems, Services, Infra, and Dashboards.
- Keeps the first screen focused on what needs attention now.

How it works:

- The route resolver calls `fetchObserveHome`.
- The backend endpoint is `GET /api/v1/observe/home`.
- The backend builder is `build_home_payload`.
- The payload is rendered by `ObserveHomeView`.

How it helps developers:

- Developers get an immediate answer to "what is broken or risky?"
- It reduces context switching because links to deeper investigation pages are already tied to the current environment and time range.
- It helps validate backend telemetry seeding because the summary reflects many underlying data types at once.

### 5.2 Problems

Route: `/app/problems`

The Problems page is the incident and anomaly triage center. It groups issues by severity, status, affected entities, impact, and suggested remediation.

What it does:

- Lists active and historical problems.
- Shows severity, status, impact, affected services, affected regions, and problem age.
- Helps separate urgent issues from warning-level noise.
- Connects problems to services, traces, topology, logs, and remediation guidance.

How it works:

- The route resolver calls `fetchProblems`.
- The backend endpoint is `GET /api/v1/observe/problems`.
- The backend builder is `build_problems_payload`.
- The page renderer is `ProblemsView`.

How it helps developers:

- Developers can start debugging from symptoms instead of manually searching logs first.
- The page provides a reproducible triage route for support and incident response.
- Problem details make it easier to connect customer impact to code, service, or infrastructure changes.

### 5.3 Problem Detail

Route: `/app/problems/:problem_id`

The Problem Detail page focuses on one issue. It provides the timeline, affected entities, evidence, related traces or services, and suggested next steps.

What it does:

- Shows a single problem with richer context than the list view.
- Displays related services, topology entities, traces, logs, and runbook hints.
- Helps track whether impact is growing, stable, or resolved.
- Gives developers the evidence needed to make a fix or route the issue to the correct owner.

How it works:

- The route resolver calls `fetchProblemDetail`.
- The backend endpoint is `GET /api/v1/observe/problems/{problem_id}`.
- The backend builder is `build_problem_detail_payload`.
- The page renderer is `ProblemDetailView`.

How it helps developers:

- Developers get a focused debug packet for one problem.
- The detail view supports handoff because the evidence is organized around the incident.
- Related entity links prevent dead-end investigation paths.

### 5.4 Services

Route: `/app/services`

The Services page is the inventory and health view for application services.

What it does:

- Lists services with response time, throughput, error rate, and deployment indicators.
- Shows dependency and routing context.
- Helps identify service-level degradation before opening a detail page.
- Provides a bridge from business-facing symptoms to concrete service ownership.

How it works:

- The route resolver calls `fetchServices`.
- The backend endpoint is `GET /api/v1/observe/services`.
- The backend builder is `build_services_payload`.
- The page renderer is `ServicesView`.

How it helps developers:

- Developers can compare services quickly and find outliers.
- The page supports performance regression checks after a deployment.
- Service-level metrics create a stable entry point for debugging distributed systems.

### 5.5 Service Detail

Route: `/app/services/:service_id`

The Service Detail page is the deep operational view for one service.

What it does:

- Shows service health, traffic, latency, errors, deployments, and related problems.
- Connects the service to dependencies, traces, logs, and topology nodes.
- Helps identify whether an issue is inside the service, upstream, downstream, or infrastructure-related.

How it works:

- The route resolver calls `fetchServiceDetail`.
- The backend endpoint is `GET /api/v1/observe/services/{service_id}`.
- The backend builder is `build_service_detail_payload`.
- The page renderer is `ServiceDetailView`.

How it helps developers:

- Developers can debug a service without manually stitching together data from traces, logs, and infra.
- The view helps separate deploy-caused regressions from dependency-caused regressions.
- It provides a useful starting point for service ownership reviews.

### 5.6 Traces

Route: `/app/traces`

The Traces page focuses on request-level performance and distributed span data.

What it does:

- Lists traces by service, duration, status, and relevant metadata.
- Shows latency distribution and high-latency candidates.
- Helps developers find slow paths and error-heavy request flows.
- Provides links into individual trace waterfalls.

How it works:

- The route resolver calls `fetchTraces`.
- The backend endpoint is `GET /api/v1/observe/traces`.
- The backend builder is `build_traces_payload`.
- The page renderer is `TracesView`.

How it helps developers:

- Developers can diagnose slow requests with context instead of only aggregate metrics.
- Trace lists help confirm whether a service issue is isolated or part of a broader path.
- The page supports performance testing and regression analysis.

### 5.7 Trace Detail

Route: `/app/traces/:trace_id`

The Trace Detail page shows one distributed trace with spans, timing, and related context.

What it does:

- Displays a trace waterfall.
- Shows service spans, timing, errors, and metadata.
- Links trace evidence back to services, logs, and problems.
- Helps identify where request time is spent.

How it works:

- The route resolver calls `fetchTraceDetail`.
- The backend endpoint is `GET /api/v1/observe/traces/{trace_id}`.
- The backend builder is `build_trace_detail_payload`.
- The page renderer is `TraceDetailView`.

How it helps developers:

- Developers can locate the exact service or span responsible for latency.
- Trace detail is useful for debugging distributed workflows where one request crosses many systems.
- It gives a concrete artifact to attach to incident notes or bug reports.

### 5.8 Topology

Route: `/app/topology`

The Topology page visualizes relationships between services, infrastructure, cloud entities, dependencies, and AI or ML lineage nodes.

What it does:

- Renders a graph of monitored entities and their relationships.
- Shows health overlays, risk, ownership, dependency edges, and grouped clusters.
- Supports visual investigation of upstream and downstream impact.
- Includes smart topology context so users can understand how application, infra, and AI components connect.

How it works:

- The route resolver calls `fetchTopology`.
- The backend endpoint is `GET /api/v1/observe/topology`.
- The backend builder is `build_topology_payload`.
- The page renderer is `TopologyView`.
- Graph-oriented UI is handled inside `observe-console-workbench.tsx`.

How it helps developers:

- Developers can see dependency blast radius without reading configuration files.
- The graph helps identify hidden coupling between services, cloud resources, and data or AI systems.
- It makes architecture reviews easier because the observed runtime topology is visible.

### 5.9 Processes

Route: `/app/processes`

The Processes page focuses on host or workload process communication.

What it does:

- Shows process-level communication flows.
- Highlights transfer volume, retransmits, latency, and process relationships.
- Gives a lower-level view than service topology.
- Helps inspect runtime behavior when a service-level view is too broad.

How it works:

- The route resolver calls `fetchProcesses`.
- The backend endpoint is `GET /api/v1/observe/processes`.
- The backend builder is `build_processes_payload`.
- The page renderer is `ProcessesView`.

How it helps developers:

- Developers can find process-level network or communication issues.
- It helps debug noisy neighbors, unexpected dependencies, and process-level bottlenecks.
- The page gives platform engineers a bridge between service ownership and host behavior.

### 5.10 Infra

Route: `/app/infra`

The Infra page summarizes host, Kubernetes, and cloud resource health.

What it does:

- Shows infrastructure inventory and resource pressure.
- Highlights host CPU, memory, saturation, and health signals.
- Links to Kubernetes and Cloud drilldowns.
- Provides an infrastructure overview without requiring separate tools.

How it works:

- The route resolver calls `fetchInfra`.
- The backend endpoint is `GET /api/v1/observe/infra`.
- The backend builder is `build_infra_payload`.
- The page renderer is `InfraView`.

How it helps developers:

- Developers can quickly check whether application symptoms are caused by infrastructure.
- It gives platform teams a shared view with application teams.
- It supports capacity and reliability debugging.

### 5.11 Kubernetes

Route: `/app/infra/kubernetes`

The Kubernetes page focuses on cluster, namespace, workload, quota, and pod health.

What it does:

- Displays cluster posture.
- Shows namespace and workload health.
- Tracks pod phase mix and resource usage.
- Helps identify saturation, crash loops, quota pressure, and workload-level risk.

How it works:

- The route resolver calls `fetchKubernetes`.
- The backend endpoint is `GET /api/v1/observe/infra/kubernetes`.
- The backend builder is `build_infra_kubernetes_payload`.
- The page renderer is `KubernetesView`.

How it helps developers:

- Developers can connect service symptoms to Kubernetes workloads.
- Platform engineers can inspect cluster health in the same console as application telemetry.
- It reduces the need to jump between the app and command-line cluster tooling for first-level triage.

### 5.12 Cloud

Route: `/app/infra/cloud`

The Cloud page focuses on cloud accounts, regions, services, categories, and hotspots.

What it does:

- Shows provider and region footprint.
- Displays account and service category health.
- Highlights cloud hotspots and risky areas.
- Gives a cloud inventory view tied to the rest of the operational dashboard.

How it works:

- The route resolver calls `fetchCloud`.
- The backend endpoint is `GET /api/v1/observe/infra/cloud`.
- The backend builder is `build_infra_cloud_payload`.
- The page renderer is `CloudView`.

How it helps developers:

- Developers can identify whether cloud provider or region issues align with app failures.
- The page supports multi-region and multi-account troubleshooting.
- It helps cloud platform teams communicate resource state to application teams.

### 5.13 Logs

Route: `/app/logs`

The Logs page provides searchable operational log records with facets and timeline context.

What it does:

- Shows a log histogram.
- Provides log facets and query-driven filtering.
- Lists log records with service, severity, timestamp, and message context.
- Helps connect logs to services, traces, and problems.

How it works:

- The route resolver calls `fetchLogs`.
- The backend endpoint is `GET /api/v1/observe/logs`.
- The backend builder is `build_logs_payload`.
- The page renderer is `LogsView`.

How it helps developers:

- Developers can search logs without leaving the dashboard.
- Query parameters make log investigations shareable.
- The log page is most useful after starting from a problem, trace, or service and needing raw evidence.

### 5.14 Map

Route: `/app/map`

The Map page shows global user experience and infrastructure geography.

What it does:

- Displays region-level health and traffic.
- Supports user-experience and infrastructure map modes.
- Allows region drilldown for more detail.
- Shows regional relationships and peer regions where available.

How it works:

- The route resolver calls `fetchMap`.
- The backend endpoint is `GET /api/v1/observe/map`.
- Region drilldown uses `GET /api/v1/observe/map/regions/{region_code}`.
- The backend builders are `build_map_payload` and `build_map_region_detail_payload`.
- The page renderer is `MapView`.

How it helps developers:

- Developers can tell whether an issue is global or region-specific.
- The map makes customer impact easier to explain to non-engineering stakeholders.
- Regional drilldowns help isolate cloud, network, and routing problems.

### 5.15 Dashboards

Route: `/app/dashboards`

The Dashboards page lists saved boards and supports dashboard creation and widget workflows.

What it does:

- Shows saved dashboards.
- Supports creating a dashboard.
- Shows widget targets and dashboard metadata.
- Acts as the starting point for custom monitoring views.

How it works:

- The route resolver calls `fetchDashboards`.
- The backend endpoint is `GET /api/v1/observe/dashboards`.
- Dashboard mutation endpoints support create, clone, update, widget add, widget update, widget delete, and pin actions.
- The page renderer is `DashboardsView`.

How it helps developers:

- Developers can build role-specific or service-specific views.
- Dashboard state can be extended without changing every first-class page.
- Widget workflows help turn repeated investigations into reusable views.

### 5.16 Dashboard Detail

Route: `/app/dashboards/:dashboard_id`

The Dashboard Detail page is the custom board builder and viewer.

What it does:

- Shows one saved dashboard.
- Allows widget layout and content management.
- Supports cloning, adding widgets, updating widgets, deleting widgets, and pinning useful widgets.
- Gives teams a place to collect the exact metrics and evidence they care about.

How it works:

- The route resolver calls `fetchDashboardDetail`.
- The backend endpoint is `GET /api/v1/observe/dashboards/{dashboard_id}`.
- Mutation endpoints live under `/api/v1/observe/dashboards/{dashboard_id}`.
- The page renderer is `DashboardDetailView`.

How it helps developers:

- Developers can create dashboards for services, incidents, demos, or release checks.
- Custom widgets reduce repeated setup during debugging.
- The dashboard builder is a useful extension point for future observability views.

### 5.17 Notebooks

Route: `/app/notebooks`

The Notebooks page lists read-only investigation notes and saved analysis trails.

What it does:

- Shows saved notebooks.
- Displays summaries, tags, and update metadata.
- Helps preserve investigation context.
- Gives users a way to revisit prior analysis.

How it works:

- The route resolver calls `fetchNotebooks`.
- The backend endpoint is `GET /api/v1/observe/notebooks`.
- The page renderer is `NotebooksView`.

How it helps developers:

- Developers can retain incident analysis and troubleshooting context.
- It helps convert one-off investigation work into reusable operational knowledge.
- It supports onboarding by showing how past issues were analyzed.

### 5.18 Notebook Detail

Route: `/app/notebooks/:notebook_id`

The Notebook Detail page shows the contents of one investigation notebook.

What it does:

- Displays notebook sections and evidence.
- Shows saved queries, notes, summaries, and tags where available.
- Keeps investigation records tied to operational data.

How it works:

- The route resolver calls `fetchNotebookDetail`.
- The backend endpoint is `GET /api/v1/observe/notebooks/{notebook_id}`.
- The page renderer is `NotebookDetailView`.

How it helps developers:

- Developers can understand why a previous decision was made.
- Notebook detail helps with incident postmortems and recurring issue analysis.
- It gives new contributors a guided path through real operational examples.

## 6. Tools pages

### 6.1 Automation

Route: `/app/tools/automation`

The Automation page represents cloud autopilot, approvals, savings, rollback state, and automated operational actions.

What it does:

- Shows automated recommendations and operational action candidates.
- Displays approval state, estimated savings, rollback state, and automation outcomes.
- Provides action panels for running or reviewing automation workflows.
- Connects automation decisions to dashboard evidence.

How it works:

- The route resolver maps the tool slug `automation` to the cloud autopilot surface.
- The backend endpoint is `GET /api/v1/portal-data/cloud-autopilot`.
- The backend builder is `_build_cloud_autopilot_surface`.
- The frontend composes `AutomationActionPanel` with `DashboardSurfaceView`.

How it helps developers:

- Developers can see which actions are automated and why.
- Approval and rollback context makes automation safer to operate.
- The page helps teams turn repeated operational fixes into controlled workflows.

### 6.2 AI Intelligence

Route: `/app/tools/ai`

The AI Intelligence page monitors model health, recommendation intelligence, personalization behavior, provider performance, and evaluation readiness.

What it does:

- Shows AI and recommendation metrics.
- Compares model or provider behavior where the payload includes that data.
- Displays signals such as quality, freshness, fallback behavior, cache behavior, and latency.
- Surfaces model training and evaluation status from backend data.

How it works:

- The route resolver maps the tool slug `ai` to the AI Intelligence surface.
- The backend endpoint is `GET /api/v1/portal-data/ai-intelligence`.
- The backend builder is `_build_ai_surface`.
- The frontend renderer is `DashboardSurfaceView`.

Important implementation note:

The dashboard can display model readiness, training-set size, holdout metrics, and evaluation status, but it is not itself a full production training pipeline. If real model training is required, the project needs a dedicated dataset ingestion, training, validation, artifact storage, and deployment workflow.

How it helps developers:

- Developers can watch AI behavior as an operational system instead of treating it as a black box.
- Evaluation and freshness signals make it easier to know whether model output should be trusted.
- Provider and latency data help debug AI cost and performance problems.

### 6.3 Finance

Route: `/app/tools/finance`

The Finance page shows billing, usage, forecast, invoices, savings history, and cost signals.

What it does:

- Displays usage and spend summaries.
- Shows invoice or billing records where available.
- Tracks forecast and savings.
- Provides finance-specific action panels.

How it works:

- The route resolver maps the tool slug `finance` to the finance surface.
- The backend endpoint is `GET /api/v1/portal-data/finance`.
- The backend builder is `_build_finance_surface`.
- The frontend composes `FinanceActionPanel` with `DashboardSurfaceView`.

How it helps developers:

- Developers can see cost impact from operational behavior.
- Finance data helps prioritize optimizations with measurable business value.
- The page supports cost-aware engineering decisions.

### 6.4 Orchestration

Route: `/app/tools/orchestration`

The Orchestration page shows runtime graph state, action queues, MCP health, AI advisor context, and execution or verification data.

What it does:

- Displays runtime graph and orchestration state.
- Shows pending or completed actions.
- Displays MCP or integration health signals.
- Provides an action panel for orchestration workflows.
- Supports AI advisor flows through a dedicated app mutation route.

How it works:

- The route resolver maps the tool slug `orchestration` to the orchestration surface.
- The backend endpoint is `GET /api/v1/portal-data/orchestration`.
- The backend builder is `_build_orchestration_surface`.
- The frontend composes `OrchestrationActionPanel` with `DashboardSurfaceView`.

How it helps developers:

- Developers can understand how automated workflows move through the system.
- Runtime graph visibility helps debug orchestration failures.
- The page makes action execution explainable and auditable.

### 6.5 Integrations

Route: `/app/tools/integrations`

The Integrations page helps users connect external tools, SDKs, API keys, and setup flows.

What it does:

- Shows SDK bundle downloads and install commands.
- Displays API key and setup status information.
- Surfaces integration packages and configuration state.
- Provides an integration-specific panel for onboarding.

How it works:

- The route resolver maps the tool slug `integrations` to the integrations surface.
- The backend endpoint is `GET /api/v1/portal-data/integrations`.
- The backend builder is `_build_integrations_surface`.
- The frontend composes `IntegrationsPanel` with `DashboardSurfaceView`.
- SDK bundle routes are exposed through frontend app API handlers.

How it helps developers:

- Developers can onboard SDKs and integrations from one place.
- Installation instructions and key status reduce setup friction.
- This page is useful for demos because it shows how a client would connect to the platform.

### 6.6 Database

Route: `/app/tools/database`

The Database page is a read-only database explorer for project tables, columns, and sample rows.

What it does:

- Lists database tables and schema metadata.
- Shows selected table columns and records.
- Uses the `table` query parameter to choose which table is visible.
- Keeps database inspection inside the same authenticated console.

How it works:

- The route resolver maps the tool slug `database` to the database surface.
- The backend endpoint is `GET /api/v1/portal-data/database`.
- The backend builder is `_build_database_surface`.
- The frontend includes `DatabaseExplorerPanel`.

How it helps developers:

- Developers can inspect project data without opening a separate database client for simple checks.
- Read-only behavior reduces risk during debugging.
- The page is useful for validating seeded demo data, portal records, and state used by other surfaces.

## 7. Govern pages

### 7.1 Security

Route: `/app/tools/security`

The Security page shows security posture, API key state, authentication events, policy signals, and suspicious activity.

What it does:

- Displays security summary metrics.
- Shows API key and auth event context.
- Highlights policy signals and suspicious behavior.
- Gives teams a governance view inside the operations console.

How it works:

- The route resolver maps the tool slug `security` to the security surface.
- The backend endpoint is `GET /api/v1/portal-data/security`.
- The backend builder is `_build_security_surface`.
- The frontend renderer is `DashboardSurfaceView`.

How it helps developers:

- Developers can verify that platform features respect security boundaries.
- Security context helps debug auth and permission issues.
- The page gives governance reviewers a concise operating view.

### 7.2 Audit

Route: `/app/tools/audit`

The Audit page provides searchable change history and export workflows.

What it does:

- Lists audit events.
- Supports search through the `q` query parameter.
- Exposes an export action for audit history.
- Connects changes to actors, timestamps, and affected resources.

How it works:

- The route resolver maps the tool slug `audit` to the audit surface.
- The backend endpoint is `GET /api/v1/portal-data/audit`.
- The backend builder is `_build_audit_surface`.
- Export is exposed through `/api/app/audit/export`.
- The frontend renderer is `DashboardSurfaceView`.

How it helps developers:

- Developers can trace who changed what and when.
- Audit history is useful when debugging unexpected state changes.
- Export support helps compliance, testing, and incident review.

### 7.3 Communication

Route: `/app/tools/communication`

The Communication page contains shared client and operator threads, alerts, messages, and activity.

What it does:

- Displays communication threads.
- Shows messages, alerts, and activity.
- Supports thread selection through query parameters.
- Provides a communication-specific panel for workspace collaboration.

How it works:

- The route resolver maps the tool slug `communication` to the communication surface.
- The backend endpoint is `GET /api/v1/portal-data/communication`.
- The backend builder is `_build_communication_surface`.
- The frontend composes `CommunicationPanel` with `DashboardSurfaceView`.

How it helps developers:

- Developers can keep operational context close to the affected systems.
- Shared threads reduce lost context during incident handoff.
- Communication history connects human decisions to dashboard evidence.

## 8. Legacy route behavior

Some older dashboard route names redirect to newer page routes. Examples include:

- `overview` redirects to `/app`.
- `operations` redirects to `/app/services`.
- `cloud-autopilot` redirects to `/app/tools/automation`.
- `ai-intelligence` redirects to `/app/tools/ai`.
- `billing-finance` redirects to `/app/tools/finance`.
- `database-health` redirects to `/app/tools/database`.

This keeps existing links working while the dashboard uses clearer route names.

## 9. How the dashboard helps developers overall

The dashboard helps developers by combining multiple operational views into one authenticated workspace:

- Faster debugging: Problems, traces, services, logs, topology, and infra are linked together.
- Better incident response: Each page narrows a different part of the investigation.
- Easier ownership: Service, topology, and notebook pages connect evidence to responsible systems.
- Safer operations: Automation, security, audit, and communication pages expose controlled workflows and accountability.
- Better platform onboarding: Integrations and database pages help developers understand setup and state.
- AI visibility: AI Intelligence makes model behavior, freshness, latency, and evaluation status visible instead of hidden.
- Cost awareness: Finance connects engineering decisions to usage and spend.

## 10. How to extend the dashboard

To add a new dashboard page:

1. Add the navigation item in `src/lib/app-navigation.ts`.
2. Add or update route handling in `src/components/app/observe-route-content.tsx`.
3. Add a frontend renderer in `src/components/app/*` or reuse `DashboardSurfaceView`.
4. Add a typed backend endpoint in `apps/api/app/api/routers/observe.py` or `apps/api/app/api/routers/portal_data.py`.
5. Add a backend payload builder in `services/observability/console_service.py` or `services/portal/surfaces.py`.
6. Add or update tests for the backend response shape and critical user flows.
7. Refresh repo-intel for touched files so future agents can route quickly.

To add a new tool surface:

1. Create the structured surface builder in `services/portal/surfaces.py`.
2. Expose it through `apps/api/app/api/routers/portal_data.py`.
3. Map the tool slug in the route resolver.
4. Reuse `DashboardSurfaceView` where possible.
5. Add a specialized panel only when the page needs custom actions.

## 11. Current limitations and assumptions

- The report reflects the source structure and page routes currently present in the repository.
- Some pages depend on demo or seeded data, so production behavior depends on connected telemetry and database state.
- The AI Intelligence page displays model and evaluation signals, but a complete model training pipeline requires additional infrastructure.
- Dashboard mutation routes should be treated carefully because they change saved dashboard state.
- Visibility may vary based on session, project, role, permissions, environment, and query filters.

## 12. Glossary

- Observe page: A page backed by `/api/v1/observe/*` endpoints and focused on telemetry or operational state.
- Tool page: A page backed by `/api/v1/portal-data/*` endpoints and focused on platform workflows.
- Surface: A structured backend payload rendered by `DashboardSurfaceView`.
- Route resolver: The frontend component that maps `/app` URLs to fetchers and renderers.
- Live bridge: The frontend mechanism that subscribes to live portal events.
- Telemetry snapshot: The backend operating data used to build observability payloads.
- Widget: A reusable dashboard element inside a saved custom dashboard.
- Notebook: A saved investigation or analysis record.
