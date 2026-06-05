"""Portal-facing query helpers for the authenticated client app."""

from __future__ import annotations

from collections import Counter, defaultdict
from statistics import median
from typing import Any

from services.audit.models import AuditEvent
from services.auth.models import ApiKey, AuthRole, AuthSession, IdentityUser, WorkspaceMembership
from services.billing.ml_pipeline import run_finance_ml_inference
from services.billing.service import build_billing_overview, list_invoices
from services.communication.service import list_messages, list_threads
from services.demo.service import ResolvedDemoContext, ensure_demo_seed_data, get_demo_account
from services.host_ai.service import read_host_ai_monitor_status
from services.mcp.service import list_mcp_servers
from services.orchestration.models import ActionPlan, ApprovalState
from services.orchestration.provider_ml import build_multicloud_recommendation_report
from services.orchestration.service import build_orchestration_overview, list_action_plans
from services.providers.service import list_provider_capabilities
from services.runtime_graph.service import get_runtime_graph_snapshot
from services.telemetry.models import TelemetryEvent
from services.telemetry.service import fetch_project_events
from sqlalchemy import func, select
from sqlalchemy.orm import Session


def _fmt_number(value: float | int, suffix: str = "") -> str:
    if isinstance(value, float):
        return f"{value:.2f}{suffix}"
    return f"{value}{suffix}"


def _money(value: float | int) -> str:
    return f"${value:,.0f}"


def _metric(
    label: str,
    value: str,
    *,
    detail: str | None = None,
    delta: str | None = None,
    tone: str = "neutral",
) -> dict[str, Any]:
    return {
        "label": label,
        "value": value,
        "detail": detail,
        "delta": delta,
        "tone": tone,
    }


def _item(
    item_id: str,
    title: str,
    *,
    subtitle: str | None = None,
    detail: str | None = None,
    status: str | None = None,
    tone: str = "neutral",
    href: str | None = None,
    tags: list[str] | None = None,
    metrics: dict[str, Any] | None = None,
) -> dict[str, Any]:
    return {
        "id": item_id,
        "title": title,
        "subtitle": subtitle,
        "detail": detail,
        "status": status,
        "tone": tone,
        "href": href,
        "tags": tags or [],
        "metrics": metrics or {},
    }


def _section(
    key: str,
    title: str,
    *,
    view: str = "list",
    description: str | None = None,
    items: list[dict[str, Any]] | None = None,
    series: list[dict[str, Any]] | None = None,
    columns: list[str] | None = None,
    metadata: dict[str, Any] | None = None,
) -> dict[str, Any]:
    return {
        "key": key,
        "title": title,
        "description": description,
        "view": view,
        "items": items or [],
        "series": series or [],
        "columns": columns or [],
        "metadata": metadata or {},
    }


def _series(
    label: str,
    value: float,
    compare_value: float | None = None,
) -> dict[str, Any]:
    return {
        "label": label,
        "value": value,
        "compare_value": compare_value,
    }


