"""Second-generation observability console adapters for the authenticated console."""

from __future__ import annotations

from collections import Counter, defaultdict
from statistics import mean
from typing import Any

from services.observability.service import (
    ObserveSnapshot,
    _build_infra,
    _build_problems,
    _build_service_inventory,
    _build_traces,
    _chart,
    _chart_point,
    _format_count,
    _format_ms,
    _metric,
    build_dashboard_detail_payload as legacy_build_dashboard_detail_payload,
    build_dashboards_payload as legacy_build_dashboards_payload,
    build_home_payload as legacy_build_home_payload,
    build_infra_payload as legacy_build_infra_payload,
    build_logs_payload as legacy_build_logs_payload,
    build_notebook_detail_payload as legacy_build_notebook_detail_payload,
    build_notebooks_payload as legacy_build_notebooks_payload,
    build_problem_detail_payload as legacy_build_problem_detail_payload,
    build_problems_payload as legacy_build_problems_payload,
    build_service_detail_payload as legacy_build_service_detail_payload,
    build_services_payload as legacy_build_services_payload,
    build_trace_detail_payload as legacy_build_trace_detail_payload,
    build_traces_payload as legacy_build_traces_payload,
)
from services.utils import slugify

REGION_BLUEPRINTS = [
    {
        "code": "us-east-1",
        "label": "US East",
        "country_code": "US",
        "city": "Ashburn",
        "latitude": 39.0438,
        "longitude": -77.4874,
        "x": 22,
        "y": 33,
    },
    {
        "code": "us-west-2",
        "label": "US West",
        "country_code": "US",
        "city": "Boardman",
        "latitude": 45.8399,
        "longitude": -119.7006,
        "x": 13,
        "y": 34,
    },
    {
        "code": "eu-west-1",
        "label": "Ireland",
        "country_code": "IE",
        "city": "Dublin",
        "latitude": 53.3498,
        "longitude": -6.2603,
        "x": 46,
        "y": 28,
    },
    {
        "code": "ap-south-1",
        "label": "Mumbai",
        "country_code": "IN",
        "city": "Mumbai",
        "latitude": 19.076,
        "longitude": 72.8777,
        "x": 64,
        "y": 46,
    },
    {
        "code": "ap-southeast-1",
        "label": "Singapore",
        "country_code": "SG",
        "city": "Singapore",
        "latitude": 1.3521,
        "longitude": 103.8198,
        "x": 71,
        "y": 53,
    },
    {
        "code": "sa-east-1",
        "label": "Sao Paulo",
        "country_code": "BR",
        "city": "Sao Paulo",
        "latitude": -23.5558,
        "longitude": -46.6396,
        "x": 34,
        "y": 62,
    },
]

REGION_CODE_ALIASES = {
    "us": "us-east-1",
    "usa": "us-east-1",
    "in": "ap-south-1",
    "ie": "eu-west-1",
    "sg": "ap-southeast-1",
    "br": "sa-east-1",
}


def _project_world_coordinates(latitude: float, longitude: float) -> tuple[float, float]:
    x = 6 + ((longitude + 180.0) / 360.0) * 88
    y = 8 + ((90.0 - latitude) / 180.0) * 74
    return (round(max(4.0, min(96.0, x)), 2), round(max(8.0, min(92.0, y)), 2))


def _normalize_region_code(code: str | None) -> str | None:
    if not code:
        return None
    normalized = str(code).strip().lower()
    return REGION_CODE_ALIASES.get(normalized, normalized)


def _find_region_blueprint(code: str | None) -> dict[str, Any] | None:
    normalized = _normalize_region_code(code)
    if normalized is None:
        return None
    for blueprint in REGION_BLUEPRINTS:
        if blueprint["code"] == normalized:
            return blueprint
        if blueprint["country_code"].lower() == normalized:
            return blueprint
        if blueprint["city"].lower() == normalized:
            return blueprint
        if blueprint["label"].lower() == normalized.replace("-", " "):
            return blueprint
    return None


def _resolve_region_blueprint(code: str | None, fallback_index: int = 0) -> dict[str, Any]:
    match = _find_region_blueprint(code)
    if match:
        return match
    return REGION_BLUEPRINTS[fallback_index % len(REGION_BLUEPRINTS)]


def _event_region_code(event: Any, index: int) -> str:
    properties = event.properties or {}
    return (
        properties.get("region")
        or properties.get("provider_region")
        or properties.get("providerRegion")
        or _resolve_region_blueprint(None, index)["code"]
    )


def _build_health_cells(services: list[dict[str, Any]], infra_groups: list[dict[str, Any]]) -> list[dict[str, Any]]:
    cells: list[dict[str, Any]] = []
    for service in services[:8]:
        tone = "healthy" if service["health"] == "healthy" else "warning"
        cells.append(
            {
                "id": f"service-{service['id']}",
                "label": service["title"],
                "value": f"{int(service['avg_latency_ms'])} ms",
                "detail": f"{_format_count(service['throughput'])} rpm",
                "tone": tone,
                "kind": "service",
                "href": service["href"],
            }
        )

    for group in infra_groups[:2]:
        degraded = sum(item["health"] != "healthy" for item in group["items"])
        tone = "warning" if degraded else "healthy"
        cells.append(
            {
                "id": f"infra-{group['key']}",
                "label": group["title"],
                "value": str(len(group["items"])),
                "detail": f"{degraded} degraded" if degraded else "All healthy",
                "tone": tone,
                "kind": group["key"],
                "href": "/app/infra",
            }
        )
    return cells


