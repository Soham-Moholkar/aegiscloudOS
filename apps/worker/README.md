# AegisCloud Worker

Background processing, retries, aggregation jobs, and async execution tasks live here.

Current responsibilities:
- telemetry flush queue handling
- billing rollups
- notification fan-out
- orchestration dispatch and retry envelopes

The worker currently ships an in-memory queue plus typed handlers so the execution
boundary is real in code, even though durable queue infrastructure is still a later phase.