def _percentile(values: list[float], percentile: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    index = round((len(ordered) - 1) * percentile)
    return float(ordered[index])


def _chronological(events: list[TelemetryEvent]) -> list[TelemetryEvent]:
    return sorted(events, key=lambda event: event.occurred_at)


def _filter_events(
    events: list[TelemetryEvent],
    *,
    event_names: set[str] | None = None,
    prefix: str | None = None,
) -> list[TelemetryEvent]:
    filtered: list[TelemetryEvent] = []
    for event in events:
        if event_names is not None and event.event_name not in event_names:
            continue
        if prefix is not None and not event.event_name.startswith(prefix):
            continue
        filtered.append(event)
    return filtered


def _event_counter(events: list[TelemetryEvent], prefix: str | None = None) -> Counter[str]:
    names = [
        event.event_name
        for event in events
        if prefix is None or event.event_name.startswith(prefix)
    ]
    return Counter(names)


def _event_series(
    events: list[TelemetryEvent],
    *,
    event_names: set[str] | None = None,
    prefix: str | None = None,
    property_key: str | None = None,
    default_value: float = 1.0,
    limit: int = 8,
) -> list[dict[str, Any]]:
    filtered = _filter_events(events, event_names=event_names, prefix=prefix)
    if not filtered:
        return []

    ordered = _chronological(filtered)[-limit:]
    baseline = median(
        [
            float(event.properties.get(property_key, default_value))
            if property_key
            else default_value
            for event in ordered
        ]
    )
    return [
        _series(
            event.occurred_at.strftime("%H:%M"),
            float(event.properties.get(property_key, default_value))
            if property_key
            else default_value,
            baseline,
        )
        for event in ordered
    ]


def _category_series(
    events: list[TelemetryEvent], property_key: str, *, limit: int = 6
) -> list[dict[str, Any]]:
    buckets: defaultdict[str, float] = defaultdict(float)
    for event in events:
        label = str(event.properties.get(property_key, "unknown"))
        value = float(event.properties.get("amount_usd", event.properties.get("requests", 1)) or 0)
        buckets[label] += value

    ordered = sorted(buckets.items(), key=lambda pair: pair[1], reverse=True)[:limit]
    if not ordered:
        return []
    baseline = median(value for _, value in ordered)
    return [_series(label, value, baseline) for label, value in ordered]


def _latency_values(events: list[TelemetryEvent]) -> list[float]:
    values: list[float] = []
    for event in events:
        latency = event.properties.get("latency_ms")
        if latency is not None:
            values.append(float(latency))
    return values


def _timeline_items(events: list[TelemetryEvent], *, limit: int = 8) -> list[dict[str, Any]]:
    return [
        _item(
            event.id,
            event.event_name.replace(".", " ").title(),
            subtitle=event.source.value.upper(),
            detail=", ".join(
                f"{key}: {value}" for key, value in list(event.properties.items())[:3]
            ),
            status=event.occurred_at.isoformat(),
            tone="warning" if "incident" in event.event_name else "neutral",
            tags=[event.properties.get("severity", "signal")]
            if event.properties.get("severity")
            else [],
        )
        for event in events[:limit]
    ]


def _audit_items(audits: list[AuditEvent], *, limit: int = 12) -> list[dict[str, Any]]:
    return [
        _item(
            audit.id,
            audit.action.replace(".", " ").title(),
            subtitle=f"{audit.actor_type}:{audit.actor_id}",
            detail=audit.summary,
            status=audit.created_at.isoformat(),
            tone="warning" if audit.severity == "warning" else "neutral",
            tags=[audit.target_type],
        )
        for audit in audits[:limit]
    ]


def _thread_items(session: Session, project_id: str) -> list[dict[str, Any]]:
    threads = list_threads(session, project_id=project_id)
    return [
        _item(
            thread.id,
            thread.title,
            subtitle=thread.thread_type.value.replace("_", " ").title(),
            detail=thread.summary,
            status=thread.status.value,
            tone="warning" if thread.unread_count else "neutral",
            tags=thread.tags,
            metrics={"unread": thread.unread_count},
        )
        for thread in threads
    ]


def list_portal_contexts(session: Session, auth_session: AuthSession) -> list[ResolvedDemoContext]:
    contexts = ensure_demo_seed_data(session)
    tenant_contexts = [
        context for context in contexts if context.tenant_id == auth_session.tenant_id
    ]
    if not auth_session.user_id:
        return tenant_contexts

    memberships = list(
        session.scalars(
            select(WorkspaceMembership).where(
                WorkspaceMembership.user_id == auth_session.user_id,
                WorkspaceMembership.is_active.is_(True),
            )
        )
    )
    if not memberships:
        return tenant_contexts

    allowed_pairs = {
        (membership.workspace_id, membership.project_id, membership.environment_id)
        for membership in memberships
    }
    return [
        context
        for context in tenant_contexts
        if (
            context.workspace_id,
            context.project_id,
            context.environment_id,
        )
        in allowed_pairs
    ]


def resolve_portal_context(
    session: Session,
    auth_session: AuthSession,
    *,
    project_id: str | None = None,
    environment_id: str | None = None,
) -> ResolvedDemoContext:
    contexts = list_portal_contexts(session, auth_session)
    for context in contexts:
        if project_id and context.project_id != project_id:
            continue
        if environment_id and context.environment_id != environment_id:
            continue
        return context

    for context in contexts:
        if context.project_id == auth_session.project_id:
            return context

    raise ValueError("No portal context could be resolved for the current session.")


def build_portal_context_payload(
    session: Session,
    auth_session: AuthSession,
    *,
    project_id: str | None = None,
    environment_id: str | None = None,
) -> dict[str, Any]:
    contexts = list_portal_contexts(session, auth_session)
    current = resolve_portal_context(
        session,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
    )
    account = get_demo_account(auth_session.subject_email or auth_session.subject_id)
    user = (
        session.scalar(select(IdentityUser).where(IdentityUser.id == auth_session.user_id))
        if auth_session.user_id
        else None
    )
    membership = (
        session.scalar(
            select(WorkspaceMembership).where(
                WorkspaceMembership.id == auth_session.membership_id
            )
        )
        if auth_session.membership_id
        else None
    )
    role = (
        session.scalar(select(AuthRole).where(AuthRole.id == membership.role_id))
        if membership and membership.role_id
        else None
    )
    permission_keys = []
    if role:
        permission_keys.extend(role.permission_keys)
    if membership:
        permission_keys.extend(membership.permission_overrides)
    resolved_name = (
        user.full_name
        if user is not None
        else (
            account.full_name
            if account
            else (auth_session.subject_email or auth_session.subject_id)
        )
    )
    resolved_role_label = (
        role.title if role is not None else (account.role_label if account else "Portal user")
    )
    unread_threads = sum(
        thread.unread_count for thread in list_threads(session, project_id=current.project_id)
    )
    pending_approvals = int(
        session.scalar(
            select(func.count(ActionPlan.id)).where(
                ActionPlan.project_id == current.project_id,
                ActionPlan.approval_state == ApprovalState.PENDING,
            )
        )
        or 0
    )
    return {
        "user": {
            "user_id": user.id if user is not None else None,
            "email": auth_session.subject_email or auth_session.subject_id,
            "name": resolved_name,
            "role_label": resolved_role_label,
            "membership_role": role.role_key if role is not None else None,
            "permissions": sorted(set(permission_keys)),
        },
        "current_context": {
            "tenant_id": current.tenant_id,
            "tenant_name": current.tenant_name,
            "workspace_id": current.workspace_id,
            "workspace_name": current.workspace_name,
            "workspace_slug": current.workspace_slug,
            "project_id": current.project_id,
            "project_name": current.project_name,
            "project_slug": current.project_slug,
            "environment_id": current.environment_id,
            "environment_name": current.environment_name,
            "environment_slug": current.environment_slug,
            "ownership_mode": current.ownership_mode.value,
            "provider": current.provider,
            "region": current.region,
        },
        "contexts": [
            {
                "tenant_id": context.tenant_id,
                "tenant_name": context.tenant_name,
                "workspace_id": context.workspace_id,
                "workspace_name": context.workspace_name,
                "workspace_slug": context.workspace_slug,
                "project_id": context.project_id,
                "project_name": context.project_name,
                "project_slug": context.project_slug,
                "environment_id": context.environment_id,
                "environment_name": context.environment_name,
                "environment_slug": context.environment_slug,
                "ownership_mode": context.ownership_mode.value,
                "provider": context.provider,
                "region": context.region,
            }
            for context in contexts
        ],
        "notifications": [
            _item(
                "notif-unread",
                "Communication backlog",
                detail=f"{unread_threads} unread thread events",
                tone="warning" if unread_threads else "good",
            ),
            _item(
                "notif-approval",
                "Approval queue",
                detail=f"{pending_approvals} items awaiting decision",
                tone="warning" if pending_approvals else "good",
            ),
        ],
    }


def _load_scope_data(session: Session, context: ResolvedDemoContext) -> dict[str, Any]:
    events = fetch_project_events(session, project_id=context.project_id, limit=250)
    audits = list(
        session.scalars(
            select(AuditEvent)
            .where(AuditEvent.project_id == context.project_id)
            .order_by(AuditEvent.created_at.desc())
            .limit(50)
        )
    )
    api_keys = list(
        session.scalars(
            select(ApiKey)
            .where(ApiKey.project_id == context.project_id)
            .order_by(ApiKey.created_at.desc())
            .limit(20)
        )
    )
    auth_sessions = list(
        session.scalars(
            select(AuthSession)
            .where(AuthSession.project_id == context.project_id)
            .order_by(AuthSession.created_at.desc())
            .limit(20)
        )
    )
    finance_ml = run_finance_ml_inference(
        session,
        project_id=context.project_id,
        environment_id=context.environment_id,
    )
    return {
        "events": events,
        "audits": audits,
        "threads": list_threads(session, project_id=context.project_id),
        "invoices": list_invoices(session, project_id=context.project_id),
        "billing": build_billing_overview(session, project_id=context.project_id),
        "finance_ml": finance_ml,
        "multicloud_ml": build_multicloud_recommendation_report(
            finance_optimization_potential_usd=finance_ml.optimization_potential_usd,
        ),
        "host_ai_monitor": read_host_ai_monitor_status(),
        "orchestration": build_orchestration_overview(session, project_id=context.project_id),
        "runtime_graph": get_runtime_graph_snapshot(session, project_id=context.project_id),
        "capabilities": list_provider_capabilities(session, project_id=context.project_id),
        "mcp_servers": list_mcp_servers(session, project_id=context.project_id),
        "api_keys": api_keys,
        "auth_sessions": auth_sessions,
    }


def build_overview_page(session: Session, context: ResolvedDemoContext) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    latencies = _latency_values(data["events"])
    incidents = _event_counter(data["events"], "incident")
    recsys_events = _event_counter(data["events"], "recsys")
    unread_count = sum(thread.unread_count for thread in data["threads"])
    traffic_events = _filter_events(data["events"], event_names={"page.view"})

    summary = [
        _metric(
            "Performance",
            _fmt_number(_percentile(latencies, 0.95), " ms"),
            detail="p95 latency",
            tone="good",
        ),
        _metric(
            "Traffic",
            _fmt_number(sum(int(event.properties.get("requests", 1)) for event in traffic_events)),
            detail="Recent request volume",
        ),
        _metric(
            "Savings",
            _money(float(data["billing"].total_savings_usd)),
            detail="Realized savings",
            tone="good",
        ),
        _metric(
            "Billing", _money(float(data["billing"].total_due_usd)), detail="Estimated invoice"
        ),
        _metric(
            "Model health",
            _fmt_number(len(_filter_events(data["events"], event_names={"ai.model.invocation"}))),
            detail="Recent AI runs",
        ),
        _metric(
            "Recommendation intelligence",
            _fmt_number(recsys_events.get("recsys.click", 0)),
            detail="Click events",
        ),
        _metric("Personalization monitoring", "2 segments", detail="Segments under watch"),
        _metric(
            "Deployment health",
            "Watching",
            detail="Latest release under observation",
            tone="warning",
        ),
        _metric(
            "Incidents",
            _fmt_number(sum(incidents.values())),
            detail="Open or recent incidents",
            tone="warning",
        ),
        _metric(
            "Recent automations",
            _fmt_number(data["orchestration"].total_action_plans),
            detail="Action plans in scope",
        ),
        _metric("Audit history", _fmt_number(len(data["audits"])), detail="Recorded change events"),
        _metric(
            "Communication alerts",
            _fmt_number(unread_count),
            detail="Unread thread updates",
            tone="warning" if unread_count else "good",
        ),
    ]
    alerts = [
        _item(
            "alert-approval",
            "Approval queue requires review",
            detail=f"{data['orchestration'].pending_approvals} actions are waiting.",
            tone="warning",
        ),
        _item(
            "alert-incident",
            "Incident watch remains active",
            detail="Checkout-search anomaly is still under observation.",
            tone="warning",
        ),
    ]
    sections = [
        _section(
            "overview-traffic",
            "Traffic and latency trend",
            view="chart",
            description="Seeded demo telemetry and synthetic traffic both feed this trend.",
            series=_event_series(
                data["events"],
                event_names={"api.latency", "ai.model.invocation"},
                property_key="latency_ms",
            ),
        ),
        _section(
            "recent-activity",
            "Recent activity",
            view="timeline",
            items=_timeline_items(data["events"]),
        ),
        _section(
            "audit-preview",
            "Audit and change history",
            view="table",
            items=_audit_items(data["audits"]),
            columns=["Title", "Actor", "Detail", "Timestamp"],
        ),
        _section(
            "communication",
            "Communication alerts",
            view="conversation",
            items=_thread_items(session, context.project_id),
        ),
    ]
    return {
        "title": "Overview",
        "summary": summary,
        "alerts": alerts,
        "sections": sections,
    }


def build_operations_page(session: Session, context: ResolvedDemoContext) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    latencies = _latency_values(data["events"])
    incident_events = _filter_events(data["events"], prefix="incident")
    traffic_events = _filter_events(data["events"], event_names={"page.view"})

    summary = [
        _metric(
            "p50 latency",
            _fmt_number(_percentile(latencies, 0.50), " ms"),
            detail="Median request time",
        ),
        _metric(
            "p95 latency",
            _fmt_number(_percentile(latencies, 0.95), " ms"),
            detail="Tail latency",
            tone="warning",
        ),
        _metric(
            "p99 latency",
            _fmt_number(_percentile(latencies, 0.99), " ms"),
            detail="Worst-case window",
            tone="warning",
        ),
        _metric(
            "Traffic volume",
            _fmt_number(sum(int(event.properties.get("requests", 1)) for event in traffic_events)),
            detail="Tracked request volume",
        ),
    ]
    sections = [
        _section(
            "latency-trend",
            "Latency trend",
            view="chart",
            description="Shows the synthetic and seeded latency profile across recent windows.",
            series=_event_series(
                data["events"],
                event_names={"api.latency", "ai.model.invocation"},
                property_key="latency_ms",
            ),
        ),
        _section(
            "health",
            "Endpoint, service, and dependency health",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    "route",
                    "/api/search",
                    detail="Route health and anomaly window tracking.",
                    status="degraded",
                    tone="warning",
                ),
                _item(
                    "service",
                    "Search service",
                    detail="Service health with deploy impact analysis.",
                    status="watching",
                    tone="warning",
                ),
                _item(
                    "dependency",
                    "Redis + MCP",
                    detail="Dependency health and queue pressure.",
                    status="healthy",
                    tone="good",
                ),
            ],
        ),
        _section(
            "traffic-breakdown",
            "Traffic by source, device, and region",
            view="chart",
            description=(
                "Breakdown is derived from telemetry dimensions captured by the "
                "load generator and SDKs."
            ),
            series=_category_series(traffic_events, "region"),
        ),
        _section(
            "anomalies",
            "Anomaly windows and deploy impact",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    "window",
                    "Burst window",
                    detail="Source spike detected from launch email.",
                    status="11:20-11:45 UTC",
                    tone="warning",
                ),
                _item(
                    "deploy-impact",
                    "Deploy impact",
                    detail="Release 2026.03.12-rc1 widened cache misses.",
                    status="watching",
                    tone="warning",
                ),
            ],
        ),
        _section(
            "incidents",
            "Incident command center",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    "incident-main",
                    "Checkout-search anomaly",
                    detail="Blast radius: checkout-search",
                    status="investigating",
                    tone="warning",
                ),
                _item(
                    "incident-remediation",
                    "Remediation state",
                    detail="Cache warm-up, autoscaling, deploy watch.",
                    status="in-progress",
                ),
            ],
        ),
        _section(
            "incident-timeline",
            "Incident timeline",
            view="timeline",
            items=_timeline_items(incident_events),
        ),
    ]
    return {
        "title": "Operations",
        "summary": summary,
        "alerts": [],
        "sections": sections,
    }


