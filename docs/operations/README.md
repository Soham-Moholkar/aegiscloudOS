# Operations Docs

## Local API

```bash
python -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port 8100
```

Security-sensitive setup flows:
- `AEGISCLOUD_SETUP_MODE=true`
- `AEGISCLOUD_SETUP_TOKEN=<token>`
- send `X-Aegis-Setup-Token` when using `/api/v1/foundation/bootstrap` or `/api/v1/auth/sessions`

## Authenticated portal

- Public site stays on the Next.js app routes outside `/app/*`.
- Portal entry point is `/login`.
- Authenticated product routes live under `/app/overview`, `/app/operations`, `/app/cloud-autopilot`, `/app/ai-intelligence`, `/app/finance`, `/app/orchestration`, `/app/security`, `/app/audit`, `/app/integrations`, and `/app/communication`.
- Typed section data now comes from `/api/v1/portal-data/*`, and live refresh uses `/api/v1/portal-data/stream`.
- Demo accounts still work, but they now resolve to real identity, role, and workspace-membership records inside isolated demo tenant data.

## Synthetic load

Docker compose profiles:

```bash
docker compose -f demo/synthetic-load/docker-compose.yml --profile baseline up --build
docker compose -f demo/synthetic-load/docker-compose.yml --profile burst up --build
docker compose -f demo/synthetic-load/docker-compose.yml --profile anomaly up --build
docker compose -f demo/synthetic-load/docker-compose.yml --profile ai-heavy up --build
docker compose -f demo/synthetic-load/docker-compose.yml --profile finance-heavy up --build
```

Compose services:

- `demo-target`: a small synthetic website and API target with public pages plus search, recommendation, personalization, checkout, and deployment endpoints.
- `load-baseline`: steady telemetry, finance activity, orchestration completions, and healthy communication updates.
- `load-burst`: higher-volume traffic, elevated latency, approval pressure, and communication alerts.
- `load-anomaly`: incident, deploy degradation, suspicious-usage, failed actions, and higher-latency behavior.
- `load-ai-heavy`: AI-skewed telemetry with more model and personalization pressure.
- `load-finance-heavy`: finance-skewed usage, savings, and invoice activity.

Local fallback when Docker is unavailable:

- Run the API locally on `8100`.
- Run the target app with `python -m uvicorn app:app --app-dir demo/synthetic-load/target-app --host 127.0.0.1 --port 9200`.
- Run the generator with `python demo/synthetic-load/load-generator/generator.py` and set `AEGISCLOUD_BASE_URL`, `TARGET_BASE_URL`, `LOAD_MODE`, `PROJECT_SLUG`, `ITERATIONS`, `SLEEP_SECONDS`, and any control-plane cadence variables such as `FINANCE_INTERVAL`, `ORCHESTRATION_INTERVAL`, `COMMUNICATION_INTERVAL`, or `INVOICE_INTERVAL`.

Verification helper:

```bash
python apps/api/scripts/verify_portal_synthetic_load.py
```

The verification script now checks overview, operations, finance, orchestration, communication, and database portal surfaces in addition to optional event-count growth.

## SDK bundle operations

- Public starter bundles are generated at `/api/sdk-bundles/{slug}` from actual workspace package files.
- The public routes `/sdk`, `/sdk/packages`, and `/sdk/packages/{slug}` are the evaluation and download surface.
- The authenticated route `/app/integrations` is the operational install surface for package selection, key creation, and quick-start snippets.

## Verification notes

- In this environment, `docker compose config` was validated successfully.
- Full Docker startup was blocked because the Docker Desktop engine or named pipe was unavailable.
- The same target app and generator were then verified locally against a temporary FastAPI instance, confirming that telemetry rows increase and that baseline, burst, and anomaly modes change the portal charts as expected.
- API-key rate limiting now prefers Redis when available and falls back to in-memory behavior for tests and local-only runs.
