# aegiscloud-sdk

Typed Python client for AegisCloud OS telemetry and metric submission.

## Included

- `AegisClient`
- `EventSubmission`
- `MetricSubmission`
- `IngestResponse`
- event and metric posting into the FastAPI control plane

## Example

```python
from aegiscloud_sdk import AegisClient, EventSubmission, MetricSubmission

client = AegisClient(
    secret_key="sk_live_xxx",
    base_url="http://127.0.0.1:8100",
    tenant_id="tenant_123",
    workspace_id="workspace_ml",
    project_id="project_recsys",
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