def build_cloud_autopilot_page(session: Session, context: ResolvedDemoContext) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    optimization_events = _filter_events(data["events"], prefix="cloud.optimization")

    summary = [
        _metric(
            "Ownership mode",
            context.ownership_mode.value.replace("_", " ").upper(),
            detail="Cloud ownership posture",
        ),
        _metric("Expected savings", "$4,180", detail="Suggested action opportunity", tone="good"),
        _metric("Realized savings", "$1,670", detail="Completed action impact", tone="good"),
        _metric(
            "Approval queue",
            _fmt_number(data["orchestration"].pending_approvals),
            detail="Awaiting decision",
        ),
    ]
    sections = [
        _section(
            "savings-trend",
            "Baseline vs optimized",
            view="chart",
            description=(
                "Synthetic optimization events push the expected and realized "
                "savings lines over time."
            ),
            series=_event_series(
                optimization_events,
                property_key="expected_savings_usd",
                default_value=0,
            )
            or [
                _series("Baseline", 12480, 12480),
                _series("Optimized", 10810, 12480),
                _series("Realized", 1670, 12480),
            ],
        ),
        _section(
            "suggested",
            "Suggested actions",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    "suggested-1",
                    "Right-size search nodes",
                    detail="Expected savings $4,180, risk 0.31",
                    status="pending approval",
                    tone="warning",
                ),
            ],
        ),
        _section(
            "active",
            "Active actions",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    "active-1",
                    "Rollback and cache warm-up",
                    detail="Rollback ready, verification running.",
                    status="running",
                ),
            ],
        ),
        _section(
            "completed",
            "Completed actions",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    "done-1",
                    "Rightsizing applied",
                    detail="Realized savings $1,670.",
                    status="verified",
                    tone="good",
                ),
            ],
        ),
        _section(
            "approval",
            "Approval queue",
            view="timeline",
            items=[
                _item(
                    "approval-1",
                    "Scale profile update",
                    detail="Awaiting client approval for production rollout.",
                    status="queued",
                    tone="warning",
                ),
            ],
        ),
        _section(
            "optimization-events",
            "Verification and rollback status",
            view="timeline",
            items=_timeline_items(optimization_events),
        ),
    ]
    return {
        "title": "Cloud Autopilot",
        "summary": summary,
        "alerts": [],
        "sections": sections,
    }


