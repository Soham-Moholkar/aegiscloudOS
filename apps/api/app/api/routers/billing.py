"""Billing and savings foundation endpoints."""

from __future__ import annotations

from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from services.audit.service import record_audit_event
from services.auth.models import ApiKey, ApiKeyKind, AuthSession
from services.billing.ml_pipeline import (
    build_finance_ml_pipeline_report,
    finance_ml_pipeline_payload,
    run_finance_ml_inference,
)
from services.billing.service import (
    InvoiceLineItemInput,
    build_billing_overview,
    build_internal_billing_report,
    create_cost_record,
    create_invoice,
    list_invoice_line_items,
    list_invoices,
)
from services.savings.service import create_baseline_model, create_savings_record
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
    BillingModePolicyResponse,
    BillingOverviewResponse,
    CostRecordResponse,
    CreateCostRecordRequest,
    CreateInvoiceRequest,
    CreateSavingsBaselineRequest,
    CreateSavingsRecordRequest,
    FinanceMLModelCardResponse,
    FinanceMLPipelineResponse,
    InternalBillingInvoiceRowResponse,
    InternalBillingReportResponse,
    InvoiceLineItemResponse,
    InvoiceResponse,
    SavingsBaselineResponse,
    SavingsRecordResponse,
    TrainFinanceMLPipelineRequest,
)

router = APIRouter(prefix="/billing", tags=["billing"])


def _money(value: Decimal) -> float:
    return float(value)


def _line_item_response(item) -> InvoiceLineItemResponse:
    return InvoiceLineItemResponse(
        invoice_line_item_id=item.id,
        line_item_type=item.line_item_type,
        description=item.description,
        quantity=_money(item.quantity),
        unit=item.unit,
        unit_price_usd=_money(item.unit_price_usd),
        amount_usd=_money(item.amount_usd),
        attributes=item.attributes,
    )


def _invoice_response(db: Session, invoice) -> InvoiceResponse:
    line_items = list_invoice_line_items(db, invoice_id=invoice.id)
    return InvoiceResponse(
        invoice_id=invoice.id,
        invoice_number=invoice.invoice_number,
        status=invoice.status,
        ownership_mode=invoice.ownership_mode,
        period_start=invoice.period_start,
        period_end=invoice.period_end,
        currency=invoice.currency,
        subtotal_usd=_money(invoice.subtotal_usd),
        total_savings_usd=_money(invoice.total_savings_usd),
        total_fees_usd=_money(invoice.total_fees_usd),
        total_due_usd=_money(invoice.total_due_usd),
        line_items=[_line_item_response(item) for item in line_items],
    )


