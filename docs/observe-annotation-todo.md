# Observe Annotation TODO

Date: 2026-05-17

## Completed In This Pass

- `/app/topology`: made the graph/inspector render in a desktop row earlier, reduced graph height, and kept node inspection visible beside the graph.
- `/app/processes`: restyled the process connection map into the dark observe UI, added visible flow counts, active path legend, and a right-side path inspector.
- `/app/infra`: added an explicit Infrastructure page header.
- `/app/infra/kubernetes`: added an explicit Kubernetes page header and chart labels/legends for donut charts.
- `/app/infra/cloud`: renamed the page to Cloud service providers and added AWS, Azure, GCP, Cloudflare, and OCI provider options backed by the API response.
- `/app/map`: added a fourth top-level metric for connections.
- `/app/dashboards`: added a custom dashboard playground that lets users select or drag widgets before creating a dashboard; selected widgets are pinned after the dashboard is created.
- `/app/tools/orchestration`: added a multi-agent review explanation for Planner, Policy, Executor, and Verifier roles around the local Ollama advisor.
- `/app/tools/database`: tightened the database explorer styling and made the read-only operational scope clearer.

## Remaining Follow-Up

- Run a full browser sweep after every affected page recompiles.
- Expand the dashboard playground into true free-position drag/drop layout editing on the detail page.
- If a real fine-tune is required, train outside Ollama using the JSONL dataset in `docs/ai/ollama-orchestration-dataset.jsonl`, export an adapter/GGUF, and import it into Ollama.