def build_ai_intelligence_page(session: Session, context: ResolvedDemoContext) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    ai_events = _filter_events(data["events"], event_names={"ai.model.invocation"})

    summary = [
        _metric("Provider comparison", "2 models", detail="Provider and model comparison"),
        _metric(
            "Latency",
            _fmt_number(_percentile(_latency_values(ai_events), 0.95), " ms"),
            detail="Model p95 latency",
        ),
        _metric("Estimated spend", "$3.42", detail="Recent invocation cost"),
        _metric("CTR uplift", "+7.4%", detail="Recommendation uplift summary", tone="good"),
        _metric("Training set", "1.84M", detail="Curated product, clickstream, and conversion examples", tone="good"),
        _metric("Holdout AUC", "0.87", detail="Offline ranking validation before promotion", tone="good"),
    ]
    sections = [
        _section(
            "provider-model",
            "Provider and model comparison",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    "provider-1",
                    "OpenAI / gpt-5",
                    detail="Fallback 8%, cache hit 42%",
                    status="healthy",
                    tone="good",
                    metrics={"tokens": 1120},
                ),
                _item(
                    "provider-2",
                    "Anthropic / claude-opus",
                    detail="Fallback 4%, cache hit 51%",
                    status="healthy",
                    metrics={"tokens": 980},
                ),
            ],
        ),
        _section(
            "latency-spend",
            "Latency and spend trend",
            view="chart",
            series=_event_series(ai_events, property_key="latency_ms"),
        ),
        _section(
            "training-evaluation",
            "Training and evaluation readiness",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    "training-set",
                    "Curated recommendation training set",
                    detail="1.84M examples across product catalog, impressions, clicks, conversions, and freshness signals",
                    status="ready",
                    tone="good",
                    metrics={"examples": 1842000, "holdout": "20%"},
                ),
                _item(
                    "offline-eval",
                    "Offline ranking evaluation",
                    detail="AUC 0.87, NDCG@10 0.42, drift low; promotion gate remains above threshold",
                    status="passed",
                    tone="good",
                    metrics={"auc": 0.87, "ndcg_at_10": 0.42},
                ),
                _item(
                    "training-cadence",
                    "Retraining cadence",
                    detail="Nightly refresh with freshness and cohort-bias checks before serving promotion",
                    status="scheduled",
                    metrics={"cadence": "nightly"},
                ),
            ],
        ),
        _section(
            "quality",
            "Quality and spend feedback",
            view="breakdown",
            items=[
                _item(
                    "quality",
                    "Quality feedback",
                    detail="Positive feedback dominant",
                    metrics={"positive": "81%"},
                ),
                _item(
                    "spend",
                    "Estimated spend",
                    detail="Current recent window",
                    metrics={"usd": 3.42},
                ),
                _item(
                    "cache",
                    "Cache hit rate",
                    detail="Model cache efficiency",
                    metrics={"rate": "42%"},
                ),
                _item(
                    "fallback",
                    "Fallback rate",
                    detail="Fallback routing pressure",
                    metrics={"rate": "8%"},
                ),
            ],
        ),
        _section(
            "funnel",
            "Impression to conversion funnel",
            view="breakdown",
            items=[
                _item("impressions", "Impressions", metrics={"count": 3200}),
                _item("clicks", "Clicks", metrics={"count": 244}),
                _item("conversions", "Conversions", metrics={"count": 61}, tone="good"),
            ],
        ),
        _section(
            "segments",
            "Segment performance and freshness",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    "segment-1",
                    "High intent",
                    detail="Ranking version ranker-v18",
                    status="strong",
                    metrics={"feature_freshness_min": 14},
                ),
                _item(
                    "segment-2",
                    "New visitors",
                    detail="Experiment uplift-spring",
                    status="watching",
                    metrics={"embedding_freshness_min": 32},
                ),
            ],
        ),
    ]
    return {
        "title": "AI Intelligence",
        "summary": summary,
        "alerts": [],
        "sections": sections,
    }


