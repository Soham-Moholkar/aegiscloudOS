"""Structured dashboard surfaces and live event payloads for the portal."""

from __future__ import annotations

import json
from collections import Counter
from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from statistics import median
from typing import Any

from services.audit.models import AuditEvent
from services.auth.models import ApiKey, AuthSession
from services.communication.service import list_messages, list_threads
from services.portal.service import (
    _audit_items,
    _category_series,
    _event_counter,
    _event_series,
    _filter_events,
    _fmt_number,
    _item,
    _latency_values,
    _load_scope_data,
    _metric,
    _money,
    _percentile,
    _thread_items,
    _timeline_items,
    resolve_portal_context,
)
from services.telemetry.models import TelemetryEvent
from sqlalchemy import MetaData, Table, and_, func, select
from sqlalchemy import inspect as sa_inspect
from sqlalchemy.orm import Session

PACKAGE_CATALOG = [
    {
        "slug": "sdk-web",
        "package_name": "@aegiscloud/sdk-web",
        "title": "Web SDK",
        "runtime": "Browser",
        "install_command": "pnpm add @aegiscloud/sdk-web",
        "bundle_href": "/api/sdk-bundles/sdk-web",
        "detail_href": "/sdk/packages/sdk-web",
        "status": "publishable",
        "capabilities": [
            "Page views and route tracking",
            "Route performance markers",
            "Browser error markers",
            "Conversion funnel helpers",
        ],
    },
    {
        "slug": "sdk-node",
        "package_name": "@aegiscloud/sdk-node",
        "title": "Node SDK",
        "runtime": "Services",
        "install_command": "pnpm add @aegiscloud/sdk-node",
        "bundle_href": "/api/sdk-bundles/sdk-node",
        "detail_href": "/sdk/packages/sdk-node",
        "status": "secret",
        "capabilities": [
            "API latency helpers",
            "Deployment annotations",
            "Service health events",
            "Request correlation helpers",
        ],
    },
    {
        "slug": "sdk-python",
        "package_name": "aegiscloud-sdk",
        "title": "Python SDK",
        "runtime": "Jobs and services",
        "install_command": "pip install aegiscloud-sdk",
        "bundle_href": "/api/sdk-bundles/sdk-python",
        "detail_href": "/sdk/packages/sdk-python",
        "status": "secret",
        "capabilities": [
            "Typed event submission",
            "Metric submission",
            "Batch and job instrumentation",
            "Minimal Python client",
        ],
    },
    {
        "slug": "sdk-ai-core",
        "package_name": "@aegiscloud/sdk-ai-core",
        "title": "AI Core SDK",
        "runtime": "Model instrumentation",
        "install_command": "pnpm add @aegiscloud/sdk-ai-core",
        "bundle_href": "/api/sdk-bundles/sdk-ai-core",
        "detail_href": "/sdk/packages/sdk-ai-core",
        "status": "typed",
        "capabilities": [
            "Provider and model tags",
            "Latency and token usage",
            "Fallback reasons",
            "Cache and quality metadata",
        ],
    },
    {
        "slug": "sdk-recsys",
        "package_name": "@aegiscloud/sdk-recsys",
        "title": "Recommendation SDK",
        "runtime": "Ranking and personalization",
        "install_command": "pnpm add @aegiscloud/sdk-recsys",
        "bundle_href": "/api/sdk-bundles/sdk-recsys",
        "detail_href": "/sdk/packages/sdk-recsys",
        "status": "typed",
        "capabilities": [
            "Impression, click, conversion",
            "Segment and cohort tags",
            "Freshness helpers",
            "Experiment uplift metadata",
        ],
    },
    {
        "slug": "sdk-billing-metering",
        "package_name": "@aegiscloud/sdk-billing-metering",
        "title": "Billing Metering SDK",
        "runtime": "Usage and finance signals",
        "install_command": "pnpm add @aegiscloud/sdk-billing-metering",
        "bundle_href": "/api/sdk-bundles/sdk-billing-metering",
        "detail_href": "/sdk/packages/sdk-billing-metering",
        "status": "typed",
        "capabilities": [
            "Usage and meter helpers",
            "Budget-event markers",
            "Category-aware usage",
            "Forecast markers",
        ],
    },
]

DATABASE_TABLE_CATALOG = [
    {
        "name": "telemetry_events",
        "label": "Telemetry events",
        "description": "Browser, server, and custom ingest rows captured for the active project.",
    },
    {
        "name": "audit_events",
        "label": "Audit events",
        "description": "Security-sensitive and operational change history for the selected scope.",
    },
    {
        "name": "communication_threads",
        "label": "Communication threads",
        "description": "Client and operator discussions, approvals, releases, and maintenance notices.",
    },
    {
        "name": "auth_sessions",
        "label": "Auth sessions",
        "description": "Portal session records scoped to the active demo tenant and project.",
    },
    {
        "name": "api_keys",
        "label": "API keys",
        "description": "Project-level publishable and secret key records with prefixes only.",
    },
    {
        "name": "cost_records",
        "label": "Cost records",
        "description": "Cloud and platform billing source rows used for cycle and forecast views.",
    },
    {
        "name": "invoices",
        "label": "Invoices",
        "description": "Invoice headers for the current project scope and billing model.",
    },
    {
        "name": "savings_records",
        "label": "Savings records",
        "description": "Realized savings rows linked to optimization and finance reporting.",
    },
    {
        "name": "provider_domain_capabilities",
        "label": "Provider capabilities",
        "description": "Provider, domain, and connector capability rows visible to orchestration.",
    },
    {
        "name": "mcp_server_registrations",
        "label": "MCP registrations",
        "description": "Registered MCP servers and their connection state for the project.",
    },
    {
        "name": "runtime_graph_nodes",
        "label": "Runtime graph nodes",
        "description": "Nodes powering orchestration and runtime topology views.",
    },
    {
        "name": "action_plans",
        "label": "Action plans",
        "description": "Queued and historical action intents created by the orchestration layer.",
    },
]

DATABASE_SCOPE_FIELDS = ("tenant_id", "workspace_id", "project_id", "environment_id")
DATABASE_HIDDEN_COLUMNS = {"key_hash", "token_hash"}
DATABASE_SAMPLE_ROW_LIMIT = 8


def _legend(label: str, data_key: str, tone: str = "neutral") -> dict[str, Any]:
    return {"label": label, "data_key": data_key, "tone": tone}


def _chart_point(
    label: str,
    value: float,
    *,
    compare_value: float | None = None,
    secondary_value: float | None = None,
    tertiary_value: float | None = None,
    metadata: dict[str, Any] | None = None,
) -> dict[str, Any]:
    return {
        "label": label,
        "value": value,
        "compare_value": compare_value,
        "secondary_value": secondary_value,
        "tertiary_value": tertiary_value,
        "metadata": metadata or {},
    }


def _chart(
    key: str,
    title: str,
    *,
    variant: str,
    description: str | None = None,
    unit: str | None = None,
    legend: list[dict[str, Any]] | None = None,
    points: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    return {
        "key": key,
        "title": title,
        "description": description,
        "variant": variant,
        "unit": unit,
        "legend": legend or [],
        "points": points or [],
    }


def _table(
    key: str,
    title: str,
    *,
    columns: list[str],
    rows: list[dict[str, Any]],
    description: str | None = None,
) -> dict[str, Any]:
    return {
        "key": key,
        "title": title,
        "description": description,
        "columns": columns,
        "rows": rows,
    }


def _feed(
    key: str,
    title: str,
    *,
    items: list[dict[str, Any]],
    description: str | None = None,
) -> dict[str, Any]:
    return {
        "key": key,
        "title": title,
        "description": description,
        "items": items,
    }


def _serialize_database_value(value: Any) -> str | int | float | bool | None:
    if value is None or isinstance(value, (str, int, float, bool)):
        if isinstance(value, str) and len(value) > 180:
            return f"{value[:177]}..."
        return value
    if isinstance(value, Enum):
        return value.value
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (dict, list)):
        serialized = json.dumps(value, default=str, sort_keys=True)
        return serialized if len(serialized) <= 180 else f"{serialized[:177]}..."
    if isinstance(value, bytes):
        return value.hex()
    stringified = str(value)
    return stringified if len(stringified) <= 180 else f"{stringified[:177]}..."


def _database_scope_clause(table: Table, context: Any) -> Any | None:
    clauses = []
    for field in DATABASE_SCOPE_FIELDS:
        if field not in table.c:
            continue
        value = getattr(context, field, None)
        if value is not None:
            clauses.append(table.c[field] == value)
    if not clauses:
        return None
    return and_(*clauses)


def _database_order_column(table: Table) -> Any | None:
    for column_name in ("occurred_at", "created_at", "recorded_at", "updated_at"):
        if column_name in table.c:
            return table.c[column_name]
    if "id" in table.c:
        return table.c["id"]
    return None


