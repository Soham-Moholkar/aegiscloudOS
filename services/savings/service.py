"""Savings domain services."""

from __future__ import annotations

from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy.orm import Session

from services.projects.models import OwnershipMode
from services.savings.models import SavingsBaselineKind, SavingsBaselineModel, SavingsRecord
from services.utils import ensure_utc, utcnow

_MONEY_QUANTIZER = Decimal("0.0001")


def _as_decimal(value: Decimal | float | int | str) -> Decimal:
    return Decimal(str(value)).quantize(_MONEY_QUANTIZER, rounding=ROUND_HALF_UP)


def create_baseline_model(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    ownership_mode: OwnershipMode,
    baseline_kind: SavingsBaselineKind,
    model_key: str,
    reference_window_days: int,
    parameters: dict[str, object] | None = None,
    notes: str | None = None,
) -> SavingsBaselineModel:
    model = SavingsBaselineModel(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        ownership_mode=ownership_mode,
        baseline_kind=baseline_kind,
        model_key=model_key,
        reference_window_days=reference_window_days,
        parameters=parameters or {},
        notes=notes,
    )
    session.add(model)
    session.flush()
    return model


def create_savings_record(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    baseline_model_id: str | None,
    ownership_mode: OwnershipMode,
    category: str,
    gross_cost_usd: Decimal | float | int | str,
    optimized_cost_usd: Decimal | float | int | str,
    savings_usd: Decimal | float | int | str | None = None,
    recorded_at: datetime | None = None,
    attributes: dict[str, object] | None = None,
) -> SavingsRecord:
    gross_cost = _as_decimal(gross_cost_usd)
    optimized_cost = _as_decimal(optimized_cost_usd)
    computed_savings = _as_decimal(
        savings_usd if savings_usd is not None else gross_cost - optimized_cost
    )
    savings_ratio = _as_decimal(computed_savings / gross_cost if gross_cost else 0)

    record = SavingsRecord(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        baseline_model_id=baseline_model_id,
        ownership_mode=ownership_mode,
        category=category,
        gross_cost_usd=gross_cost,
        optimized_cost_usd=optimized_cost,
        savings_usd=computed_savings,
        savings_ratio=savings_ratio,
        recorded_at=ensure_utc(recorded_at) if recorded_at else utcnow(),
        attributes=attributes or {},
    )
    session.add(record)
    session.flush()
    return record