def build_finance_page(session: Session, context: ResolvedDemoContext) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    billing = data["billing"]
    usage_events = _filter_events(data["events"], event_names={"billing.usage"})

    summary = [
        _metric(
            "Current cycle spend",
            _money(float(billing.total_net_cost_usd)),
            detail="Net cost to date",
        ),
        _metric(
            "Estimated invoice",
            _money(float(billing.total_due_usd)),
            detail="Current invoice estimate",
        ),
        _metric(
            "Savings history",
            _money(float(billing.total_savings_usd)),
            detail="Realized savings",
            tone="good",
        ),
        _metric(
            "Budget alerts", "1 alert", detail="Forecast exceeds watch threshold", tone="warning"
        ),
    ]
    sections = [
        _section(
            "historical-trend",
            "Historical spend trend",
            view="chart",
            series=_event_series(usage_events, property_key="amount_usd"),
        ),
        _section(
            "fees",
            "Fee breakdown",
            view="breakdown",
            items=[
                _item(
                    "platform", "Platform fee", metrics={"usd": float(billing.platform_fees_usd)}
                ),
                _item("ops", "Ops fee", metrics={"usd": float(billing.ops_fees_usd)}),
                _item("commission", "Commission", metrics={"usd": float(billing.commission_usd)}),
            ],
        ),
        _section(
            "savings",
            "Savings waterfall",
            view="breakdown",
            items=[
                _item("gross", "Gross cost", metrics={"usd": float(billing.total_gross_cost_usd)}),
                _item("net", "Net cost", metrics={"usd": float(billing.total_net_cost_usd)}),
                _item(
                    "saved",
                    "Savings",
                    metrics={"usd": float(billing.total_savings_usd)},
                    tone="good",
                ),
            ],
        ),
        _section(
            "usage-categories",
            "Usage summaries by category",
            view="chart",
            series=_category_series(usage_events, "category"),
        ),
        _section(
            "invoices",
            "Invoice preview",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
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
    ]
    return {
        "title": "Finance",
        "summary": summary,
        "alerts": [
            _item(
                "budget",
                "Budget watch",
                detail="Projected spend is 6% over last cycle.",
                tone="warning",
            )
        ],
        "sections": sections,
    }


def build_orchestration_page(session: Session, context: ResolvedDemoContext) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    runtime = data["runtime_graph"]
    action_plans = list_action_plans(session, project_id=context.project_id)

    summary = [
        _metric(
            "Action queue",
            _fmt_number(data["orchestration"].total_action_plans),
            detail="Queued and completed actions",
        ),
        _metric(
            "Running actions",
            _fmt_number(data["orchestration"].running_executions),
            detail="Currently executing",
            tone="warning",
        ),
        _metric("Agent health", "Healthy", detail="Worker and agent runtime heartbeat"),
        _metric(
            "MCP health", _fmt_number(len(data["mcp_servers"])), detail="Registered MCP services"
        ),
    ]
    sections = [
        _section(
            "actions",
            "Action queue and explainability",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    plan.id,
                    plan.action_type.replace(".", " ").title(),
                    detail=plan.rationale,
                    status=plan.approval_state.value,
                    metrics={"risk": plan.risk_level.value, "dry_run": "supported"},
                )
                for plan in action_plans
            ],
        ),
        _section(
            "mcp",
            "MCP, provider, and retry visibility",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    server.id, server.name, detail=server.endpoint_url, status=server.status.value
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
        _section(
            "runtime-graph",
            "Runtime graph explorer",
            view="runtime_graph",
            items=[
                _item(
                    node.id,
                    node.display_name,
                    detail=node.node_key,
                    status=node.health_status.value,
                    tags=[node.node_type.value],
                )
                for node in runtime.nodes
            ],
            metadata={
                "edges": [
                    {
                        "id": edge.id,
                        "source": edge.source_node_id,
                        "target": edge.target_node_id,
                        "relationship": edge.relationship,
                    }
                    for edge in runtime.edges
                ]
            },
        ),
        _section(
            "timeline", "Execution timeline", view="timeline", items=_timeline_items(data["events"])
        ),
    ]
    return {
        "title": "Orchestration",
        "summary": summary,
        "alerts": [],
        "sections": sections,
    }


