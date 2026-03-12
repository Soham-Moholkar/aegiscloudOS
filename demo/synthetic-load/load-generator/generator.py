from __future__ import annotations

import os
import random
import time
from datetime import UTC, datetime

import httpx

AEGISCLOUD_BASE_URL = os.getenv("AEGISCLOUD_BASE_URL", "http://host.docker.internal:8100")
TARGET_BASE_URL = os.getenv("TARGET_BASE_URL", "http://demo-target:9200")
LOAD_MODE = os.getenv("LOAD_MODE", "baseline")
PROJECT_SLUG = os.getenv("PROJECT_SLUG", "storefront-pulse")
ITERATIONS = int(os.getenv("ITERATIONS", "0"))
SLEEP_SECONDS = float(os.getenv("SLEEP_SECONDS", "1.0"))

CLIENT_EMAIL = os.getenv("PORTAL_EMAIL", "client@acme.demo")
CLIENT_PASSWORD = os.getenv("PORTAL_PASSWORD", "demo-client-123")


def _now() -> str:
    return datetime.now(UTC).isoformat()


def _requests_for_mode(mode: str) -> int:
    if mode == "burst":
        return random.randint(450, 1200)
    if mode == "anomaly":
        return random.randint(180, 360)
    return random.randint(80, 220)


def _latency_from_response(response: httpx.Response, started_at: float, mode: str) -> int:
    measured = int((time.perf_counter() - started_at) * 1000)
    if mode == "burst":
        return max(measured, random.randint(260, 520))
    if mode == "anomaly":
        return max(measured, random.randint(900, 1700))
    return max(measured, random.randint(110, 240))


def _model_spend(mode: str) -> float:
    if mode == "burst":
        return round(random.uniform(4.1, 8.6), 2)
    if mode == "anomaly":
        return round(random.uniform(5.8, 11.2), 2)
    return round(random.uniform(1.2, 3.6), 2)


def _risk_score(mode: str) -> float:
    if mode == "anomaly":
        return round(random.uniform(0.62, 0.88), 2)
    if mode == "burst":
        return round(random.uniform(0.28, 0.46), 2)
    return round(random.uniform(0.12, 0.32), 2)


def _login(client: httpx.Client) -> tuple[str, dict[str, str]]:
    response = client.post(
        f"{AEGISCLOUD_BASE_URL}/api/v1/portal-auth/login",
        json={
            "email": CLIENT_EMAIL,
            "password": CLIENT_PASSWORD,
            "project_slug": PROJECT_SLUG,
        },
    )
    response.raise_for_status()
    payload = response.json()
    context = payload["current_context"]
    return payload["session_token"], {
        "tenant_id": context["tenant_id"],
        "workspace_id": context["workspace_id"],
        "project_id": context["project_id"],
        "environment_id": context["environment_id"],
    }


def _issue_key(
    client: httpx.Client,
    session_token: str,
    scope: dict[str, str],
    *,
    key_kind: str,
) -> str:
    response = client.post(
        f"{AEGISCLOUD_BASE_URL}/api/v1/auth/api-keys",
        headers={"X-Session-Token": session_token},
        json={
            **scope,
            "key_kind": key_kind,
            "label": f"Synthetic {LOAD_MODE} {key_kind}",
            "scopes": ["ingest:web"]
            if key_kind == "publishable"
            else ["ingest:server", "metrics:write"],
        },
    )
    response.raise_for_status()
    return response.json()["raw_key"]


def _post_batch(
    client: httpx.Client,
    *,
    key: str,
    path: str,
    scope: dict[str, str],
    events: list[dict[str, object]],
) -> None:
    response = client.post(
        f"{AEGISCLOUD_BASE_URL}/api/v1/telemetry/{path}",
        headers={"X-Aegis-Key": key},
        json={**scope, "events": events},
    )
    response.raise_for_status()