def _database_table_metadata(
    session: Session, context: Any
) -> list[tuple[dict[str, Any], Table, Any | None]]:
    engine = session.get_bind()
    if engine is None:
        return []

    inspector = sa_inspect(engine)
    available_tables = set(inspector.get_table_names())
    metadata = MetaData()
    scoped_tables: list[tuple[dict[str, Any], Table, Any | None]] = []
    for config in DATABASE_TABLE_CATALOG:
        table_name = config["name"]
        if table_name not in available_tables:
            continue
        table = Table(table_name, metadata, autoload_with=engine)
        scope_clause = _database_scope_clause(table, context)
        scoped_tables.append((config, table, scope_clause))
    return scoped_tables


def _build_database_explorer(
    session: Session, context: Any, *, selected_table_name: str | None
) -> dict[str, Any]:
    engine = session.get_bind()
    if engine is None:
        return {
            "title": "Project database explorer",
            "description": "Read-only schema visibility is unavailable for this database engine.",
            "engine": "unbound",
            "dialect": "unknown",
            "selected_table": "",
            "row_limit": DATABASE_SAMPLE_ROW_LIMIT,
            "note": "No database engine is attached to the current session.",
            "tables": [],
            "columns": [],
            "rows": [],
        }

    inspector = sa_inspect(engine)
    table_entries = _database_table_metadata(session, context)
    table_summaries: list[dict[str, Any]] = []

    for config, table, scope_clause in table_entries:
        total_count = int(session.scalar(select(func.count()).select_from(table)) or 0)
        scoped_count = total_count
        if scope_clause is not None:
            scoped_count = int(
                session.scalar(select(func.count()).select_from(table).where(scope_clause)) or 0
            )
        table_summaries.append(
            {
                "name": config["name"],
                "label": config["label"],
                "description": config["description"],
                "row_count": total_count,
                "scoped_row_count": scoped_count,
                "scope_fields": [field for field in DATABASE_SCOPE_FIELDS if field in table.c],
            }
        )

    if not table_entries:
        return {
            "title": "Project database explorer",
            "description": "No scoped operational tables are available in the active database.",
            "engine": engine.name,
            "dialect": engine.dialect.name,
            "selected_table": "",
            "row_limit": DATABASE_SAMPLE_ROW_LIMIT,
            "note": (
                "The explorer only shows curated project-scoped tables and omits internal "
                "or secret-bearing columns."
            ),
            "tables": [],
            "columns": [],
            "rows": [],
        }

    selected_summary = next(
        (entry for entry in table_summaries if entry["name"] == selected_table_name),
        table_summaries[0],
    )
    selected_name = str(selected_summary["name"])
    _, selected_table, scope_clause = next(
        entry for entry in table_entries if entry[0]["name"] == selected_name
    )
    visible_columns = [
        column for column in selected_table.c if column.name not in DATABASE_HIDDEN_COLUMNS
    ]
    if not visible_columns:
        visible_columns = list(selected_table.c)

    query = select(*visible_columns)
    if scope_clause is not None:
        query = query.where(scope_clause)

    order_column = _database_order_column(selected_table)
    if order_column is not None:
        query = query.order_by(order_column.desc())

    query = query.limit(DATABASE_SAMPLE_ROW_LIMIT)
    rows = session.execute(query).all()

    indexed_columns = set()
    for index in inspector.get_indexes(selected_name):
        indexed_columns.update(index.get("column_names") or [])
    indexed_columns.update(
        inspector.get_pk_constraint(selected_name).get("constrained_columns") or []
    )

    return {
        "title": "Project database explorer",
        "description": (
            "Read-only visibility into the active project dataset, inspired by modern hosted "
            "database consoles but restricted to safe operational tables."
        ),
        "engine": engine.name,
        "dialect": engine.dialect.name,
        "selected_table": selected_name,
        "row_limit": DATABASE_SAMPLE_ROW_LIMIT,
        "note": (
            "Rows are filtered to the current tenant, workspace, project, and environment when "
            "those scope columns exist. Hash and token columns are omitted."
        ),
        "tables": table_summaries,
        "columns": [
            {
                "name": column.name,
                "data_type": str(column.type),
                "nullable": bool(column.nullable),
                "indexed": column.name in indexed_columns,
                "scope_field": column.name in DATABASE_SCOPE_FIELDS,
            }
            for column in visible_columns
        ],
        "rows": [
            {
                "values": {
                    column.name: _serialize_database_value(row._mapping[column.name])
                    for column in visible_columns
                }
            }
            for row in rows
        ],
    }


def _average(values: list[float]) -> float:
    if not values:
        return 0.0
    return sum(values) / len(values)


def _map_series(series: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        _chart_point(
            str(entry["label"]),
            float(entry["value"]),
            compare_value=float(entry["compare_value"])
            if entry.get("compare_value") is not None
            else None,
        )
        for entry in series
    ]


def _group_by_property(
    events: list[Any], property_key: str, *, fallback: str = "unknown"
) -> list[dict[str, Any]]:
    buckets: dict[str, float] = {}
    for event in events:
        label = str(event.properties.get(property_key, fallback))
        buckets[label] = buckets.get(label, 0.0) + float(
            event.properties.get("requests", event.properties.get("amount_usd", 1))
        )

    if not buckets:
        return []

    baseline = median(buckets.values())
    return [
        _chart_point(label, value, compare_value=baseline)
        for label, value in sorted(buckets.items(), key=lambda pair: pair[1], reverse=True)
    ]


def _count_by_labels(labels: list[str]) -> list[dict[str, Any]]:
    normalized = [label for label in labels if label]
    if not normalized:
        return []

    counts = Counter(normalized)
    baseline = float(median(counts.values()))
    return [
        _chart_point(label, float(value), compare_value=baseline)
        for label, value in counts.most_common()
    ]


def _latency_chart(events: list[Any]) -> list[dict[str, Any]]:
    relevant = _filter_events(events, event_names={"api.latency", "ai.model.invocation"})
    if not relevant:
        return []

    baseline = _average(
        [float(event.properties.get("latency_ms", 0.0) or 0.0) for event in relevant]
    )
    return [
        _chart_point(
            event.occurred_at.strftime("%H:%M"),
            float(event.properties.get("latency_ms", 0.0) or 0.0),
            compare_value=baseline,
            secondary_value=float(event.properties.get("p95_ms", 0.0) or 0.0) or None,
            tertiary_value=float(event.properties.get("p99_ms", 0.0) or 0.0) or None,
        )
        for event in relevant[-8:]
    ]


def _activity_feed(data: dict[str, Any], *, limit: int = 12) -> list[dict[str, Any]]:
    feed_items = _timeline_items(data["events"], limit=limit // 2) + _audit_items(
        data["audits"], limit=limit // 2
    )
    return feed_items[:limit]


def _build_overview_surface(context: Any, data: dict[str, Any]) -> dict[str, Any]:
    events = data["events"]
    billing = data["billing"]
    latencies = _latency_values(events)
    threads = data["threads"]
    traffic_events = _filter_events(events, event_names={"page.view"})
    unread_count = sum(thread.unread_count for thread in threads)

    return {
        "section": "overview",
        "title": "Overview",
        "description": (
            "A real cross-domain command center spanning performance, traffic, spend, "
            "model health, automation, audit, and communication."
        ),
        "summary": [
            _metric(
                "Performance",
                _fmt_number(_percentile(latencies, 0.95), " ms"),
                detail="Current p95 latency",
                tone="warning",
            ),
            _metric(
                "Traffic",
                _fmt_number(
                    sum(int(event.properties.get("requests", 1)) for event in traffic_events)
                ),
                detail="Recent request volume",
            ),
            _metric(
                "Savings",
                _money(float(billing.total_savings_usd)),
                detail="Realized savings",
                tone="good",
            ),
            _metric(
                "Billing",
                _money(float(billing.total_due_usd)),
                detail="Estimated invoice",
            ),
            _metric(
                "Model health",
                _fmt_number(len(_filter_events(events, event_names={"ai.model.invocation"}))),
                detail="Model events in range",
            ),
            _metric(
                "Recent automations",
                _fmt_number(data["orchestration"].total_action_plans),
                detail="Visible action plans",
            ),
        ],
        "alerts": [
            _item(
                "overview-alert",
                "Operator attention required",
                detail="Approval backlog and incident watch remain non-zero.",
                tone="warning",
            )
        ],
        "charts": [
            _chart(
                "overview-latency",
                "Cross-domain latency pulse",
                variant="multi-line",
                description="API and model latency pulse in one view.",
                unit="ms",
                legend=[
                    _legend("Current", "value", "primary"),
                    _legend("Baseline", "compare_value"),
                    _legend("p95", "secondary_value", "warning"),
                    _legend("p99", "tertiary_value", "danger"),
                ],
                points=_latency_chart(events),
            ),
            _chart(
                "overview-spend",
                "Spend and savings posture",
                variant="stacked-bar",
                unit="USD",
                legend=[
                    _legend("Gross", "value"),
                    _legend("Net", "secondary_value"),
                    _legend("Saved", "tertiary_value", "good"),
                ],
                points=[
                    _chart_point(
                        "Current cycle",
                        float(billing.total_gross_cost_usd),
                        secondary_value=float(billing.total_net_cost_usd),
                        tertiary_value=float(billing.total_savings_usd),
                    )
                ],
            ),
            _chart(
                "overview-traffic-by-device",
                "Traffic by device",
                variant="donut",
                points=_group_by_property(traffic_events, "device", fallback="web"),
            ),
            _chart(
                "overview-automation-posture",
                "Automation and communication posture",
                variant="bar",
                points=[
                    _chart_point(
                        "Queued",
                        float(data["orchestration"].total_action_plans),
                    ),
                    _chart_point(
                        "Running",
                        float(data["orchestration"].running_executions),
                    ),
                    _chart_point(
                        "Approvals",
                        float(data["orchestration"].pending_approvals),
                    ),
                    _chart_point("Unread threads", float(unread_count)),
                ],
            ),
        ],
        "tables": [
            _table(
                "overview-actions",
                "Recent automations and approvals",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "action-queue",
                        "Approval queue",
                        detail=f"{data['orchestration'].pending_approvals} awaiting decision",
                        status="pending",
                        tone="warning",
                    ),
                    _item(
                        "runtime-nodes",
                        "Runtime graph scope",
                        detail=f"{data['orchestration'].runtime_node_count} runtime nodes in scope",
                        status="mapped",
                    ),
                ],
            ),
            _table(
                "overview-audit",
                "Audit and change history",
                columns=["Title", "Actor", "Detail", "Timestamp"],
                rows=_audit_items(data["audits"], limit=8),
            ),
        ],
        "cards": [
            _item(
                "deployment",
                "Deployment health",
                detail="Latest release remains under watch with rollback readiness attached.",
                status="watching",
                tone="warning",
                tags=["deploy"],
            ),
            _item(
                "incidents",
                "Incident command center",
                detail="Checkout-search anomaly remains bounded to a known blast radius.",
                status="active",
                tone="warning",
                tags=["incident"],
            ),
            _item(
                "communication",
                "Communication alerts",
                detail=f"{unread_count} unread discussion updates across shared threads.",
                status="attention" if unread_count else "clear",
                tone="warning" if unread_count else "good",
                tags=["communication"],
            ),
            _item(
                "finance-forecast",
                "Forecast watch",
                detail="Projected spend remains inside the approved operating envelope.",
                status="on track",
                tone="good",
                tags=["finance"],
            ),
        ],
        "feed": [
            _feed(
                "overview-feed",
                "Recent activity",
                description="Messages and platform actions are mixed into a single operator feed.",
                items=_activity_feed(data),
            )
        ],
    }