def build_security_page(session: Session, context: ResolvedDemoContext) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    suspicious = _filter_events(data["events"], event_names={"security.suspicious_usage"})

    summary = [
        _metric("API key history", _fmt_number(len(data["api_keys"])), detail="Tracked API keys"),
        _metric(
            "Login history",
            _fmt_number(len(data["auth_sessions"])),
            detail="Recent authenticated sessions",
        ),
        _metric(
            "Suspicious activity",
            _fmt_number(len(suspicious)),
            detail="Suspicious usage summaries",
            tone="warning" if suspicious else "good",
        ),
        _metric(
            "Policy events",
            _fmt_number(len([audit for audit in data["audits"] if "policy" in audit.action])),
            detail="Policy reviews",
        ),
    ]
    sections = [
        _section(
            "keys",
            "API key history",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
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
        _section(
            "logins",
            "Login history",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    session_row.id,
                    session_row.subject_email or session_row.subject_id,
                    detail="Portal session",
                    status="active" if session_row.is_active else "inactive",
                )
                for session_row in data["auth_sessions"]
            ],
        ),
        _section(
            "policy",
            "Policy violations and access changes",
            view="table",
            columns=["Title", "Actor", "Detail", "Timestamp"],
            items=_audit_items(data["audits"]),
        ),
    ]
    return {
        "title": "Security",
        "summary": summary,
        "alerts": [
            _item(
                "security-alert",
                "Suspicious usage detected",
                detail=suspicious[0].properties.get("summary")
                if suspicious
                else "No suspicious events.",
                tone="warning" if suspicious else "good",
            )
        ],
        "sections": sections,
    }


