from __future__ import annotations

import os
import random
import time
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any

import httpx

AEGISCLOUD_BASE_URL = os.getenv("AEGISCLOUD_BASE_URL", "http://host.docker.internal:8100")
TARGET_BASE_URL = os.getenv("TARGET_BASE_URL", "http://demo-target:9200")
LOAD_MODE = os.getenv("LOAD_MODE", "baseline").strip().lower()
PROJECT_SLUG = os.getenv("PROJECT_SLUG", "storefront-pulse")
ITERATIONS = int(os.getenv("ITERATIONS", "0"))
SLEEP_SECONDS = float(os.getenv("SLEEP_SECONDS", "1.0"))
REQUEST_RETRIES = int(os.getenv("REQUEST_RETRIES", "3"))
FAIL_FAST = os.getenv("FAIL_FAST", "false").strip().lower() in {"1", "true", "yes", "on"}
ENABLE_CONTROL_PLANE_ACTIVITY = (
    os.getenv("ENABLE_CONTROL_PLANE_ACTIVITY", "true").strip().lower()
    in {"1", "true", "yes", "on"}
)
FINANCE_INTERVAL = int(os.getenv("FINANCE_INTERVAL", "2"))
ORCHESTRATION_INTERVAL = int(os.getenv("ORCHESTRATION_INTERVAL", "3"))
COMMUNICATION_INTERVAL = int(os.getenv("COMMUNICATION_INTERVAL", "4"))
INVOICE_INTERVAL = int(os.getenv("INVOICE_INTERVAL", "6"))

CLIENT_EMAIL = os.getenv("PORTAL_EMAIL", "client@acme.demo")
CLIENT_PASSWORD = os.getenv("PORTAL_PASSWORD", "demo-client-123")


@dataclass(frozen=True, slots=True)
class ModeProfile:
    name: str
    request_range: tuple[int, int]
    latency_floor: tuple[int, int]
    ai_spend_range: tuple[float, float]
    risk_range: tuple[float, float]
    thread_type: str
    action_type: str
    action_risk_level: str
    approval_state: str
    execution_status: str | None
    verification_status: str | None
    communication_title: str
    suspicious: bool = False


@dataclass(slots=True)
class PortalScope:
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str
    ownership_mode: str
    provider: str
    region: str
    project_slug: str


@dataclass(slots=True)
class SyntheticState:
    session_token: str
    publishable_key: str
    secret_key: str
    scope: PortalScope
    baseline_model_id: str | None = None
    last_thread_id: str | None = None
    run_id: str = ""


MODE_PROFILES: dict[str, ModeProfile] = {
    "baseline": ModeProfile(
        name="baseline",
        request_range=(90, 180),
        latency_floor=(120, 240),
        ai_spend_range=(1.4, 3.4),
        risk_range=(0.12, 0.28),
        thread_type="release",
        action_type="cloud.scale.recommendation",
        action_risk_level="medium",
        approval_state="approved",
        execution_status="succeeded",
        verification_status="passed",
        communication_title="Synthetic release status update",
    ),
    "burst": ModeProfile(
        name="burst",
        request_range=(420, 1100),
        latency_floor=(260, 560),
        ai_spend_range=(4.8, 9.2),
        risk_range=(0.28, 0.48),
        thread_type="approval",
        action_type="traffic.guardrail.expansion",
        action_risk_level="high",
        approval_state="pending",
        execution_status=None,
        verification_status=None,
        communication_title="Synthetic burst traffic review",
    ),
    "anomaly": ModeProfile(
        name="anomaly",
        request_range=(180, 360),
        latency_floor=(880, 1750),
        ai_spend_range=(6.2, 11.8),
        risk_range=(0.62, 0.9),
        thread_type="incident",
        action_type="incident.mitigation.plan",
        action_risk_level="critical",
        approval_state="approved",
        execution_status="failed",
        verification_status="failed",
        communication_title="Synthetic incident coordination",
        suspicious=True,
    ),
    "ai-heavy": ModeProfile(
        name="ai-heavy",
        request_range=(160, 320),
        latency_floor=(320, 760),
        ai_spend_range=(7.5, 13.4),
        risk_range=(0.3, 0.52),
        thread_type="support",
        action_type="model.routing.adjustment",
        action_risk_level="high",
        approval_state="approved",
        execution_status="running",
        verification_status=None,
        communication_title="Synthetic AI routing review",
    ),
    "finance-heavy": ModeProfile(
        name="finance-heavy",
        request_range=(140, 260),
        latency_floor=(180, 340),
        ai_spend_range=(2.8, 6.8),
        risk_range=(0.2, 0.4),
        thread_type="maintenance",
        action_type="cost.allocation.rebalance",
        action_risk_level="medium",
        approval_state="approved",
        execution_status="succeeded",
        verification_status="passed",
        communication_title="Synthetic finance reconciliation",
    ),
}

