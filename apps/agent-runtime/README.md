# AegisCloud Agent Runtime

Planner, executor, verifier, and provider-execution runtime scaffolding live here.

Current boundary:
- typed planner, executor, and verifier interfaces
- runtime-cycle checkpoints that mirror orchestration record transitions
- completion and failure summaries that can later be persisted by workers

The runtime is still local and interface-driven, but it now represents a real execution
contract instead of a placeholder type shell.