@router.post(
    "/cost-records",
    response_model=CostRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_cost_record_endpoint(
    payload: CreateCostRecordRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> CostRecordResponse:
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    record = create_cost_record(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        ownership_mode=payload.ownership_mode,
        cost_source=payload.cost_source,
        provider=payload.provider,
        category=payload.category,
        usage_quantity=payload.usage_quantity,
        usage_unit=payload.usage_unit,
        gross_cost_usd=payload.gross_cost_usd,
        net_cost_usd=payload.net_cost_usd,
        currency=payload.currency,
        recorded_at=payload.recorded_at,
        resource_ref=payload.resource_ref,
        description=payload.description,
        attributes=payload.attributes,
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="billing.cost_record.created",
        target_type="project",
        target_id=payload.project_id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary=f"Created billing cost record for {payload.category}.",
        payload={
            "gross_cost_usd": payload.gross_cost_usd,
            "net_cost_usd": payload.net_cost_usd,
            "cost_source": payload.cost_source.value,
        },
    )
    db.commit()
    return CostRecordResponse(
        cost_record_id=record.id,
        project_id=record.project_id,
        ownership_mode=record.ownership_mode,
        cost_source=record.cost_source,
        gross_cost_usd=_money(record.gross_cost_usd),
        net_cost_usd=_money(record.net_cost_usd),
        recorded_at=record.recorded_at.isoformat(),
    )


@router.post(
    "/savings-baselines",
    response_model=SavingsBaselineResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_savings_baseline_endpoint(
    payload: CreateSavingsBaselineRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> SavingsBaselineResponse:
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    model = create_baseline_model(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        ownership_mode=payload.ownership_mode,
        baseline_kind=payload.baseline_kind,
        model_key=payload.model_key,
        reference_window_days=payload.reference_window_days,
        parameters=payload.parameters,
        notes=payload.notes,
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="billing.savings_baseline.created",
        target_type="project",
        target_id=payload.project_id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary=f"Created savings baseline model {payload.model_key}.",
        payload={"baseline_kind": payload.baseline_kind.value},
    )
    db.commit()
    return SavingsBaselineResponse(
        baseline_model_id=model.id,
        project_id=model.project_id,
        ownership_mode=model.ownership_mode,
        baseline_kind=model.baseline_kind,
        model_key=model.model_key,
    )


@router.post(
    "/savings-records",
    response_model=SavingsRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_savings_record_endpoint(
    payload: CreateSavingsRecordRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> SavingsRecordResponse:
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    record = create_savings_record(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        baseline_model_id=payload.baseline_model_id,
        ownership_mode=payload.ownership_mode,
        category=payload.category,
        gross_cost_usd=payload.gross_cost_usd,
        optimized_cost_usd=payload.optimized_cost_usd,
        savings_usd=payload.savings_usd,
        recorded_at=payload.recorded_at,
        attributes=payload.attributes,
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="billing.savings_record.created",
        target_type="project",
        target_id=payload.project_id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary=f"Created savings record for {payload.category}.",
        payload={"savings_usd": _money(record.savings_usd)},
    )
    db.commit()
    return SavingsRecordResponse(
        savings_record_id=record.id,
        project_id=record.project_id,
        category=record.category,
        savings_usd=_money(record.savings_usd),
        savings_ratio=_money(record.savings_ratio),
    )


@router.post("/ml-pipeline/train", response_model=FinanceMLPipelineResponse)
def train_finance_ml_pipeline_endpoint(
    payload: TrainFinanceMLPipelineRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> FinanceMLPipelineResponse:
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    report = build_finance_ml_pipeline_report(
        db,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        persist=payload.persist_artifact,
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="billing.finance_ml.trained",
        target_type="project",
        target_id=payload.project_id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary="Trained finance ML pipeline.",
        payload={
            "status": report.status,
            "sample_count": report.sample_count,
            "forecast_next_cycle_usd": report.forecast_next_cycle_usd,
            "optimization_potential_usd": report.optimization_potential_usd,
            "artifact_path": report.artifact_path,
        },
    )
    db.commit()
    payload_dict = finance_ml_pipeline_payload(report)
    return FinanceMLPipelineResponse(
        **{
            **payload_dict,
            "model_cards": [
                FinanceMLModelCardResponse(**card) for card in payload_dict["model_cards"]
            ],
        }
    )


@router.post("/ml-pipeline/predict", response_model=FinanceMLPipelineResponse)
def predict_finance_ml_pipeline_endpoint(
    payload: TrainFinanceMLPipelineRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> FinanceMLPipelineResponse:
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    report = run_finance_ml_inference(
        db,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    payload_dict = finance_ml_pipeline_payload(report)
    return FinanceMLPipelineResponse(
        **{
            **payload_dict,
            "model_cards": [
                FinanceMLModelCardResponse(**card) for card in payload_dict["model_cards"]
            ],
        }
    )


@router.post("/invoices", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED)
def create_invoice_endpoint(
    payload: CreateInvoiceRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> InvoiceResponse:
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    invoice = create_invoice(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        ownership_mode=payload.ownership_mode,
        period_start=payload.period_start,
        period_end=payload.period_end,
        status=payload.status,
        currency=payload.currency,
        invoice_number=payload.invoice_number,
        notes=payload.notes,
        line_items=[
            InvoiceLineItemInput(
                line_item_type=item.line_item_type,
                description=item.description,
                quantity=Decimal(str(item.quantity)),
                unit=item.unit,
                unit_price_usd=Decimal(str(item.unit_price_usd)),
                amount_usd=Decimal(str(item.amount_usd)),
                attributes=item.attributes,
            )
            for item in payload.line_items
        ],
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="billing.invoice.created",
        target_type="invoice",
        target_id=invoice.id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary=f"Created invoice {invoice.invoice_number}.",
        payload={
            "total_due_usd": _money(invoice.total_due_usd),
            "status": invoice.status.value,
        },
    )
    db.commit()
    return _invoice_response(db, invoice)


@router.get("/overview", response_model=BillingOverviewResponse)
def get_billing_overview(
    project_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
) -> BillingOverviewResponse:
    assert_api_key_context_access(
        api_key,
        project_id=project_id,
        required_scope="billing:read",
    )
    overview = build_billing_overview(db, project_id=project_id)
    return BillingOverviewResponse(
        project_id=overview.project_id,
        total_gross_cost_usd=_money(overview.total_gross_cost_usd),
        total_net_cost_usd=_money(overview.total_net_cost_usd),
        total_savings_usd=_money(overview.total_savings_usd),
        total_due_usd=_money(overview.total_due_usd),
        platform_fees_usd=_money(overview.platform_fees_usd),
        ops_fees_usd=_money(overview.ops_fees_usd),
        commission_usd=_money(overview.commission_usd),
        invoice_count=overview.invoice_count,
        mode_policy=BillingModePolicyResponse(
            ownership_mode=overview.policy.ownership_mode,
            platform_fee_rate=_money(overview.policy.platform_fee_rate),
            ops_fee_rate=_money(overview.policy.ops_fee_rate),
            commission_rate=_money(overview.policy.commission_rate),
        ),
    )


@router.get("/invoices", response_model=list[InvoiceResponse])
def get_billing_invoices(
    project_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
) -> list[InvoiceResponse]:
    assert_api_key_context_access(
        api_key,
        project_id=project_id,
        required_scope="billing:read",
    )
    return [_invoice_response(db, invoice) for invoice in list_invoices(db, project_id=project_id)]


@router.get("/internal-report", response_model=InternalBillingReportResponse)
def get_internal_billing_report(
    project_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
) -> InternalBillingReportResponse:
    assert_api_key_context_access(
        api_key,
        project_id=project_id,
        required_scope="billing:read",
    )
    report = build_internal_billing_report(db, project_id=project_id)
    return InternalBillingReportResponse(
        overview=BillingOverviewResponse(
            project_id=report.overview.project_id,
            total_gross_cost_usd=_money(report.overview.total_gross_cost_usd),
            total_net_cost_usd=_money(report.overview.total_net_cost_usd),
            total_savings_usd=_money(report.overview.total_savings_usd),
            total_due_usd=_money(report.overview.total_due_usd),
            platform_fees_usd=_money(report.overview.platform_fees_usd),
            ops_fees_usd=_money(report.overview.ops_fees_usd),
            commission_usd=_money(report.overview.commission_usd),
            invoice_count=report.overview.invoice_count,
            mode_policy=BillingModePolicyResponse(
                ownership_mode=report.overview.policy.ownership_mode,
                platform_fee_rate=_money(report.overview.policy.platform_fee_rate),
                ops_fee_rate=_money(report.overview.policy.ops_fee_rate),
                commission_rate=_money(report.overview.policy.commission_rate),
            ),
        ),
        invoices=[
            InternalBillingInvoiceRowResponse(
                invoice_id=row.invoice_id,
                invoice_number=row.invoice_number,
                status=row.status,
                period_start=row.period_start,
                period_end=row.period_end,
                total_due_usd=_money(row.total_due_usd),
                total_savings_usd=_money(row.total_savings_usd),
            )
            for row in report.invoices
        ],
    )