PUBLIC_ROUTES = ["/", "/product", "/platform", "/sdk", "/pricing", "/security"]


def _profile() -> ModeProfile:
    try:
        return MODE_PROFILES[LOAD_MODE]
    except KeyError as error:
        raise SystemExit(
            f"Unsupported LOAD_MODE '{LOAD_MODE}'. Expected one of: {', '.join(sorted(MODE_PROFILES))}"
        ) from error


def _now() -> str:
    return datetime.now(UTC).isoformat()


def _request_with_retry(
    client: httpx.Client,
    method: str,
    url: str,
    *,
    acceptable_statuses: set[int] | None = None,
    **kwargs: Any,
) -> httpx.Response:
    last_error: Exception | None = None
    for attempt in range(1, REQUEST_RETRIES + 1):
        try:
            response = client.request(method, url, **kwargs)
            if acceptable_statuses is None:
                response.raise_for_status()
            elif response.status_code not in acceptable_statuses:
                raise httpx.HTTPStatusError(
                    f"Unexpected status code {response.status_code} for {url}",
                    request=response.request,
                    response=response,
                )
            return response
        except Exception as error:  # noqa: BLE001
            last_error = error
            if attempt >= REQUEST_RETRIES:
                break
            time.sleep(min(1.0, 0.2 * attempt))
    if last_error is None:
        raise RuntimeError(f"Request failed without an explicit exception for {url}.")
    raise last_error


def _safe_step(label: str, func):
    try:
        return func()
    except Exception as error:  # noqa: BLE001
        print(f"[synthetic-load] {label} failed: {error}", flush=True)
        if FAIL_FAST:
            raise
        return None


def _money_pair(profile: ModeProfile) -> tuple[float, float]:
    gross = round(random.uniform(*profile.ai_spend_range) * 1200, 2)
    savings_factor = 0.18 if profile.name == "baseline" else 0.1 if profile.name == "burst" else 0.06
    optimized = round(gross * (1 - savings_factor), 2)
    return gross, optimized


def _requests_for_profile(profile: ModeProfile) -> int:
    return random.randint(*profile.request_range)


def _risk_score(profile: ModeProfile) -> float:
    return round(random.uniform(*profile.risk_range), 2)


def _model_spend(profile: ModeProfile) -> float:
    return round(random.uniform(*profile.ai_spend_range), 2)


def _correlation(prefix: str, iteration: int) -> str:
    return f"{prefix}-{LOAD_MODE}-{iteration}-{int(time.time() * 1000)}"


def _login(client: httpx.Client) -> tuple[str, PortalScope]:
    response = _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/portal-auth/login",
        json={
            "email": CLIENT_EMAIL,
            "password": CLIENT_PASSWORD,
            "project_slug": PROJECT_SLUG,
        },
    )
    payload = response.json()
    context = payload["current_context"]
    return payload["session_token"], PortalScope(
        tenant_id=context["tenant_id"],
        workspace_id=context["workspace_id"],
        project_id=context["project_id"],
        environment_id=context["environment_id"],
        ownership_mode=context["ownership_mode"],
        provider=context["provider"],
        region=context["region"],
        project_slug=context["project_slug"],
    )


def _issue_key(
    client: httpx.Client,
    session_token: str,
    scope: PortalScope,
    *,
    key_kind: str,
    run_id: str,
) -> str:
    response = _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/auth/api-keys",
        headers={"X-Session-Token": session_token},
        json={
            "tenant_id": scope.tenant_id,
            "workspace_id": scope.workspace_id,
            "project_id": scope.project_id,
            "environment_id": scope.environment_id,
            "key_kind": key_kind,
            "label": f"Synthetic {LOAD_MODE} {key_kind} {run_id}",
            "scopes": ["ingest:web"] if key_kind == "publishable" else ["ingest:server", "metrics:write"],
        },
    )
    return response.json()["raw_key"]


