"""Orchestration endpoints.

This router exposes endpoints to create and query action plans, executions
and verifications. These endpoints enforce context-level authorization and
emit audit events when state-changing operations occur.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from services.audit.service import record_audit_event
from services.auth.models import ApiKey, ApiKeyKind, AuthSession
from services.billing.ml_pipeline import (
    build_finance_ml_pipeline_report,
    finance_ml_pipeline_payload,
)
from services.mcp.models import MCPServerRegistration
from services.orchestration.models import ActionExecution, ActionPlan
from services.orchestration.provider_ml import (
    build_multicloud_recommendation_report,
    multicloud_recommendation_payload,
)
from services.orchestration.service import (
    build_orchestration_ai_advice,
    build_orchestration_overview,
    create_action_execution,
    create_action_plan,
    create_action_verification,
    list_action_plans,
)
from services.providers.models import ProviderDomainCapability
from services.runtime_graph.models import RuntimeGraphNode
from sqlalchemy.orm import Session

from app.api.dependencies import (
    assert_api_key_context_access,
    assert_context_access,
    get_correlation_id,
    get_db,
    require_api_key,
    require_auth_session,
)
from app.api.schemas import (
    ActionExecutionResponse,
    ActionPlanResponse,
    ActionVerificationResponse,
    CreateActionExecutionRequest,
    CreateActionPlanRequest,
    CreateActionVerificationRequest,
    OrchestrationAIAdvisorRequest,
    OrchestrationAIAdvisorResponse,
    OrchestrationOverviewResponse,
)

router = APIRouter(prefix="/orchestration", tags=["orchestration"])


@router.post(
    "/action-plans",
    response_model=ActionPlanResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_action_plan_endpoint(
    payload: CreateActionPlanRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> ActionPlanResponse:
    """Create a new action plan.

    Validation performed here includes:
    - Ensuring the authenticated session has access to the requested context
      (tenant/workspace/project/environment).
    - If present, validate that referenced runtime nodes, provider
      capabilities, or MCP server registrations exist and belong to the same
      project as the plan.
    - Persist the plan using the orchestration service and emit an audit
      event describing the creation.
    """
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    # Verify optional foreign references belong to the same project.
    if payload.runtime_node_id:
        node = db.get(RuntimeGraphNode, payload.runtime_node_id)
        if node is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Referenced runtime graph node was not found.",
            )
        if node.project_id != payload.project_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Runtime graph node must belong to the same project as the action plan.",
            )
    if payload.capability_id:
        capability = db.get(ProviderDomainCapability, payload.capability_id)
        if capability is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Referenced provider capability was not found.",
            )
        if capability.project_id != payload.project_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Provider capability must belong to the same project as the action plan.",
            )
    if payload.mcp_server_id:
        server = db.get(MCPServerRegistration, payload.mcp_server_id)
        if server is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Referenced MCP server was not found.",
            )
        if server.project_id != payload.project_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="MCP server must belong to the same project as the action plan.",
            )

    plan = create_action_plan(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        runtime_node_id=payload.runtime_node_id,
        capability_id=payload.capability_id,
        mcp_server_id=payload.mcp_server_id,
        action_type=payload.action_type,
        target_ref=payload.target_ref,
        rationale=payload.rationale,
        desired_outcome=payload.desired_outcome,
        risk_level=payload.risk_level,
        approval_state=payload.approval_state,
        provider_hint=payload.provider_hint,
        requested_by_subject=payload.requested_by_subject,
        plan_metadata=payload.plan_metadata,
    )
    # Emit an audit event to capture the creation for compliance/traceability.
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="orchestration.action_plan.created",
        target_type="action_plan",
        target_id=plan.id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary=f"Created action plan {payload.action_type}.",
        payload={
            "risk_level": payload.risk_level.value,
            "approval_state": payload.approval_state.value,
        },
    )
    db.commit()
    return ActionPlanResponse(
        action_plan_id=plan.id,
        action_type=plan.action_type,
        target_ref=plan.target_ref,
        risk_level=plan.risk_level,
        approval_state=plan.approval_state,
        requested_by_subject=plan.requested_by_subject,
    )


@router.post("/ai-advisor", response_model=OrchestrationAIAdvisorResponse)
def create_orchestration_ai_advice_endpoint(
    payload: OrchestrationAIAdvisorRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> OrchestrationAIAdvisorResponse:
    """Ask the local Ollama model for non-mutating orchestration guidance."""
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    advice = build_orchestration_ai_advice(
        action_type=payload.action_type,
        target_ref=payload.target_ref,
        rationale=payload.rationale,
        desired_outcome=payload.desired_outcome,
        risk_level=payload.risk_level,
        approval_state=payload.approval_state,
        provider_hint=payload.provider_hint,
        operator_prompt=payload.operator_prompt,
        finance_ml_context=finance_ml_pipeline_payload(
            build_finance_ml_pipeline_report(
                db,
                project_id=payload.project_id,
                environment_id=payload.environment_id,
            )
        ),
        multicloud_context=multicloud_recommendation_payload(
            build_multicloud_recommendation_report()
        ),
    )
    return OrchestrationAIAdvisorResponse(
        model=advice.model,
        available=advice.available,
        summary=advice.summary,
        recommendations=advice.recommendations,
        raw_response=advice.raw_response,
    )


@router.post(
    "/action-executions",
    response_model=ActionExecutionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_action_execution_endpoint(
    payload: CreateActionExecutionRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> ActionExecutionResponse:
    """Register an execution instance tied to an existing action plan.

    This endpoint verifies the parent action plan exists and that the
    requester has access to the plan's context, then delegates to the
    orchestration service to create the execution record and emits an audit
    event.
    """
    plan = db.get(ActionPlan, payload.action_plan_id)
    if plan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Referenced action plan was not found.",
        )
    assert_context_access(
        db,
        auth_session,
        tenant_id=plan.tenant_id,
        workspace_id=plan.workspace_id,
        project_id=plan.project_id,
        environment_id=plan.environment_id,
    )

    execution = create_action_execution(
        db,
        action_plan_id=payload.action_plan_id,
        status=payload.status,
        executor_kind=payload.executor_kind,
        run_reference=payload.run_reference,
        started_at=payload.started_at,
        completed_at=payload.completed_at,
        execution_metadata=payload.execution_metadata,
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="orchestration.action_execution.created",
        target_type="action_execution",
        target_id=execution.id,
        correlation_id=correlation_id,
        tenant_id=plan.tenant_id,
        workspace_id=plan.workspace_id,
        project_id=plan.project_id,
        environment_id=plan.environment_id,
        summary=f"Registered action execution {payload.executor_kind}.",
        payload={"status": payload.status.value},
    )
    db.commit()
    return ActionExecutionResponse(
        action_execution_id=execution.id,
        action_plan_id=execution.action_plan_id,
        status=execution.status,
        executor_kind=execution.executor_kind,
        run_reference=execution.run_reference,
    )


@router.post(
    "/action-verifications",
    response_model=ActionVerificationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_action_verification_endpoint(
    payload: CreateActionVerificationRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> ActionVerificationResponse:
    """Record verification results for a previously registered execution.

    Validates the referenced execution and parent plan exist and that the
    requester is allowed to operate in the plan's context. Emits an audit
    event after creating the verification record.
    """
    execution = db.get(ActionExecution, payload.action_execution_id)
    if execution is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Referenced action execution was not found.",
        )
    plan = db.get(ActionPlan, execution.action_plan_id)
    if plan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The parent action plan for this execution was not found.",
        )
    assert_context_access(
        db,
        auth_session,
        tenant_id=plan.tenant_id,
        workspace_id=plan.workspace_id,
        project_id=plan.project_id,
        environment_id=plan.environment_id,
    )

    verification = create_action_verification(
        db,
        action_execution_id=payload.action_execution_id,
        verification_status=payload.verification_status,
        verifier_type=payload.verifier_type,
        summary=payload.summary,
        evidence=payload.evidence,
        verified_at=payload.verified_at,
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="orchestration.action_verification.created",
        target_type="action_verification",
        target_id=verification.id,
        correlation_id=correlation_id,
        tenant_id=plan.tenant_id,
        workspace_id=plan.workspace_id,
        project_id=plan.project_id,
        environment_id=plan.environment_id,
        summary=f"Registered action verification {payload.verifier_type}.",
        payload={"verification_status": payload.verification_status.value},
    )
    db.commit()
    return ActionVerificationResponse(
        action_verification_id=verification.id,
        action_execution_id=verification.action_execution_id,
        verification_status=verification.verification_status,
        verifier_type=verification.verifier_type,
        summary=verification.summary,
    )


@router.get("/action-plans", response_model=list[ActionPlanResponse])
def get_action_plans(
    project_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
) -> list[ActionPlanResponse]:
    """List action plans for the given project.

    This endpoint is protected by API key authentication (secret keys)
    and requires the `orchestration:read` scope on the key.
    """
    assert_api_key_context_access(
        api_key,
        project_id=project_id,
        required_scope="orchestration:read",
    )
    plans = list_action_plans(db, project_id=project_id)
    return [
        ActionPlanResponse(
            action_plan_id=plan.id,
            action_type=plan.action_type,
            target_ref=plan.target_ref,
            risk_level=plan.risk_level,
            approval_state=plan.approval_state,
            requested_by_subject=plan.requested_by_subject,
        )
        for plan in plans
    ]


@router.get("/overview", response_model=OrchestrationOverviewResponse)
def get_orchestration_overview(
    project_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
) -> OrchestrationOverviewResponse:
    """Return a compact overview of orchestration state for a project.

    The overview aggregates counts such as total plans, running executions,
    pending approvals, and counts of runtime nodes / provider capabilities
    to assist UI dashboards and health checks.
    """
    assert_api_key_context_access(
        api_key,
        project_id=project_id,
        required_scope="orchestration:read",
    )
    overview = build_orchestration_overview(db, project_id=project_id)
    return OrchestrationOverviewResponse(
        project_id=overview.project_id,
        total_action_plans=overview.total_action_plans,
        pending_approvals=overview.pending_approvals,
        running_executions=overview.running_executions,
        passed_verifications=overview.passed_verifications,
        runtime_node_count=overview.runtime_node_count,
        provider_capability_count=overview.provider_capability_count,
        mcp_server_count=overview.mcp_server_count,
    )