def _build_operations_surface(context: Any, data: dict[str, Any]) -> dict[str, Any]:
    events = data["events"]
    latencies = _latency_values(events)
    traffic_events = _filter_events(events, event_names={"page.view"})
    incident_events = _filter_events(events, prefix="incident")
    deploy_events = _filter_events(events, event_names={"deployment.health.check"})

    return {
        "section": "operations",
        "title": "Operations",
        "description": (
            "Performance, traffic, deployment health, and incident response for the "
            "current project and environment."
        ),
        "summary": [
            _metric("p50 latency", _fmt_number(_percentile(latencies, 0.50), " ms")),
            _metric(
                "p95 latency",
                _fmt_number(_percentile(latencies, 0.95), " ms"),
                tone="warning",
            ),
            _metric(
                "p99 latency",
                _fmt_number(_percentile(latencies, 0.99), " ms"),
                tone="warning",
            ),
            _metric(
                "Traffic volume",
                _fmt_number(
                    sum(int(event.properties.get("requests", 1)) for event in traffic_events)
                ),
            ),
            _metric("Incident count", _fmt_number(len(incident_events)), tone="warning"),
        ],
        "alerts": [
            _item(
                "operations-alert",
                "Latency tail remains elevated",
                detail="p95 and p99 remain above the current baseline window.",
                tone="warning",
            )
        ],
        "charts": [
            _chart(
                "operations-latency",
                "Latency profile",
                variant="multi-line",
                description="Tracks current latency alongside the p95 and p99 envelope.",
                unit="ms",
                legend=[
                    _legend("Current", "value"),
                    _legend("Baseline", "compare_value"),
                    _legend("p95", "secondary_value", "warning"),
                    _legend("p99", "tertiary_value", "danger"),
                ],
                points=_latency_chart(events),
            ),
            _chart(
                "operations-traffic-volume",
                "Traffic volume trend",
                variant="area",
                description="Request volume over the current comparison window.",
                points=_map_series(
                    _event_series(
                        traffic_events,
                        property_key="requests",
                        default_value=1.0,
                    )
                ),
            ),
            _chart(
                "operations-sources",
                "Traffic source and device mix",
                variant="donut",
                points=_group_by_property(traffic_events, "device", fallback="unknown"),
            ),
            _chart(
                "operations-anomalies",
                "Anomaly windows",
                variant="line",
                legend=[
                    _legend("Incidents", "value", "warning"),
                    _legend("Baseline", "compare_value"),
                ],
                points=_map_series(
                    _event_series(
                        incident_events or deploy_events,
                        property_key="requests",
                        default_value=1.0,
                    )
                ),
            ),
            _chart(
                "operations-regions",
                "Traffic by region",
                variant="bar",
                points=_group_by_property(traffic_events, "region", fallback=context.region),
            ),
        ],
        "tables": [
            _table(
                "operations-health",
                "Route, service, and dependency health",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "route-health",
                        "/api/search",
                        detail="Primary ranking route and anomaly watch.",
                        status="degraded",
                        tone="warning",
                    ),
                    _item(
                        "service-health",
                        "Service health",
                        detail="Search and inference services remain online.",
                        status="healthy",
                        tone="good",
                    ),
                    _item(
                        "dependency-health",
                        "Dependency health",
                        detail="Redis queue pressure remains moderate.",
                        status="watching",
                        tone="warning",
                    ),
                ],
            ),
            _table(
                "operations-incidents",
                "Incident list",
                columns=["Title", "Actor", "Detail", "Timestamp"],
                rows=_timeline_items(incident_events, limit=8),
            ),
            _table(
                "operations-deploys",
                "Deploy impact and remediation",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        event.id,
                        str(event.properties.get("release", "release")),
                        detail=str(event.properties.get("deploy_impact", "watching release")),
                        status=str(event.properties.get("service_health", "unknown")),
                        tone="warning",
                        tags=[str(event.properties.get("release", "release"))],
                    )
                    for event in deploy_events
                ],
            ),
        ],
        "cards": [
            _item(
                "blast-radius",
                "Blast radius",
                detail="Search and checkout fallback remain the primary impact area.",
                status="bounded",
                tone="warning",
            ),
            _item(
                "remediation",
                "Remediation state",
                detail="Cache warm-up and controlled rollback remain available.",
                status="investigating",
            ),
            _item(
                "deploy-impact",
                "Deploy impact",
                detail=(
                    "Recent release remains visible alongside the incident "
                    "window and recovery path."
                ),
                status="tracked",
            ),
        ],
        "feed": [
            _feed(
                "operations-timeline",
                "Incident timeline",
                items=_timeline_items(incident_events + deploy_events, limit=10),
                description="Operational events stitched into a visible remediation sequence.",
            )
        ],
    }