def _post_batch(
    client: httpx.Client,
    *,
    key: str,
    path: str,
    scope: PortalScope,
    events: list[dict[str, object]],
) -> None:
    _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/telemetry/{path}",
        headers={"X-Aegis-Key": key},
        json={
            "tenant_id": scope.tenant_id,
            "workspace_id": scope.workspace_id,
            "project_id": scope.project_id,
            "environment_id": scope.environment_id,
            "events": events,
        },
    )


def _measure(
    client: httpx.Client,
    path: str,
    *,
    mode: str,
    params: dict[str, object] | None = None,
) -> dict[str, object]:
    started = time.perf_counter()
    response = _request_with_retry(
        client,
        "GET",
        f"{TARGET_BASE_URL}{path}",
        params=params,
        headers={"X-Demo-Mode": mode},
        acceptable_statuses={200, 503},
    )
    latency_ms = int((time.perf_counter() - started) * 1000)
    payload: dict[str, object]
    try:
        payload = response.json()
    except Exception:  # noqa: BLE001
        payload = {"body": response.text[:180]}
    return {
        "path": path,
        "status_code": response.status_code,
        "latency_ms": latency_ms,
        "payload": payload,
    }


def _sample_navigation(
    client: httpx.Client,
    profile: ModeProfile,
    iteration: int,
) -> list[dict[str, object]]:
    selected_routes = random.sample(PUBLIC_ROUTES, k=min(len(PUBLIC_ROUTES), 4))
    device = random.choice(["desktop", "mobile", "tablet"])
    source = random.choice(["organic", "campaign", "direct", "partner"])
    region = random.choice(["IN", "US", "DE", "SG"])

    results: list[dict[str, object]] = []
    for route in selected_routes:
        result = _measure(client, route, mode=profile.name)
        result["device"] = device
        result["source"] = source
        result["region"] = region
        result["requests"] = _requests_for_profile(profile)
        result["dwell_ms"] = random.randint(2800, 14000)
        result["iteration"] = iteration
        results.append(result)
    return results


def _sample_api_activity(client: httpx.Client, profile: ModeProfile) -> list[dict[str, object]]:
    return [
        _measure(
            client,
            "/api/search",
            mode=profile.name,
            params={"q": random.choice(["aegis", "cloud", "platform", "recommendations"])},
        ),
        _measure(
            client,
            "/api/recommendations",
            mode=profile.name,
            params={"segment": random.choice(["high-intent", "new-visitors", "loyalty"])},
        ),
        _measure(
            client,
            "/api/personalization",
            mode=profile.name,
            params={"segment": random.choice(["high-intent", "new-visitors", "loyalty"])},
        ),
        _measure(
            client,
            "/api/checkout",
            mode=profile.name,
            params={"cart_size": random.randint(1, 5)},
        ),
        _measure(client, "/api/deployments/current", mode=profile.name),
        _measure(client, "/health", mode=profile.name),
    ]


def _build_web_events(
    profile: ModeProfile,
    navigation: list[dict[str, object]],
    iteration: int,
) -> list[dict[str, object]]:
    return [
        {
            "event_name": "page.view",
            "occurred_at": _now(),
            "properties": {
                "route": result["path"],
                "requests": result["requests"],
                "device": result["device"],
                "region": result["region"],
                "source": result["source"],
                "latency_ms": result["latency_ms"],
                "status_code": result["status_code"],
                "dwell_ms": result["dwell_ms"],
                "page_group": "marketing" if result["path"] != "/sdk" else "sdk",
                "mode": profile.name,
            },
            "correlation_id": _correlation("page", iteration),
            "session_id": f"session-{profile.name}-{iteration}-{random.randint(1000, 9999)}",
        }
        for result in navigation
    ]


