# Local Ollama Orchestration Report

Date: 2026-05-16

## Decision

The installed local model inventory contains `qwen2.5-coder:7b`, so the app now uses a derived local profile named `aegis-orchestrator-local` for orchestration guidance. This is the best immediate choice for this workstation because it is already installed, fits local execution, has a 32K context window in Ollama, and is code-reasoning focused.

For a stronger machine, the recommended upgrade path is Qwen3-Coder. Qwen describes Qwen3-Coder as its agentic coding model with long context and tool-use training, while Ollama documents `qwen2.5-coder` as a practical local coding model family with 7B, 14B, and 32B sizes.

Sources:

- Ollama model library for `qwen2.5-coder`: https://ollama.com/library/qwen2.5-coder
- Qwen3-Coder announcement: https://qwenlm.github.io/blog/qwen3-coder/
- Qwen2.5-Coder technical report: https://arxiv.org/abs/2409.12186
- Ollama Modelfile reference: https://docs.ollama.com/modelfile
- Ollama API introduction: https://docs.ollama.com/api/introduction

## What Was Integrated

- Local Ollama profile: `docs/ai/ollama-aegis-orchestrator.Modelfile`
- Training dataset artifact: `docs/ai/ollama-orchestration-dataset.jsonl`
- Backend advisor endpoint: `POST /api/v1/orchestration/ai-advisor`
- Frontend proxy route: `POST /api/app/orchestration/ai-advisor`
- Frontend panel: the orchestration action workflow now has an “Ask local AI” advisor before creating an action plan.

The advisor is intentionally non-mutating. It reviews the action type, target, risk, approval state, provider, rationale, and desired outcome, then returns operator guidance. It does not execute actions or bypass approval.

## Orchestration Pattern

The app now presents the local advisor as a multi-agent review loop:

- Planner: drafts reversible action steps.
- Policy: checks risk and approval state.
- Executor: keeps mutating work gated through the existing action workflow.
- Verifier: requires evidence before closeout.

This is a safer fit than a single autonomous agent because the app already has explicit action plan, execution, and verification records. The model advises across those stages; the backend remains the source of truth for mutations and audit history.

## Training Reality

Ollama does not fine-tune model weights from a JSONL dataset by itself. The practical local step completed here is a custom Ollama model profile built from `qwen2.5-coder:7b` with AegisCloud-specific system instructions and examples.

The included JSONL dataset is ready for later fine-tuning with a training stack such as TRL, Unsloth, or LLaMA-Factory. After a fine-tune, export the adapter or GGUF model and import it through Ollama using a Modelfile `ADAPTER` or `FROM ./model.gguf`.

## Dataset Choice

The dataset focuses on the app’s real orchestration workflow instead of generic chat:

- approval-gated action plans
- reversible cloud operations
- runtime graph targets
- provider capability hints
- MCP runbook usage
- execution and verification evidence
- high-risk rollback, route shift, and failover scenarios

This is the best starting dataset for this repo because it trains the model on the decisions the UI and backend actually support.

## Runtime Configuration

Default model:

```text
AEGISCLOUD_OLLAMA_MODEL=aegis-orchestrator-local
```

Fallback model:

```text
AEGISCLOUD_OLLAMA_FALLBACK_MODEL=qwen2.5-coder:7b
```

Default Ollama endpoint:

```text
OLLAMA_BASE_URL=http://127.0.0.1:11434
```

Create or refresh the local profile:

```powershell
ollama create aegis-orchestrator-local -f docs/ai/ollama-aegis-orchestrator.Modelfile
```

## Recommended Next Upgrade

If the workstation can handle a larger model, pull and test `qwen2.5-coder:14b` or `qwen2.5-coder:32b`. For a high-end local or server GPU setup, evaluate Qwen3-Coder for better agentic tool-use behavior.