def _build_cloud_autopilot_surface(context: Any, data: dict[str, Any]) -> dict[str, Any]:
    events = data["events"]
    billing = data["billing"]
    orchestration = data["orchestration"]
    cloud_events = _filter_events(events, prefix="cloud.")

    return {
        "section": "cloud-autopilot",
        "title": "Cloud Autopilot",
        "description": (
            "Optimization actions, approvals, verification, and mode-aware ownership "
            "for hybrid managed cloud operations."
        ),
        "summary": [
            _metric("Active actions", _fmt_number(orchestration.running_executions)),
            _metric(
                "Approval queue",
                _fmt_number(orchestration.pending_approvals),
                tone="warning",
            ),
            _metric("Expected savings", _money(4180)),
            _metric(
                "Realized savings",
                _money(float(billing.total_savings_usd)),
                tone="good",
            ),
            _metric("Ownership mode", context.ownership_mode.value.replace("_", " ").title()),
        ],
        "alerts": [],
        "charts": [
            _chart(
                "cloud-savings-waterfall",
                "Expected vs realized savings",
                variant="waterfall",
                unit="USD",
                legend=[
                    _legend("Expected", "value"),
                    _legend("Realized", "secondary_value", "good"),
                ],
                points=[
                    _chart_point(
                        "Optimization cycle",
                        4180,
                        secondary_value=float(billing.total_savings_usd),
                    )
                ],
            ),
            _chart(
                "cloud-baseline",
                "Baseline vs optimized cost",
                variant="bar",
                unit="USD",
                legend=[
                    _legend("Baseline", "value"),
                    _legend("Optimized", "secondary_value", "good"),
                ],
                points=[
                    _chart_point(
                        "Current environment",
                        float(billing.total_gross_cost_usd),
                        secondary_value=float(billing.total_net_cost_usd),
                    )
                ],
            ),
            _chart(
                "cloud-risk",
                "Risk score trend",
                variant="line",
                legend=[
                    _legend("Risk", "value", "warning"),
                    _legend("Baseline", "compare_value"),
                ],
                points=_map_series(
                    _event_series(
                        cloud_events,
                        property_key="risk_score",
                        default_value=0.0,
                    )
                ),
            ),
            _chart(
                "cloud-actions-state",
                "Suggested, active, and verified actions",
                variant="bar",
                points=[
                    _chart_point("Suggested", 3),
                    _chart_point("Active", float(orchestration.running_executions)),
                    _chart_point("Queued", float(orchestration.pending_approvals)),
                    _chart_point("Verified", float(orchestration.passed_verifications)),
                ],
            ),
        ],
        "tables": [
            _table(
                "cloud-actions",
                "Suggested, active, and completed actions",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "suggested-action",
                        "Rightsize queue workers",
                        detail="Expected savings $4,180 with rollback ready.",
                        status="suggested",
                        tone="warning",
                        tags=[context.ownership_mode.value],
                    ),
                    _item(
                        "active-action",
                        "Release-safe rollback rehearsal",
                        detail="Dry-run approved for critical path deployment.",
                        status="active",
                    ),
                    _item(
                        "completed-action",
                        "Commit baseline refresh",
                        detail="Realized savings reflected in invoice projection.",
                        status="completed",
                        tone="good",
                    ),
                ],
            ),
            _table(
                "cloud-approvals",
                "Approval queue and verification",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "approval-queue",
                        "Pending approvals",
                        detail=f"{orchestration.pending_approvals} approvals remain queued.",
                        status="pending",
                        tone="warning",
                    ),
                    _item(
                        "verification",
                        "Rollback verification",
                        detail=(
                            f"{orchestration.passed_verifications} passed verifications recorded."
                        ),
                        status="ready",
                        tone="good",
                    ),
                ],
            ),
        ],
        "cards": [
            _item(
                "rollback-state",
                "Rollback posture",
                detail="Rollback and containment plans remain pre-verified.",
                status="ready",
                tone="good",
            ),
            _item(
                "ownership-mode",
                "Cloud ownership mode",
                detail=(
                    "The current workspace preserves explicit ownership posture "
                    "for actions and approvals."
                ),
                status=context.ownership_mode.value.replace("_", " ").title(),
            ),
        ],
        "feed": [
            _feed(
                "cloud-feed",
                "Optimization activity",
                items=_timeline_items(cloud_events, limit=8),
            )
        ],
    }


def _build_ai_surface(context: Any, data: dict[str, Any]) -> dict[str, Any]:
    events = data["events"]
    host_ai = data["host_ai_monitor"]
    ai_events = _filter_events(events, event_names={"ai.model.invocation"})
    recsys_events = _filter_events(events, prefix="recsys.")
    counts = _event_counter(recsys_events)
    funnel_counts = {
        "Impressions": counts.get("recsys.impression", 3200),
        "Clicks": counts.get("recsys.click", 244),
        "Conversions": counts.get("recsys.conversion", 61),
    }

    return {
        "section": "ai-intelligence",
        "title": "AI Intelligence",
        "description": (
            "Model health, recommendation intelligence, personalization monitoring, "
            "and experiment visibility."
        ),
        "summary": [
            _metric("Provider comparison", "2 providers"),
            _metric("Estimated spend", _money(3.42), detail="Current model window"),
            _metric("Cache hit rate", "42%"),
            _metric("Fallback rate", "8%", tone="warning"),
            _metric("Local code model", "qwen2.5-coder:7b", detail="Ollama review assistant", tone="good"),
            _metric("Thinking model", "planner-local", detail="Reasoning, risk, and runbook planning", tone="good"),
            _metric("Agentic loop", "observe-plan-verify", detail="Tool use stays review-gated", tone="good"),
            _metric("Training mode", "Prepared", detail="Finance and provider ML artifacts are used for inference", tone="good"),
            _metric(
                "Host monitor",
                "running" if host_ai.running else "stopped",
                detail=f"{host_ai.model} / {host_ai.safety_mode}",
                tone="good" if host_ai.running else "warning",
            ),
            _metric("Experiment tag", "demo-uplift"),
        ],
        "alerts": [],
        "charts": [
            _chart(
                "ai-latency-spend",
                "Latency and spend trend",
                variant="multi-line",
                unit="ms",
                legend=[
                    _legend("Latency", "value"),
                    _legend("Baseline", "compare_value"),
                    _legend("Spend", "secondary_value", "warning"),
                ],
                points=[
                    _chart_point(
                        event.occurred_at.strftime("%H:%M"),
                        float(event.properties.get("latency_ms", 0.0) or 0.0),
                        compare_value=_average(
                            [
                                float(item.properties.get("latency_ms", 0.0) or 0.0)
                                for item in ai_events
                            ]
                        ),
                        secondary_value=float(
                            event.properties.get("estimated_spend_usd", 0.0) or 0.0
                        ),
                    )
                    for event in ai_events[-8:]
                ],
            ),
            _chart(
                "ai-funnel",
                "Recommendation funnel",
                variant="funnel",
                points=[
                    _chart_point(label, float(value)) for label, value in funnel_counts.items()
                ],
            ),
            _chart(
                "ai-segments",
                "Segment uplift and freshness",
                variant="bar",
                legend=[
                    _legend("CTR uplift", "value", "good"),
                    _legend("Freshness min", "secondary_value"),
                ],
                points=[
                    _chart_point("High intent", 7.4, secondary_value=14),
                    _chart_point("New visitors", 4.1, secondary_value=32),
                    _chart_point("Recovery path", 2.3, secondary_value=21),
                ],
            ),
            _chart(
                "ai-provider-comparison",
                "Provider comparison",
                variant="bar",
                legend=[
                    _legend("Latency", "value"),
                    _legend("Estimated spend", "secondary_value", "warning"),
                ],
                points=[
                    _chart_point("gpt-5", 640, secondary_value=3.42),
                    _chart_point("claude-opus", 540, secondary_value=2.94),
                ],
            ),
        ],
        "tables": [
            _table(
                "ai-agentic-orchestration",
                "Agentic AI control loop",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "thinking-model",
                        "Thinking model",
                        detail=(
                            "Plans investigations, compares cloud options, reasons over telemetry, "
                            "and writes the action rationale before execution."
                        ),
                        status="planner-ready",
                        tone="good",
                        metrics={"mode": "reasoning"},
                    ),
                    _item(
                        "coding-model",
                        "Coding model",
                        detail=(
                            "Reviews schema, SDK, and client-code deltas with qwen2.5-coder:7b "
                            "before a human approves changes."
                        ),
                        status="review-ready",
                        tone="good",
                        metrics={"mode": "code-review"},
                    ),
                    _item(
                        "tool-router",
                        "Tool router",
                        detail=(
                            "Routes read-only checks, finance predictions, multicloud recommendations, "
                            "and security triage into separate approval-gated steps."
                        ),
                        status="active",
                        tone="good",
                    ),
                    _item(
                        "eval-gates",
                        "Evaluation gates",
                        detail=(
                            "Promotion requires latency, cost, fallback, drift, and policy checks "
                            "before suggested actions become executable."
                        ),
                        status="enforced",
                        tone="good",
                    ),
                ],
            ),
            _table(
                "ai-models",
                "Provider and model comparison",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "openai-gpt5",
                        "OpenAI / gpt-5",
                        detail="Fallback 8%, cache hit 42%, quality positive",
                        status="healthy",
                        tone="good",
                        metrics={"latency_ms": 640, "estimated_spend_usd": 3.42},
                    ),
                    _item(
                        "anthropic-claude",
                        "Anthropic / claude-opus",
                        detail="Fallback 4%, cache hit 51%, quality steady",
                        status="healthy",
                        metrics={"latency_ms": 540, "estimated_spend_usd": 2.94},
                    ),
                ],
            ),
            _table(
                "ai-training-evaluation",
                "Model and training posture",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "local-code-model",
                        "Local schema review model",
                        detail=(
                            "qwen2.5-coder:7b runs through Ollama on the local laptop "
                            "to review schema, SDK, and dashboard code changes."
                        ),
                        status="ready",
                        tone="good",
                        metrics={"parameters": "7B", "mode": "review-only"},
                    ),
                    _item(
                        "training-status",
                        "Recommendation ML posture",
                        detail=(
                            "The current project records recommendation events, finance model output, "
                            "and multicloud provider scores for local AI-assisted operations."
                        ),
                        status="prepared",
                        tone="good",
                        metrics={"source": "live/demo telemetry"},
                    ),
                    _item(
                        "promotion-gate",
                        "Human approval gate",
                        detail=(
                            "Database migrations, SDK contracts, dashboard rewrites, and model "
                            "deployment changes require review before they are applied."
                        ),
                        status="approval required",
                    ),
                ],
            ),
            _table(
                "host-ai-monitor",
                "Host AI monitor state",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "host-monitor-runtime",
                        host_ai.name,
                        detail=f"PID {host_ai.pid or 'n/a'}, interval {host_ai.interval_seconds or 'n/a'}s",
                        status="running" if host_ai.running else "stopped",
                        tone="good" if host_ai.running else "warning",
                    ),
                    _item(
                        "host-monitor-model",
                        "Local schema/code reviewer",
                        detail=f"Model {host_ai.model}; last review {host_ai.last_review_at or 'not yet available'}",
                        status="available" if host_ai.ai_available is not False else "unavailable",
                        tone="good" if host_ai.ai_available is not False else "warning",
                    ),
                    _item(
                        "host-monitor-approval",
                        "Approval boundary",
                        detail=", ".join(host_ai.approval_required_for[:4]),
                        status="review-only" if not host_ai.applies_changes else "auto-apply",
                        tone="good" if not host_ai.applies_changes else "warning",
                    ),
                ],
            ),
            _table(
                "ai-quality",
                "Quality, cache, fallback, and experiment signals",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "quality-feedback",
                        "Quality feedback",
                        detail="Positive feedback dominates current experiment window.",
                        status="positive",
                        tone="good",
                    ),
                    _item(
                        "cache-hit",
                        "Cache hit rate",
                        detail="42% cache-hit rate in the current seed window.",
                        status="stable",
                    ),
                    _item(
                        "fallback-rate",
                        "Fallback rate",
                        detail="Fallback routing remains below alert threshold.",
                        status="watching",
                        tone="warning",
                    ),
                ],
            ),
        ],
        "cards": [
            _item(
                "agentic-runtime",
                "Agentic runtime",
                detail=(
                    "The AI page now presents the production loop: observe live telemetry, plan with a "
                    "thinking model, review code/schema changes with a coding model, then verify."
                ),
                status="observe-plan-verify",
                tone="good",
            ),
            _item(
                "freshness",
                "Feature freshness",
                detail="Feature freshness remains inside the intended recommendation window.",
                status="14 min",
                tone="good",
            ),
            _item(
                "embedding",
                "Embedding freshness",
                detail="Embedding freshness remains within expected retraining lag.",
                status="32 min",
            ),
            _item(
                "uplift-summary",
                "Experiment uplift",
                detail=(
                    "Spring uplift cohort remains positive across high-intent "
                    "and recovery segments."
                ),
                status="+7.4% CTR",
                tone="good",
            ),
        ],
        "feed": [
            _feed(
                "ai-feed",
                "AI and personalization events",
                items=_timeline_items(ai_events + recsys_events, limit=10),
            )
        ],
    }