def _build_server_events(
    profile: ModeProfile,
    api_activity: list[dict[str, object]],
    iteration: int,
) -> list[dict[str, object]]:
    events: list[dict[str, object]] = []
    for activity in api_activity:
        route = str(activity["path"])
        latency_ms = max(int(activity["latency_ms"]), random.randint(*profile.latency_floor))
        payload = activity["payload"]
        events.append(
            {
                "event_name": "api.latency",
                "occurred_at": _now(),
                "properties": {
                    "route": route,
                    "latency_ms": latency_ms,
                    "p95_ms": latency_ms + random.randint(80, 160),
                    "p99_ms": latency_ms + random.randint(160, 300),
                    "status_code": int(activity["status_code"]),
                    "service_health": "degraded"
                    if int(activity["status_code"]) >= 500 or profile.name == "anomaly"
                    else "healthy",
                    "dependency_health": "degraded"
                    if route == "/api/checkout" and profile.name == "anomaly"
                    else "healthy",
                    "region": random.choice(["us-east-1", "eu-west-1", "ap-south-1"]),
                    "device": "api",
                    "cache_state": payload.get("cache_state"),
                },
                "correlation_id": _correlation("api", iteration),
            }
        )

    ai_latency = max(
        int(api_activity[1]["latency_ms"]) + random.randint(120, 320),
        random.randint(*profile.latency_floor),
    )
    events.append(
        {
            "event_name": "ai.model.invocation",
            "occurred_at": _now(),
            "properties": {
                "model_provider": "openai" if profile.name != "finance-heavy" else "anthropic",
                "model_name": "gpt-5" if profile.name != "finance-heavy" else "claude-opus",
                "latency_ms": ai_latency,
                "input_tokens": random.randint(420, 1400),
                "output_tokens": random.randint(140, 520),
                "total_tokens": random.randint(700, 1800),
                "estimated_spend_usd": _model_spend(profile),
                "cache_hit_rate": round(random.uniform(0.21, 0.64), 2),
                "fallback_rate": round(random.uniform(0.02, 0.22), 2),
                "quality_feedback": random.choice(["positive", "mixed", "positive"]),
                "prompt_version_tag": random.choice(["prompt-v12", "prompt-v13", "prompt-v14"]),
            },
            "correlation_id": _correlation("model", iteration),
        }
    )
    return events


def _build_custom_events(
    profile: ModeProfile,
    navigation: list[dict[str, object]],
    api_activity: list[dict[str, object]],
    iteration: int,
) -> list[dict[str, object]]:
    traffic_total = sum(int(entry["requests"]) for entry in navigation)
    gross_cost, optimized_cost = _money_pair(profile)
    custom_events: list[dict[str, object]] = [
        {
            "event_name": "recsys.impression",
            "occurred_at": _now(),
            "properties": {
                "ranking_version": "ranker-v18" if profile.name != "anomaly" else "ranker-v18-watch",
                "segment": random.choice(["high-intent", "new-visitors", "loyalty"]),
                "feature_freshness_minutes": random.randint(6, 28),
                "embedding_freshness_minutes": random.randint(12, 48),
                "experiment_tag": random.choice(["uplift-spring", "creative-v2", "holdout"]),
                "items": traffic_total,
            },
            "correlation_id": _correlation("recsys-impression", iteration),
        },
        {
            "event_name": "recsys.click",
            "occurred_at": _now(),
            "properties": {
                "ranking_version": "ranker-v18",
                "segment": "high-intent",
                "clicks": random.randint(90, 380),
                "uplift_summary": random.choice(["+4.2% CTR", "+6.9% CTR", "+8.1% CTR"]),
            },
            "correlation_id": _correlation("recsys-click", iteration),
        },
        {
            "event_name": "recsys.conversion",
            "occurred_at": _now(),
            "properties": {
                "conversions": random.randint(20, 96),
                "segment": "high-intent",
            },
            "correlation_id": _correlation("recsys-conversion", iteration),
        },
        {
            "event_name": "billing.usage",
            "occurred_at": _now(),
            "properties": {
                "category": random.choice(["compute", "ai", "delivery"]),
                "usage_quantity": random.randint(240, 1800),
                "amount_usd": round(gross_cost, 2),
            },
            "correlation_id": _correlation("billing", iteration),
        },
        {
            "event_name": "cloud.optimization.suggested",
            "occurred_at": _now(),
            "properties": {
                "risk_score": _risk_score(profile),
                "expected_savings_usd": round(gross_cost - optimized_cost, 2),
                "ownership_mode": random.choice(["mode_a", "mode_b"]),
                "rollback_status": "ready" if profile.name != "anomaly" else "watching",
            },
            "correlation_id": _correlation("cloud", iteration),
        },
    ]

    if profile.name in {"burst", "anomaly"}:
        custom_events.append(
            {
                "event_name": "communication.alert",
                "occurred_at": _now(),
                "properties": {
                    "title": profile.communication_title,
                    "channel": "communication",
                    "traffic_total": traffic_total,
                },
                "correlation_id": _correlation("communication", iteration),
            }
        )

    if profile.name == "anomaly":
        deploy_payload = api_activity[4]["payload"]
        custom_events.extend(
            [
                {
                    "event_name": "incident.opened",
                    "occurred_at": _now(),
                    "properties": {
                        "severity": "critical",
                        "title": "Synthetic anomaly: checkout-search degradation",
                        "blast_radius": "checkout-search",
                        "remediation_state": "investigating",
                    },
                    "correlation_id": _correlation("incident", iteration),
                },
                {
                    "event_name": "deployment.health.check",
                    "occurred_at": _now(),
                    "properties": {
                        "release": deploy_payload.get("release", "synthetic-release"),
                        "deploy_impact": deploy_payload.get("impact", "error budget pressure"),
                        "service_health": deploy_payload.get("status", "degraded"),
                    },
                    "correlation_id": _correlation("deployment", iteration),
                },
                {
                    "event_name": "security.suspicious_usage",
                    "occurred_at": _now(),
                    "properties": {
                        "summary": "Synthetic anomaly mode detected unusual key usage geography.",
                        "severity": "high",
                    },
                    "correlation_id": _correlation("security", iteration),
                },
            ]
        )
    return custom_events


