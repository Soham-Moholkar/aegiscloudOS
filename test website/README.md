# Test Website Harness

This folder contains three local websites that exercise the AegisCloud SaaS dashboard through the real SDK packages and backend API. The harness is designed for local-network testing, so phones and other devices can log in, create recommendation activity, and send telemetry while the SaaS dashboard stays open on the laptop.

## Login And Passwords

| Surface | URL | Login | Password | Default project |
| --- | --- | --- | --- | --- |
| AegisCloud SaaS dashboard | `http://127.0.0.1:3001/login` | `client@acme.demo` | `demo-client-123` | `storefront-pulse` |
| AegisCloud SaaS dashboard | `http://127.0.0.1:3001/login` | `ops@aegiscloud.demo` | `demo-ops-123` | `cloud-autopilot` |
| CareFlow Clinics | `http://127.0.0.1:9401` | `careflow@aegiscloud.demo` | `careflow-demo-123` | `storefront-pulse` |
| LedgerOps Exchange | `http://127.0.0.1:9402` | `ledgerops@aegiscloud.demo` | `ledgerops-demo-123` | `cloud-autopilot` |
| ColorSense Studio SaaS view | `http://127.0.0.1:9403` | `colorsense@aegiscloud.demo` | `colorsense-demo-123` | `model-concierge` |
| Synthetic data review | `http://127.0.0.1:3001/login` | `synthetic@aegiscloud.demo` | `synthetic-demo-123` | `storefront-pulse` |

The SaaS login is project-scoped. Each website now has a matching login so the dashboard can be shown through a website-specific account. ColorSense testers still create their own ColorSense account inside the test website; the `colorsense@aegiscloud.demo` account is the SaaS dashboard account used to inspect that recommendation traffic.

## Website-Specific Data

Yes, the dashboard shows website-specific information after login. Each website sends events with its own site name, service names, model names, project slug, and SDK key scope:

- CareFlow Clinics sends healthcare scheduling, triage, claim, patient mobile, API latency, AI triage, and care recommendation events.
- LedgerOps Exchange sends fintech settlement, payment risk, portfolio recommendation, billing usage, security, and workload events.
- ColorSense Studio sends account creation, login, color preference feedback, recommendation impressions, recommendation clicks, model scoring, and conversion events.

The SaaS dashboard filters this through the logged-in user session and the selected project context. The test sites use backend-issued publishable and secret SDK keys scoped to the matching tenant, workspace, project, and environment.

## Local Databases

The harness keeps separate JSON databases under `test website/data/`:

| File | Purpose |
| --- | --- |
| `careflow-site-db.json` | CareFlow visits, actions, and security events. |
| `ledgerops-site-db.json` | LedgerOps visits, actions, and security events. |
| `colorsense-site-db.json` | ColorSense visits, login/signup actions, feedback actions, and security events. |
| `color-recommender-db.json` | ColorSense tester accounts, password hashes, sessions, and color preference feedback. |

The SaaS API database is SQLite by default. Local launchers use `tmp/aegiscloud-controlplane.db`; Docker Compose uses a persistent `aegiscloud-api-data` volume mounted at `/data/aegiscloud-controlplane.db`.

## Where Keys Are Stored

SaaS API keys are created by `POST /api/v1/auth/api-keys`. The raw key is returned once to the caller. The database stores only:

- key kind: publishable or secret
- key prefix for display/search
- HMAC-SHA256 key hash
- scopes
- tenant, workspace, project, and environment IDs
- creator subject and active state

The secret used to hash keys is `AEGISCLOUD_API_SECRET`. For local development the fallback is `dev-control-plane-secret`; for production-like hosting set a real secret.

The test harness keeps generated raw SDK keys in memory for the running process so it can emit telemetry. It does not write those raw keys into the JSON website databases. ColorSense passwords are stored as salted `scrypt` hashes, not plain text.

## Billing And Finance Config

Billing behavior lives in these backend files:

- `services/billing/service.py`: cost records, invoices, line items, billing overview, ownership-mode fee policy.
- `services/billing/ml_pipeline.py`: local finance ML training, forecast, anomaly detection, optimization ranking, and persisted model artifacts.
- `apps/api/app/api/routers/billing.py`: authenticated billing endpoints.
- `src/components/app/tool-action-panels.tsx`: dashboard finance workflow UI.

Billing ownership modes:

- Mode A: no platform fee, 6% ops fee, no commission.
- Mode B: 4% platform fee, 2% ops fee, 10% commission.

Finance endpoints:

- `POST /api/v1/billing/cost-records`
- `POST /api/v1/billing/savings-baselines`
- `POST /api/v1/billing/savings-records`
- `POST /api/v1/billing/invoices`
- `POST /api/v1/billing/ml-pipeline/train`
- `POST /api/v1/billing/ml-pipeline/predict`
- `GET /api/v1/billing/overview`
- `GET /api/v1/billing/invoices`
- `GET /api/v1/billing/internal-report`

The finance section in the dashboard can now create cost records, baselines, savings records, invoice drafts, train the finance ML model, run prediction, show model cards, confidence, anomaly count, forecast, optimization potential, recommendations, and artifact path.

## AI And ML Models Used

### ColorSense recommendation engine