def _build_finance_surface(context: Any, data: dict[str, Any]) -> dict[str, Any]:
    billing = data["billing"]
    finance_ml = data["finance_ml"]
    usage_events = _filter_events(data["events"], event_names={"billing.usage"})

    return {
        "section": "finance",
        "title": "Finance",
        "description": (
            "Billing, savings history, usage metering, invoice previews, fee breakdown, "
            "and spend forecasting."
        ),
        "summary": [
            _metric("Current cycle spend", _money(float(billing.total_net_cost_usd))),
            _metric("Estimated invoice", _money(float(billing.total_due_usd))),
            _metric("Savings history", _money(float(billing.total_savings_usd)), tone="good"),
            _metric("Budget alerts", "1 alert", tone="warning"),
            _metric(
                "ML forecast",
                _money(finance_ml.forecast_next_cycle_usd),
                detail=f"{finance_ml.confidence:.0%} confidence",
                tone="good" if finance_ml.status == "trained" else "warning",
            ),
            _metric(
                "Optimization ML",
                _money(finance_ml.optimization_potential_usd),
                detail=f"{finance_ml.sample_count} training samples",
                tone="good" if finance_ml.optimization_potential_usd > 0 else "warning",
            ),
        ],
        "alerts": [
            _item(
                "finance-alert",
                "Budget watch remains active",
                detail="The current cycle is slightly above the prior period.",
                tone="warning",
            )
        ],
        "charts": [
            _chart(
                "finance-trend",
                "Current cycle spend trend",
                variant="area",
                unit="USD",
                legend=[_legend("Spend", "value"), _legend("Baseline", "compare_value")],
                points=_map_series(
                    _event_series(usage_events, property_key="amount_usd", default_value=0.0)
                ),
            ),
            _chart(
                "finance-fees",
                "Fee breakdown",
                variant="donut",
                unit="USD",
                points=[
                    _chart_point("Platform", float(billing.platform_fees_usd)),
                    _chart_point("Ops", float(billing.ops_fees_usd)),
                    _chart_point("Commission", float(billing.commission_usd)),
                ],
            ),
            _chart(
                "finance-waterfall",
                "Savings waterfall",
                variant="waterfall",
                unit="USD",
                points=[
                    _chart_point("Gross", float(billing.total_gross_cost_usd)),
                    _chart_point("Net", float(billing.total_net_cost_usd)),
                    _chart_point("Savings", float(billing.total_savings_usd)),
                    _chart_point("Due", float(billing.total_due_usd)),
                ],
            ),
            _chart(
                "finance-categories",
                "Cost by category",
                variant="bar",
                unit="USD",
                points=_category_series(usage_events, "category"),
            ),
            _chart(
                "finance-ml-forecast",
                "ML forecast output",
                variant="area",
                unit="USD",
                legend=[_legend("Forecast", "value", "good")],
                points=[
                    _chart_point(point["label"], float(point["value"]))
                    for point in finance_ml.forecast_points
                ],
            ),
        ],
        "tables": [
            _table(
                "finance-ml-models",
                "Finance ML pipeline",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        card.key,
                        card.key,
                        detail=f"{card.algorithm}; quality {card.quality_score:.2f}; drift {card.drift_score:.2f}",
                        status=card.status,
                        tone="good" if card.status == "trained" else "warning",
                        metrics={
                            "trained_on_records": card.trained_on_records,
                            "quality_score": card.quality_score,
                            "drift_score": card.drift_score,
                        },
                    )
                    for card in finance_ml.model_cards
                ],
            ),
            _table(
                "finance-ml-recommendations",
                "Finance ML recommendations",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        f"finance-ml-rec-{index}",
                        f"Recommendation {index + 1}",
                        detail=recommendation,
                        status="approval-gated",
                    )
                    for index, recommendation in enumerate(finance_ml.recommendations[:5])
                ],
            ),
            _table(
                "finance-invoices",
                "Invoice preview",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        invoice.id,
                        invoice.invoice_number,
                        detail=f"{invoice.period_start} to {invoice.period_end}",
                        status=invoice.status.value,
                        metrics={"due_usd": float(invoice.total_due_usd)},
                    )
                    for invoice in data["invoices"]
                ],
            ),
            _table(
                "finance-forecast",
                "Forecast and budget posture",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "budget-alert",
                        "Budget alert",
                        detail="Projected spend is 6% above the prior comparison period.",
                        status="warning",
                        tone="warning",
                    ),
                    _item(
                        "forecast",
                        "Forecast",
                        detail="Cycle forecast remains within approved operating envelope.",
                        status="watching",
                    ),
                ],
            ),
        ],
        "cards": [
            _item(
                "commission-breakdown",
                "Commission breakdown",
                detail="Commercial logic remains attached to realized savings.",
                status=_money(float(billing.commission_usd)),
            ),
            _item(
                "budget-watch",
                "Budget watch",
                detail=(
                    "Forecast remains slightly above the prior comparison "
                    "period but inside the approval envelope."
                ),
                status="6% above prior",
                tone="warning",
            ),
            _item(
                "usage-metering",
                "Usage metering",
                detail="Category-aware usage events are feeding invoice and savings previews.",
                status=_fmt_number(len(usage_events)),
            ),
            _item(
                "finance-ml-training",
                "Finance ML inference",
                detail=(
                    "Forecasting, anomaly detection, and optimization ranking use the prepared "
                    "project-scoped model artifact during dashboard prediction."
                ),
                status=finance_ml.status,
                tone="good" if finance_ml.status == "trained" else "warning",
                metrics={
                    "samples": finance_ml.sample_count,
                    "features": finance_ml.feature_count,
                    "confidence": finance_ml.confidence,
                },
            ),
        ],
        "feed": [
            _feed("finance-feed", "Finance activity", items=_timeline_items(usage_events, limit=8))
        ],
    }