def _build_events(
    mode: str, latency_ms: int
) -> tuple[list[dict[str, object]], list[dict[str, object]], list[dict[str, object]]]:
    request_volume = _requests_for_mode(mode)
    spend = _model_spend(mode)
    risk_score = _risk_score(mode)
    web_events = [
        {
            "event_name": "page.view",
            "occurred_at": _now(),
            "properties": {
                "route": "/",
                "requests": request_volume,
                "device": random.choice(["desktop", "mobile", "tablet"]),
                "region": random.choice(["IN", "US", "DE", "SG"]),
            },
            "correlation_id": f"web-{mode}-{int(time.time())}",
            "session_id": f"session-{random.randint(1000, 9999)}",
        }
    ]
    server_events = [
        {
            "event_name": "api.latency",
            "occurred_at": _now(),
            "properties": {
                "route": "/api/search",
                "latency_ms": latency_ms,
                "p95_ms": latency_ms + 120,
                "p99_ms": latency_ms + 240,
                "status_code": 500 if mode == "anomaly" else 200,
                "service_health": "degraded" if mode == "anomaly" else "healthy",
                "dependency_health": "degraded" if mode == "anomaly" else "healthy",
                "region": random.choice(["us-east-1", "eu-west-1", "ap-south-1"]),
                "device": "api",
            },
            "correlation_id": f"server-{mode}-{int(time.time())}",
        },
        {
            "event_name": "ai.model.invocation",
            "occurred_at": _now(),
            "properties": {
                "model_provider": "openai",
                "model_name": "gpt-5",
                "latency_ms": latency_ms + random.randint(120, 360),
                "input_tokens": random.randint(420, 1200),
                "output_tokens": random.randint(140, 520),
                "total_tokens": random.randint(700, 1600),
                "estimated_spend_usd": spend,
                "cache_hit_rate": round(random.uniform(0.24, 0.61), 2),
                "fallback_rate": round(random.uniform(0.02, 0.18), 2),
                "quality_feedback": random.choice(["positive", "mixed", "positive"]),
            },
            "correlation_id": f"model-{mode}-{int(time.time())}",
        },
    ]
    custom_events = [
        {
            "event_name": "recsys.impression",
            "occurred_at": _now(),
            "properties": {
                "ranking_version": "ranker-v18",
                "segment": random.choice(["high-intent", "new-visitors", "loyalty"]),
                "feature_freshness_minutes": random.randint(6, 28),
                "embedding_freshness_minutes": random.randint(12, 48),
                "experiment_tag": random.choice(["uplift-spring", "creative-v2", "holdout"]),
                "items": random.randint(1200, 5400),
            },
            "correlation_id": f"recsys-impression-{mode}-{int(time.time())}",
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
            "correlation_id": f"recsys-click-{mode}-{int(time.time())}",
        },
        {
            "event_name": "recsys.conversion",
            "occurred_at": _now(),
            "properties": {
                "conversions": random.randint(20, 96),
                "segment": "high-intent",
            },
            "correlation_id": f"recsys-conversion-{mode}-{int(time.time())}",
        },
        {
            "event_name": "billing.usage",
            "occurred_at": _now(),
            "properties": {
                "category": random.choice(["compute", "ai", "delivery"]),
                "usage_quantity": random.randint(240, 1800),
                "amount_usd": random.randint(4800, 22000),
            },
            "correlation_id": f"billing-{mode}-{int(time.time())}",
        },
        {
            "event_name": "cloud.optimization.suggested",
            "occurred_at": _now(),
            "properties": {
                "risk_score": risk_score,
                "expected_savings_usd": random.randint(1200, 5200),
                "ownership_mode": random.choice(["mode_a", "mode_b"]),
                "rollback_status": random.choice(["ready", "watching"]),
            },
            "correlation_id": f"cloud-suggested-{mode}-{int(time.time())}",
        },
    ]

    if mode == "burst":
        custom_events.append(
            {
                "event_name": "communication.alert",
                "occurred_at": _now(),
                "properties": {
                    "title": "Burst traffic advisory",
                    "channel": "communication",
                },
                "correlation_id": f"communication-{mode}-{int(time.time())}",
            }
        )

    if mode == "anomaly":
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
                    "correlation_id": f"incident-{mode}-{int(time.time())}",
                },
                {
                    "event_name": "deployment.health.check",
                    "occurred_at": _now(),
                    "properties": {
                        "release": "synthetic-anomaly",
                        "deploy_impact": "error budget consumption accelerating",
                        "service_health": "degraded",
                    },
                    "correlation_id": f"deploy-{mode}-{int(time.time())}",
                },
                {
                    "event_name": "security.suspicious_usage",
                    "occurred_at": _now(),
                    "properties": {
                        "summary": "Synthetic anomaly mode detected unusual key usage geography.",
                        "severity": "high",
                    },
                    "correlation_id": f"security-{mode}-{int(time.time())}",
                },
            ]
        )

    return web_events, server_events, custom_events


def main() -> None:
    iteration = 0
    with httpx.Client(timeout=20.0) as client:
        session_token, scope = _login(client)
        publishable_key = _issue_key(client, session_token, scope, key_kind="publishable")
        secret_key = _issue_key(client, session_token, scope, key_kind="secret")

        while True:
            mode = LOAD_MODE
            started = time.perf_counter()
            client.get(
                f"{TARGET_BASE_URL}/api/search",
                params={"q": "launch"},
                headers={"X-Demo-Mode": mode},
            )
            client.get(
                f"{TARGET_BASE_URL}/api/recommendations",
                params={"segment": "high-intent"},
                headers={"X-Demo-Mode": mode},
            )
            latency_ms = _latency_from_response(
                client.get(f"{TARGET_BASE_URL}/health", headers={"X-Demo-Mode": mode}),
                started,
                mode,
            )

            web_events, server_events, custom_events = _build_events(mode, latency_ms)
            _post_batch(client, key=publishable_key, path="web", scope=scope, events=web_events)
            _post_batch(client, key=secret_key, path="server", scope=scope, events=server_events)
            _post_batch(client, key=secret_key, path="custom", scope=scope, events=custom_events)

            iteration += 1
            print(
                f"[synthetic-load] mode={mode} iteration={iteration} latency_ms={latency_ms}",
                flush=True,
            )
            if ITERATIONS and iteration >= ITERATIONS:
                break
            time.sleep(SLEEP_SECONDS)


if __name__ == "__main__":
    main()
