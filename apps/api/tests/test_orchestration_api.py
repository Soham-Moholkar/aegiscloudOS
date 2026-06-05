from __future__ import annotations

from fastapi.testclient import TestClient
from services.audit.models import AuditEvent
from services.orchestration.service import OrchestrationAIAdvice
from sqlalchemy import select
from sqlalchemy.orm import Session


def _bootstrap_project(
    client: TestClient, setup_headers: dict[str, str]
) -> tuple[dict[str, str], str, str]:
    bootstrap = client.post(
        "/api/v1/foundation/bootstrap",
        headers=setup_headers,
        json={
            "tenant_name": "Autonomy Labs",
            "workspace_name": "Operations",
            "project_name": "Runtime Governor",
            "environment_name": "Production",
            "ownership_mode": "mode_b",
            "provider": "aws",
            "region": "us-east-1",
        },
    ).json()
    session = client.post(
        "/api/v1/auth/sessions",
        headers=setup_headers,
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "subject_id": "usr_orchestrator_admin",
            "scopes": ["admin:keys", "orchestration:write"],
        },
    ).json()
    secret = client.post(
        "/api/v1/auth/api-keys",
        headers={"X-Session-Token": session["session_token"]},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "key_kind": "secret",
            "label": "Orchestration Reader",
            "scopes": ["orchestration:read"],
        },
    ).json()
    return bootstrap, session["session_token"], secret["raw_key"]