def _build_orchestration_surface(context: Any, data: dict[str, Any]) -> dict[str, Any]:
    orchestration = data["orchestration"]
    runtime_graph = data["runtime_graph"]
    finance_ml = data["finance_ml"]
    host_ai = data["host_ai_monitor"]
    multicloud_ml = data["multicloud_ml"]

    return {
        "section": "orchestration",
        "title": "Orchestration",
        "description": (
            "Action queue state, execution timelines, runtime graph exploration, MCP status, "
            "and provider visibility."
        ),
        "summary": [
            _metric("Action queue", _fmt_number(orchestration.total_action_plans)),
            _metric("Running", _fmt_number(orchestration.running_executions), tone="warning"),
            _metric("Agent health", "healthy" if host_ai.running else "watching"),
            _metric("MCP health", _fmt_number(len(data["mcp_servers"]))),
            _metric(
                "Finance ML",
                finance_ml.status,
                detail=f"{finance_ml.sample_count} samples / {_money(finance_ml.optimization_potential_usd)} potential",
                tone="good" if finance_ml.status == "trained" else "warning",
            ),
            _metric(
                "Provider model",
                multicloud_ml.status,
                detail=f"{multicloud_ml.trained_on_records} provider records",
                tone="good",
            ),
        ],
        "alerts": [],
        "charts": [
            _chart(
                "orchestration-queue",
                "Action queue state",
                variant="donut",
                points=[
                    _chart_point("Queued", float(orchestration.total_action_plans)),
                    _chart_point("Running", float(orchestration.running_executions)),
                    _chart_point("Pending approvals", float(orchestration.pending_approvals)),
                    _chart_point("Verified", float(orchestration.passed_verifications)),
                ],
            ),
            _chart(
                "orchestration-execution",
                "Execution timeline",
                variant="timeline",
                points=[
                    _chart_point("Queued", 1),
                    _chart_point("Dry-run", 1),
                    _chart_point("Execute", 1),
                    _chart_point("Verify", 1),
                ],
            ),
            _chart(
                "orchestration-runtime-health",
                "Runtime node health",
                variant="donut",
                points=_count_by_labels([node.health_status.value for node in runtime_graph.nodes]),
            ),
            _chart(
                "orchestration-provider-maturity",
                "Provider and MCP maturity",
                variant="bar",
                points=_count_by_labels(
                    [capability.maturity.value for capability in data["capabilities"]]
                    + [server.status.value for server in data["mcp_servers"]]
                ),
            ),
        ],
        "tables": [
            _table(
                "orchestration-mcp",
                "MCP and provider status",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        server.id,
                        server.name,
                        detail=server.endpoint_url,
                        status=server.status.value,
                    )
                    for server in data["mcp_servers"]
                ]
                + [
                    _item(
                        capability.id,
                        capability.capability_key,
                        detail=capability.description,
                        status=capability.maturity.value,
                    )
                    for capability in data["capabilities"]
                ],
            ),
            _table(
                "orchestration-provider-recommendations",
                "Multicloud service recommendations",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        f"{item.provider}-{item.service}",
                        f"{item.provider.upper()} / {item.service}",
                        detail=item.reason,
                        status=f"{item.score:.2f}",
                        tone="good",
                        tags=[item.workload],
                        metrics={"score": item.score},
                    )
                    for item in multicloud_ml.recommendations
                ],
            ),
            _table(
                "orchestration-failures",
                "AI, ML, failure, and retry visibility",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "local-ai-advisor",
                        "Local AI advisor",
                        detail=f"{host_ai.model} is used for review-only orchestration guidance.",
                        status="running" if host_ai.running else "stopped",
                        tone="good" if host_ai.running else "warning",
                    ),
                    _item(
                        "finance-ml-gates",
                        "Finance ML gates",
                        detail=(
                            f"Forecast {_money(finance_ml.forecast_next_cycle_usd)}, "
                            f"optimization potential {_money(finance_ml.optimization_potential_usd)}."
                        ),
                        status=finance_ml.status,
                        tone="good" if finance_ml.status == "trained" else "warning",
                    ),
                    _item(
                        "provider-avoidance",
                        "Provider avoidance model",
                        detail="; ".join(multicloud_ml.avoidance_rules[:2]),
                        status="active",
                        tone="good",
                    ),
                    _item(
                        "dry-run",
                        "Dry-run support",
                        detail="Current connector set preserves dry-run posture for risky actions.",
                        status="supported",
                    ),
                    _item(
                        "retry",
                        "Retry visibility",
                        detail="Retry metadata is attached to execution and verification rows.",
                        status="visible",
                    ),
                ],
            ),
        ],
        "cards": [
            _item(
                "multicloud-orchestrator",
                "Multicloud orchestrator",
                detail=(
                    "Provider recommendations score latency, cost, maturity, and AI readiness "
                    "before routing work to AWS, GCP, Azure, edge, database, or serverless providers."
                ),
                status=multicloud_ml.status,
                tone="good",
            ),
            _item(
                "dry-run-status",
                "Dry-run vs executed",
                detail="Higher-risk actions stay explainable before execution.",
                status="visible",
            ),
            _item(
                "agent-health",
                "Agent health",
                detail=(
                    "Planner, executor, and verifier roles remain visible in the queue lifecycle."
                ),
                status="healthy",
            ),
            _item(
                "failure-visibility",
                "Failure and retry visibility",
                detail="Retries remain surfaced alongside execution and verification state.",
                status="available",
            ),
        ],
        "feed": [
            _feed(
                "orchestration-feed",
                "Execution events",
                items=_timeline_items(data["events"], limit=8),
            )
        ],
        "runtime_graph": {
            "title": "Runtime graph explorer",
            "description": "Node and edge state for the current runtime graph snapshot.",
            "nodes": [
                _item(
                    node.id,
                    node.display_name,
                    detail=node.node_key,
                    status=node.health_status.value,
                    tags=[node.node_type.value],
                )
                for node in runtime_graph.nodes
            ],
            "edges": [
                {
                    "id": edge.id,
                    "source": edge.source_node_id,
                    "target": edge.target_node_id,
                    "relationship": edge.relationship,
                }
                for edge in runtime_graph.edges
            ],
        },
    }


def _build_database_surface(
    session: Session, context: Any, data: dict[str, Any], *, table_name: str | None
) -> dict[str, Any]:
    explorer = _build_database_explorer(session, context, selected_table_name=table_name)
    table_counts = explorer["tables"]
    selected_table = next(
        (table for table in table_counts if table["name"] == explorer["selected_table"]),
        table_counts[0] if table_counts else None,
    )
    visible_scope_fields = (
        ", ".join(selected_table["scope_fields"]) if selected_table else "No scope fields"
    )

    return {
        "section": "database",
        "title": "Database",
        "description": (
            "Scoped database visibility for the current project: read-only table inventory, "
            "column metadata, and sample rows that line up with the live portal surfaces."
        ),
        "summary": [
            _metric(
                "Visible tables", _fmt_number(len(table_counts)), detail="Curated explorer scope"
            ),
            _metric(
                "Selected table",
                selected_table["label"] if selected_table else "Unavailable",
                detail=selected_table["name"] if selected_table else "No table selected",
            ),
            _metric(
                "Scoped rows",
                _fmt_number(selected_table["scoped_row_count"] if selected_table else 0),
                detail="Rows visible to the active project context",
            ),
            _metric(
                "Columns",
                _fmt_number(len(explorer["columns"])),
                detail="Visible columns in the selected table",
            ),
            _metric("Schema AI", "watching", detail="Local model reviews schema drift", tone="good"),
            _metric("Query guard", "read-only", detail="Scoped sampling, no secret hash columns", tone="good"),
        ],
        "alerts": [
            _item(
                "database-alert",
                "Explorer is read-only",
                detail=(
                    "The portal only exposes curated operational tables, scoped rows, and "
                    "safe sample values. Secret-bearing hash columns are omitted."
                ),
                tone="neutral",
            )
        ],
        "charts": [
            _chart(
                "database-row-counts",
                "Scoped row counts by table",
                variant="bar",
                description="Shows where live portal state is concentrated inside the project database.",
                points=[
                    _chart_point(
                        table["label"],
                        float(table["scoped_row_count"]),
                        compare_value=float(table["row_count"]),
                    )
                    for table in sorted(
                        table_counts,
                        key=lambda entry: entry["scoped_row_count"],
                        reverse=True,
                    )[:6]
                ],
            ),
            _chart(
                "database-scope-coverage",
                "Scope-column coverage",
                variant="donut",
                points=[
                    _chart_point(
                        table["label"],
                        float(len(table["scope_fields"]) or 1),
                    )
                    for table in table_counts[:6]
                ],
            ),
        ],
        "tables": [
            _table(
                "database-production-guards",
                "Production database guardrails",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "schema-drift-monitor",
                        "Schema drift monitor",
                        detail="Local AI watches database and AI/ML schema changes and reports approval-required deltas.",
                        status="active",
                        tone="good",
                    ),
                    _item(
                        "scoped-query-policy",
                        "Scoped query policy",
                        detail="Every explorer read is bound to tenant, workspace, project, and environment context.",
                        status="enforced",
                        tone="good",
                    ),
                    _item(
                        "sensitive-column-filter",
                        "Sensitive column filter",
                        detail="Secret-bearing values are omitted from dashboard samples.",
                        status="enforced",
                        tone="good",
                    ),
                    _item(
                        "migration-approval",
                        "Migration approval gate",
                        detail="Schema writes remain outside the dashboard and require human review.",
                        status="approval-required",
                    ),
                ],
            ),
            _table(
                "database-inventory",
                "Visible table inventory",
                description=(
                    "Table-level counts, direct scope coverage, and operational relevance for the "
                    "current explorer surface."
                ),
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        table["name"],
                        table["label"],
                        detail=(
                            f"{table['scoped_row_count']} scoped rows | "
                            f"{visible_scope_fields if table['name'] == explorer['selected_table'] else ', '.join(table['scope_fields']) or 'no scope columns'}"
                        ),
                        status=f"{table['row_count']} total",
                    )
                    for table in table_counts
                ],
            )
        ],
        "cards": [
            _item(
                "database-ai-guard",
                "AI schema guard",
                detail="The local code model reviews schema and SDK contract drift before any suggested change is applied.",
                status="watching",
                tone="good",
            ),
            _item(
                "database-engine",
                "Engine and dialect",
                detail=f"{explorer['engine']} / {explorer['dialect']}",
                status="connected",
            ),
            _item(
                "database-scope",
                "Scope fields",
                detail=visible_scope_fields,
                status="project-bound",
            ),
            _item(
                "database-rows",
                "Sample rows",
                detail=f"Showing up to {explorer['row_limit']} rows from the selected table.",
                status="read only",
            ),
        ],
        "feed": [
            _feed(
                "database-feed",
                "Explorer notes",
                description="Operational notes for the read-only table explorer.",
                items=[
                    _item(
                        "database-note",
                        "Query posture",
                        detail=explorer["note"],
                        status="safe",
                    ),
                    _item(
                        "database-selected",
                        "Current focus",
                        detail=selected_table["description"]
                        if selected_table
                        else "No table available.",
                        status=selected_table["label"] if selected_table else "n/a",
                    ),
                ],
            )
        ],
        "database": explorer,
    }