def _ensure_baseline_model(client: httpx.Client, state: SyntheticState) -> None:
    if state.baseline_model_id is not None:
        return

    response = _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/billing/savings-baselines",
        headers={"X-Session-Token": state.session_token},
        json={
            "tenant_id": state.scope.tenant_id,
            "workspace_id": state.scope.workspace_id,
            "project_id": state.scope.project_id,
            "environment_id": state.scope.environment_id,
            "ownership_mode": state.scope.ownership_mode,
            "baseline_kind": "historical_average",
            "model_key": f"synthetic-{LOAD_MODE}-{state.run_id}",
            "reference_window_days": 30,
            "parameters": {"profile": LOAD_MODE},
            "notes": "Synthetic load baseline model",
        },
    )
    state.baseline_model_id = response.json()["baseline_model_id"]


def _create_finance_activity(
    client: httpx.Client,
    state: SyntheticState,
    profile: ModeProfile,
    iteration: int,
) -> None:
    gross_cost, optimized_cost = _money_pair(profile)
    _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/billing/cost-records",
        headers={"X-Session-Token": state.session_token},
        json={
            "tenant_id": state.scope.tenant_id,
            "workspace_id": state.scope.workspace_id,
            "project_id": state.scope.project_id,
            "environment_id": state.scope.environment_id,
            "ownership_mode": state.scope.ownership_mode,
            "cost_source": random.choice(["cloud_provider", "model_provider", "internal_ops"]),
            "provider": state.scope.provider,
            "category": random.choice(["compute", "ai", "delivery"]),
            "usage_quantity": round(random.uniform(240, 1800), 2),
            "usage_unit": "requests",
            "gross_cost_usd": gross_cost,
            "net_cost_usd": optimized_cost,
            "currency": "USD",
            "resource_ref": f"synthetic-{LOAD_MODE}-{iteration}",
            "description": f"Synthetic {LOAD_MODE} usage batch",
            "attributes": {"mode": LOAD_MODE, "iteration": iteration},
        },
    )

    _ensure_baseline_model(client, state)
    _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/billing/savings-records",
        headers={"X-Session-Token": state.session_token},
        json={
            "tenant_id": state.scope.tenant_id,
            "workspace_id": state.scope.workspace_id,
            "project_id": state.scope.project_id,
            "environment_id": state.scope.environment_id,
            "baseline_model_id": state.baseline_model_id,
            "ownership_mode": state.scope.ownership_mode,
            "category": random.choice(["rightsizing", "spot-usage", "cache-efficiency"]),
            "gross_cost_usd": gross_cost,
            "optimized_cost_usd": optimized_cost,
            "recorded_at": _now(),
            "attributes": {"mode": LOAD_MODE, "iteration": iteration},
        },
    )

    if iteration == 1 or iteration % max(INVOICE_INTERVAL, 1) == 0:
        invoice_number = f"SYN-{LOAD_MODE[:3].upper()}-{state.run_id}-{iteration}"
        period_end = date.today()
        period_start = period_end - timedelta(days=30)
        savings_credit = round(gross_cost - optimized_cost, 2)
        _request_with_retry(
            client,
            "POST",
            f"{AEGISCLOUD_BASE_URL}/api/v1/billing/invoices",
            headers={"X-Session-Token": state.session_token},
            json={
                "tenant_id": state.scope.tenant_id,
                "workspace_id": state.scope.workspace_id,
                "project_id": state.scope.project_id,
                "environment_id": state.scope.environment_id,
                "ownership_mode": state.scope.ownership_mode,
                "period_start": period_start.isoformat(),
                "period_end": period_end.isoformat(),
                "status": "issued",
                "currency": "USD",
                "invoice_number": invoice_number[:40],
                "notes": "Synthetic invoice generated by the Docker load harness.",
                "line_items": [
                    {
                        "line_item_type": "usage",
                        "description": "Synthetic platform usage",
                        "quantity": 1,
                        "unit": "window",
                        "unit_price_usd": gross_cost,
                        "amount_usd": gross_cost,
                        "attributes": {"mode": LOAD_MODE},
                    },
                    {
                        "line_item_type": "platform_fee",
                        "description": "Synthetic platform fee",
                        "quantity": 1,
                        "unit": "window",
                        "unit_price_usd": round(gross_cost * 0.08, 2),
                        "amount_usd": round(gross_cost * 0.08, 2),
                        "attributes": {"mode": LOAD_MODE},
                    },
                    {
                        "line_item_type": "savings_credit",
                        "description": "Synthetic savings credit",
                        "quantity": 1,
                        "unit": "window",
                        "unit_price_usd": abs(savings_credit),
                        "amount_usd": abs(savings_credit),
                        "attributes": {"mode": LOAD_MODE},
                    },
                ],
            },
        )