- Training data: explicit tester `like` and `dislike` actions on the local color catalog.
- Feature data: RGB channels, HSV hue/saturation/value, luminance, and warmth.
- Algorithm: liked colors form a positive centroid; disliked colors form a negative centroid. Candidate colors are scored by distance to both centroids, novelty/exploration bonus, and a sigmoid normalization step.
- Output: ranked color recommendations, confidence score, reason text, and telemetry for impressions, clicks, and conversions.
- SDKs used: `@aegiscloud/sdk-web`, `@aegiscloud/sdk-node`, `@aegiscloud/sdk-ai-core`, and `@aegiscloud/sdk-recsys`.

### Finance ML pipeline

- Training data: project-scoped `CostRecord` rows and `billing.usage` telemetry events.
- Features: timestamp, category, provider, source, gross cost, net cost, and usage quantity.
- Forecast model: weighted moving average over recent daily net cost with category-aware samples.
- Anomaly model: robust median absolute deviation detector by spend category.
- Optimization model: cost-concentration ranking with savings guardrails.
- Artifacts: persisted under `.runtime/finance-ml/<project_id>.json` when training is run with persistence enabled.

### Local agentic AI runtime

- Dashboard surface: `src/components/app/local-ai-monitor-panel.tsx`.
- Status route: `GET /api/app/local-ai-monitor`.
- Manifest: `.runtime/schema-ai-monitor.json`.
- Latest report: `.runtime/schema-ai-monitor/latest-report.json`.
- Default coding model label: `qwen2.5-coder:7b`.
- Planner label: `planner-local`.
- Safety mode: review-only by default. It shows review text, changed files, approval gates, and whether the AI runtime is available.

### Orchestration AI advisor

- Dashboard surface: automation and orchestration action panels.
- Backend endpoint: `POST /api/v1/orchestration/ai-advisor`.
- Purpose: review action type, target, rationale, risk, approval state, provider hint, rollback posture, and recommended next steps.
- Safety: mutating work stays approval-gated through action plans, executions, and verification evidence.

## Security Features

- SaaS portal sessions are stored server-side as hashed session tokens.
- ColorSense tester sessions use an HttpOnly cookie.
- State-changing ColorSense requests require a CSRF token and same-origin request.
- Login, signup, and feedback endpoints are rate limited.
- ColorSense passwords use salted `scrypt` hashes.
- SaaS API keys are HMAC-hashed before storage.
- The test harness sends security headers, including content type, frame, referrer, permissions, and CSP headers.
- Docker API data and ColorSense data are persisted in named volumes instead of being lost on every container rebuild.

The local test harness uses inline HTML, CSS, and JavaScript, so its CSP allows inline resources. The SaaS app and backend still enforce the normal session, API key, and route security boundaries.

## Local Network Run

Start the SaaS app and backend so other devices on the same network can open the dashboard:

```powershell
.\scripts\run-project.ps1 -NetworkAccess
```

The main launcher now also starts all three test websites by default and keeps the backend, frontend, local AI monitor, and website harness running in background processes. Use `-SkipTestWebsites` only when you want the SaaS app without the simulators.

To run heavier website traffic:

```powershell
.\scripts\run-project.ps1 -NetworkAccess -TestWebsiteHeavy
```

The websites bind to `0.0.0.0` by default. Use the LAN URLs written to `.runtime/test-websites.json`, for example:

- `http://192.168.1.20:3001/app`
- `http://192.168.1.20:9401`
- `http://192.168.1.20:9402`
- `http://192.168.1.20:9403`

Use `.\test website\start.ps1 -HostAddress 127.0.0.1` for laptop-only testing.

## Docker Run

Docker Compose now starts both the SaaS API database/backend and the three test websites:

```powershell
.\test website\start-docker.ps1
```

The Docker launcher runs detached by default. If the local app is already using `8101` or `9401`-`9403`, it automatically chooses alternate host ports near `18101` and `19401`-`19403` so the Docker stack and local stack can both stay running.

What Docker initializes:

- `aegiscloud-api`: FastAPI control plane on `http://127.0.0.1:8101`.
- SQLite database in the `aegiscloud-api-data` Docker volume.
- seeded demo accounts, projects, telemetry, billing rows, runtime graph, orchestration records, communication threads, audit rows, and finance ML artifacts.
- `aegiscloud-test-websites`: CareFlow, LedgerOps, and ColorSense on ports `9401`, `9402`, and `9403`.
- `test-websites-data`: persistent JSON databases for the three test sites and ColorSense accounts.

To point the Docker test websites at a backend already running on the laptop instead of the Docker API service:

```powershell
.\test website\start-docker.ps1 -UseHostBackend
```

## Traffic And Stress Testing

The websites generate telemetry automatically. Trigger manual bursts with:

```powershell
Invoke-WebRequest http://127.0.0.1:9401/__burst
Invoke-WebRequest http://127.0.0.1:9402/__burst
Invoke-WebRequest http://127.0.0.1:9403/__burst
```

Health checks:

```powershell
Invoke-WebRequest http://127.0.0.1:9401/__health
Invoke-WebRequest http://127.0.0.1:9402/__health
Invoke-WebRequest http://127.0.0.1:9403/__health
Invoke-WebRequest http://127.0.0.1:8101/health
```

Docker heavy-load mode emits denser route traffic, AI events, recommendation events, billing usage, security signals, container workload metrics, and multicloud orchestration recommendations. It is meant for dashboard stress testing and local product demos, not public production hosting.
