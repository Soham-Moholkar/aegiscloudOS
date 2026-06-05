# Security And Frontend/Backend Coverage Pass

Date: 2026-05-17

## Security Check

- Observe API reads and dashboard mutations use `require_auth_session` on the FastAPI side.
- Dashboard create/update/delete/pin/clone Next.js routes verify CSRF before proxying to the backend.
- Orchestration action mutations use the shared `proxyAppMutation`, which verifies CSRF and requires a portal session.
- The local Ollama advisor remains non-mutating: it only returns recommendations and does not create plans, executions, or verifications.
- Backend schemas still bound text fields, enums, and structured payloads through Pydantic request models.

No unauthenticated mutation route was found in the paths touched during this pass.

## Frontend To Backend Coverage

- `/app/topology` uses `GET /api/v1/observe/topology`.
- `/app/processes` uses `GET /api/v1/observe/processes`.
- `/app/infra` uses `GET /api/v1/observe/infra`.
- `/app/infra/kubernetes` uses `GET /api/v1/observe/infra/kubernetes`.
- `/app/infra/cloud` uses `GET /api/v1/observe/infra/cloud`.
- `/app/map` uses `GET /api/v1/observe/map` and region drill-down data is available through `GET /api/v1/observe/map/regions/{region_code}`.
- `/app/dashboards` uses `GET /api/v1/observe/dashboards` plus dashboard create and widget pin mutation routes.
- `/app/tools/orchestration` uses action plan, execution, verification, and local AI advisor backend routes.
- `/app/tools/database` is backed by the portal data surface database payload.

## Remaining Risk

- The dashboard playground now preselects and pins widgets, but detailed free-form grid placement is still handled on the dashboard detail page.
- A true model fine-tune was not run locally because Ollama does not train weights from JSONL directly. The dataset and model profile are present for a later external fine-tune/import workflow.
