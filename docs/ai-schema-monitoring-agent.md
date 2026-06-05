# AegisX Local AI Schema Monitor

The local monitor watches the project areas where schema and client compatibility usually breaks:

- backend API schemas and routers
- database models and Alembic migrations
- SDK packages and shared contracts
- dashboard client helpers and app components

It runs in review-only mode. That means it can detect changed files, ask the local coding model for an impact review, and write a report. It does not automatically edit code, create migrations, or deploy models.

## Local Model

This laptop already has Ollama and `qwen2.5-coder:7b` installed. That model is a good fit for local schema/code review on the RTX 4070 Laptop GPU because it is small enough to run locally and still focused on coding tasks.

For production-level autonomous coding, migrations, or ML deployment decisions, use local review as the first pass and require human approval before applying changes.

## Start

```powershell
powershell -ExecutionPolicy Bypass -NoProfile -File scripts/start-schema-ai-monitor.ps1
```

The latest review appears at:

```text
.runtime/schema-ai-monitor/latest-report.md
```

## Safety Rules

Human approval is required before:

- database migrations are created or applied
- API or SDK contracts are changed
- dashboard client code is rewritten
- ML models are trained, replaced, or deployed
- generated patches are applied to source files

This keeps the agent useful for continuous monitoring without letting it silently damage data, client compatibility, or production behavior.
