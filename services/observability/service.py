"""Frontend-first observability adapters and dashboard builder helpers."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from statistics import mean
from typing import Any

from services.audit.models import AuditEvent
from services.auth.models import AuthSession
from services.communication.models import CommunicationMessage, CommunicationThread
from services.observability.models import (
    ObserveDashboard,
    ObserveDashboardWidget,
    ObserveNotebook,
)
from services.orchestration.models import ActionExecution, ActionPlan, ActionVerification
from services.portal.service import resolve_portal_context
from services.runtime_graph.models import (
    RuntimeGraphEdge,
    RuntimeGraphNode,
    RuntimeGraphNodeType,
)
from services.telemetry.models import TelemetryEvent
from services.utils import slugify, utcnow
from sqlalchemy import Select, select
from sqlalchemy.orm import Session

RANGE_TO_HOURS = {"24h": 24, "7d": 24 * 7, "30d": 24 * 30}
SERVICE_ROUTE_MAP = {
    "/api/search": ("search-api", "Search API", "search"),
    "/api/recommendations": ("recommendation-api", "Recommendation API", "recommendations"),
    "/api/personalization": ("personalization-api", "Personalization API", "personalization"),
    "/api/checkout": ("checkout-api", "Checkout API", "checkout"),
    "/api/deployments/current": ("deployment-api", "Deployment API", "deployments"),
    "/health": ("edge-gateway", "Edge Gateway", "edge"),
}
DEFAULT_WIDGET_LIBRARY = [
    ("problems-burn", "Problem burn rate", "problems", "problem-burn", "timeseries"),
    ("services-latency", "Service latency", "services", "latency", "timeseries"),
    ("infra-hotspots", "Infra hotspots", "infra", "hotspots", "bar"),
    ("logs-volume", "Log volume", "logs", "histogram", "timeseries"),
    ("trace-latency", "Trace latency", "traces", "latency", "timeseries"),
    ("problem-table", "Problem table", "problems", "table", "table"),
]


@dataclass(slots=True)
class ObserveSnapshot:
    context: Any
    range_key: str
    compare: bool
    query: str | None
    events: list[TelemetryEvent]
    audit_events: list[AuditEvent]
    threads: list[CommunicationThread]
    messages: list[CommunicationMessage]
    runtime_nodes: list[RuntimeGraphNode]
    runtime_edges: list[RuntimeGraphEdge]
    action_plans: list[ActionPlan]
    action_executions: list[ActionExecution]
    action_verifications: list[ActionVerification]
    dashboards: list[ObserveDashboard]
    widgets: list[ObserveDashboardWidget]
    notebooks: list[ObserveNotebook]


def _metric(
    label: str,
    value: str,
    *,
    detail: str | None = None,
    delta: str | None = None,
    tone: str = "neutral",
) -> dict[str, Any]:
    return {"label": label, "value": value, "detail": detail, "delta": delta, "tone": tone}


def _chart_point(
    label: str,
    value: float,
    *,
    compare_value: float | None = None,
    secondary_value: float | None = None,
) -> dict[str, Any]:
    return {
        "label": label,
        "value": value,
        "compare_value": compare_value,
        "secondary_value": secondary_value,
    }


def _chart(
    key: str,
    title: str,
    *,
    variant: str,
    points: list[dict[str, Any]],
    unit: str | None = None,
    description: str | None = None,
) -> dict[str, Any]:
    return {
        "key": key,
        "title": title,
        "variant": variant,
        "points": points,
        "unit": unit,
        "description": description,
    }


def _activity(
    item_id: str,
    title: str,
    *,
    detail: str | None = None,
    tone: str = "neutral",
    href: str | None = None,
    subtitle: str | None = None,
) -> dict[str, Any]:
    return {
        "id": item_id,
        "title": title,
        "detail": detail,
        "tone": tone,
        "href": href,
        "subtitle": subtitle,
    }


def _range_hours(range_key: str | None) -> int:
    if not range_key:
        return RANGE_TO_HOURS["7d"]
    return RANGE_TO_HOURS.get(range_key, RANGE_TO_HOURS["7d"])


def _window_start(range_key: str | None) -> datetime:
    return utcnow() - timedelta(hours=_range_hours(range_key))


def _format_count(value: int) -> str:
    if value >= 1_000_000:
        return f"{value / 1_000_000:.1f}M"
    if value >= 1_000:
        return f"{value / 1_000:.1f}k"
    return str(value)


def _format_ms(value: float | int | None) -> str:
    if value is None:
        return "-"
    return f"{int(value)} ms"


def _format_percent(value: float | None) -> str:
    if value is None:
        return "-"
    return f"{value * 100:.1f}%"


def _event_prop(event: TelemetryEvent, key: str, default: Any = None) -> Any:
    return event.properties.get(key, default)


def _filter_events_for_query(
    events: list[TelemetryEvent], query: str | None
) -> list[TelemetryEvent]:
    if not query:
        return events
    lowered = query.lower()
    return [
        event
        for event in events
        if lowered in event.event_name.lower()
        or lowered in str(event.properties).lower()
        or lowered in (event.correlation_id or "").lower()
    ]


def _build_scope_select(model: type, snapshot: ObserveSnapshot) -> Select[Any]:
    statement = select(model).where(model.project_id == snapshot.context.project_id)
    if getattr(snapshot.context, "environment_id", None):
        statement = statement.where(
            (model.environment_id == snapshot.context.environment_id)
            | (model.environment_id.is_(None))
        )
    return statement


def _query_events(session: Session, snapshot: ObserveSnapshot) -> list[TelemetryEvent]:
    def _scoped_statement(*, since: datetime | None = None, descending: bool = False) -> Select[Any]:
        statement = select(TelemetryEvent).where(TelemetryEvent.project_id == snapshot.context.project_id)
        if since is not None:
            statement = statement.where(TelemetryEvent.occurred_at >= since)
        if snapshot.context.environment_id:
            statement = statement.where(
                (TelemetryEvent.environment_id == snapshot.context.environment_id)
                | (TelemetryEvent.environment_id.is_(None))
            )
        order_clause = TelemetryEvent.occurred_at.desc() if descending else TelemetryEvent.occurred_at.asc()
        return statement.order_by(order_clause)

    since = _window_start(snapshot.range_key)
    events = _filter_events_for_query(list(session.scalars(_scoped_statement(since=since))), snapshot.query)
    if events:
        return events

    fallback_since = utcnow() - timedelta(days=30)
    fallback_events = _filter_events_for_query(
        list(session.scalars(_scoped_statement(since=fallback_since))),
        snapshot.query,
    )
    if fallback_events:
        return fallback_events

    latest_events = list(
        reversed(
            list(
                session.scalars(
                    _scoped_statement(descending=True).limit(250)
                )
            )
        )
    )
    return _filter_events_for_query(latest_events, snapshot.query)


def _query_scope_rows(
    session: Session, snapshot: ObserveSnapshot
) -> tuple[
    list[AuditEvent],
    list[CommunicationThread],
    list[CommunicationMessage],
    list[RuntimeGraphNode],
    list[RuntimeGraphEdge],
    list[ActionPlan],
    list[ActionExecution],
    list[ActionVerification],
    list[ObserveDashboard],
    list[ObserveDashboardWidget],
    list[ObserveNotebook],
]:
    audit_events = list(
        session.scalars(
            _build_scope_select(AuditEvent, snapshot).order_by(AuditEvent.created_at.desc())
        )
    )
    threads = list(
        session.scalars(
            _build_scope_select(CommunicationThread, snapshot).order_by(
                CommunicationThread.updated_at.desc()
            )
        )
    )
    thread_ids = [thread.id for thread in threads]
    messages = list(
        session.scalars(
            select(CommunicationMessage)
            .where(CommunicationMessage.thread_id.in_(thread_ids) if thread_ids else False)
            .order_by(CommunicationMessage.created_at.desc())
        )
    )
    runtime_nodes = list(
        session.scalars(
            _build_scope_select(RuntimeGraphNode, snapshot).order_by(
                RuntimeGraphNode.display_name.asc()
            )
        )
    )
    node_ids = [node.id for node in runtime_nodes]
    runtime_edges = list(
        session.scalars(
            select(RuntimeGraphEdge)
            .where(RuntimeGraphEdge.project_id == snapshot.context.project_id)
            .where(RuntimeGraphEdge.source_node_id.in_(node_ids) if node_ids else False)
        )
    )
    action_plans = list(
        session.scalars(
            _build_scope_select(ActionPlan, snapshot).order_by(ActionPlan.created_at.desc())
        )
    )
    action_plan_ids = [item.id for item in action_plans]
    action_executions = list(
        session.scalars(
            select(ActionExecution)
            .where(
                ActionExecution.action_plan_id.in_(action_plan_ids) if action_plan_ids else False
            )
            .order_by(ActionExecution.started_at.desc())
        )
    )
    execution_ids = [item.id for item in action_executions]
    action_verifications = list(
        session.scalars(
            select(ActionVerification)
            .where(
                ActionVerification.action_execution_id.in_(execution_ids)
                if execution_ids
                else False
            )
            .order_by(ActionVerification.created_at.desc())
        )
    )
    dashboards = list(
        session.scalars(
            _build_scope_select(ObserveDashboard, snapshot).order_by(
                ObserveDashboard.is_default.desc(),
                ObserveDashboard.updated_at.desc(),
            )
        )
    )
    dashboard_ids = [item.id for item in dashboards]
    widgets = list(
        session.scalars(
            select(ObserveDashboardWidget)
            .where(
                ObserveDashboardWidget.dashboard_id.in_(dashboard_ids) if dashboard_ids else False
            )
            .order_by(
                ObserveDashboardWidget.dashboard_id.asc(),
                ObserveDashboardWidget.position.asc(),
            )
        )
    )
    notebooks = list(
        session.scalars(
            _build_scope_select(ObserveNotebook, snapshot).order_by(
                ObserveNotebook.updated_at.desc()
            )
        )
    )
    return (
        audit_events,
        threads,
        messages,
        runtime_nodes,
        runtime_edges,
        action_plans,
        action_executions,
        action_verifications,
        dashboards,
        widgets,
        notebooks,
    )


def load_snapshot(
    session: Session,
    auth_session: AuthSession,
    *,
    project_id: str | None,
    environment_id: str | None,
    range_key: str | None,
    compare: bool,
    query: str | None = None,
) -> ObserveSnapshot:
    context = resolve_portal_context(
        session,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
    )
    if ensure_observability_assets(session, auth_session, context):
        session.commit()
    seedless = ObserveSnapshot(
        context=context,
        range_key=range_key or "7d",
        compare=compare,
        query=query,
        events=[],
        audit_events=[],
        threads=[],
        messages=[],
        runtime_nodes=[],
        runtime_edges=[],
        action_plans=[],
        action_executions=[],
        action_verifications=[],
        dashboards=[],
        widgets=[],
        notebooks=[],
    )
    events = _query_events(session, seedless)
    (
        audit_events,
        threads,
        messages,
        runtime_nodes,
        runtime_edges,
        action_plans,
        action_executions,
        action_verifications,
        dashboards,
        widgets,
        notebooks,
    ) = _query_scope_rows(session, seedless)
    return ObserveSnapshot(
        context=context,
        range_key=seedless.range_key,
        compare=compare,
        query=query,
        events=events,
        audit_events=audit_events,
        threads=threads,
        messages=messages,
        runtime_nodes=runtime_nodes,
        runtime_edges=runtime_edges,
        action_plans=action_plans,
        action_executions=action_executions,
        action_verifications=action_verifications,
        dashboards=dashboards,
        widgets=widgets,
        notebooks=notebooks,
    )


def _route_to_service(route: str | None) -> tuple[str, str, str]:
    if route and route in SERVICE_ROUTE_MAP:
        return SERVICE_ROUTE_MAP[route]
    safe_route = route or "unknown"
    slug = slugify(safe_route.replace("/", " "))
    return (slug, safe_route.replace("/api/", "").replace("/", " ").title(), "api")


def _new_service_record(
    *,
    service_id: str,
    title: str,
    category: str,
    provider: str,
    entrypoint: bool,
    health: str = "healthy",
    deployment: str = "stable",
) -> dict[str, Any]:
    return {
        "id": service_id,
        "title": title,
        "service_key": service_id,
        "category": category,
        "provider": provider,
        "health": health,
        "entrypoint": entrypoint,
        "latencies": [],
        "requests": 0,
        "failed_requests": 0,
        "routes": set(),
        "dependencies": set(),
        "deployment": deployment,
    }


def _service_health_status(explicit_health: str, *, avg_latency_ms: float, error_rate: float) -> str:
    lowered = explicit_health.lower()
    if lowered in {"degraded", "critical", "failed"} or error_rate >= 0.05 or avg_latency_ms >= 700:
        return "degraded"
    if lowered in {"warning", "watching"} or error_rate >= 0.02 or avg_latency_ms >= 350:
        return "warning"
    return "healthy"


def _build_service_inventory(snapshot: ObserveSnapshot) -> list[dict[str, Any]]:
    services: dict[str, dict[str, Any]] = {}
    runtime_nodes_by_id = {node.id: node for node in snapshot.runtime_nodes}

    for node in snapshot.runtime_nodes:
        if node.node_type != RuntimeGraphNodeType.SERVICE:
            continue
        service_id = slugify(node.node_key)
        services[service_id] = _new_service_record(
            service_id=service_id,
            title=node.display_name,
            category=node.domain or "service",
            provider=node.provider or snapshot.context.provider,
            entrypoint=node.is_entrypoint,
            health=node.health_status.value,
        )
        services[service_id]["service_key"] = node.node_key

    def service_identity(event: TelemetryEvent, route: object) -> tuple[str, str, str]:
        service_name = str(
            _event_prop(event, "serviceName", _event_prop(event, "service_name", ""))
            or ""
        ).strip()
        if service_name:
            return (
                slugify(service_name),
                service_name.replace("-", " ").replace("_", " ").title(),
                str(_event_prop(event, "entityType", "service") or "service"),
            )
        return _route_to_service(route)

    for event in snapshot.events:
        route = _event_prop(event, "route")
        if event.event_name in {"api.latency", "web.route_performance", "page_view", "service.health"}:
            service_id, title, category = service_identity(event, route)
            service = services.setdefault(
                service_id,
                _new_service_record(
                    service_id=service_id,
                    title=title,
                    category=category,
                    provider=snapshot.context.provider,
                    entrypoint=bool(route),
                ),
            )
            latency_ms = float(
                _event_prop(event, "latency_ms", _event_prop(event, "latencyMs", 0)) or 0
            )
            service["latencies"].append(latency_ms)
            requests = int(_event_prop(event, "requests", 1) or 1)
            service["requests"] += requests
            service["entrypoint"] = service["entrypoint"] or bool(route)
            service["provider"] = str(
                _event_prop(event, "provider", _event_prop(event, "provider_name", service["provider"]))
                or service["provider"]
            )
            if route:
                service["routes"].add(route)
            if int(_event_prop(event, "status_code", 200) or 200) >= 500:
                service["failed_requests"] += requests
                service["health"] = "degraded"
            service_health = str(_event_prop(event, "service_health", service["health"]) or service["health"])
            if service_health.lower() in {"degraded", "warning"}:
                service["health"] = service_health.lower()
            for dependency_key in ("dependencyName", "dependency_name"):
                dependency = _event_prop(event, dependency_key)
                if dependency:
                    service["dependencies"].add(slugify(str(dependency)))
            for runtime_key in ("processName", "clusterName", "hostName"):
                runtime_ref = _event_prop(event, runtime_key)
                if runtime_ref:
                    service["dependencies"].add(slugify(str(runtime_ref)))
            if route == "/api/checkout":
                service["dependencies"].update({"payment-gateway", "catalog-db"})
            elif route == "/api/recommendations":
                service["dependencies"].update({"feature-store", "vector-index"})
            elif route == "/api/personalization":
                service["dependencies"].update({"segment-cache", "profile-store"})
            elif route == "/api/search":
                service["dependencies"].update({"search-index", "edge-cache"})
            elif route == "/api/deployments/current":
                service["dependencies"].update({"release-controller"})
        elif event.event_name == "container.workload":
            service_id, title, category = service_identity(event, route)
            service = services.setdefault(
                service_id,
                _new_service_record(
                    service_id=service_id,
                    title=title,
                    category=category,
                    provider=snapshot.context.provider,
                    entrypoint=False,
                ),
            )
            service["requests"] += int(_event_prop(event, "replicas", 1) or 1)
            service["latencies"].append(float(_event_prop(event, "queue_depth", 0) or 0) / 4)
            container_family = _event_prop(event, "container_family")
            if container_family:
                service["dependencies"].add(slugify(str(container_family)))
            if str(_event_prop(event, "autoscale_recommendation", "")).lower() == "scale-out":
                service["health"] = "warning"
        elif event.event_name == "deployment.health.check":
            services.setdefault(
                "deployment-api",
                _new_service_record(
                    service_id="deployment-api",
                    title="Deployment API",
                    category="deployments",
                    provider=snapshot.context.provider,
                    entrypoint=False,
                    deployment="watching",
                ),
            )
            services["deployment-api"]["routes"].add("/api/deployments/current")
            services["deployment-api"]["dependencies"].add("release-controller")
            if _event_prop(event, "service_health") == "degraded":
                services["deployment-api"]["health"] = "degraded"
                services["deployment-api"]["deployment"] = "at-risk"

    for edge in snapshot.runtime_edges:
        source_node = runtime_nodes_by_id.get(edge.source_node_id)
        target_node = runtime_nodes_by_id.get(edge.target_node_id)
        if not source_node or not target_node:
            continue
        source_service = services.get(slugify(source_node.node_key))
        if source_service:
            dependency_id = (
                slugify(target_node.node_key)
                if target_node.node_type == RuntimeGraphNodeType.SERVICE
                else slugify(target_node.display_name)
            )
            source_service["dependencies"].add(dependency_id)

    rows: list[dict[str, Any]] = []
    health_rank = {"degraded": 0, "warning": 1, "healthy": 2}
    for service in sorted(
        services.values(),
        key=lambda item: (health_rank.get(str(item["health"]).lower(), 3), item["title"]),
    ):
        avg_latency = mean(service["latencies"]) if service["latencies"] else 0.0
        throughput = service["requests"] or len(service["latencies"])
        error_rate = service["failed_requests"] / max(service["requests"], 1)
        health = _service_health_status(
            str(service["health"]),
            avg_latency_ms=avg_latency,
            error_rate=error_rate,
        )
        rows.append(
            {
                "id": service["id"],
                "title": service["title"],
                "category": service["category"],
                "provider": service["provider"],
                "health": health,
                "avg_latency_ms": round(avg_latency, 1),
                "throughput": throughput,
                "error_rate": round(error_rate, 3),
                "deployment": service["deployment"],
                "routes": sorted(service["routes"]),
                "dependencies": sorted(service["dependencies"]),
                "entrypoint": service["entrypoint"],
                "href": f"/app/services/{service['id']}",
            }
        )
    return rows


def _bucket_points(
    values: list[float], labels: list[str], *, compare: bool
) -> list[dict[str, Any]]:
    if not labels:
        return []
    if not values:
        values = [0.0]
    chunk = max(len(values) // len(labels), 1)
    points: list[dict[str, Any]] = []
    compare_values = list(reversed(values))
    for index, label in enumerate(labels):
        current_slice = values[index * chunk : (index + 1) * chunk] or values[-chunk:]
        compare_slice = (
            compare_values[index * chunk : (index + 1) * chunk] or compare_values[-chunk:]
        )
        points.append(
            _chart_point(
                label,
                round(mean(current_slice), 2),
                compare_value=round(mean(compare_slice), 2) if compare else None,
            )
        )
    return points


def _build_problems(
    snapshot: ObserveSnapshot, services: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    problems: dict[str, dict[str, Any]] = {}

    for event in snapshot.events:
        if event.event_name == "incident.opened":
            problem_id = f"problem-{event.correlation_id or event.id}"
            title = str(_event_prop(event, "title", "Latency anomaly"))
            problems[problem_id] = {
                "id": problem_id,
                "title": title,
                "severity": str(_event_prop(event, "severity", "high")),
                "status": str(_event_prop(event, "remediation_state", "investigating")),
                "impact_summary": str(_event_prop(event, "blast_radius", "cross-service")),
                "entity_name": str(_event_prop(event, "blast_radius", "critical service path")),
                "entity_href": "/app/topology",
                "summary": f"Detected at {event.occurred_at.astimezone(UTC).isoformat()}",
                "trace_id": event.correlation_id,
                "log_query": "severity:error blast_radius",
                "topology_node_id": None,
                "tags": ["incident", "customer-impact"],
                "metrics": {
                    "latency_ms": int(_event_prop(event, "latency_ms", 920) or 920),
                },
            }
        elif (
            event.event_name == "deployment.health.check"
            and _event_prop(event, "service_health") == "degraded"
        ):
            problem_id = f"deploy-{event.correlation_id or event.id}"
            problems[problem_id] = {
                "id": problem_id,
                "title": "Deployment health regression",
                "severity": "high",
                "status": "watching",
                "impact_summary": str(_event_prop(event, "deploy_impact", "watching error budget")),
                "entity_name": "Deployment API",
                "entity_href": "/app/services/deployment-api",
                "summary": "Latest deployment health check marked the control path as degraded.",
                "trace_id": event.correlation_id,
                "log_query": "deployment health degraded",
                "topology_node_id": None,
                "tags": ["deployment", "release"],
                "metrics": {},
            }
        elif event.event_name == "security.suspicious_usage":
            problem_id = f"security-{event.correlation_id or event.id}"
            problems[problem_id] = {
                "id": problem_id,
                "title": "Suspicious API key usage",
                "severity": str(_event_prop(event, "severity", "medium")),
                "status": "open",
                "impact_summary": "Possible abuse on a low-volume key path",
                "entity_name": "Publishable key channel",
                "entity_href": "/app/tools/security",
                "summary": str(_event_prop(event, "summary", "Unexpected usage pattern detected.")),
                "trace_id": event.correlation_id,
                "log_query": "suspicious usage",
                "topology_node_id": None,
                "tags": ["security"],
                "metrics": {},
            }

    for service in services:
        if service["health"] != "degraded":
            continue
        problem_id = f"service-{service['id']}"
        problems.setdefault(
            problem_id,
            {
                "id": problem_id,
                "title": f"{service['title']} saturation risk",
                "severity": "medium" if service["error_rate"] < 0.15 else "high",
                "status": "active",
                "impact_summary": f"{_format_ms(service['avg_latency_ms'])} mean latency",
                "entity_name": service["title"],
                "entity_href": service["href"],
                "summary": "Service latency or error rate crossed the healthy operating band.",
                "trace_id": None,
                "log_query": service["title"].lower(),
                "topology_node_id": service["id"],
                "tags": ["service", service["category"]],
                "metrics": {
                    "error_rate": service["error_rate"],
                    "throughput": service["throughput"],
                },
            },
        )

    for thread in snapshot.threads:
        if thread.thread_type.value != "incident":
            continue
        problem_id = f"thread-{thread.id}"
        problems.setdefault(
            problem_id,
            {
                "id": problem_id,
                "title": thread.title,
                "severity": "high",
                "status": thread.status.value,
                "impact_summary": thread.summary or "Linked incident thread",
                "entity_name": thread.related_entity_type or "incident",
                "entity_href": "/app/tools/communication",
                "summary": "Active incident coordination thread.",
                "trace_id": None,
                "log_query": thread.title.lower(),
                "topology_node_id": None,
                "tags": thread.tags,
                "metrics": {"unread": thread.unread_count},
            },
        )

    return sorted(
        problems.values(),
        key=lambda item: (
            ["critical", "high", "medium", "low"].index(item["severity"])
            if item["severity"] in {"critical", "high", "medium", "low"}
            else 4,
            item["title"],
        ),
    )


def _build_trace_spans(
    route: str | None, latency_ms: int, status_code: int
) -> list[dict[str, Any]]:
    route_key = route or "/api/search"
    templates: dict[str, list[tuple[str, int]]] = {
        "/api/search": [("edge-gateway", 32), ("search-api", 126), ("search-index", 74)],
        "/api/recommendations": [
            ("edge-gateway", 28),
            ("recommendation-api", 144),
            ("feature-store", 58),
            ("vector-index", 46),
        ],
        "/api/personalization": [
            ("edge-gateway", 30),
            ("personalization-api", 162),
            ("profile-store", 52),
        ],
        "/api/checkout": [
            ("edge-gateway", 24),
            ("checkout-api", 188),
            ("payment-gateway", 132),
            ("catalog-db", 41),
        ],
        "/api/deployments/current": [
            ("ops-mcp", 40),
            ("deployment-api", 110),
            ("release-controller", 88),
        ],
        "/health": [("edge-gateway", 18), ("service-probe", 36)],
    }
    selected = templates.get(route_key, templates["/api/search"])
    total_template = max(sum(duration for _, duration in selected), 1)
    scale = max(latency_ms, total_template) / total_template
    start = 0.0
    spans: list[dict[str, Any]] = []
    for index, (name, duration) in enumerate(selected):
        actual_duration = round(duration * scale, 1)
        spans.append(
            {
                "id": f"{slugify(name)}-{index}",
                "name": name.replace("-", " ").title(),
                "service": name,
                "start_ms": round(start, 1),
                "duration_ms": actual_duration,
                "status": "error" if status_code >= 500 and index == len(selected) - 2 else "ok",
            }
        )
        start += actual_duration
    return spans


def _build_traces(
    snapshot: ObserveSnapshot, services: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    traces: dict[str, dict[str, Any]] = {}
    services_by_route = {route: service for service in services for route in service["routes"]}
    for event in snapshot.events:
        correlation_id = event.correlation_id or f"event-{event.id}"
        trace = traces.setdefault(
            correlation_id,
            {
                "id": correlation_id,
                "title": correlation_id,
                "route": _event_prop(event, "route"),
                "service_id": None,
                "service_name": "Unknown service",
                "latency_ms": 0,
                "status_code": 200,
                "events": [],
            },
        )
        trace["events"].append(event)
        route = _event_prop(event, "route")
        if route and route in services_by_route:
            trace["service_id"] = services_by_route[route]["id"]
            trace["service_name"] = services_by_route[route]["title"]
            trace["route"] = route
        if event.event_name == "api.latency":
            trace["latency_ms"] = max(
                trace["latency_ms"],
                int(_event_prop(event, "latency_ms", 0) or 0),
            )
            trace["status_code"] = int(_event_prop(event, "status_code", 200) or 200)
        elif event.event_name == "ai.model.invocation":
            trace["latency_ms"] = max(
                trace["latency_ms"],
                int(_event_prop(event, "latency_ms", 0) or 0),
            )
        elif event.event_name == "incident.opened":
            trace["status_code"] = 503

    rows: list[dict[str, Any]] = []
    for trace in traces.values():
        spans = _build_trace_spans(trace["route"], trace["latency_ms"], trace["status_code"])
        rows.append(
            {
                "id": trace["id"],
                "title": trace["title"],
                "service_id": trace["service_id"],
                "service_name": trace["service_name"],
                "route": trace["route"] or "/unknown",
                "latency_ms": trace["latency_ms"] or 120,
                "status_code": trace["status_code"],
                "span_count": len(spans),
                "spans": spans,
                "href": f"/app/traces/{trace['id']}",
            }
        )
    rows.sort(key=lambda item: (-item["latency_ms"], item["title"]))
    return rows[:36]


def _build_topology(snapshot: ObserveSnapshot, services: list[dict[str, Any]]) -> dict[str, Any]:
    nodes: list[dict[str, Any]] = []
    edges: list[dict[str, Any]] = []
    seen_nodes: set[str] = set()

    for service in services:
        node_id = service["id"]
        if node_id in seen_nodes:
            continue
        seen_nodes.add(node_id)
        nodes.append(
            {
                "id": node_id,
                "label": service["title"],
                "kind": "service",
                "health": service["health"],
                "group": service["category"],
                "href": service["href"],
            }
        )
        for dependency in service["dependencies"]:
            dep_id = slugify(str(dependency))
            if dep_id not in seen_nodes:
                seen_nodes.add(dep_id)
                nodes.append(
                    {
                        "id": dep_id,
                        "label": str(dependency).replace("-", " ").title(),
                        "kind": "dependency",
                        "health": "healthy",
                        "group": "dependency",
                        "href": "/app/topology",
                    }
                )
            edges.append(
                {
                    "id": f"{node_id}-{dep_id}",
                    "source": node_id,
                    "target": dep_id,
                    "relationship": "calls",
                    "health": "healthy",
                }
            )

    for node in snapshot.runtime_nodes:
        node_id = slugify(node.node_key)
        if node_id not in seen_nodes:
            seen_nodes.add(node_id)
            nodes.append(
                {
                    "id": node_id,
                    "label": node.display_name,
                    "kind": node.node_type.value,
                    "health": node.health_status.value,
                    "group": node.domain or "runtime",
                    "href": "/app/topology",
                }
            )
    for edge in snapshot.runtime_edges:
        source_node = next(
            (node for node in snapshot.runtime_nodes if node.id == edge.source_node_id),
            None,
        )
        target_node = next(
            (node for node in snapshot.runtime_nodes if node.id == edge.target_node_id),
            None,
        )
        if not source_node or not target_node:
            continue
        edges.append(
            {
                "id": edge.id,
                "source": slugify(source_node.node_key),
                "target": slugify(target_node.node_key),
                "relationship": edge.relationship,
                "health": "healthy",
            }
        )

    return {
        "nodes": nodes,
        "edges": edges,
        "summary": [
            _metric(
                "Entities",
                str(len(nodes)),
                detail="Services, dependencies, and runtime nodes",
            ),
            _metric("Edges", str(len(edges)), detail="Cross-app relationships"),
        ],
    }


def _build_infra(snapshot: ObserveSnapshot, services: list[dict[str, Any]]) -> list[dict[str, Any]]:
    degraded_services = [service for service in services if service["health"] == "degraded"]
    host_health = "degraded" if degraded_services else "healthy"
    provider = snapshot.context.provider
    region = snapshot.context.region
    project_slug = snapshot.context.project_slug

    host_rows = [
        {
            "id": f"host-{project_slug}-a",
            "label": f"{project_slug}-api-a",
            "kind": "host",
            "health": host_health,
            "cpu": 78 if degraded_services else 46,
            "memory": 69 if degraded_services else 51,
            "zone": f"{region}a",
        },
        {
            "id": f"host-{project_slug}-b",
            "label": f"{project_slug}-api-b",
            "kind": "host",
            "health": "healthy",
            "cpu": 52,
            "memory": 44,
            "zone": f"{region}b",
        },
    ]
    k8s_rows = [
        {
            "id": f"k8s-{project_slug}-frontend",
            "label": "frontend namespace",
            "kind": "namespace",
            "health": "healthy",
            "cpu": 48,
            "memory": 40,
            "zone": region,
        },
        {
            "id": f"k8s-{project_slug}-checkout",
            "label": "checkout workload",
            "kind": "workload",
            "health": "degraded"
            if any(
                service["id"] == "checkout-api" and service["health"] == "degraded"
                for service in services
            )
            else "healthy",
            "cpu": 72 if degraded_services else 53,
            "memory": 63 if degraded_services else 47,
            "zone": region,
        },
    ]
    cloud_rows = [
        {
            "id": f"cloud-{project_slug}-lb",
            "label": "public load balancer",
            "kind": "load_balancer",
            "health": "healthy",
            "cpu": 38,
            "memory": 0,
            "zone": region,
        },
        {
            "id": f"cloud-{project_slug}-db",
            "label": "catalog datastore",
            "kind": "database",
            "health": "degraded" if degraded_services else "healthy",
            "cpu": 61 if degraded_services else 34,
            "memory": 72 if degraded_services else 43,
            "zone": provider,
        },
    ]
    return [
        {"key": "hosts", "title": "Hosts", "items": host_rows},
        {"key": "k8s", "title": "Kubernetes", "items": k8s_rows},
        {"key": "cloud", "title": "Cloud services", "items": cloud_rows},
    ]


def _build_logs(snapshot: ObserveSnapshot, services: list[dict[str, Any]]) -> dict[str, Any]:
    records: list[dict[str, Any]] = []
    level_counter: Counter[str] = Counter()
    service_counter: Counter[str] = Counter()
    route_counter: Counter[str] = Counter()
    bucket_counter: Counter[str] = Counter()
    route_lookup = {route: service for service in services for route in service["routes"]}

    for event in snapshot.events:
        route = str(_event_prop(event, "route", "/internal"))
        service = route_lookup.get(route)
        level = "info"
        if event.event_name == "incident.opened":
            level = "error"
        elif (
            _event_prop(event, "status_code", 200)
            and int(_event_prop(event, "status_code", 200)) >= 500
        ):
            level = "error"
        elif (
            _event_prop(event, "service_health") == "degraded"
            or _event_prop(event, "dependency_health") == "degraded"
        ):
            level = "warn"
        service_name = (
            service["title"] if service else route.replace("/api/", "").replace("/", " ").title()
        )
        message = (
            f"{event.event_name} on {route}"
            if route != "/internal"
            else f"{event.event_name} event ingested"
        )
        record = {
            "id": event.id,
            "timestamp": event.occurred_at.astimezone(UTC).isoformat(),
            "level": level,
            "service": service_name,
            "route": route,
            "message": message,
            "trace_id": event.correlation_id,
            "attributes": event.properties,
        }
        records.append(record)
        level_counter[level] += 1
        service_counter[service_name] += 1
        route_counter[route] += 1
        bucket_counter[event.occurred_at.astimezone(UTC).strftime("%H:%M")] += 1

    facets = {
        "level": [
            {"label": key, "value": value, "tone": key} for key, value in level_counter.items()
        ],
        "service": [
            {"label": key, "value": value, "tone": "neutral"}
            for key, value in service_counter.most_common(6)
        ],
        "route": [
            {"label": key, "value": value, "tone": "neutral"}
            for key, value in route_counter.most_common(6)
        ],
    }
    histogram = [_chart_point(label, value) for label, value in sorted(bucket_counter.items())]
    return {"records": records[:60], "facets": facets, "histogram": histogram}


def ensure_observability_assets(session: Session, auth_session: AuthSession, context: Any) -> bool:
    seeded_assets = False
    existing_dashboard = session.scalar(
        select(ObserveDashboard.id).where(ObserveDashboard.project_id == context.project_id)
    )
    if existing_dashboard is None:
        seeded_assets = True
        executive = ObserveDashboard(
            tenant_id=context.tenant_id,
            workspace_id=context.workspace_id,
            project_id=context.project_id,
            environment_id=context.environment_id,
            slug="executive-overview",
            title="Executive overview",
            description="Pinned cross-domain health, problem burn, and cost posture.",
            tags=["default", "executive"],
            variables={"range": "7d", "compare": True},
            saved_filters={"environment_id": context.environment_id},
            layout_mode="grid",
            is_default=True,
            created_by_subject=auth_session.subject_id,
            dashboard_metadata={"seeded": True},
        )
        release = ObserveDashboard(
            tenant_id=context.tenant_id,
            workspace_id=context.workspace_id,
            project_id=context.project_id,
            environment_id=context.environment_id,
            slug="release-watch",
            title="Release watch",
            description="Service, problem, and trace posture for rollout hours.",
            tags=["release", "latency"],
            variables={"range": "24h", "compare": True},
            saved_filters={"environment_id": context.environment_id},
            layout_mode="grid",
            is_default=False,
            created_by_subject=auth_session.subject_id,
            dashboard_metadata={"seeded": True},
        )
        session.add_all([executive, release])
        session.flush()
        seeded_widgets = [
            ObserveDashboardWidget(
                dashboard_id=executive.id,
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                position=index,
                widget_type="chart" if visualization != "table" else "table",
                title=title,
                description=f"Seeded {source_app} widget.",
                source_app=source_app,
                source_ref=source_ref,
                visualization=visualization,
                grid_x=0 if index % 2 == 0 else 6,
                grid_y=(index // 2) * 4,
                grid_w=6,
                grid_h=4 if visualization == "table" else 3,
                query_state={},
                config={"seeded": True},
            )
            for index, (_key, title, source_app, source_ref, visualization) in enumerate(
                DEFAULT_WIDGET_LIBRARY[:4]
            )
        ]
        release_widgets = [
            ObserveDashboardWidget(
                dashboard_id=release.id,
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                position=index,
                widget_type="chart",
                title=title,
                description=f"Seeded {source_app} widget.",
                source_app=source_app,
                source_ref=source_ref,
                visualization=visualization,
                grid_x=0 if index % 2 == 0 else 6,
                grid_y=(index // 2) * 4,
                grid_w=6,
                grid_h=3,
                query_state={},
                config={"seeded": True},
            )
            for index, (_key, title, source_app, source_ref, visualization) in enumerate(
                DEFAULT_WIDGET_LIBRARY[1:5]
            )
        ]
        session.add_all([*seeded_widgets, *release_widgets])

    existing_notebook = session.scalar(
        select(ObserveNotebook.id).where(ObserveNotebook.project_id == context.project_id)
    )
    if existing_notebook is None:
        seeded_assets = True
        session.add(
            ObserveNotebook(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                slug="latency-anomaly-walkthrough",
                title="Latency anomaly walkthrough",
                summary="Read-only investigation notes linked from problems, traces, and dashboards.",
                tags=["incident", "playbook"],
                created_by_subject=auth_session.subject_id,
                sections=[
                    {
                        "kind": "text",
                        "title": "What happened",
                        "body": "Latency increased across the checkout and search path while deployment health entered watch mode.",
                    },
                    {
                        "kind": "query-result",
                        "title": "Pinned observations",
                        "items": [
                            "Checkout p95 crossed 900 ms during anomaly windows.",
                            "Recommendation and personalization APIs stayed within normal error rate.",
                            "Release controller activity aligns with the incident window.",
                        ],
                    },
                    {
                        "kind": "actions",
                        "title": "Next checks",
                        "items": [
                            "Inspect deployment timeline against problem open event.",
                            "Review checkout trace waterfall for payment-gateway wait time.",
                            "Confirm rollback guardrail remains approved.",
                        ],
                    },
                ],
                notebook_metadata={"seeded": True},
            )
        )
    session.flush()
    return seeded_assets


def _build_overview_charts(
    snapshot: ObserveSnapshot,
    services: list[dict[str, Any]],
    problems: list[dict[str, Any]],
    logs: dict[str, Any],
    traces: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    latency_points = _bucket_points(
        [service["avg_latency_ms"] for service in services],
        ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        compare=snapshot.compare,
    )
    problem_points = _bucket_points(
        [
            len(problems),
            max(len(problems) - 1, 0),
            len(problems) + 1,
            max(len(problems) - 2, 0),
            len(problems),
        ],
        ["Mon", "Tue", "Wed", "Thu", "Fri"],
        compare=snapshot.compare,
    )
    trace_points = _bucket_points(
        [trace["latency_ms"] for trace in traces[:12]],
        ["T1", "T2", "T3", "T4", "T5", "T6"],
        compare=snapshot.compare,
    )
    return [
        _chart(
            "service-latency",
            "Service latency",
            variant="area",
            points=latency_points,
            unit="ms",
            description="Average service latency across the selected scope.",
        ),
        _chart(
            "problem-burn",
            "Problem burn rate",
            variant="line",
            points=problem_points,
            description="Open and active problems over the selected range.",
        ),
        _chart(
            "log-volume",
            "Log volume",
            variant="bar",
            points=logs["histogram"][:10],
            description="Error and warn-rich ingest volume.",
        ),
        _chart(
            "trace-latency",
            "Trace latency",
            variant="line",
            points=trace_points,
            unit="ms",
            description="Slowest traces captured in the current window.",
        ),
    ]


def _serialize_dashboard_summary(
    dashboard: ObserveDashboard,
    widgets: list[ObserveDashboardWidget],
) -> dict[str, Any]:
    return {
        "id": dashboard.id,
        "slug": dashboard.slug,
        "title": dashboard.title,
        "description": dashboard.description,
        "tags": dashboard.tags,
        "widget_count": len(widgets),
        "is_default": dashboard.is_default,
        "updated_at": dashboard.updated_at.astimezone(UTC).isoformat(),
        "href": f"/app/dashboards/{dashboard.id}",
    }


def _build_dashboard_widget_data(
    widget: ObserveDashboardWidget,
    snapshot: ObserveSnapshot,
    services: list[dict[str, Any]],
    problems: list[dict[str, Any]],
    traces: list[dict[str, Any]],
    logs: dict[str, Any],
    infra_groups: list[dict[str, Any]],
) -> dict[str, Any]:
    points: list[dict[str, Any]] = []
    rows: list[dict[str, Any]] = []
    summary = ""

    if widget.source_app == "services" and widget.source_ref == "latency":
        points = _bucket_points(
            [service["avg_latency_ms"] for service in services],
            [service["title"][:10] for service in services[:6]] or ["Latency"],
            compare=True,
        )
        summary = "Average latency by service."
    elif widget.source_app == "problems" and widget.source_ref in {"problem-burn", "table"}:
        if widget.visualization == "table":
            rows = [
                {
                    "id": item["id"],
                    "title": item["title"],
                    "severity": item["severity"],
                    "status": item["status"],
                    "impact": item["impact_summary"],
                }
                for item in problems[:8]
            ]
        else:
            points = _bucket_points(
                [len(problems), len(problems) + 1, max(len(problems) - 1, 0), len(problems)],
                ["Now", "+1h", "+2h", "+3h"],
                compare=True,
            )
        summary = "Active and recent problem pressure."
    elif widget.source_app == "infra" and widget.source_ref == "hotspots":
        rows = [
            {
                "id": item["id"],
                "title": item["label"],
                "kind": item["kind"],
                "health": item["health"],
                "cpu": item["cpu"],
            }
            for group in infra_groups
            for item in group["items"]
        ][:8]
        points = [
            _chart_point(
                item["label"],
                float(item["cpu"]),
                secondary_value=float(item["memory"]),
            )
            for group in infra_groups
            for item in group["items"][:4]
        ]
        summary = "CPU hotspots across hosts, Kubernetes, and cloud resources."
    elif widget.source_app == "logs" and widget.source_ref == "histogram":
        points = logs["histogram"][:12]
        summary = "Log activity over time."
    elif widget.source_app == "traces" and widget.source_ref == "latency":
        points = _bucket_points(
            [trace["latency_ms"] for trace in traces[:10]],
            [f"T{index + 1}" for index in range(min(len(traces), 6))] or ["Trace"],
            compare=True,
        )
        summary = "Slowest traces in the current scope."
    else:
        points = [_chart_point("Now", 1)]
        summary = "Custom widget awaiting query configuration."

    return {
        "id": widget.id,
        "title": widget.title,
        "description": widget.description or summary,
        "widget_type": widget.widget_type,
        "source_app": widget.source_app,
        "source_ref": widget.source_ref,
        "visualization": widget.visualization,
        "grid": {
            "x": widget.grid_x,
            "y": widget.grid_y,
            "w": widget.grid_w,
            "h": widget.grid_h,
            "position": widget.position,
        },
        "points": points,
        "rows": rows,
        "config": widget.config,
    }


def build_home_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    problems = _build_problems(snapshot, services)
    traces = _build_traces(snapshot, services)
    logs = _build_logs(snapshot, services)
    infra_groups = _build_infra(snapshot, services)
    default_dashboard = snapshot.dashboards[0] if snapshot.dashboards else None
    dashboard_widgets = [
        item
        for item in snapshot.widgets
        if default_dashboard and item.dashboard_id == default_dashboard.id
    ]
    return {
        "title": "Home",
        "summary": [
            _metric(
                "Open problems",
                str(len(problems)),
                detail="Severity-ranked incident and anomaly set",
            ),
            _metric(
                "Healthy services",
                f"{sum(service['health'] == 'healthy' for service in services)}/{max(len(services), 1)}",
                detail="Observed service inventory",
            ),
            _metric(
                "Trace anomalies",
                str(sum(trace["latency_ms"] > 800 for trace in traces)),
                detail="Slow traces in selected range",
            ),
            _metric(
                "Pinned dashboards",
                str(len(snapshot.dashboards)),
                detail="Saved dashboards ready for investigation",
            ),
        ],
        "charts": _build_overview_charts(snapshot, services, problems, logs, traces),
        "problems": problems[:6],
        "services": services[:6],
        "dashboards": [
            _serialize_dashboard_summary(
                dashboard,
                [widget for widget in snapshot.widgets if widget.dashboard_id == dashboard.id],
            )
            for dashboard in snapshot.dashboards[:4]
        ],
        "activity": [
            _activity(
                item.id,
                item.action,
                detail=item.summary,
                tone=item.severity,
                href="/app/tools/audit",
            )
            for item in snapshot.audit_events[:6]
        ],
        "highlights": {
            "infra": infra_groups,
            "default_dashboard": (
                {
                    "dashboard": _serialize_dashboard_summary(
                        default_dashboard,
                        dashboard_widgets,
                    ),
                    "widgets": [
                        _build_dashboard_widget_data(
                            widget,
                            snapshot,
                            services,
                            problems,
                            traces,
                            logs,
                            infra_groups,
                        )
                        for widget in dashboard_widgets[:4]
                    ],
                }
                if default_dashboard
                else None
            ),
        },
    }


def build_problems_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    problems = _build_problems(snapshot, services)
    severity_counts = Counter(problem["severity"] for problem in problems)
    points = [_chart_point(severity, float(count)) for severity, count in severity_counts.items()]
    return {
        "title": "Problems",
        "summary": [
            _metric("Active", str(len(problems)), detail="Current problem inventory"),
            _metric(
                "Critical",
                str(severity_counts.get("critical", 0)),
                detail="Critical severity problems",
            ),
            _metric(
                "High",
                str(severity_counts.get("high", 0)),
                detail="High severity problems",
            ),
            _metric(
                "Linked services",
                str(len({problem["entity_name"] for problem in problems})),
                detail="Affected entities",
            ),
        ],
        "charts": [
            _chart(
                "severity",
                "Problems by severity",
                variant="bar",
                points=points,
                description="Current active problem mix.",
            ),
        ],
        "problems": problems,
        "activity": [
            _activity(
                problem["id"],
                problem["title"],
                detail=problem["summary"],
                tone=problem["severity"],
                href=f"/app/problems/{problem['id']}",
            )
            for problem in problems[:8]
        ],
    }


def build_problem_detail_payload(snapshot: ObserveSnapshot, problem_id: str) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    problems = _build_problems(snapshot, services)
    problem = next((item for item in problems if item["id"] == problem_id), None)
    if problem is None:
        raise ValueError("Problem not found.")
    related_traces = [
        trace
        for trace in _build_traces(snapshot, services)
        if trace["id"] == problem.get("trace_id")
    ]
    timeline = [
        _activity(
            event.id,
            event.event_name,
            detail=str(event.properties),
            subtitle=event.occurred_at.astimezone(UTC).isoformat(),
        )
        for event in snapshot.events
        if event.correlation_id == problem.get("trace_id") or event.event_name == "incident.opened"
    ][:12]
    return {
        "title": problem["title"],
        "problem": problem,
        "summary": [
            _metric("Severity", problem["severity"].title(), detail="Current severity"),
            _metric(
                "Status",
                problem["status"].replace("-", " ").title(),
                detail="Current remediation state",
            ),
            _metric("Impact", problem["impact_summary"], detail="Affected customer path"),
        ],
        "timeline": timeline,
        "guides": [
            "Open the linked service view and compare latency against the prior window.",
            "Inspect the trace waterfall for the slowest downstream span.",
            "Use the logs view with the suggested query to isolate correlated failures.",
        ],
        "related_services": [
            service
            for service in services
            if service["title"] == problem["entity_name"]
            or service["id"] == problem.get("topology_node_id")
        ],
        "related_traces": related_traces,
    }


def build_services_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    return {
        "title": "Services",
        "summary": [
            _metric(
                "Observed services",
                str(len(services)),
                detail="Runtime and route-derived inventory",
            ),
            _metric(
                "Degraded",
                str(sum(item["health"] == "degraded" for item in services)),
                detail="Services outside healthy SLO",
            ),
            _metric(
                "Entrypoints",
                str(sum(item["entrypoint"] for item in services)),
                detail="Public-facing service surfaces",
            ),
        ],
        "charts": [
            _chart(
                "latency",
                "Latency by service",
                variant="bar",
                points=[
                    _chart_point(
                        item["title"],
                        item["avg_latency_ms"],
                        secondary_value=item["throughput"],
                    )
                    for item in services[:8]
                ],
                unit="ms",
                description="Average latency with throughput as the secondary series.",
            )
        ],
        "services": services,
    }


def build_service_detail_payload(snapshot: ObserveSnapshot, service_id: str) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    services_by_id = {item["id"]: item for item in services}
    service = next((item for item in services if item["id"] == service_id), None)
    if service is None:
        raise ValueError("Service not found.")
    traces = [
        trace for trace in _build_traces(snapshot, services) if trace["service_id"] == service_id
    ][:8]
    deployment_events = [
        event for event in snapshot.events if event.event_name == "deployment.health.check"
    ][:6]
    return {
        "title": service["title"],
        "service": service,
        "summary": [
            _metric(
                "Mean latency",
                _format_ms(service["avg_latency_ms"]),
                detail="Current observed average",
            ),
            _metric("Throughput", _format_count(service["throughput"]), detail="Request volume"),
            _metric(
                "Error rate",
                _format_percent(service["error_rate"]),
                detail="Responses with failure signals",
            ),
            _metric(
                "Deployment",
                service["deployment"].replace("-", " ").title(),
                detail="Latest rollout posture",
            ),
        ],
        "charts": [
            _chart(
                "endpoint-latency",
                "Endpoint latency",
                variant="line",
                points=[
                    _chart_point(
                        route,
                        service["avg_latency_ms"] + index * 24,
                        compare_value=max(service["avg_latency_ms"] - 18, 20),
                    )
                    for index, route in enumerate(service["routes"] or ["/internal"])
                ],
                unit="ms",
                description="Latency by endpoint within the selected service.",
            )
        ],
        "dependencies": [
            {
                "id": dependency,
                "label": services_by_id[dependency]["title"]
                if dependency in services_by_id
                else dependency.replace("-", " ").title(),
                "relationship": "calls",
                "href": services_by_id[dependency]["href"]
                if dependency in services_by_id
                else "/app/topology",
            }
            for dependency in service["dependencies"]
        ],
        "traces": traces,
        "deployments": [
            _activity(
                event.id,
                str(_event_prop(event, "release", "deployment")),
                detail=str(_event_prop(event, "deploy_impact", "watching")),
                tone="warn" if _event_prop(event, "service_health") == "degraded" else "neutral",
            )
            for event in deployment_events
        ],
    }


def build_traces_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    traces = _build_traces(snapshot, services)
    return {
        "title": "Traces",
        "summary": [
            _metric(
                "Visible traces", str(len(traces)), detail="Correlation-driven trace summaries"
            ),
            _metric(
                "Slow traces",
                str(sum(trace["latency_ms"] > 800 for trace in traces)),
                detail="Latency above investigation threshold",
            ),
        ],
        "charts": [
            _chart(
                "trace-latency",
                "Trace latency",
                variant="line",
                points=[
                    _chart_point(
                        trace["route"],
                        float(trace["latency_ms"]),
                        compare_value=max(float(trace["latency_ms"]) - 120, 40),
                    )
                    for trace in traces[:10]
                ],
                unit="ms",
                description="Trace latency across the current trace set.",
            )
        ],
        "traces": traces,
    }


def build_trace_detail_payload(snapshot: ObserveSnapshot, trace_id: str) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    traces = _build_traces(snapshot, services)
    trace = next((item for item in traces if item["id"] == trace_id), None)
    if trace is None:
        raise ValueError("Trace not found.")
    logs = _build_logs(snapshot, services)
    related_logs = [record for record in logs["records"] if record["trace_id"] == trace_id][:8]
    return {
        "title": trace["title"],
        "trace": trace,
        "summary": [
            _metric("Latency", _format_ms(trace["latency_ms"]), detail=trace["route"]),
            _metric("Status", str(trace["status_code"]), detail="HTTP response code"),
            _metric("Spans", str(trace["span_count"]), detail="Rendered waterfall nodes"),
        ],
        "waterfall": trace["spans"],
        "related_logs": related_logs,
        "related_service_href": f"/app/services/{trace['service_id']}"
        if trace["service_id"]
        else None,
    }


def build_topology_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    topology = _build_topology(snapshot, services)
    return {
        "title": "Topology",
        "summary": topology["summary"],
        "graph": topology,
    }


def build_infra_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    infra_groups = _build_infra(snapshot, services)
    hotspot_points = [
        _chart_point(item["label"], float(item["cpu"]), secondary_value=float(item["memory"]))
        for group in infra_groups
        for item in group["items"]
    ]
    return {
        "title": "Infra",
        "summary": [
            _metric("Hosts", str(len(infra_groups[0]["items"])), detail="Compute hosts"),
            _metric(
                "Kubernetes",
                str(len(infra_groups[1]["items"])),
                detail="Namespace and workload entities",
            ),
            _metric(
                "Cloud resources",
                str(len(infra_groups[2]["items"])),
                detail="Load balancer and datastore surfaces",
            ),
        ],
        "charts": [
            _chart(
                "infra-hotspots",
                "CPU and memory hotspots",
                variant="bar",
                points=hotspot_points,
                unit="%",
                description="CPU as primary, memory as the secondary series.",
            ),
        ],
        "groups": infra_groups,
    }


def build_logs_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    services = _build_service_inventory(snapshot)
    logs = _build_logs(snapshot, services)
    return {
        "title": "Logs",
        "summary": [
            _metric("Records", str(len(logs["records"])), detail="Visible log records"),
            _metric(
                "Error records",
                str(sum(1 for record in logs["records"] if record["level"] == "error")),
                detail="Error severity records",
            ),
        ],
        "charts": [
            _chart(
                "log-volume",
                "Log volume",
                variant="bar",
                points=logs["histogram"],
                description="Log activity over time.",
            ),
        ],
        "facets": logs["facets"],
        "records": logs["records"],
    }


def build_dashboards_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    dashboards = [
        _serialize_dashboard_summary(
            dashboard,
            [widget for widget in snapshot.widgets if widget.dashboard_id == dashboard.id],
        )
        for dashboard in snapshot.dashboards
    ]
    return {
        "title": "Dashboards",
        "summary": [
            _metric(
                "Saved dashboards",
                str(len(snapshot.dashboards)),
                detail="Persisted operator dashboards",
            ),
            _metric("Widgets", str(len(snapshot.widgets)), detail="Current widget inventory"),
            _metric(
                "Default",
                str(sum(item.is_default for item in snapshot.dashboards)),
                detail="Default landing dashboards",
            ),
        ],
        "dashboards": dashboards,
        "widget_library": [
            {
                "key": key,
                "title": title,
                "source_app": source_app,
                "source_ref": source_ref,
                "visualization": visualization,
            }
            for key, title, source_app, source_ref, visualization in DEFAULT_WIDGET_LIBRARY
        ],
    }


def build_dashboard_detail_payload(snapshot: ObserveSnapshot, dashboard_id: str) -> dict[str, Any]:
    dashboard = next((item for item in snapshot.dashboards if item.id == dashboard_id), None)
    if dashboard is None:
        raise ValueError("Dashboard not found.")
    services = _build_service_inventory(snapshot)
    problems = _build_problems(snapshot, services)
    traces = _build_traces(snapshot, services)
    logs = _build_logs(snapshot, services)
    infra_groups = _build_infra(snapshot, services)
    widgets = [item for item in snapshot.widgets if item.dashboard_id == dashboard.id]
    return {
        "title": dashboard.title,
        "dashboard": _serialize_dashboard_summary(dashboard, widgets),
        "variables": dashboard.variables,
        "saved_filters": dashboard.saved_filters,
        "widgets": [
            _build_dashboard_widget_data(
                widget,
                snapshot,
                services,
                problems,
                traces,
                logs,
                infra_groups,
            )
            for widget in widgets
        ],
        "widget_library": [
            {
                "key": key,
                "title": title,
                "source_app": source_app,
                "source_ref": source_ref,
                "visualization": visualization,
            }
            for key, title, source_app, source_ref, visualization in DEFAULT_WIDGET_LIBRARY
        ],
    }


def build_notebooks_payload(snapshot: ObserveSnapshot) -> dict[str, Any]:
    return {
        "title": "Notebooks",
        "summary": [
            _metric(
                "Saved notebooks",
                str(len(snapshot.notebooks)),
                detail="Read-only investigation documents",
            ),
        ],
        "notebooks": [
            {
                "id": notebook.id,
                "slug": notebook.slug,
                "title": notebook.title,
                "summary": notebook.summary,
                "tags": notebook.tags,
                "href": f"/app/notebooks/{notebook.id}",
                "updated_at": notebook.updated_at.astimezone(UTC).isoformat(),
            }
            for notebook in snapshot.notebooks
        ],
    }


def build_notebook_detail_payload(snapshot: ObserveSnapshot, notebook_id: str) -> dict[str, Any]:
    notebook = next((item for item in snapshot.notebooks if item.id == notebook_id), None)
    if notebook is None:
        raise ValueError("Notebook not found.")
    return {
        "title": notebook.title,
        "notebook": {
            "id": notebook.id,
            "slug": notebook.slug,
            "title": notebook.title,
            "summary": notebook.summary,
            "tags": notebook.tags,
            "sections": notebook.sections,
            "updated_at": notebook.updated_at.astimezone(UTC).isoformat(),
        },
    }


def create_dashboard(
    session: Session,
    auth_session: AuthSession,
    snapshot: ObserveSnapshot,
    *,
    title: str,
    description: str | None,
    variables: dict[str, object] | None,
    saved_filters: dict[str, object] | None,
) -> ObserveDashboard:
    dashboard = ObserveDashboard(
        tenant_id=snapshot.context.tenant_id,
        workspace_id=snapshot.context.workspace_id,
        project_id=snapshot.context.project_id,
        environment_id=snapshot.context.environment_id,
        slug=slugify(title),
        title=title,
        description=description,
        tags=["custom"],
        variables=variables or {},
        saved_filters=saved_filters or {},
        layout_mode="grid",
        is_default=False,
        created_by_subject=auth_session.subject_id,
        dashboard_metadata={},
    )
    session.add(dashboard)
    session.flush()
    return dashboard


def update_dashboard(
    session: Session,
    dashboard: ObserveDashboard,
    *,
    title: str | None = None,
    description: str | None = None,
    variables: dict[str, object] | None = None,
    saved_filters: dict[str, object] | None = None,
) -> ObserveDashboard:
    if title is not None:
        dashboard.title = title
        dashboard.slug = slugify(title)
    if description is not None:
        dashboard.description = description
    if variables is not None:
        dashboard.variables = variables
    if saved_filters is not None:
        dashboard.saved_filters = saved_filters
    session.add(dashboard)
    session.flush()
    return dashboard


def clone_dashboard(
    session: Session,
    auth_session: AuthSession,
    dashboard: ObserveDashboard,
    widgets: list[ObserveDashboardWidget],
) -> ObserveDashboard:
    clone = ObserveDashboard(
        tenant_id=dashboard.tenant_id,
        workspace_id=dashboard.workspace_id,
        project_id=dashboard.project_id,
        environment_id=dashboard.environment_id,
        slug=slugify(f"{dashboard.title} copy {utcnow().strftime('%H%M%S')}"),
        title=f"{dashboard.title} copy",
        description=dashboard.description,
        tags=[*dashboard.tags, "clone"],
        variables=dict(dashboard.variables),
        saved_filters=dict(dashboard.saved_filters),
        layout_mode=dashboard.layout_mode,
        is_default=False,
        created_by_subject=auth_session.subject_id,
        dashboard_metadata=dict(dashboard.dashboard_metadata),
    )
    session.add(clone)
    session.flush()
    for widget in widgets:
        session.add(
            ObserveDashboardWidget(
                dashboard_id=clone.id,
                tenant_id=widget.tenant_id,
                workspace_id=widget.workspace_id,
                project_id=widget.project_id,
                environment_id=widget.environment_id,
                position=widget.position,
                widget_type=widget.widget_type,
                title=widget.title,
                description=widget.description,
                source_app=widget.source_app,
                source_ref=widget.source_ref,
                visualization=widget.visualization,
                grid_x=widget.grid_x,
                grid_y=widget.grid_y,
                grid_w=widget.grid_w,
                grid_h=widget.grid_h,
                query_state=dict(widget.query_state),
                config=dict(widget.config),
            )
        )
    session.flush()
    return clone


def create_dashboard_widget(
    session: Session,
    dashboard: ObserveDashboard,
    *,
    title: str,
    widget_type: str,
    description: str | None,
    source_app: str | None,
    source_ref: str | None,
    visualization: str,
    grid_x: int,
    grid_y: int,
    grid_w: int,
    grid_h: int,
    query_state: dict[str, object] | None,
    config: dict[str, object] | None,
) -> ObserveDashboardWidget:
    existing_positions = list(
        session.scalars(
            select(ObserveDashboardWidget.position).where(
                ObserveDashboardWidget.dashboard_id == dashboard.id
            )
        )
    )
    widget = ObserveDashboardWidget(
        dashboard_id=dashboard.id,
        tenant_id=dashboard.tenant_id,
        workspace_id=dashboard.workspace_id,
        project_id=dashboard.project_id,
        environment_id=dashboard.environment_id,
        position=max(existing_positions, default=-1) + 1,
        widget_type=widget_type,
        title=title,
        description=description,
        source_app=source_app,
        source_ref=source_ref,
        visualization=visualization,
        grid_x=grid_x,
        grid_y=grid_y,
        grid_w=grid_w,
        grid_h=grid_h,
        query_state=query_state or {},
        config=config or {},
    )
    session.add(widget)
    session.flush()
    return widget


def update_dashboard_widget(
    session: Session,
    widget: ObserveDashboardWidget,
    *,
    title: str | None = None,
    description: str | None = None,
    visualization: str | None = None,
    grid_x: int | None = None,
    grid_y: int | None = None,
    grid_w: int | None = None,
    grid_h: int | None = None,
    position: int | None = None,
    query_state: dict[str, object] | None = None,
    config: dict[str, object] | None = None,
) -> ObserveDashboardWidget:
    if title is not None:
        widget.title = title
    if description is not None:
        widget.description = description
    if visualization is not None:
        widget.visualization = visualization
    if grid_x is not None:
        widget.grid_x = grid_x
    if grid_y is not None:
        widget.grid_y = grid_y
    if grid_w is not None:
        widget.grid_w = grid_w
    if grid_h is not None:
        widget.grid_h = grid_h
    if position is not None:
        sibling_widgets = list(
            session.scalars(
                select(ObserveDashboardWidget)
                .where(ObserveDashboardWidget.dashboard_id == widget.dashboard_id)
                .order_by(ObserveDashboardWidget.position.asc())
            )
        )
        max_index = max(len(sibling_widgets) - 1, 0)
        target_position = min(max(position, 0), max_index)
        current_position = widget.position

        if target_position != current_position:
            ordered_widgets = [item for item in sibling_widgets if item.id != widget.id]
            ordered_widgets.insert(target_position, widget)

            for index, item in enumerate(ordered_widgets):
                item.position = -(index + 2)
                session.add(item)
            session.flush()

            for index, item in enumerate(ordered_widgets):
                item.position = index
                session.add(item)
    if query_state is not None:
        widget.query_state = query_state
    if config is not None:
        widget.config = config
    session.add(widget)
    session.flush()
    return widget


def delete_dashboard_widget(session: Session, widget: ObserveDashboardWidget) -> None:
    session.delete(widget)
    session.flush()


def pin_widget_to_dashboard(
    session: Session,
    dashboard: ObserveDashboard,
    *,
    title: str,
    source_app: str,
    source_ref: str,
    visualization: str,
    config: dict[str, object] | None,
) -> ObserveDashboardWidget:
    return create_dashboard_widget(
        session,
        dashboard,
        title=title,
        widget_type="chart" if visualization != "table" else "table",
        description="Pinned from an observability app view.",
        source_app=source_app,
        source_ref=source_ref,
        visualization=visualization,
        grid_x=0,
        grid_y=0,
        grid_w=6,
        grid_h=4 if visualization == "table" else 3,
        query_state={},
        config=config or {},
    )


def get_dashboard_or_raise(snapshot: ObserveSnapshot, dashboard_id: str) -> ObserveDashboard:
    dashboard = next((item for item in snapshot.dashboards if item.id == dashboard_id), None)
    if dashboard is None:
        raise ValueError("Dashboard not found.")
    return dashboard


def get_dashboard_widget_or_raise(
    snapshot: ObserveSnapshot,
    dashboard_id: str,
    widget_id: str,
) -> ObserveDashboardWidget:
    widget = next(
        (
            item
            for item in snapshot.widgets
            if item.dashboard_id == dashboard_id and item.id == widget_id
        ),
        None,
    )
    if widget is None:
        raise ValueError("Dashboard widget not found.")
    return widget