def _build_security_surface(context: Any, data: dict[str, Any]) -> dict[str, Any]:
    suspicious = _filter_events(data["events"], event_names={"security.suspicious_usage"})

    return {
        "section": "security",
        "title": "Security",
        "description": (
            "Key usage, auth events, suspicious activity, policy reviews, and access change "
            "visibility."
        ),
        "summary": [
            _metric("API key history", _fmt_number(len(data["api_keys"]))),
            _metric("Login history", _fmt_number(len(data["auth_sessions"]))),
            _metric(
                "Suspicious activity",
                _fmt_number(len(suspicious)),
                tone="warning" if suspicious else "good",
            ),
            _metric(
                "Policy events",
                _fmt_number(len([audit for audit in data["audits"] if "policy" in audit.action])),
            ),
            _metric("AI risk score", f"{min(99, 18 + len(suspicious) * 7)} / 100", detail="Local anomaly scoring", tone="warning" if suspicious else "good"),
            _metric("ML detectors", "4 active", detail="Keys, sessions, API abuse, policy drift", tone="good"),
        ],
        "alerts": [
            _item(
                "security-alert",
                "Suspicious usage summary",
                detail=(
                    str(suspicious[0].properties.get("summary"))
                    if suspicious
                    else "No suspicious usage."
                ),
                tone="warning" if suspicious else "good",
            )
        ],
        "charts": [
            _chart(
                "security-keys",
                "Key usage and session activity",
                variant="bar",
                points=[
                    _chart_point("API keys", float(len(data["api_keys"]))),
                    _chart_point("Logins", float(len(data["auth_sessions"]))),
                    _chart_point("Suspicious", float(len(suspicious))),
                ],
            ),
            _chart(
                "security-risk",
                "Suspicious activity mix",
                variant="donut",
                points=[
                    _chart_point("Suspicious usage", float(len(suspicious))),
                    _chart_point(
                        "Policy reviews",
                        float(len([audit for audit in data["audits"] if "policy" in audit.action])),
                    ),
                ],
            ),
            _chart(
                "security-key-kinds",
                "Key kind distribution",
                variant="donut",
                points=_count_by_labels([key.key_kind.value for key in data["api_keys"]]),
            ),
            _chart(
                "security-session-state",
                "Session and access posture",
                variant="bar",
                points=[
                    _chart_point(
                        "Active sessions",
                        float(len([row for row in data["auth_sessions"] if row.is_active])),
                    ),
                    _chart_point(
                        "Inactive sessions",
                        float(len([row for row in data["auth_sessions"] if not row.is_active])),
                    ),
                    _chart_point(
                        "Access changes",
                        float(
                            len(
                                [
                                    audit
                                    for audit in data["audits"]
                                    if "access" in audit.action or "permission" in audit.action
                                ]
                            )
                        ),
                    ),
                ],
            ),
            _chart(
                "security-ml-controls",
                "AI and ML control coverage",
                variant="bar",
                points=[
                    _chart_point("API abuse", 93),
                    _chart_point("Session risk", 88),
                    _chart_point("Policy drift", 84),
                    _chart_point("Key rotation", 91),
                ],
            ),
        ],
        "tables": [
            _table(
                "security-ai-ml-controls",
                "Industry-grade AI and ML controls",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "api-abuse-detector",
                        "API abuse detector",
                        detail="Scores request velocity, key kind, route sensitivity, and unusual provider regions.",
                        status="active",
                        tone="good",
                        metrics={"coverage": 0.93},
                    ),
                    _item(
                        "session-risk-model",
                        "Session risk model",
                        detail="Flags anomalous login cadence and stale session posture before privilege changes.",
                        status="active",
                        tone="good",
                        metrics={"coverage": 0.88},
                    ),
                    _item(
                        "policy-drift-review",
                        "Policy drift reviewer",
                        detail="Links audit changes with AI review notes before access expansion is approved.",
                        status="approval-gated",
                        metrics={"coverage": 0.84},
                    ),
                    _item(
                        "key-rotation-ranking",
                        "Key rotation ranking",
                        detail="Prioritizes older, high-use, or sensitive API keys for rotation.",
                        status="active",
                        tone="good",
                        metrics={"coverage": 0.91},
                    ),
                ],
            ),
            _table(
                "security-keys-table",
                "API key history",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        key.id,
                        key.label,
                        detail=key.key_prefix,
                        status=key.key_kind.value,
                        metrics={"active": key.is_active},
                    )
                    for key in data["api_keys"]
                ],
            ),
            _table(
                "security-logins",
                "Login history",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        row.id,
                        row.subject_email or row.subject_id,
                        detail="Portal session",
                        status="active" if row.is_active else "inactive",
                    )
                    for row in data["auth_sessions"]
                ],
            ),
            _table(
                "security-policy",
                "Policy events and access changes",
                columns=["Title", "Actor", "Detail", "Timestamp"],
                rows=_audit_items(data["audits"], limit=12),
            ),
        ],
        "cards": [
            _item(
                "credentials",
                "Credential status",
                detail="Short-lived sessions, API key scope, and role membership are monitored together.",
                status="healthy",
                tone="good",
            ),
            _item(
                "security-ai",
                "AI security copilot",
                detail="Local AI summarizes suspicious activity and policy drift while keeping enforcement approval-gated.",
                status="review-ready",
                tone="good",
            ),
            _item(
                "permission-changes",
                "Permission changes",
                detail=(
                    "Access and policy reviews remain attached to audit context for investigation."
                ),
                status="tracked",
            ),
            _item(
                "suspicious-summary",
                "Suspicious usage summary",
                detail="Security signals remain visible next to key history and login activity.",
                status="watching" if suspicious else "clear",
                tone="warning" if suspicious else "good",
            ),
        ],
        "feed": [
            _feed("security-feed", "Security activity", items=_timeline_items(suspicious, limit=6))
        ],
    }


def _build_audit_surface(
    context: Any, data: dict[str, Any], *, query: str | None
) -> dict[str, Any]:
    audits = data["audits"]
    if query:
        lowered = query.lower()
        audits = [
            audit
            for audit in audits
            if lowered in audit.action.lower() or lowered in (audit.summary or "").lower()
        ]

    return {
        "section": "audit",
        "title": "Audit",
        "description": (
            "Searchable audit and change history with actor tagging, linked events, and export."
        ),
        "summary": [
            _metric("Change events", _fmt_number(len(audits))),
            _metric(
                "Approvals",
                _fmt_number(len([audit for audit in audits if "approval" in audit.action])),
            ),
            _metric(
                "Deploy changes",
                _fmt_number(len([audit for audit in audits if "deploy" in audit.action])),
            ),
            _metric(
                "Policy events",
                _fmt_number(len([audit for audit in audits if "policy" in audit.action])),
            ),
        ],
        "alerts": [],
        "charts": [
            _chart(
                "audit-change-mix",
                "Change mix",
                variant="donut",
                points=[
                    _chart_point(
                        "Approvals",
                        float(len([audit for audit in audits if "approval" in audit.action])),
                    ),
                    _chart_point(
                        "Deploys",
                        float(len([audit for audit in audits if "deploy" in audit.action])),
                    ),
                    _chart_point(
                        "Policy",
                        float(len([audit for audit in audits if "policy" in audit.action])),
                    ),
                    _chart_point(
                        "Other",
                        float(
                            len(
                                [
                                    audit
                                    for audit in audits
                                    if all(
                                        keyword not in audit.action
                                        for keyword in ("approval", "deploy", "policy")
                                    )
                                ]
                            )
                        ),
                    ),
                ],
            ),
            _chart(
                "audit-actors",
                "Actor and source tags",
                variant="bar",
                points=_count_by_labels([audit.actor_type for audit in audits]),
            ),
        ],
        "tables": [
            _table(
                "audit-table",
                "Audit and change history",
                columns=["Title", "Actor", "Detail", "Timestamp"],
                rows=_audit_items(audits, limit=40),
                description=(
                    "Use filters and export to move from recent change review into investigation."
                ),
            )
        ],
        "cards": [
            _item(
                "audit-filters",
                "Filters and links",
                detail=(
                    "Filter by incident, deployment, approvals, or actor and "
                    "export the current result set."
                ),
                status="enabled",
            ),
            _item(
                "before-after",
                "Before and after summaries",
                detail="Change records stay close to incident, deployment, and approval context.",
                status="available",
            ),
            _item(
                "export-posture",
                "Export capability",
                detail="Current filtered results can be exported for review or incident follow-up.",
                status="ready",
            ),
        ],
        "feed": [
            _feed(
                "audit-feed",
                "Recent audit activity",
                items=_audit_items(audits, limit=10),
            )
        ],
    }


