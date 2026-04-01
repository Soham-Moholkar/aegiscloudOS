# AegisCloud Docs Hub

This `docs` directory is now organized as a subsystem-oriented project report rather than a loose collection of phase notes.

## Recommended Reading Order

1. [`../README.md`](../README.md)
2. [`directory-structure/README.md`](directory-structure/README.md)
3. [`frontend/README.md`](frontend/README.md)
4. [`frontend/pages-and-routing.md`](frontend/pages-and-routing.md)
5. [`frontend/design-system.md`](frontend/design-system.md)
6. [`backend/README.md`](backend/README.md)
7. [`backend/api-surface.md`](backend/api-surface.md)
8. [`sdk-modules/README.md`](sdk-modules/README.md)
9. [`diagrams/README.md`](diagrams/README.md)

## Primary Documentation Areas

### Frontend

- [`frontend/README.md`](frontend/README.md): high-level frontend architecture
- [`frontend/pages-and-routing.md`](frontend/pages-and-routing.md): detailed route-by-route page map
- [`frontend/design-system.md`](frontend/design-system.md): color system, typography, spacing, shadows, and component styling rules

### Backend

- [`backend/README.md`](backend/README.md): backend layers, service ownership, request lifecycle, and runtime model
- [`backend/api-surface.md`](backend/api-surface.md): grouped FastAPI endpoint inventory

### SDKs

- [`sdk-modules/README.md`](sdk-modules/README.md): detailed package family explanation, dependencies, starter bundles, and runtime boundaries

### Repo Inventory

- [`directory-structure/README.md`](directory-structure/README.md): curated near-complete source tree and directory guide
- [`diagrams/README.md`](diagrams/README.md): Mermaid diagrams that visualize the system

## Supporting Reference Notes

These older docs still contain useful context and were kept in place:

- [`architecture/OVERVIEW.md`](architecture/OVERVIEW.md): historical and architectural overview
- [`api/README.md`](api/README.md): earlier API summary
- [`sdk/OVERVIEW.md`](sdk/OVERVIEW.md): earlier SDK summary
- [`security/README.md`](security/README.md): security posture notes
- [`billing/README.md`](billing/README.md): billing-focused notes
- [`operations/README.md`](operations/README.md): operations notes
- [`phase-0-foundation.md`](phase-0-foundation.md): early foundation planning note

## How To Use This Folder

- Start with the repo-level and directory-structure docs if you need orientation.
- Read the frontend docs if you are working on pages, portal UI, route handlers, or styling.
- Read the backend docs if you are changing FastAPI routes, permissions, DB-backed services, or portal surface assembly.
- Read the SDK module doc if you are touching package exports, starter bundles, install flows, or telemetry contracts.
- Use the diagrams file when you need a fast mental model of request flow or system boundaries.
