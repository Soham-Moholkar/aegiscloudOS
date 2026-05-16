# aegiscloud-sdk

Typed Python client for AegisCloud OS telemetry and metric submission.

## Included

- `AegisClient`
- `EventSubmission`
- `MetricSubmission`
- `IngestResponse`
- event and metric posting into the FastAPI control plane
- batched event submission with retry-aware chunking
- typed retryable transport and API errors
- injectable transport hook for testing or custom HTTP adapters

## Example

```python
from aegiscloud_sdk import AegisClient, EventSubmission, MetricSubmission

client = AegisClient(
    secret_key="sk_live_xxx",
    base_url="http://127.0.0.1:8100",
    tenant_id="tenant_123",
    workspace_id="workspace_ml",
    project_id="project_recsys",
    max_batch_size=100,
    max_retries=2,
)

client.submit_event(
    EventSubmission(
        event_name="recommendation.batch_completed",
        properties={"ranking_version": "ranker-v18", "items_scored": 1200},
    )
)

client.submit_metric(
    MetricSubmission(
        metric_name="pipeline.latency_ms",
        value=842,
        unit="ms",
        metadata={"job": "nightly-train"},
    )
)
```

## Reliability notes

- `submit_events()` automatically chunks large payloads with `max_batch_size`.
- `max_retries`, `retry_delay`, and `max_retry_delay` control transient retry behavior.
- `retry_jitter_ratio` adds jitter to retry backoff so callers do not stampede together.
- Constructor validation rejects empty scope fields and invalid timing values early.
- `submit_metrics()` is available when you want to post multiple metrics in one call.
- `transport=` lets you inject a custom request executor in tests or alternate runtimes.
