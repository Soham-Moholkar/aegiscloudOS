"""Orchestration services."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from services.mcp.models import MCPServerRegistration
from services.orchestration.models import (
    ActionExecution,
    ActionExecutionStatus,
    ActionPlan,
    ActionVerification,
    ActionVerificationStatus,
    ApprovalState,
    RiskLevel,
)
from services.providers.models import ProviderDomainCapability
from services.runtime_graph.models import RuntimeGraphNode
from services.utils import ensure_utc

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("AEGISCLOUD_OLLAMA_MODEL", "aegis-orchestrator-local")
OLLAMA_FALLBACK_MODEL = os.getenv("AEGISCLOUD_OLLAMA_FALLBACK_MODEL", "qwen2.5-coder:7b")
OLLAMA_TIMEOUT_SECONDS = float(os.getenv("AEGISCLOUD_OLLAMA_TIMEOUT_SECONDS", "3"))


@dataclass(slots=True)
class OrchestrationOverview:
    project_id: str
    total_action_plans: int
    pending_approvals: int
    running_executions: int
    passed_verifications: int
    runtime_node_count: int
    provider_capability_count: int
    mcp_server_count: int


@dataclass(slots=True)
class OrchestrationAIAdvice:
    model: str
    available: bool
    summary: str
    recommendations: list[str]
    raw_response: str | None = None


def create_action_plan(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    runtime_node_id: str | None,
    capability_id: str | None,
    mcp_server_id: str | None,
    action_type: str,
    target_ref: str,
    rationale: str,
    desired_outcome: str | None,
    risk_level: RiskLevel,
    approval_state: ApprovalState,
    provider_hint: str | None,
    requested_by_subject: str,
    plan_metadata: dict[str, object] | None = None,
) -> ActionPlan:
    plan = ActionPlan(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        runtime_node_id=runtime_node_id,
        capability_id=capability_id,
        mcp_server_id=mcp_server_id,
        action_type=action_type,
        target_ref=target_ref,
        rationale=rationale,
        desired_outcome=desired_outcome,
        risk_level=risk_level,
        approval_state=approval_state,
        provider_hint=provider_hint,
        requested_by_subject=requested_by_subject,
        plan_metadata=plan_metadata or {},
    )
    session.add(plan)
    session.flush()
    return plan


def create_action_execution(
    session: Session,
    *,
    action_plan_id: str,
    status: ActionExecutionStatus,
    executor_kind: str,
    run_reference: str | None,
    started_at,
    completed_at,
    execution_metadata: dict[str, object] | None = None,
) -> ActionExecution:
    execution = ActionExecution(
        action_plan_id=action_plan_id,
        status=status,
        executor_kind=executor_kind,
        run_reference=run_reference,
        started_at=ensure_utc(started_at),
        completed_at=ensure_utc(completed_at) if completed_at else None,
        execution_metadata=execution_metadata or {},
    )
    session.add(execution)
    session.flush()
    return execution


def create_action_verification(
    session: Session,
    *,
    action_execution_id: str,
    verification_status: ActionVerificationStatus,
    verifier_type: str,
    summary: str | None,
    evidence: dict[str, object] | None = None,
    verified_at=None,
) -> ActionVerification:
    verification = ActionVerification(
        action_execution_id=action_execution_id,
        verification_status=verification_status,
        verifier_type=verifier_type,
        summary=summary,
        evidence=evidence or {},
        verified_at=ensure_utc(verified_at) if verified_at else None,
    )
    session.add(verification)
    session.flush()
    return verification


def list_action_plans(session: Session, *, project_id: str) -> list[ActionPlan]:
    query = (
        select(ActionPlan)
        .where(ActionPlan.project_id == project_id)
        .order_by(ActionPlan.created_at.desc())
    )
    return list(session.scalars(query))


def _extract_recommendations(response: str) -> list[str]:
    recommendations: list[str] = []
    for line in response.splitlines():
        cleaned = line.strip().lstrip("-*0123456789. ").strip()
        if cleaned and len(cleaned) > 12:
            recommendations.append(cleaned)
        if len(recommendations) == 5:
            break
    return recommendations


def _call_ollama_generate(model: str, prompt: str) -> str:
    request = urllib.request.Request(
        f"{OLLAMA_BASE_URL}/api/generate",
        data=json.dumps(
            {
                "model": model,
                "prompt": prompt,
                "stream": False,
                "options": {
                    "temperature": 0.2,
                    "num_predict": 450,
                },
            }
        ).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=OLLAMA_TIMEOUT_SECONDS) as response:
        payload = json.loads(response.read().decode("utf-8"))
    return str(payload.get("response") or "").strip()


def build_orchestration_ai_advice(
    *,
    action_type: str,
    target_ref: str,
    rationale: str,
    desired_outcome: str | None,
    risk_level: RiskLevel,
    approval_state: ApprovalState,
    provider_hint: str | None,
    operator_prompt: str | None = None,
    finance_ml_context: dict[str, object] | None = None,
    multicloud_context: dict[str, object] | None = None,
) -> OrchestrationAIAdvice:
    prompt = "\n".join(
        [
            "You are the local AegisCloud orchestration advisor.",
            "Review this proposed action using a multi-agent review pattern: planner, policy guard, executor, verifier.",
            "Do not invent execution results. Do not approve destructive work.",
            "Prefer reversible, audited, approval-gated steps.",
            "",
            f"Action type: {action_type}",
            f"Target: {target_ref}",
            f"Rationale: {rationale}",
            f"Desired outcome: {desired_outcome or 'not provided'}",
            f"Risk level: {risk_level.value}",
            f"Approval state: {approval_state.value}",
            f"Provider: {provider_hint or 'not provided'}",
            f"Finance ML context: {json.dumps(finance_ml_context or {}, sort_keys=True)}",
            f"Multicloud provider model context: {json.dumps(multicloud_context or {}, sort_keys=True)}",
            f"Operator question: {operator_prompt or 'Recommend the safest next orchestration step.'}",
            "",
            "Respond with one short summary followed by 3-5 specific recommendations.",
        ]
    )

    last_error = "Ollama is not reachable or no compatible local model responded."
    for model in (OLLAMA_MODEL, OLLAMA_FALLBACK_MODEL):
        try:
            raw_response = _call_ollama_generate(model, prompt)
        except (OSError, urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            last_error = str(exc)
            continue

        if raw_response:
            lines = [line.strip() for line in raw_response.splitlines() if line.strip()]
            summary = lines[0][:300] if lines else "Local advisor returned orchestration guidance."
            return OrchestrationAIAdvice(
                model=model,
                available=True,
                summary=summary,
                recommendations=_extract_recommendations(raw_response),
                raw_response=raw_response,
            )

    return OrchestrationAIAdvice(
        model=OLLAMA_MODEL,
        available=False,
        summary=f"Local Ollama advisor is unavailable: {last_error}",
        recommendations=[
            "Confirm Ollama is running locally.",
            f"Create the local model profile or keep {OLLAMA_FALLBACK_MODEL} installed.",
            "Use the normal action workflow until local AI guidance is available.",
        ],
        raw_response=None,
    )


def build_orchestration_overview(session: Session, *, project_id: str) -> OrchestrationOverview:
    return OrchestrationOverview(
        project_id=project_id,
        total_action_plans=int(
            session.scalar(
                select(func.count(ActionPlan.id)).where(ActionPlan.project_id == project_id)
            )
            or 0
        ),
        pending_approvals=int(
            session.scalar(
                select(func.count(ActionPlan.id)).where(
                    ActionPlan.project_id == project_id,
                    ActionPlan.approval_state == ApprovalState.PENDING,
                )
            )
            or 0
        ),
        running_executions=int(
            session.scalar(
                select(func.count(ActionExecution.id))
                .join(ActionPlan, ActionPlan.id == ActionExecution.action_plan_id)
                .where(
                    ActionPlan.project_id == project_id,
                    ActionExecution.status == ActionExecutionStatus.RUNNING,
                )
            )
            or 0
        ),
        passed_verifications=int(
            session.scalar(
                select(func.count(ActionVerification.id))
                .join(ActionExecution, ActionExecution.id == ActionVerification.action_execution_id)
                .join(ActionPlan, ActionPlan.id == ActionExecution.action_plan_id)
                .where(
                    ActionPlan.project_id == project_id,
                    ActionVerification.verification_status == ActionVerificationStatus.PASSED,
                )
            )
            or 0
        ),
        runtime_node_count=int(
            session.scalar(
                select(func.count(RuntimeGraphNode.id)).where(
                    RuntimeGraphNode.project_id == project_id
                )
            )
            or 0
        ),
        provider_capability_count=int(
            session.scalar(
                select(func.count(ProviderDomainCapability.id)).where(
                    ProviderDomainCapability.project_id == project_id
                )
            )
            or 0
        ),
        mcp_server_count=int(
            session.scalar(
                select(func.count(MCPServerRegistration.id)).where(
                    MCPServerRegistration.project_id == project_id
                )
            )
            or 0
        ),
    )