def _create_communication_activity(
    client: httpx.Client,
    state: SyntheticState,
    profile: ModeProfile,
    iteration: int,
) -> None:
    thread_response = _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/portal/communication/threads",
        headers={"X-Session-Token": state.session_token},
        json={
            "tenant_id": state.scope.tenant_id,
            "workspace_id": state.scope.workspace_id,
            "project_id": state.scope.project_id,
            "environment_id": state.scope.environment_id,
            "thread_type": profile.thread_type,
            "title": f"{profile.communication_title} #{iteration}",
            "summary": (
                "Synthetic thread created by the load harness to keep communication surfaces "
                "active and tied to the current traffic mode."
            ),
            "tags": ["synthetic", LOAD_MODE, state.scope.project_slug],
            "participants": ["Nadia Rao", "AegisCloud Operator"],
            "related_entity_type": "synthetic_load",
            "related_entity_id": f"{LOAD_MODE}-{iteration}",
        },
    )
    state.last_thread_id = thread_response.json()["id"]

    _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/portal/communication/threads/{state.last_thread_id}/messages",
        headers={"X-Session-Token": state.session_token},
        json={
            "actor_name": "AegisCloud Operator",
            "actor_role": "operator",
            "body": (
                f"Synthetic {LOAD_MODE} update for iteration {iteration}. "
                "This message is generated to keep the shared activity timeline moving."
            ),
            "attachments": [
                {
                    "name": "synthetic-load-runbook",
                    "url": "https://example.test/runbooks/synthetic-load",
                }
            ],
        },
    )


def _create_orchestration_activity(
    client: httpx.Client,
    state: SyntheticState,
    profile: ModeProfile,
    iteration: int,
) -> None:
    plan_response = _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/orchestration/action-plans",
        headers={"X-Session-Token": state.session_token},
        json={
            "tenant_id": state.scope.tenant_id,
            "workspace_id": state.scope.workspace_id,
            "project_id": state.scope.project_id,
            "environment_id": state.scope.environment_id,
            "action_type": profile.action_type,
            "target_ref": random.choice(["/api/search", "/api/checkout", "cache-layer", "inference-tier"]),
            "rationale": f"Synthetic {LOAD_MODE} signal triggered an operator plan.",
            "desired_outcome": "Stabilize traffic, cost, and reliability posture.",
            "risk_level": profile.action_risk_level,
            "approval_state": profile.approval_state,
            "provider_hint": state.scope.provider,
            "requested_by_subject": CLIENT_EMAIL,
            "plan_metadata": {"mode": LOAD_MODE, "iteration": iteration},
        },
    )
    action_plan_id = plan_response.json()["action_plan_id"]

    if profile.execution_status is None:
        return

    completed_at = _now() if profile.execution_status in {"succeeded", "failed", "cancelled"} else None
    execution_response = _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/orchestration/action-executions",
        headers={"X-Session-Token": state.session_token},
        json={
            "action_plan_id": action_plan_id,
            "status": profile.execution_status,
            "executor_kind": "synthetic-worker",
            "run_reference": f"synthetic-{LOAD_MODE}-{iteration}",
            "started_at": _now(),
            "completed_at": completed_at,
            "execution_metadata": {"mode": LOAD_MODE},
        },
    )
    action_execution_id = execution_response.json()["action_execution_id"]

    if profile.verification_status is None:
        return

    _request_with_retry(
        client,
        "POST",
        f"{AEGISCLOUD_BASE_URL}/api/v1/orchestration/action-verifications",
        headers={"X-Session-Token": state.session_token},
        json={
            "action_execution_id": action_execution_id,
            "verification_status": profile.verification_status,
            "verifier_type": "synthetic-verifier",
            "summary": f"Synthetic {LOAD_MODE} verification recorded.",
            "evidence": {"mode": LOAD_MODE, "iteration": iteration},
            "verified_at": _now(),
        },
    )


