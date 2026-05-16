# AegisCloud Documentation Hub

All human documentation now lives under this `docs/` folder. The only markdown intentionally left at the repository root is `AGENTS.md`, because tooling reads that path directly.

## Start Here

1. [Project Overview](project/product-overview.md)
2. [Tech Stack Report](architecture/tech-stack-report.md)
3. [Endpoint And Flow Map](architecture/endpoint-flow-map.md)
4. [Directory Structure](architecture/directory-structure.md)
5. [Frontend Overview](frontend/overview.md)
6. [Backend Overview](backend/overview.md)
7. [SDK Modules](sdk/modules.md)
8. [Operations](operations/local-operations.md)

## Folder Map

| Folder | What belongs there |
| --- | --- |
| `project/` | Product overview, comprehensive report, context log, phase notes, and task tracking. |
| `architecture/` | System overview, diagrams, endpoint map, route graph, and repository structure. |
| `frontend/` | Next.js app, pages, routing, UI composition, and design-system implementation. |
| `backend/` | FastAPI, API surface, security, billing, and backend-specific notes. |
| `sdk/` | SDK overview, SDK module guide, and package-level docs under `sdk/packages/`. |
| `runtime/` | API app, worker, agent runtime, synthetic load, and runtime-graph service notes. |
| `operations/` | Local run, verification, portal operation, and deployment-adjacent workflows. |
| `design/` | Design direction and asset-generation prompts. |
| `prompts/` | Historical execution prompts and Codex/project-context instructions. |
| `reports/` | Generated or manual repository reports and supporting inventories. |

## Most Useful References

| Need | Read |
| --- | --- |
| Understand the product and market position | [Project Overview](project/product-overview.md) |
| Understand the full tech stack | [Tech Stack Report](architecture/tech-stack-report.md) |
| Walk endpoint-by-endpoint through the app | [Endpoint And Flow Map](architecture/endpoint-flow-map.md) |
| Understand backend route groups | [Backend API Surface](backend/api-surface.md) |
| Work on the authenticated console | [Frontend Pages And Routing](frontend/pages-and-routing.md) |
| Work on styling | [Frontend Design System](frontend/design-system.md) |
| Work on SDKs | [SDK Modules](sdk/modules.md) and [SDK Overview](sdk/overview.md) |
| Inspect package-specific SDK docs | [`sdk/packages/`](sdk/packages/) |
| Follow local operations | [Operations](operations/local-operations.md) |
| Review project history | [Project Context](project/project-context.md) |
| Read the long-form project report | [Comprehensive Project Report](project/comprehensive-project-report.md) |

## Legacy And Historical Docs

Some files remain historical but useful:

- [Documentation Index](project/documentation-index.md)
- [Phase 0 Foundation](project/phase-0-foundation.md)
- [API Notes](backend/api-notes.md)
- [Architecture Overview](architecture/overview.md)
- [Frontend Architecture Diagrams](architecture/frontend-architecture-diagrams.md)
- [Legacy Frontend Route Graph](architecture/legacy-frontend-route-graph.mmd)
- Generated graph images under `architecture/generated-graphs/`
- [Manual Repo Scan Report](reports/manual-repo-scan/scan-report-2026-04-10.md)
- Codebase walkthrough artifacts under `reports/codebase-walkthrough/`

## Maintenance Rule

When adding new documentation, put it in the closest existing folder above. If it does not fit, create a clearly named subfolder under `docs/` and add it to this hub.