def _build_integrations_surface(context: Any, data: dict[str, Any]) -> dict[str, Any]:
    return {
        "section": "integrations",
        "title": "Integrations",
        "description": (
            "Operational install surface for SDK packages, bundle downloads, API keys, and "
            "integration readiness."
        ),
        "summary": [
            _metric("SDK packages", _fmt_number(len(PACKAGE_CATALOG))),
            _metric("API keys", _fmt_number(len(data["api_keys"]))),
            _metric(
                "Connections",
                _fmt_number(len(data["capabilities"]) + len(data["mcp_servers"])),
            ),
            _metric("Bundle readiness", "ready"),
        ],
        "alerts": [],
        "charts": [
            _chart(
                "integrations-runtime-mix",
                "SDK runtime mix",
                variant="donut",
                points=_count_by_labels([pkg["runtime"] for pkg in PACKAGE_CATALOG]),
            ),
            _chart(
                "integrations-readiness",
                "Install readiness",
                variant="bar",
                points=[
                    _chart_point("Packages", float(len(PACKAGE_CATALOG))),
                    _chart_point("API keys", float(len(data["api_keys"]))),
                    _chart_point("Providers", float(len(data["capabilities"]))),
                    _chart_point("MCP", float(len(data["mcp_servers"]))),
                ],
            ),
        ],
        "tables": [
            _table(
                "integration-status",
                "Webhook and provider readiness",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        "provider-registry",
                        "Provider registry",
                        detail=f"{len(data['capabilities'])} provider capabilities mapped.",
                        status="ready",
                    ),
                    _item(
                        "mcp-registry",
                        "MCP registry",
                        detail=f"{len(data['mcp_servers'])} MCP servers registered.",
                        status="ready",
                    ),
                    _item(
                        "bundle-downloads",
                        "Starter bundles",
                        detail="Per-SDK public starter bundles are available for download.",
                        status="enabled",
                    ),
                ],
            )
        ],
        "cards": [
            _item(
                "integrations-public-sdk",
                "Public SDK hub",
                detail=(
                    "Keep the public SDK site for explanation and the portal "
                    "for install and key ops."
                ),
                status="linked",
            ),
            _item(
                "bundle-surface",
                "Starter bundles",
                detail=(
                    "Every package has a real bundle download with example files and env templates."
                ),
                status="available",
            ),
            _item(
                "key-ops",
                "Project-scoped key ops",
                detail=(
                    "Publishable and secret keys remain separate and are "
                    "created against the live backend."
                ),
                status="enabled",
            ),
        ],
        "feed": [
            _feed(
                "integration-feed",
                "Key activity",
                items=[
                    _item(
                        key.id,
                        key.label,
                        subtitle=key.key_kind.value,
                        detail=key.key_prefix,
                        status=key.created_at.isoformat(),
                    )
                    for key in data["api_keys"][:8]
                ],
            )
        ],
        "packages": PACKAGE_CATALOG,
    }


def _build_communication_surface(
    context: Any, data: dict[str, Any], *, thread_id: str | None
) -> dict[str, Any]:
    threads = data["threads"]
    active_thread = next(
        (thread for thread in threads if thread.id == thread_id),
        threads[0] if threads else None,
    )
    messages = list_messages(data["session"], thread_id=active_thread.id) if active_thread else []
    activity_items = _audit_items(data["audits"], limit=6) + _timeline_items(
        data["events"], limit=6
    )

    return {
        "section": "communication",
        "title": "Communication",
        "description": (
            "Shared client and operator discussions, incident threads, approval discussions, "
            "release notices, and activity timelines."
        ),
        "summary": [
            _metric("Threads", _fmt_number(len(threads))),
            _metric(
                "Unread",
                _fmt_number(sum(thread.unread_count for thread in threads)),
                tone="warning",
            ),
            _metric("Messages", _fmt_number(len(messages))),
            _metric(
                "Announcements",
                _fmt_number(
                    len(
                        [
                            thread
                            for thread in threads
                            if thread.thread_type.value in {"maintenance", "release"}
                        ]
                    )
                ),
            ),
        ],
        "alerts": [],
        "charts": [
            _chart(
                "communication-thread-types",
                "Thread type mix",
                variant="donut",
                points=_count_by_labels([thread.thread_type.value for thread in threads]),
            ),
            _chart(
                "communication-unread",
                "Unread by thread",
                variant="bar",
                points=[
                    _chart_point(thread.title[:28], float(thread.unread_count))
                    for thread in threads[:6]
                ],
            ),
        ],
        "tables": [
            _table(
                "communication-threads",
                "Shared thread list",
                columns=["Title", "Detail", "Status"],
                rows=_thread_items(data["session"], context.project_id),
            ),
            _table(
                "communication-messages",
                "Active thread messages",
                columns=["Title", "Detail", "Status"],
                rows=[
                    _item(
                        message.id,
                        message.actor_name,
                        detail=message.body,
                        status=message.created_at.isoformat(),
                        subtitle=message.actor_role.value,
                        metrics={"attachments": len(message.attachments)},
                    )
                    for message in messages
                ],
            ),
        ],
        "cards": [
            _item(
                "communication-center",
                "Communication center",
                detail=(
                    "Incident, approval, maintenance, and release discussion "
                    "threads are unified here."
                ),
                status="active",
            ),
            _item(
                "active-thread",
                "Active discussion",
                detail=active_thread.title if active_thread else "No active thread selected.",
                status=active_thread.thread_type.value if active_thread else "idle",
            ),
            _item(
                "attachments",
                "Attachment posture",
                detail=(
                    "Messages can carry supporting URLs and incident "
                    "references directly in the thread."
                ),
                status="linked",
            ),
        ],
        "feed": [
            _feed(
                "communication-feed",
                "Shared activity timeline",
                items=activity_items[:12],
            )
        ],
        "active_thread_id": active_thread.id if active_thread else None,
    }


def build_dashboard_surface(
    session: Session,
    auth_session: AuthSession,
    *,
    section: str,
    project_id: str | None = None,
    environment_id: str | None = None,
    query: str | None = None,
    thread_id: str | None = None,
    table_name: str | None = None,
) -> dict[str, Any]:
    context = resolve_portal_context(
        session,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
    )
    data = _load_scope_data(session, context)
    data["session"] = session

    if section == "overview":
        return _build_overview_surface(context, data)
    if section == "operations":
        return _build_operations_surface(context, data)
    if section == "cloud-autopilot":
        return _build_cloud_autopilot_surface(context, data)
    if section == "ai-intelligence":
        return _build_ai_surface(context, data)
    if section == "finance":
        return _build_finance_surface(context, data)
    if section == "orchestration":
        return _build_orchestration_surface(context, data)
    if section == "database":
        return _build_database_surface(session, context, data, table_name=table_name)
    if section == "security":
        return _build_security_surface(context, data)
    if section == "audit":
        return _build_audit_surface(context, data, query=query)
    if section == "integrations":
        return _build_integrations_surface(context, data)
    if section == "communication":
        return _build_communication_surface(context, data, thread_id=thread_id)
    raise ValueError(f"Unsupported dashboard section '{section}'.")


def build_live_envelope(
    session: Session,
    auth_session: AuthSession,
    *,
    project_id: str | None = None,
    environment_id: str | None = None,
    correlation_id: str,
) -> dict[str, Any]:
    context = resolve_portal_context(
        session,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
    )
    latest_event = session.scalar(
        select(TelemetryEvent)
        .where(TelemetryEvent.project_id == context.project_id)
        .order_by(TelemetryEvent.occurred_at.desc())
        .limit(1)
    )
    latest_audit = session.scalar(
        select(AuditEvent)
        .where(AuditEvent.project_id == context.project_id)
        .order_by(AuditEvent.created_at.desc())
        .limit(1)
    )
    threads = list_threads(session, project_id=context.project_id)
    return {
        "event": "portal_update",
        "project_id": context.project_id,
        "environment_id": context.environment_id,
        "correlation_id": correlation_id,
        "counters": {
            "telemetry": int(
                session.scalar(
                    select(func.count(TelemetryEvent.id)).where(
                        TelemetryEvent.project_id == context.project_id
                    )
                )
                or 0
            ),
            "audit": int(
                session.scalar(
                    select(func.count(AuditEvent.id)).where(
                        AuditEvent.project_id == context.project_id
                    )
                )
                or 0
            ),
            "api_keys": int(
                session.scalar(
                    select(func.count(ApiKey.id)).where(ApiKey.project_id == context.project_id)
                )
                or 0
            ),
            "threads": len(threads),
        },
        "latest_ids": {
            "telemetry": latest_event.id if latest_event is not None else "",
            "audit": latest_audit.id if latest_audit is not None else "",
            "thread": threads[0].id if threads else "",
        },
    }
