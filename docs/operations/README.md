# Operations Docs

## Local API

```bash
python -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port 8100
```

## Authenticated portal

- Public site stays on the Next.js app routes outside `/app/*`.
- Portal entry point is `/login`.
- Authenticated product routes live under `/app/overview`, `/app/operations`, `/app/cloud-autopilot`, `/app/ai-intelligence`, `/app/finance`, `/app/orchestration`, `/app/security`, `/app/audit`, `/app/integrations`, and `/app/communication`.

## Synthetic load

Docker compose profiles:

```bash
docker compose -f demo/synthetic-load/docker-compose.yml --profile baseline up --build
docker compose -f demo/synthetic-load/docker-compose.yml --profile burst up --build
docker compose -f demo/synthetic-load/docker-compose.yml --profile anomaly up --build
```

Compose services:

- `demo-target`: a small synthetic storefront or API target.
- `load-baseline`: steady telemetry and low-latency behavior.
- `load-burst`: higher-volume traffic and elevated latency.
- `load-anomaly`: incident, deploy degradation, suspicious-usage, and higher-latency behavior.

Local fallback when Docker is unavailable:

- Run the API locally on `8100`.
- Run the target app with `python -m uvicorn app:app --app-dir demo/synthetic-load/target-app --host 127.0.0.1 --port 9200`.
- Run the generator with `python demo/synthetic-load/load-generator/generator.py` and set `AEGISCLOUD_BASE_URL`, `TARGET_BASE_URL`, `LOAD_MODE`, `PROJECT_SLUG`, `ITERATIONS`, and `SLEEP_SECONDS`.

Verification helper:

```bash
python apps/api/scripts/verify_portal_synthetic_load.py
```

## Verification notes

- In this environment, `docker compose config` was validated successfully.
- Full Docker startup was blocked because the Docker Desktop engine or named pipe was unavailable.
- The same target app and generator were then verified locally against a temporary FastAPI instance, confirming that telemetry rows increase and that baseline, burst, and anomaly modes change the portal charts as expected.