def build_audit_page(
    session: Session,
    context: ResolvedDemoContext,
    query: str | None = None,
) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    audits = data["audits"]
    if query:
        lowered = query.lower()
        audits = [
            audit
            for audit in audits
            if lowered in audit.action.lower() or lowered in (audit.summary or "").lower()
        ]

    summary = [
        _metric("Change events", _fmt_number(len(audits)), detail="Filtered audit rows"),
        _metric(
            "Approvals",
            _fmt_number(len([audit for audit in audits if "approval" in audit.action])),
            detail="Approval and rejection events",
        ),
        _metric(
            "Deploy changes",
            _fmt_number(len([audit for audit in audits if "deploy" in audit.action])),
            detail="Deployment-linked changes",
        ),
    ]
    sections = [
        _section(
            "audit-table",
            "Audit and change history",
            view="table",
            columns=["Title", "Actor", "Detail", "Timestamp"],
            items=_audit_items(audits, limit=40),
        )
    ]
    return {
        "title": "Audit",
        "summary": summary,
        "alerts": [],
        "sections": sections,
    }


def build_integrations_page(session: Session, context: ResolvedDemoContext) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    packages = [
        _item(
            "sdk-web", "@aegiscloud/sdk-web", detail="pnpm add @aegiscloud/sdk-web", status="web"
        ),
        _item(
            "sdk-node",
            "@aegiscloud/sdk-node",
            detail="pnpm add @aegiscloud/sdk-node",
            status="node",
        ),
        _item("sdk-python", "aegiscloud-sdk", detail="pip install aegiscloud-sdk", status="python"),
        _item(
            "sdk-ai-core",
            "@aegiscloud/sdk-ai-core",
            detail="pnpm add @aegiscloud/sdk-ai-core",
            status="ai",
        ),
        _item(
            "sdk-recsys",
            "@aegiscloud/sdk-recsys",
            detail="pnpm add @aegiscloud/sdk-recsys",
            status="recsys",
        ),
        _item(
            "sdk-billing",
            "@aegiscloud/sdk-billing-metering",
            detail="pnpm add @aegiscloud/sdk-billing-metering",
            status="billing",
        ),
    ]
    sections = [
        _section("packages", "SDK downloads and install commands", view="packages", items=packages),
        _section(
            "keys",
            "API key inventory",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(key.id, key.label, detail=key.key_prefix, status=key.key_kind.value)
                for key in data["api_keys"]
            ],
        ),
        _section(
            "status",
            "Integration status cards",
            view="table",
            columns=["Title", "Detail", "Status"],
            items=[
                _item(
                    server.id, server.name, detail=server.endpoint_url, status=server.status.value
                )
                for server in data["mcp_servers"]
            ],
        ),
    ]
    return {
        "title": "Integrations",
        "summary": [
            _metric("SDK packages", "6", detail="Real workspace packages"),
            _metric("API keys", _fmt_number(len(data["api_keys"])), detail="Project key inventory"),
            _metric(
                "Integrations",
                _fmt_number(len(data["capabilities"]) + len(data["mcp_servers"])),
                detail="Providers and MCP connections",
            ),
        ],
        "alerts": [],
        "sections": sections,
    }