def _build_region_stats(
    snapshot: ObserveSnapshot,
    services: list[dict[str, Any]],
    problems: list[dict[str, Any]],
    *,
    mode: str,
) -> list[dict[str, Any]]:
    buckets: dict[str, dict[str, Any]] = {}
    for index, blueprint in enumerate(REGION_BLUEPRINTS):
        buckets[blueprint["code"]] = {
            **blueprint,
            "traffic": 0,
            "sessions": 0,
            "latency_values": [],
            "error_count": 0,
            "problem_count": 0,
            "hosts": 0,
            "clusters": 0,
            "providers": Counter(),
        }

    for index, event in enumerate(snapshot.events):
        code = _event_region_code(event, index)
        bucket = buckets.setdefault(code, {**_resolve_region_blueprint(code, index)})
        bucket.setdefault("traffic", 0)
        bucket.setdefault("sessions", 0)
        bucket.setdefault("latency_values", [])
        bucket.setdefault("error_count", 0)
        bucket.setdefault("problem_count", 0)
        bucket.setdefault("hosts", 0)
        bucket.setdefault("clusters", 0)
        bucket.setdefault("providers", Counter())
        bucket["traffic"] += int((event.properties or {}).get("requests", 1) or 1)
        bucket["sessions"] += int(
            (event.properties or {}).get("active_sessions")
            or (event.properties or {}).get("sessions")
            or (event.properties or {}).get("page_views")
            or (event.properties or {}).get("requests")
            or 1
        )
        latency_value = (event.properties or {}).get("latency_ms")
        if latency_value is not None:
            bucket["latency_values"].append(float(latency_value))
        if int((event.properties or {}).get("status_code", 200) or 200) >= 500:
            bucket["error_count"] += 1
        provider = (event.properties or {}).get("provider") or snapshot.context.provider
        bucket["providers"][str(provider)] += 1

    degraded_services = [service for service in services if service["health"] != "healthy"]
    for index, service in enumerate(degraded_services):
        code = REGION_BLUEPRINTS[index % len(REGION_BLUEPRINTS)]["code"]
        buckets[code]["problem_count"] += 1
        buckets[code]["hosts"] += 1
        buckets[code]["clusters"] += 1 if service["category"] in {"recommendations", "checkout"} else 0

    for index, _problem in enumerate(problems):
        code = REGION_BLUEPRINTS[index % len(REGION_BLUEPRINTS)]["code"]
        buckets[code]["problem_count"] += 1

    rows: list[dict[str, Any]] = []
    for code, bucket in buckets.items():
        if not bucket.get("traffic") and not bucket.get("problem_count") and mode == "user":
            continue
        avg_latency = round(mean(bucket["latency_values"]), 1) if bucket["latency_values"] else 0.0
        error_rate = round(bucket["error_count"] / max(bucket["traffic"], 1), 3)
        x, y = _project_world_coordinates(bucket["latitude"], bucket["longitude"])
        tone = (
            "critical"
            if bucket["problem_count"] >= 3 or error_rate >= 0.08
            else "warning"
            if bucket["problem_count"] > 0 or error_rate >= 0.02 or avg_latency >= 350
            else "healthy"
        )
        rows.append(
            {
                "id": slugify(f"{mode}-{code}"),
                "label": bucket["label"],
                "code": code,
                "country_code": bucket["country_code"],
                "city": bucket["city"],
                "latitude": bucket["latitude"],
                "longitude": bucket["longitude"],
                "x": x,
                "y": y,
                "traffic": bucket["traffic"],
                "sessions": bucket["sessions"],
                "latency_ms": avg_latency,
                "error_rate": error_rate,
                "problem_count": bucket["problem_count"],
                "hosts": bucket["hosts"] or max(1, bucket["problem_count"]),
                "clusters": bucket["clusters"] or max(1, bucket["problem_count"] // 2 + 1),
                "provider": bucket["providers"].most_common(1)[0][0]
                if bucket["providers"]
                else snapshot.context.provider,
                "tone": tone,
                "href": "/app/problems" if mode == "user" else "/app/infra/cloud",
                "metadata": {
                    "active_sessions": bucket["sessions"],
                    "traffic": bucket["traffic"],
                    "problem_count": bucket["problem_count"],
                },
            }
        )

    rows.sort(
        key=lambda item: (
            item["problem_count"],
            item["traffic"] if mode == "user" else item["hosts"],
            -item["latency_ms"],
        ),
        reverse=True,
    )
    return rows[:6]


def _build_apdex_like_score(regions: list[dict[str, Any]]) -> str:
    if not regions:
        return "0.00"
    total_weight = sum(max(region["sessions"], region["traffic"], 1) for region in regions)
    weighted_score = 0.0
    for region in regions:
        weight = max(region["sessions"], region["traffic"], 1)
        latency_penalty = (
            0.0
            if region["latency_ms"] <= 180
            else 0.08
            if region["latency_ms"] <= 300
            else 0.18
            if region["latency_ms"] <= 450
            else 0.32
        )
        error_penalty = min(0.55, region["error_rate"] * 4)
        problem_penalty = min(0.2, region["problem_count"] * 0.05)
        weighted_score += max(0.05, 1 - latency_penalty - error_penalty - problem_penalty) * weight
    return f"{weighted_score / total_weight:.2f}"


def _build_graph_clusters(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[str, list[str]] = defaultdict(list)
    for node in nodes:
        grouped[node["group"]].append(node["id"])
    return [
        {
            "key": key,
            "label": key.replace("-", " ").title(),
            "tone": "neutral",
            "node_ids": node_ids,
        }
        for key, node_ids in grouped.items()
    ]


def _build_system_graph(
    snapshot: ObserveSnapshot,
    services: list[dict[str, Any]],
    infra_groups: list[dict[str, Any]],
) -> dict[str, Any]:
    nodes: list[dict[str, Any]] = []
    edges: list[dict[str, Any]] = []

    entrypoints = [service for service in services if service["entrypoint"]]
    application_services = [service for service in services if not service["entrypoint"]]
    data_plane = sorted({dependency for service in services for dependency in service["dependencies"]})

    for index, service in enumerate(entrypoints):
        nodes.append(
            {
                "id": service["id"],
                "label": service["title"],
                "kind": "entrypoint",
                "health": service["health"],
                "group": "entrypoints",
                "href": service["href"],
                "x": 12,
                "y": 18 + index * 20,
                "size": "lg",
                "metrics": {
                    "latency_ms": service["avg_latency_ms"],
                    "throughput": service["throughput"],
                },
                "tags": service["routes"],
            }
        )

    for index, service in enumerate(application_services):
        nodes.append(
            {
                "id": service["id"],
                "label": service["title"],
                "kind": "service",
                "health": service["health"],
                "group": "services",
                "href": service["href"],
                "x": 38,
                "y": 12 + index * 14,
                "size": "md",
                "metrics": {
                    "latency_ms": service["avg_latency_ms"],
                    "error_rate": service["error_rate"],
                },
                "tags": [service["deployment"]],
            }
        )

    for index, dependency in enumerate(data_plane[:6]):
        nodes.append(
            {
                "id": slugify(f"dependency-{dependency}"),
                "label": dependency.replace("-", " ").title(),
                "kind": "dependency",
                "health": "healthy",
                "group": "data",
                "href": "/app/topology",
                "x": 64,
                "y": 14 + index * 13,
                "size": "sm",
                "metrics": {},
                "tags": ["data-plane"],
            }
        )

    infra_items = [item for group in infra_groups for item in group["items"]][:6]
    for index, item in enumerate(infra_items):
        nodes.append(
            {
                "id": item["id"],
                "label": item["label"],
                "kind": item["kind"],
                "health": item["health"],
                "group": "infrastructure",
                "href": "/app/infra",
                "x": 86,
                "y": 12 + index * 13,
                "size": "sm",
                "metrics": {"cpu": item["cpu"], "memory": item["memory"]},
                "tags": [item["zone"]],
            }
        )

    for service in services:
        for dependency in service["dependencies"][:3]:
            edges.append(
                {
                    "id": slugify(f"{service['id']}-{dependency}"),
                    "source": service["id"],
                    "target": slugify(f"dependency-{dependency}"),
                    "relationship": "calls",
                    "health": "warning" if service["health"] != "healthy" else "healthy",
                    "direction": "directed",
                    "weight": 1.0,
                    "metrics": {"latency_ms": service["avg_latency_ms"]},
                }
            )

    for index, service in enumerate(entrypoints):
        if index < len(application_services):
            edges.append(
                {
                    "id": slugify(f"{service['id']}-{application_services[index]['id']}"),
                    "source": service["id"],
                    "target": application_services[index]["id"],
                    "relationship": "routes",
                    "health": "healthy",
                    "direction": "directed",
                    "weight": 1.2,
                    "metrics": {"throughput": service["throughput"]},
                }
            )

    for index, item in enumerate(infra_items):
        if index < len(application_services):
            edges.append(
                {
                    "id": slugify(f"{application_services[index]['id']}-{item['id']}"),
                    "source": application_services[index]["id"],
                    "target": item["id"],
                    "relationship": "runs-on",
                    "health": item["health"],
                    "direction": "directed",
                    "weight": 0.8,
                    "metrics": {"cpu": item["cpu"], "memory": item["memory"]},
                }
            )

    focus_node = next(
        (node["id"] for node in nodes if node["health"] != "healthy"),
        nodes[0]["id"] if nodes else None,
    )
    return {
        "key": "system",
        "label": "System graph",
        "description": "Service, dependency, and infrastructure lineage.",
        "nodes": nodes,
        "edges": edges,
        "clusters": _build_graph_clusters(nodes),
        "filters": ["entrypoints", "services", "data", "infrastructure"],
        "summary": [
            _metric("Nodes", str(len(nodes)), detail="Rendered entities"),
            _metric("Edges", str(len(edges)), detail="Directed relationships"),
            _metric(
                "Degraded",
                str(sum(node["health"] != "healthy" for node in nodes)),
                detail="Entities needing attention",
            ),
        ],
        "focus_node_id": focus_node,
        "legend": ["Healthy", "Degraded", "Highlighted path"],
        "inspector": None,
    }


def _build_ml_graph(snapshot: ObserveSnapshot, services: list[dict[str, Any]]) -> dict[str, Any]:
    model_provider = snapshot.context.provider.title()
    prompt_version = "prompt-v2026.03"
    nodes = [
        {
            "id": "provider-openai",
            "label": model_provider,
            "kind": "provider",
            "health": "healthy",
            "group": "providers",
            "href": "/app/tools/ai",
            "x": 14,
            "y": 24,
            "size": "md",
            "metrics": {"requests": 1820},
            "tags": ["provider"],
        },
        {
            "id": "model-ranker",
            "label": "Aegis Ranker v6",
            "kind": "model",
            "health": "healthy",
            "group": "models",
            "href": "/app/tools/ai",
            "x": 34,
            "y": 24,
            "size": "lg",
            "metrics": {"latency_ms": 214, "cost_estimate_usd": 38.4},
            "tags": ["ranking"],
        },
        {
            "id": "prompt-version",
            "label": prompt_version,
            "kind": "prompt",
            "health": "healthy",
            "group": "prompting",
            "href": "/app/tools/ai",
            "x": 54,
            "y": 18,
            "size": "sm",
            "metrics": {"fallback_rate": 0.03},
            "tags": ["prompt-version"],
        },
        {
            "id": "tool-personalizer",
            "label": "Tool: personalizer",
            "kind": "tool-call",
            "health": "warning",
            "group": "tooling",
            "href": "/app/tools/orchestration",
            "x": 54,
            "y": 37,
            "size": "sm",
            "metrics": {"tool_latency_ms": 182},
            "tags": ["tool-call"],
        },
        {
            "id": "feature-store",
            "label": "Feature Store",
            "kind": "feature-store",
            "health": "healthy",
            "group": "signals",
            "href": "/app/tools/ai",
            "x": 76,
            "y": 18,
            "size": "sm",
            "metrics": {"freshness_seconds": 41},
            "tags": ["freshness"],
        },
        {
            "id": "recsys-pipeline",
            "label": "Recommendation Pipeline",
            "kind": "pipeline",
            "health": "warning",
            "group": "signals",
            "href": "/app/tools/ai",
            "x": 76,
            "y": 38,
            "size": "md",
            "metrics": {"uplift_percent": 6.4},
            "tags": ["experiment"],
        },
        {
            "id": "dataset-training",
            "label": "Curated Training Set",
            "kind": "dataset",
            "health": "healthy",
            "group": "signals",
            "href": "/app/tools/ai",
            "x": 61,
            "y": 62,
            "size": "md",
            "metrics": {
                "examples": 1842000,
                "coverage": "catalog + clickstream",
                "holdout_auc": 0.87,
            },
            "tags": ["offline-eval", "holdout"],
        },
        {
            "id": "model-evaluator",
            "label": "Offline Evaluator",
            "kind": "evaluation",
            "health": "healthy",
            "group": "models",
            "href": "/app/tools/ai",
            "x": 45,
            "y": 72,
            "size": "sm",
            "metrics": {"auc": 0.87, "ndcg_at_10": 0.42, "drift": "low"},
            "tags": ["auc", "ndcg"],
        },
        {
            "id": "service-recommendation-api",
            "label": next(
                (service["title"] for service in services if "Recommendation" in service["title"]),
                "Recommendation API",
            ),
            "kind": "service",
            "health": "healthy",
            "group": "serving",
            "href": "/app/services/recommendation-api",
            "x": 90,
            "y": 28,
            "size": "md",
            "metrics": {"latency_ms": 244},
            "tags": ["serving"],
        },
    ]
    edges = [
        {
            "id": "provider-model",
            "source": "provider-openai",
            "target": "model-ranker",
            "relationship": "hosts",
            "health": "healthy",
            "direction": "directed",
            "weight": 1.0,
            "metrics": {"token_usage": 920000},
        },
        {
            "id": "model-prompt",
            "source": "model-ranker",
            "target": "prompt-version",
            "relationship": "uses",
            "health": "healthy",
            "direction": "directed",
            "weight": 1.0,
            "metrics": {"version": prompt_version},
        },
        {
            "id": "prompt-tool",
            "source": "prompt-version",
            "target": "tool-personalizer",
            "relationship": "invokes",
            "health": "warning",
            "direction": "directed",
            "weight": 0.8,
            "metrics": {"fallback_reason": "feature freshness drift"},
        },
        {
            "id": "tool-feature-store",
            "source": "tool-personalizer",
            "target": "feature-store",
            "relationship": "reads",
            "health": "healthy",
            "direction": "directed",
            "weight": 0.8,
            "metrics": {"freshness_seconds": 41},
        },
        {
            "id": "feature-pipeline",
            "source": "feature-store",
            "target": "recsys-pipeline",
            "relationship": "feeds",
            "health": "healthy",
            "direction": "directed",
            "weight": 1.0,
            "metrics": {"experiment": "uplift-q2"},
        },
        {
            "id": "dataset-evaluator",
            "source": "dataset-training",
            "target": "model-evaluator",
            "relationship": "validates",
            "health": "healthy",
            "direction": "directed",
            "weight": 0.8,
            "metrics": {"holdout": "20%"},
        },
        {
            "id": "evaluator-model",
            "source": "model-evaluator",
            "target": "model-ranker",
            "relationship": "promotes",
            "health": "healthy",
            "direction": "directed",
            "weight": 0.9,
            "metrics": {"promotion_gate": "auc >= 0.84"},
        },
        {
            "id": "pipeline-service",
            "source": "recsys-pipeline",
            "target": "service-recommendation-api",
            "relationship": "serves",
            "health": "warning",
            "direction": "directed",
            "weight": 1.2,
            "metrics": {"ctr_uplift": 6.4},
        },
    ]
    return {
        "key": "ml",
        "label": "ML lineage",
        "description": "Provider, model, prompt, feature, and recommendation lineage.",
        "nodes": nodes,
        "edges": edges,
        "clusters": _build_graph_clusters(nodes),
        "filters": ["providers", "models", "tooling", "signals", "serving"],
        "summary": [
            _metric("Models", "1", detail="Serving ranking model"),
            _metric("Training set", "1.84M", detail="Curated catalog and clickstream examples"),
            _metric("Holdout AUC", "0.87", detail="Offline evaluation gate"),
            _metric("Fallback rate", "3.0%", detail="Prompt or tool-call fallback"),
        ],
        "focus_node_id": "model-ranker",
        "legend": ["Provider", "Model", "Dataset", "Evaluation", "Signal source"],
        "inspector": None,
    }


def _build_live_workload_graph(snapshot: ObserveSnapshot) -> dict[str, Any]:
    recent_events = snapshot.events[-120:]
    service_names = sorted(
        {
            str((event.properties or {}).get("serviceName") or "")
            for event in recent_events
            if (event.properties or {}).get("serviceName")
        }
    )[:8]
    event_groups = [
        ("web", {"page_view", "web.route_performance", "web.session_summary", "web.funnel_step"}),
        ("api", {"api.latency", "service.health"}),
        ("ai", {"ai.model.invocation", "recsys.impression", "recsys.click", "recsys.conversion"}),
        ("finance", {"billing.usage", "billing.meter_recorded", "billing.budget_alert", "billing.forecast_marker"}),
        ("security", {"security.suspicious_usage"}),
        ("containers", {"container.workload"}),
        ("orchestration", {"orchestration.provider.recommendation", "cloud.optimization.suggested"}),
    ]
    nodes: list[dict[str, Any]] = []
    edges: list[dict[str, Any]] = []
    for index, service_name in enumerate(service_names):
        service_events = [
            event
            for event in recent_events
            if str((event.properties or {}).get("serviceName") or "") == service_name
        ]
        warning = any(
            str((event.properties or {}).get("severity") or "").lower() in {"high", "critical"}
            or int((event.properties or {}).get("status_code") or 200) >= 500
            for event in service_events
        )
        service_id = slugify(service_name)
        nodes.append(
            {
                "id": service_id,
                "label": service_name.replace("-", " ").title(),
                "kind": "live-service",
                "health": "warning" if warning else "healthy",
                "group": "client-sites",
                "href": "/app/services",
                "x": 16,
                "y": 12 + index * 10,
                "size": "md",
                "metrics": {"events": len(service_events)},
                "tags": ["sdk-telemetry"],
            }
        )
        for group_index, (group, names) in enumerate(event_groups):
            count = sum(1 for event in service_events if event.event_name in names)
            if count <= 0:
                continue
            group_id = slugify(f"{service_name}-{group}")
            href = {
                "web": "/app",
                "api": "/app/services",
                "ai": "/app/tools/ai",
                "finance": "/app/tools/finance",
                "security": "/app/tools/security",
                "containers": "/app/infra",
                "orchestration": "/app/tools/orchestration",
            }.get(group, "/app")
            nodes.append(
                {
                    "id": group_id,
                    "label": group.title(),
                    "kind": "telemetry-plane",
                    "health": "warning" if group in {"security", "containers"} and warning else "healthy",
                    "group": group,
                    "href": href,
                    "x": 44 + (group_index % 3) * 18,
                    "y": 12 + index * 10 + (group_index % 2) * 4,
                    "size": "sm",
                    "metrics": {"events": count},
                    "tags": [group],
                }
            )
            edges.append(
                {
                    "id": slugify(f"{service_id}-{group_id}"),
                    "source": service_id,
                    "target": group_id,
                    "relationship": "emits",
                    "health": "healthy",
                    "direction": "directed",
                    "weight": min(1.8, 0.7 + count / 8),
                    "metrics": {"events": count},
                }
            )
    view = {
        "key": "live-workloads",
        "label": "Live test workloads",
        "description": "Client and test-website telemetry planes built from recent SDK events.",
        "nodes": nodes,
        "edges": edges,
        "clusters": _build_graph_clusters(nodes),
        "filters": [group for group, _ in event_groups],
        "summary": [
            _metric("Live services", str(len(service_names)), detail="SDK serviceName values"),
            _metric("Telemetry links", str(len(edges)), detail="Recent event families"),
            _metric("Events", str(len(recent_events)), detail="Recent scoped events"),
        ],
        "focus_node_id": nodes[0]["id"] if nodes else None,
        "legend": ["Client site", "Telemetry plane", "Scenario signal"],
        "inspector": None,
    }
    return view


def _compose_graph_bundle(
    system_view: dict[str, Any],
    ml_view: dict[str, Any],
    *,
    selected_key: str = "system",
) -> dict[str, Any]:
    selected = system_view if selected_key == "system" else ml_view
    return {
        "nodes": selected["nodes"],
        "edges": selected["edges"],
        "summary": selected["summary"],
        "clusters": selected["clusters"],
        "filters": selected["filters"],
        "focus_node_id": selected["focus_node_id"],
        "legend": selected["legend"],
        "views": [system_view, ml_view],
        "inspector": selected.get("inspector"),
    }


def _build_process_flows(
    services: list[dict[str, Any]],
    traces: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    flows: list[dict[str, Any]] = []
    if not services:
        return flows
    for index, service in enumerate(services[:8]):
        dependencies = service.get("dependencies") or []
        targets = dependencies[:3] if dependencies else [services[(index + 1) % len(services)]["title"]]
        for target_index, target in enumerate(targets):
            target_label = str(target).replace("-", " ").replace("_", " ").title()
            trace_count = max(
                1,
                sum(trace["service_name"] == service["title"] for trace in traces),
            )
            transfer = round(
                max(120, min(2200, (service.get("throughput", 1) or 1) * 0.35 + (index + target_index + 1) * 82.4)),
                1,
            )
            flow_id = slugify(f"{service['id']}-{target_label}-{index}-{target_index}")
            flows.append(
                {
                    "id": flow_id,
                    "source_label": service["title"],
                    "target_label": target_label,
                    "direction": "outbound" if target_index % 2 == 0 else "inbound",
                    "transfer_kbps": transfer,
                    "retransmits": 1 + (index + target_index) % 3,
                    "connectivity": "stable" if service["health"] == "healthy" else "watching",
                    "trace_count": trace_count,
                    "latency_ms": round(service["avg_latency_ms"] + target_index * 18, 1),
                    "href": service["href"],
                }
            )
            if len(flows) >= 12:
                return flows
    if flows:
        return flows
    for index, service in enumerate(services[:6]):
        next_service = services[(index + 1) % len(services)]
        flows.append(
            {
                "id": slugify(f"{service['id']}-{next_service['id']}"),
                "source_label": service["title"],
                "target_label": next_service["title"],
                "direction": "outbound" if index % 2 == 0 else "inbound",
                "transfer_kbps": round(420 + index * 88.2, 1),
                "retransmits": 1 + index % 3,
                "connectivity": "stable" if service["health"] == "healthy" else "watching",
                "trace_count": max(
                    1,
                    sum(trace["service_name"] == service["title"] for trace in traces),
                ),
                "latency_ms": round(service["avg_latency_ms"] + index * 16, 1),
                "href": service["href"],
            }
        )
    return flows


def _build_process_graph(flows: list[dict[str, Any]]) -> dict[str, Any]:
    nodes: list[dict[str, Any]] = []
    edges: list[dict[str, Any]] = []
    seen_nodes: set[str] = set()
    column_counts = {0: 0, 1: 0}
    for index, flow in enumerate(flows):
        for column, label, x in (
            (0, flow["source_label"], 26),
            (1, flow["target_label"], 70),
        ):
            node_id = slugify(label)
            if node_id in seen_nodes:
                continue
            seen_nodes.add(node_id)
            column_counts[column] += 1
            nodes.append(
                {
                    "id": node_id,
                    "label": label,
                    "kind": "process",
                    "health": "warning" if index % 3 == 0 else "healthy",
                    "group": "incoming" if column == 0 else "outgoing",
                    "href": flow["href"],
                    "x": x,
                    "y": 16 + column_counts[column] * 11,
                    "size": "md",
                    "metrics": {
                        "transfer_kbps": flow["transfer_kbps"],
                        "latency_ms": flow["latency_ms"],
                    },
                    "tags": [flow["direction"]],
                }
            )
        edges.append(
            {
                "id": flow["id"],
                "source": slugify(flow["source_label"]),
                "target": slugify(flow["target_label"]),
                "relationship": flow["direction"],
                "health": "warning" if flow["connectivity"] != "stable" else "healthy",
                "direction": "directed",
                "weight": max(0.6, min(1.8, flow["transfer_kbps"] / 500)),
                "metrics": {
                    "transfer_kbps": flow["transfer_kbps"],
                    "retransmits": flow["retransmits"],
                },
            }
        )
    view = {
        "key": "processes",
        "label": "Process communication",
        "description": "Incoming and outgoing process communication flows.",
        "nodes": nodes,
        "edges": edges,
        "clusters": _build_graph_clusters(nodes),
        "filters": ["incoming", "outgoing"],
        "summary": [
            _metric("Processes", str(len(nodes)), detail="Observed process entities"),
            _metric("Links", str(len(edges)), detail="Communication paths"),
            _metric(
                "Retransmits",
                str(sum(flow["retransmits"] for flow in flows)),
                detail="Observed retransmits",
            ),
        ],
        "focus_node_id": nodes[0]["id"] if nodes else None,
        "legend": ["Inbound", "Outbound", "Watching"],
        "inspector": None,
    }
    return {**view, "views": [view]}


def _build_kubernetes_payload(
    infra_groups: list[dict[str, Any]],
) -> dict[str, Any]:
    kubernetes_group = next(
        (group for group in infra_groups if group["key"] == "kubernetes"),
        {"items": []},
    )
    cluster_items = kubernetes_group["items"][:4]
    if not cluster_items:
        cluster_items = [
            {
                "id": "cluster-core",
                "label": "core-cluster",
                "kind": "cluster",
                "health": "healthy",
                "cpu": 58,
                "memory": 61,
                "zone": "ap-south-1",
            },
            {
                "id": "cluster-edge",
                "label": "edge-cluster",
                "kind": "cluster",
                "health": "warning",
                "cpu": 73,
                "memory": 68,
                "zone": "eu-west-1",
            },
        ]
    workloads = [
        {
            **item,
            "namespace": f"ns-{index + 1}",
            "pod_count": 6 + index * 2,
            "restarts": index,
        }
        for index, item in enumerate(cluster_items)
    ]
    quotas = [
        {
            "namespace": workload["namespace"],
            "resource": "cpu",
            "used": round(workload["cpu"] / 10, 1),
            "limit": 12.0,
            "unit": "cores",
            "utilization": round((workload["cpu"] / 10) / 12.0, 2),
        }
        for workload in workloads
    ] + [
        {
            "namespace": workload["namespace"],
            "resource": "memory",
            "used": round(workload["memory"] / 8, 1),
            "limit": 16.0,
            "unit": "GiB",
            "utilization": round((workload["memory"] / 8) / 16.0, 2),
        }
        for workload in workloads
    ]
    charts = [
        _chart(
            "pod-phase",
            "Pod phase mix",
            variant="donut",
            points=[
                _chart_point("Running", 54),
                _chart_point("Pending", 6),
                _chart_point("Failed", 2),
            ],
            description="Current cluster pod state distribution.",
        ),
        _chart(
            "workload-usage",
            "Top workload usage",
            variant="bar",
            points=[
                _chart_point(
                    workload["label"],
                    workload["cpu"],
                    secondary_value=workload["memory"],
                )
                for workload in workloads
            ],
            unit="%",
            description="CPU as primary, memory as secondary.",
        ),
    ]
    return {
        "title": "Infrastructure / Kubernetes",
        "summary": [
            _metric("Clusters", str(len(cluster_items)), detail="Observed cluster surfaces"),
            _metric("Namespaces", str(len(workloads)), detail="Active namespaces"),
            _metric(
                "Quota alerts",
                str(sum(1 for row in quotas if row["utilization"] > 0.75)),
                detail="Resources above 75%",
            ),
        ],
        "charts": charts,
        "clusters": cluster_items,
        "workloads": workloads,
        "quotas": quotas,
    }


def _build_cloud_payload(
    snapshot: ObserveSnapshot,
    infra_groups: list[dict[str, Any]],
    region_rows: list[dict[str, Any]],
) -> dict[str, Any]:
    cloud_group = next((group for group in infra_groups if group["key"] == "cloud"), {"items": []})
    provider_profiles = [
        ("aws", "AWS production", "us-east-1", 18, 1420.4),
        ("azure", "Azure commerce", "eastus", 11, 884.2),
        ("gcp", "GCP analytics", "us-central1", 9, 731.8),
        ("cloudflare", "Cloudflare edge", "global", 26, 516.6),
        ("oracle", "OCI reporting", "ap-mumbai-1", 4, 244.9),
    ]
    accounts = [
        {
            "id": slugify(f"{provider}-{label}"),
            "label": label,
            "provider": provider,
            "region": region,
            "instances": instances,
            "healthy": True if provider in {"aws", "cloudflare", "gcp"} else index % 2 == 0,
            "error_count": 0 if provider in {"aws", "cloudflare"} else index,
            "cost_window_usd": round(cost, 1),
            "href": "/app/infra/cloud",
        }
        for index, (provider, label, region, instances, cost) in enumerate(provider_profiles)
    ]
    charts = [
        _chart(
            "cloud-regions",
            "Region footprint",
            variant="donut",
            points=[_chart_point(row["label"], row["hosts"] or 1) for row in region_rows],
            description="Resource footprint by cloud region.",
        ),
        _chart(
            "cloud-accounts",
            "Top cloud accounts",
            variant="bar",
            points=[
                _chart_point(account["label"], account["cost_window_usd"])
                for account in accounts
            ],
            unit="USD",
            description="30 day cost posture by cloud account.",
        ),
    ]
    return {
        "title": "Cloud service providers",
        "summary": [
            _metric("Accounts", str(len(accounts)), detail="Tracked cloud accounts"),
            _metric("Providers", str(len({account["provider"] for account in accounts})), detail="AWS, Azure, GCP, Cloudflare, OCI"),
            _metric("Regions", str(len(region_rows)), detail="Visible provider regions"),
            _metric(
                "Hotspots",
                str(sum(1 for row in region_rows if row["problem_count"] > 0)),
                detail="Regions with active incidents",
            ),
        ],
        "charts": charts,
        "accounts": accounts,
        "services": cloud_group["items"],
        "regions": region_rows,
    }


def build_home_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    payload = legacy_build_home_payload(snapshot)
    services = payload["services"]
    problems = payload["problems"]
    infra_groups = payload["highlights"]["infra"]
    payload["health_cells"] = _build_health_cells(services, infra_groups)
    payload["problem_regions"] = _build_region_stats(snapshot, services, problems, mode="user")
    return payload


def build_problems_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    payload = legacy_build_problems_payload(snapshot)
    services = _build_service_inventory(snapshot)
    problems = payload["problems"]
    severity_counts = Counter(problem["severity"] for problem in problems)
    status_counts = Counter(problem["status"] for problem in problems)
    impacted_names = Counter(problem["entity_name"] for problem in problems)

    def _ops_item(
        item_id: str,
        label: str,
        value: str,
        *,
        detail: str,
        tone: str,
        href: str | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        return {
            "id": item_id,
            "label": label,
            "value": value,
            "detail": detail,
            "tone": tone,
            "href": href,
            "metadata": metadata or {},
        }

    payload["regions"] = _build_region_stats(snapshot, services, problems, mode="user")
    payload["triage_lanes"] = [
        _ops_item(
            "critical-response",
            "Critical response",
            str(severity_counts.get("critical", 0)),
            detail="Customer-impacting incidents needing commander review",
            tone="critical",
            href="/app/problems",
        ),
        _ops_item(
            "high-priority",
            "High priority",
            str(severity_counts.get("high", 0)),
            detail="Escalated investigations with live service risk",
            tone="warning",
            href="/app/problems",
        ),
        _ops_item(
            "watching",
            "Watching",
            str(status_counts.get("watching", 0) + status_counts.get("active", 0)),
            detail="Open work monitored by automation and on-call",
            tone="watching",
            href="/app/problems",
        ),
        _ops_item(
            "linked-traces",
            "Linked traces",
            str(sum(1 for problem in problems if problem.get("trace_id"))),
            detail="Problems with trace evidence ready to inspect",
            tone="healthy",
            href="/app/traces",
        ),
    ]
    payload["impacted_services"] = [
        _ops_item(
            f"impact-{slugify(name)}",
            name,
            str(count),
            detail=next(
                (
                    f"{_format_ms(service['avg_latency_ms'])} latency, {service['throughput']} rpm"
                    for service in services
                    if service["title"] == name
                ),
                "Linked problem surface",
            ),
            tone=next(
                (
                    service["health"]
                    for service in services
                    if service["title"] == name
                ),
                "warning",
            ),
            href=next(
                (
                    service["href"]
                    for service in services
                    if service["title"] == name
                ),
                "/app/topology",
            ),
            metadata={"problem_count": count},
        )
        for name, count in impacted_names.most_common(6)
    ]
    payload["runbooks"] = [
        _ops_item(
            "trace-waterfall",
            "Trace waterfall",
            str(sum(1 for problem in problems if problem.get("trace_id"))),
            detail="Open the correlated trace for the slowest span",
            tone="healthy",
            href="/app/traces",
        ),
        _ops_item(
            "log-query",
            "Log query",
            str(sum(1 for problem in problems if problem.get("log_query"))),
            detail="Jump to filtered logs with the suggested query",
            tone="healthy",
            href="/app/logs",
        ),
        _ops_item(
            "topology-blast-radius",
            "Topology blast radius",
            str(sum(1 for problem in problems if problem.get("entity_href"))),
            detail="Inspect the connected service and dependency path",
            tone="warning",
            href="/app/topology",
        ),
        _ops_item(
            "regional-pressure",
            "Regional pressure",
            str(sum(1 for region in payload["regions"] if region["problem_count"] > 0)),
            detail="Compare user regions with active symptoms",
            tone="warning",
            href="/app/map",
        ),
    ]
    payload["automation_queue"] = [
        _ops_item(
            "action-plans",
            "Action plans",
            str(len(snapshot.action_plans)),
            detail="Prepared remediation plans in the control plane",
            tone="healthy" if snapshot.action_plans else "neutral",
            href="/app/tools/automation",
        ),
        _ops_item(
            "executions",
            "Executions",
            str(len(snapshot.action_executions)),
            detail="Recent automation runs connected to incidents",
            tone="watching" if snapshot.action_executions else "neutral",
            href="/app/tools/automation",
        ),
        _ops_item(
            "verifications",
            "Verifications",
            str(len(snapshot.action_verifications)),
            detail="Post-action checks available for review",
            tone="healthy" if snapshot.action_verifications else "neutral",
            href="/app/tools/automation",
        ),
    ]
    return payload


def build_problem_detail_payload(snapshot: ObserveSnapshot, problem_id: str) -> dict[str, Any]:
    payload = legacy_build_problem_detail_payload(snapshot, problem_id)
    services = _build_service_inventory(snapshot)
    payload["regions"] = _build_region_stats(snapshot, services, [payload["problem"]], mode="user")
    return payload


def build_services_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    payload = legacy_build_services_payload(snapshot)
    payload["health_cells"] = _build_health_cells(
        payload["services"],
        _build_infra(snapshot, payload["services"]),
    )
    return payload


def build_service_detail_payload(snapshot: ObserveSnapshot, service_id: str) -> dict[str, Any]:
    payload = legacy_build_service_detail_payload(snapshot, service_id)
    problems = _build_problems(snapshot, [payload["service"]])
    payload["related_problems"] = [
        problem
        for problem in problems
        if payload["service"]["title"].split()[0].lower() in problem["title"].lower()
    ][:3]
    payload["topology_href"] = "/app/topology"
    payload["logs_href"] = f"/app/logs?q={payload['service']['title']}"
    return payload


def build_traces_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    payload = legacy_build_traces_payload(snapshot)
    latency_points = [trace["latency_ms"] for trace in payload["traces"]]
    histogram = [
        _chart_point("0-200", sum(1 for value in latency_points if value <= 200)),
        _chart_point("200-500", sum(1 for value in latency_points if 200 < value <= 500)),
        _chart_point("500-800", sum(1 for value in latency_points if 500 < value <= 800)),
        _chart_point("800+", sum(1 for value in latency_points if value > 800)),
    ]
    payload["distribution_chart"] = _chart(
        "trace-distribution",
        "Latency distribution",
        variant="bar",
        points=histogram,
        unit="traces",
        description="Trace count by latency range.",
    )
    return payload


def build_trace_detail_payload(snapshot: ObserveSnapshot, trace_id: str) -> dict[str, Any]:
    payload = legacy_build_trace_detail_payload(snapshot, trace_id)
    payload["process_graph_href"] = "/app/processes"
    payload["problem_href"] = "/app/problems"
    return payload


def build_topology_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    infra_groups = _build_infra(snapshot, services)
    system_view = _build_system_graph(snapshot, services, infra_groups)
    ml_view = _build_ml_graph(snapshot, services)
    live_workload_view = _build_live_workload_graph(snapshot)
    graph = _compose_graph_bundle(system_view, ml_view, selected_key="system")
    if live_workload_view["nodes"]:
        graph["views"].insert(1, live_workload_view)
    return {
        "title": "Topology",
        "summary": system_view["summary"],
        "graph": graph,
        "taxonomy": [
            _metric(
                "Entrypoints",
                str(
                    len(
                        [
                            node
                            for node in system_view["nodes"]
                            if node["group"] == "entrypoints"
                        ]
                    )
                ),
                detail="Traffic receiving services",
            ),
            _metric(
                "Services",
                str(
                    len([node for node in system_view["nodes"] if node["group"] == "services"])
                ),
                detail="Application services",
            ),
            _metric(
                "Infrastructure",
                str(
                    len(
                        [
                            node
                            for node in system_view["nodes"]
                            if node["group"] == "infrastructure"
                        ]
                    )
                ),
                detail="Hosts, clusters, cloud",
            ),
            _metric("ML", str(len(ml_view["nodes"])), detail="Provider and model lineage"),
            _metric("Live workloads", str(len(live_workload_view["nodes"])), detail="SDK-backed test/client signals"),
        ],
    }


def build_processes_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    traces = _build_traces(snapshot, services)
    flows = _build_process_flows(services, traces)
    graph = _build_process_graph(flows)
    return {
        "title": "Processes",
        "summary": graph["summary"],
        "graph": graph,
        "flows": flows,
        "charts": [
            _chart(
                "process-transfer",
                "Transfer volume",
                variant="bar",
                points=[
                    _chart_point(
                        flow["source_label"],
                        flow["transfer_kbps"],
                        secondary_value=flow["latency_ms"],
                    )
                    for flow in flows
                ],
                unit="kbps",
                description="Transfer as primary, latency as secondary.",
            )
        ],
        "inspector": {
            "title": flows[0]["source_label"] if flows else "No process flow selected",
            "subtitle": "Selected communication path",
            "metrics": [
                _metric("Flows", str(len(flows)), detail="Rendered process links"),
                _metric(
                    "Retransmits",
                    str(sum(flow["retransmits"] for flow in flows)),
                    detail="Observed retransmits",
                ),
            ],
        },
    }


def build_infra_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    payload = legacy_build_infra_payload(snapshot)
    services = _build_service_inventory(snapshot)
    payload["health_cells"] = _build_health_cells(services, payload["groups"])
    return payload


def build_infra_kubernetes_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    infra_groups = _build_infra(snapshot, services)
    return _build_kubernetes_payload(infra_groups)


def build_infra_cloud_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    infra_groups = _build_infra(snapshot, services)
    region_rows = _build_region_stats(snapshot, services, [], mode="infra")
    return _build_cloud_payload(snapshot, infra_groups, region_rows)


def build_logs_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    payload = legacy_build_logs_payload(snapshot)
    payload["saved_filters"] = [
        {"label": "Checkout errors", "query": "route:/api/checkout level:error"},
        {
            "label": "Recommendation tail latency",
            "query": "route:/api/recommendations latency_ms:>600",
        },
        {"label": "Deploy impact", "query": "event_name:deployment.health.check"},
    ]
    payload["query_hint"] = "service:checkout-api level:error latency_ms:>500"
    return payload


def build_map_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    problems = _build_problems(snapshot, services)
    user_regions = _build_region_stats(snapshot, services, problems, mode="user")
    infra_regions = _build_region_stats(snapshot, services, problems, mode="infra")
    apdex_like_score = _build_apdex_like_score(user_regions)
    return {
        "title": "Global map",
        "summary": [
            _metric("User regions", str(len(user_regions)), detail="Active experience regions"),
            _metric("Infra regions", str(len(infra_regions)), detail="Provider footprint regions"),
            _metric(
                "Connections",
                str(sum(region["hosts"] + region["clusters"] for region in infra_regions)),
                detail="Edge and infrastructure links",
            ),
            _metric(
                "Hotspots",
                str(
                    sum(
                        region["problem_count"] > 0
                        for region in [*user_regions, *infra_regions]
                    )
                ),
                detail="Regions with visible impact",
            ),
        ],
        "default_mode": "user",
        "legend": ["Traffic", "Latency", "Problems", "Infrastructure"],
        "modes": [
            {
                "key": "user",
                "label": "User experience",
                "summary": [
                    _metric(
                        "Active sessions",
                        _format_count(sum(region["sessions"] for region in user_regions)),
                        detail="Live session estimate",
                    ),
                    _metric(
                        "Apdex-like posture",
                        apdex_like_score,
                        detail="Composite satisfaction score",
                    ),
                    _metric(
                        "Regions impacted",
                        str(sum(region["problem_count"] > 0 for region in user_regions)),
                        detail="User regions with active symptoms",
                    ),
                ],
                "regions": user_regions,
            },
            {
                "key": "infra",
                "label": "Infrastructure footprint",
                "summary": [
                    _metric(
                        "Hosts",
                        _format_count(sum(region["hosts"] for region in infra_regions)),
                        detail="Tracked compute nodes",
                    ),
                    _metric(
                        "Clusters",
                        _format_count(sum(region["clusters"] for region in infra_regions)),
                        detail="Visible cluster count",
                    ),
                    _metric(
                        "Providers",
                        str(len({region["provider"] for region in infra_regions})),
                        detail="Clouds represented in the footprint",
                    ),
                ],
                "regions": infra_regions,
            },
        ],
    }


def build_map_region_detail_payload(
    snapshot: ObserveSnapshot,
    region_code: str,
    *,
    mode: str | None = None,
) -> dict[str, Any]:
    payload = build_map_payload(snapshot)
    requested_mode = mode or payload["default_mode"]
    mode_payload = next(
        (item for item in payload["modes"] if item["key"] == requested_mode),
        payload["modes"][0] if payload["modes"] else None,
    )
    if mode_payload is None:
        raise ValueError("No map data is available.")

    region = next(
        (
            item
            for item in mode_payload["regions"]
            if item["code"].lower() == region_code.lower()
        ),
        None,
    )
    if region is None:
        raise ValueError(f"Region {region_code!r} was not found in map mode {mode_payload['key']!r}.")

    peers = sorted(
        (item for item in mode_payload["regions"] if item["code"] != region["code"]),
        key=lambda item: (item["sessions"] or item["traffic"], item["traffic"]),
        reverse=True,
    )[:4]
    return {
        "title": f"{region['label']} regional drill-down",
        "mode": mode_payload["key"],
        "region": region,
        "peers": peers,
        "summary": [
            _metric("Traffic", _format_count(region["traffic"]), detail="Requests in selected range"),
            _metric("Sessions", _format_count(region["sessions"]), detail="Estimated active sessions"),
            _metric("Latency", _format_ms(region["latency_ms"]), detail="Mean observed latency"),
            _metric("Problems", str(region["problem_count"]), detail="Open regional issue count"),
        ],
    }


build_dashboards_payload = legacy_build_dashboards_payload
build_dashboard_detail_payload = legacy_build_dashboard_detail_payload
build_notebooks_payload = legacy_build_notebooks_payload
build_notebook_detail_payload = legacy_build_notebook_detail_payload