def test_phase_11_orchestration_foundation_endpoints_work(
    client: TestClient,
    db_session: Session,
    setup_headers: dict[str, str],
    monkeypatch,
) -> None:
    bootstrap, session_token, secret_key = _bootstrap_project(client, setup_headers)
    session_headers = {"X-Session-Token": session_token}

    primary_node = client.post(
        "/api/v1/runtime-graph/nodes",
        headers={**session_headers, "X-Correlation-ID": "corr_runtime_node_primary"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "node_key": "api-primary",
            "node_type": "service",
            "display_name": "API Primary",
            "provider": "aws",
            "domain": "control-plane",
            "is_entrypoint": True,
            "health_status": "healthy",
            "attributes": {"service": "api"},
        },
    )
    assert primary_node.status_code == 201
    primary_node_payload = primary_node.json()

    queue_node = client.post(
        "/api/v1/runtime-graph/nodes",
        headers={**session_headers, "X-Correlation-ID": "corr_runtime_node_queue"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "node_key": "worker-queue",
            "node_type": "queue",
            "display_name": "Worker Queue",
            "provider": "redis",
            "domain": "execution",
            "health_status": "degraded",
            "attributes": {"queue": "action-execution"},
        },
    )
    assert queue_node.status_code == 201
    queue_node_payload = queue_node.json()

    edge = client.post(
        "/api/v1/runtime-graph/edges",
        headers={**session_headers, "X-Correlation-ID": "corr_runtime_edge"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "source_node_id": primary_node_payload["runtime_node_id"],
            "target_node_id": queue_node_payload["runtime_node_id"],
            "relationship": "dispatches_to",
            "attributes": {"priority": "high"},
        },
    )
    assert edge.status_code == 201

    capability = client.post(
        "/api/v1/providers/capabilities",
        headers={**session_headers, "X-Correlation-ID": "corr_provider_capability"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "provider_name": "aws",
            "domain_name": "compute",
            "capability_key": "ec2-rightsize",
            "capability_type": "optimization",
            "maturity": "ga",
            "requires_approval": True,
            "supports_dry_run": True,
            "connector_key": "aws-optimizer",
            "description": "Right-size EC2 instances",
            "capability_metadata": {"service": "ec2"},
        },
    )
    assert capability.status_code == 201
    capability_payload = capability.json()

    mcp_server = client.post(
        "/api/v1/mcp/servers",
        headers={**session_headers, "X-Correlation-ID": "corr_mcp_server"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "name": "ops-mcp",
            "transport": "http",
            "endpoint_url": "https://mcp.aegiscloud.test/ops",
            "auth_scheme": "bearer",
            "connector_ref": "mcp-ops",
            "status": "active",
            "capabilities": ["deploy.preview", "rollback.trigger"],
            "scopes": ["orchestration:write"],
            "registration_metadata": {"region": "global"},
        },
    )
    assert mcp_server.status_code == 201
    mcp_server_payload = mcp_server.json()

    action_plan = client.post(
        "/api/v1/orchestration/action-plans",
        headers={**session_headers, "X-Correlation-ID": "corr_action_plan"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "runtime_node_id": primary_node_payload["runtime_node_id"],
            "capability_id": capability_payload["capability_id"],
            "mcp_server_id": mcp_server_payload["mcp_server_id"],
            "action_type": "deployment.rollback",
            "target_ref": "release-2026-03-11.1",
            "rationale": "Latency increased after the last rollout.",
            "desired_outcome": "Restore prior stable release.",
            "risk_level": "high",
            "approval_state": "approved",
            "provider_hint": "aws",
            "requested_by_subject": "usr_orchestrator_admin",
            "plan_metadata": {"ticket": "INC-440"},
        },
    )
    assert action_plan.status_code == 201
    action_plan_payload = action_plan.json()

    monkeypatch.setattr(
        "app.api.routers.orchestration.build_orchestration_ai_advice",
        lambda **_: OrchestrationAIAdvice(
            model="aegis-orchestrator-local",
            available=True,
            summary="Use an approval-gated rollback with verification.",
            recommendations=[
                "Run the rollback through the approved capability.",
                "Attach latency and error-rate evidence before closing.",
            ],
            raw_response="Use an approval-gated rollback with verification.",
        ),
    )
    ai_advice = client.post(
        "/api/v1/orchestration/ai-advisor",
        headers={**session_headers, "X-Correlation-ID": "corr_ai_advisor"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "action_type": "deployment.rollback",
            "target_ref": "release-2026-03-11.1",
            "rationale": "Latency increased after the last rollout.",
            "desired_outcome": "Restore prior stable release.",
            "risk_level": "high",
            "approval_state": "approved",
            "provider_hint": "aws",
            "operator_prompt": "Check the safest next step.",
        },
    )
    assert ai_advice.status_code == 200
    assert ai_advice.json()["model"] == "aegis-orchestrator-local"
    assert ai_advice.json()["available"] is True

    action_execution = client.post(
        "/api/v1/orchestration/action-executions",
        headers={**session_headers, "X-Correlation-ID": "corr_action_execution"},
        json={
            "action_plan_id": action_plan_payload["action_plan_id"],
            "status": "running",
            "executor_kind": "worker",
            "run_reference": "job-449",
            "started_at": "2026-03-11T10:00:00Z",
            "execution_metadata": {"attempt": 1},
        },
    )
    assert action_execution.status_code == 201
    action_execution_payload = action_execution.json()

    action_verification = client.post(
        "/api/v1/orchestration/action-verifications",
        headers={**session_headers, "X-Correlation-ID": "corr_action_verification"},
        json={
            "action_execution_id": action_execution_payload["action_execution_id"],
            "verification_status": "passed",
            "verifier_type": "policy-engine",
            "summary": "Rollback metrics returned to baseline.",
            "evidence": {"latency_ms": 118},
            "verified_at": "2026-03-11T10:03:00Z",
        },
    )
    assert action_verification.status_code == 201

    runtime_graph = client.get(
        "/api/v1/runtime-graph",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": bootstrap["project_id"]},
    )
    assert runtime_graph.status_code == 200
    runtime_graph_payload = runtime_graph.json()
    assert len(runtime_graph_payload["nodes"]) == 2
    assert len(runtime_graph_payload["edges"]) == 1

    capabilities = client.get(
        "/api/v1/providers/capabilities",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": bootstrap["project_id"]},
    )
    assert capabilities.status_code == 200
    assert capabilities.json()[0]["capability_key"] == "ec2-rightsize"

    mcp_servers = client.get(
        "/api/v1/mcp/servers",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": bootstrap["project_id"]},
    )
    assert mcp_servers.status_code == 200
    assert mcp_servers.json()[0]["name"] == "ops-mcp"

    plans = client.get(
        "/api/v1/orchestration/action-plans",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": bootstrap["project_id"]},
    )
    assert plans.status_code == 200
    assert plans.json()[0]["action_type"] == "deployment.rollback"

    overview = client.get(
        "/api/v1/orchestration/overview",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": bootstrap["project_id"]},
    )
    assert overview.status_code == 200
    assert overview.json() == {
        "project_id": bootstrap["project_id"],
        "total_action_plans": 1,
        "pending_approvals": 0,
        "running_executions": 1,
        "passed_verifications": 1,
        "runtime_node_count": 2,
        "provider_capability_count": 1,
        "mcp_server_count": 1,
    }

    audit_actions = db_session.scalars(
        select(AuditEvent.action).order_by(AuditEvent.created_at.asc())
    ).all()
    assert audit_actions[-8:] == [
        "runtime_graph.node.created",
        "runtime_graph.node.created",
        "runtime_graph.edge.created",
        "providers.capability.created",
        "mcp.server.created",
        "orchestration.action_plan.created",
        "orchestration.action_execution.created",
        "orchestration.action_verification.created",
    ]

    execution_audit = db_session.scalar(
        select(AuditEvent).where(AuditEvent.action == "orchestration.action_execution.created")
    )
    assert execution_audit is not None
    assert execution_audit.project_id == bootstrap["project_id"]
    assert execution_audit.correlation_id == "corr_action_execution"

    verification_audit = db_session.scalar(
        select(AuditEvent).where(AuditEvent.action == "orchestration.action_verification.created")
    )
    assert verification_audit is not None
    assert verification_audit.project_id == bootstrap["project_id"]
    assert verification_audit.correlation_id == "corr_action_verification"