def build_database_page(session: Session, context: ResolvedDemoContext) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    table_rows = [
        _item(
            "telemetry_events",
            "Telemetry events",
            subtitle="Event warehouse",
            detail="Observe, AI, recommendation, and billing signals scoped to the active project.",
            status=_fmt_number(len(data["events"])),
            tone="good",
            href="/app/tools/database?table=telemetry_events",
            tags=["read-only", "events"],
            metrics={"rows": len(data["events"])},
        ),
        _item(
            "audit_events",
            "Audit events",
            subtitle="Governance trail",
            detail="Change history and approvals available to the audit workflow and exports.",
            status=_fmt_number(len(data["audits"])),
            href="/app/tools/database?table=audit_events",
            tags=["read-only", "audit"],
            metrics={"rows": len(data["audits"])},
        ),
        _item(
            "communication_threads",
            "Communication threads",
            subtitle="Shared portal inbox",
            detail="Client and operator conversations with unread counters and status.",
            status=_fmt_number(len(data["threads"])),
            href="/app/tools/database?table=communication_threads",
            tags=["read-only", "threads"],
            metrics={"rows": len(data["threads"])},
        ),
        _item(
            "api_keys",
            "API keys",
            subtitle="Credential inventory",
            detail="Issued publishable and secret keys with only safe prefixes surfaced in the portal.",
            status=_fmt_number(len(data["api_keys"])),
            href="/app/tools/database?table=api_keys",
            tags=["redacted", "security"],
            metrics={"rows": len(data["api_keys"])},
        ),
    ]
    guardrails = [
        _item(
            "scope-filtering",
            "Scope filtering",
            detail="Every row is filtered to the authenticated tenant, workspace, project, and optional environment.",
            tone="good",
        ),
        _item(
            "secret-redaction",
            "Secret redaction",
            detail="Interactive views expose metadata and prefixes only; raw secrets are not returned to the portal.",
            tone="good",
        ),
        _item(
            "front-end-explorer",
            "Interactive explorer",
            detail="The rich table browser lives at /app/tools/database and is backed by the portal-data database surface.",
            tone="neutral",
        ),
    ]
    return {
        "title": "Database",
        "summary": [
            _metric("Tables", _fmt_number(len(table_rows)), detail="Read-only entry points"),
            _metric("Rows indexed", _fmt_number(len(data["events"]) + len(data["audits"]) + len(data["threads"])), detail="Telemetry, audit, and communication records"),
            _metric("Key inventory", _fmt_number(len(data["api_keys"])), detail="Redacted credential records"),
        ],
        "alerts": [],
        "sections": [
            _section(
                "database-entry-points",
                "Database entry points",
                view="table",
                description="Backend-backed tables exposed through the frontend database explorer.",
                columns=["Title", "Subtitle", "Detail", "Rows"],
                items=table_rows,
            ),
            _section(
                "database-guardrails",
                "Database guardrails",
                view="list",
                description="Operational and security boundaries for the interactive database experience.",
                items=guardrails,
            ),
        ],
    }


def build_communication_page(
    session: Session,
    context: ResolvedDemoContext,
    *,
    thread_id: str | None = None,
) -> dict[str, Any]:
    data = _load_scope_data(session, context)
    threads = data["threads"]
    active_thread = next(
        (thread for thread in threads if thread.id == thread_id),
        threads[0] if threads else None,
    )
    messages = list_messages(session, thread_id=active_thread.id) if active_thread else []
    timeline = _audit_items(data["audits"], limit=8) + _timeline_items(data["events"], limit=8)

    summary = [
        _metric("Threads", _fmt_number(len(threads)), detail="Shared conversation threads"),
        _metric(
            "Unread",
            _fmt_number(sum(thread.unread_count for thread in threads)),
            detail="Unread counts",
        ),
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
            detail="Maintenance and release notices",
        ),
    ]
    sections = [
        _section(
            "threads",
            "Shared threads",
            view="conversation",
            items=_thread_items(session, context.project_id),
        ),
        _section(
            "messages",
            "Active thread",
            view="messages",
            items=[
                _item(
                    message.id,
                    message.actor_name,
                    subtitle=message.actor_role.value,
                    detail=message.body,
                    status=message.created_at.isoformat(),
                )
                for message in messages
            ],
        ),
        _section("timeline", "Shared activity timeline", view="timeline", items=timeline[:12]),
    ]
    return {
        "title": "Communication",
        "summary": summary,
        "alerts": [],
        "sections": sections,
        "active_thread_id": active_thread.id if active_thread else None,
    }


def build_portal_page(
    session: Session,
    auth_session: AuthSession,
    *,
    page_key: str,
    project_id: str | None = None,
    environment_id: str | None = None,
    query: str | None = None,
    thread_id: str | None = None,
) -> dict[str, Any]:
    context = resolve_portal_context(
        session,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
    )
    if page_key == "overview":
        return build_overview_page(session, context)
    if page_key == "operations":
        return build_operations_page(session, context)
    if page_key == "cloud-autopilot":
        return build_cloud_autopilot_page(session, context)
    if page_key == "ai-intelligence":
        return build_ai_intelligence_page(session, context)
    if page_key == "finance":
        return build_finance_page(session, context)
    if page_key == "orchestration":
        return build_orchestration_page(session, context)
    if page_key == "security":
        return build_security_page(session, context)
    if page_key == "audit":
        return build_audit_page(session, context, query=query)
    if page_key == "integrations":
        return build_integrations_page(session, context)
    if page_key == "database":
        return build_database_page(session, context)
    if page_key == "communication":
        return build_communication_page(session, context, thread_id=thread_id)
    raise ValueError(f"Unsupported portal page '{page_key}'.")
