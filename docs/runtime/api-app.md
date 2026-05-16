# AegisCloud Control Plane API

This directory contains the FastAPI control plane for AegisCloud OS.

## Responsibilities

- health, correlation IDs, and request hardening
- setup-gated foundation bootstrap and generic session issuance
- API key issuance and validation
- telemetry ingestion and dashboard query foundations
- billing, savings, orchestration, runtime graph, provider, and MCP APIs
- portal auth, typed portal-data surfaces, communication, and audit export

## Local run

```bash
python -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port 8100
```

## Security defaults

- production requires a non-default `AEGISCLOUD_API_SECRET`
- docs are disabled by default in production
- auto table creation is disabled by default in production
- bootstrap and generic session issuance are protected by setup mode and setup token
- trusted hosts, CORS allowlists, request-size limits, and response security headers are enabled

## Important env vars

- `AEGISCLOUD_ENVIRONMENT`
- `AEGISCLOUD_DATABASE_URL`
- `AEGISCLOUD_REDIS_URL`
- `AEGISCLOUD_API_SECRET`
- `AEGISCLOUD_SETUP_MODE`
- `AEGISCLOUD_SETUP_TOKEN`
- `AEGISCLOUD_DEMO_MODE`
- `AEGISCLOUD_ALLOWED_ORIGINS`
- `AEGISCLOUD_TRUSTED_HOSTS`

## Tests

```bash
python -m pytest apps/api/tests
python -m ruff check --no-cache apps/api services packages/sdk-python
```
