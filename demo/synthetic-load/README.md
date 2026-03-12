# Synthetic Load

This folder contains a Dockerized synthetic workload for the AegisCloud dashboard and portal.

It is designed to create:
- public route traffic
- API latency variation
- AI and recommendation telemetry
- finance and savings records
- orchestration activity
- communication activity
- audit trails that follow from those writes

## Services

- `demo-target`: small synthetic website and API target
- `load-baseline`: steady traffic and healthy control-plane writes
- `load-burst`: high-volume traffic with elevated latency and approval pressure
- `load-anomaly`: degraded traffic, incident signals, failed actions, and security anomalies
- `load-ai-heavy`: AI-skewed traffic and orchestration activity
- `load-finance-heavy`: finance-skewed usage, invoices, and savings activity

## Docker usage

Run the API first on the host machine, then run one profile:

```bash
docker compose -f demo/synthetic-load/docker-compose.yml --profile baseline up --build
docker compose -f demo/synthetic-load/docker-compose.yml --profile burst up --build
docker compose -f demo/synthetic-load/docker-compose.yml --profile anomaly up --build
docker compose -f demo/synthetic-load/docker-compose.yml --profile ai-heavy up --build
docker compose -f demo/synthetic-load/docker-compose.yml --profile finance-heavy up --build
```

The generator reaches the host API through `host.docker.internal`.

## Environment

Copy `demo/synthetic-load/.env.example` into your shell environment or pass values inline.

Important variables:
- `AEGISCLOUD_BASE_URL`
- `PROJECT_SLUG`
- `ITERATIONS`
- `SLEEP_SECONDS`
- `ENABLE_CONTROL_PLANE_ACTIVITY`
- `FINANCE_INTERVAL`
- `ORCHESTRATION_INTERVAL`
- `COMMUNICATION_INTERVAL`
- `INVOICE_INTERVAL`

## Local fallback without Docker

Run the target app:

```bash
python -m uvicorn app:app --app-dir demo/synthetic-load/target-app --host 127.0.0.1 --port 9200
```

Run the generator:

```bash
set AEGISCLOUD_BASE_URL=http://127.0.0.1:8100
set TARGET_BASE_URL=http://127.0.0.1:9200
set LOAD_MODE=baseline
set ITERATIONS=0
python demo/synthetic-load/load-generator/generator.py
```

Verify the portal:

```bash
python apps/api/scripts/verify_portal_synthetic_load.py
```