def _perform_control_plane_activity(
    client: httpx.Client,
    state: SyntheticState,
    profile: ModeProfile,
    iteration: int,
) -> None:
    if not ENABLE_CONTROL_PLANE_ACTIVITY:
        return

    if iteration == 1 or iteration % max(FINANCE_INTERVAL, 1) == 0:
        _safe_step(
            "finance-activity",
            lambda: _create_finance_activity(client, state, profile, iteration),
        )

    if iteration == 1 or iteration % max(ORCHESTRATION_INTERVAL, 1) == 0:
        _safe_step(
            "orchestration-activity",
            lambda: _create_orchestration_activity(client, state, profile, iteration),
        )

    if iteration == 1 or iteration % max(COMMUNICATION_INTERVAL, 1) == 0:
        _safe_step(
            "communication-activity",
            lambda: _create_communication_activity(client, state, profile, iteration),
        )


def _bootstrap_state(client: httpx.Client) -> SyntheticState:
    session_token, scope = _login(client)
    run_id = datetime.now(UTC).strftime("%m%d%H%M%S")
    publishable_key = _issue_key(
        client, session_token, scope, key_kind="publishable", run_id=run_id
    )
    secret_key = _issue_key(client, session_token, scope, key_kind="secret", run_id=run_id)
    return SyntheticState(
        session_token=session_token,
        publishable_key=publishable_key,
        secret_key=secret_key,
        scope=scope,
        run_id=run_id,
    )


def main() -> None:
    profile = _profile()
    iteration = 0

    with httpx.Client(timeout=25.0) as client:
        state = _safe_step("bootstrap", lambda: _bootstrap_state(client))
        if state is None:
            raise SystemExit("Synthetic load could not bootstrap portal auth or API keys.")

        while True:
            iteration += 1
            navigation = _safe_step(
                "page-navigation", lambda: _sample_navigation(client, profile, iteration)
            )
            api_activity = _safe_step(
                "api-activity", lambda: _sample_api_activity(client, profile)
            )
            if navigation is None or api_activity is None:
                if ITERATIONS and iteration >= ITERATIONS:
                    break
                time.sleep(SLEEP_SECONDS)
                continue

            web_events = _build_web_events(profile, navigation, iteration)
            server_events = _build_server_events(profile, api_activity, iteration)
            custom_events = _build_custom_events(profile, navigation, api_activity, iteration)

            _safe_step(
                "web-telemetry",
                lambda: _post_batch(
                    client,
                    key=state.publishable_key,
                    path="web",
                    scope=state.scope,
                    events=web_events,
                ),
            )
            _safe_step(
                "server-telemetry",
                lambda: _post_batch(
                    client,
                    key=state.secret_key,
                    path="server",
                    scope=state.scope,
                    events=server_events,
                ),
            )
            _safe_step(
                "custom-telemetry",
                lambda: _post_batch(
                    client,
                    key=state.secret_key,
                    path="custom",
                    scope=state.scope,
                    events=custom_events,
                ),
            )

            _perform_control_plane_activity(client, state, profile, iteration)

            print(
                "[synthetic-load] "
                f"mode={profile.name} iteration={iteration} "
                f"pages={len(web_events)} apis={len(server_events)} custom={len(custom_events)} "
                f"scope={state.scope.project_slug}",
                flush=True,
            )
            if ITERATIONS and iteration >= ITERATIONS:
                break
            time.sleep(SLEEP_SECONDS)


if __name__ == "__main__":
    main()
