"""Billing domain services."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from services.billing.models import (
    CostRecord,
    CostSource,
    Invoice,
    InvoiceLineItem,
    InvoiceLineItemType,
    InvoiceStatus,
)
from services.projects.models import OwnershipMode, Project
from services.savings.models import SavingsRecord
from services.utils import ensure_utc, utcnow

_MONEY_QUANTIZER = Decimal("0.0001")


def _as_money(value: Decimal | float | int | str) -> Decimal:
    return Decimal(str(value)).quantize(_MONEY_QUANTIZER, rounding=ROUND_HALF_UP)


@dataclass(slots=True)
class ModeAwareBillingPolicy:
    ownership_mode: OwnershipMode
    platform_fee_rate: Decimal
    ops_fee_rate: Decimal
    commission_rate: Decimal


@dataclass(slots=True)
class InvoiceLineItemInput:
    line_item_type: InvoiceLineItemType
    description: str
    quantity: Decimal
    unit: str
    unit_price_usd: Decimal
    amount_usd: Decimal
    attributes: dict[str, object]


@dataclass(slots=True)
class BillingOverview:
    project_id: str
    total_gross_cost_usd: Decimal
    total_net_cost_usd: Decimal
    total_savings_usd: Decimal
    total_due_usd: Decimal
    platform_fees_usd: Decimal
    ops_fees_usd: Decimal
    commission_usd: Decimal
    invoice_count: int
    policy: ModeAwareBillingPolicy


@dataclass(slots=True)
class InternalBillingInvoiceRow:
    invoice_id: str
    invoice_number: str
    status: InvoiceStatus
    period_start: date
    period_end: date
    total_due_usd: Decimal
    total_savings_usd: Decimal


@dataclass(slots=True)
class InternalBillingReport:
    overview: BillingOverview
    invoices: list[InternalBillingInvoiceRow]


def resolve_mode_aware_policy(ownership_mode: OwnershipMode) -> ModeAwareBillingPolicy:
    if ownership_mode is OwnershipMode.MODE_A:
        return ModeAwareBillingPolicy(
            ownership_mode=ownership_mode,
            platform_fee_rate=_as_money("0"),
            ops_fee_rate=_as_money("0.0600"),
            commission_rate=_as_money("0"),
        )

    return ModeAwareBillingPolicy(
        ownership_mode=ownership_mode,
        platform_fee_rate=_as_money("0.0400"),
        ops_fee_rate=_as_money("0.0200"),
        commission_rate=_as_money("0.1000"),
    )


def create_cost_record(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    ownership_mode: OwnershipMode,
    cost_source: CostSource,
    provider: str,
    category: str,
    usage_quantity: Decimal | float | int | str,
    usage_unit: str,
    gross_cost_usd: Decimal | float | int | str,
    net_cost_usd: Decimal | float | int | str,
    currency: str = "USD",
    recorded_at: datetime | None = None,
    resource_ref: str | None = None,
    description: str | None = None,
    attributes: dict[str, object] | None = None,
) -> CostRecord:
    record = CostRecord(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        ownership_mode=ownership_mode,
        cost_source=cost_source,
        provider=provider,
        category=category,
        resource_ref=resource_ref,
        usage_quantity=_as_money(usage_quantity),
        usage_unit=usage_unit,
        gross_cost_usd=_as_money(gross_cost_usd),
        net_cost_usd=_as_money(net_cost_usd),
        currency=currency.upper(),
        recorded_at=ensure_utc(recorded_at) if recorded_at else utcnow(),
        description=description,
        attributes=attributes or {},
    )
    session.add(record)
    session.flush()
    return record


def _generate_invoice_number(session: Session) -> str:
    total = int(session.scalar(select(func.count(Invoice.id))) or 0)
    return f"AG-{utcnow():%Y%m%d}-{total + 1:04d}"


def create_invoice(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    ownership_mode: OwnershipMode,
    period_start: date,
    period_end: date,
    status: InvoiceStatus,
    line_items: list[InvoiceLineItemInput],
    currency: str = "USD",
    invoice_number: str | None = None,
    notes: str | None = None,
) -> Invoice:
    subtotal_usd = sum(
        (
            item.amount_usd
            for item in line_items
            if item.line_item_type is InvoiceLineItemType.USAGE
        ),
        start=Decimal("0"),
    )
    total_fees_usd = sum(
        (
            item.amount_usd
            for item in line_items
            if item.line_item_type
            in {
                InvoiceLineItemType.PLATFORM_FEE,
                InvoiceLineItemType.OPS_FEE,
                InvoiceLineItemType.COMMISSION,
            }
        ),
        start=Decimal("0"),
    )
    total_savings_usd = sum(
        (
            item.amount_usd
            for item in line_items
            if item.line_item_type is InvoiceLineItemType.SAVINGS_CREDIT
        ),
        start=Decimal("0"),
    )

    invoice = Invoice(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        ownership_mode=ownership_mode,
        invoice_number=invoice_number or _generate_invoice_number(session),
        status=status,
        period_start=period_start,
        period_end=period_end,
        currency=currency.upper(),
        subtotal_usd=_as_money(subtotal_usd),
        total_savings_usd=_as_money(total_savings_usd),
        total_fees_usd=_as_money(total_fees_usd),
        total_due_usd=_as_money(subtotal_usd + total_fees_usd - total_savings_usd),
        notes=notes,
    )
    session.add(invoice)
    session.flush()

    for position, item in enumerate(line_items, start=1):
        session.add(
            InvoiceLineItem(
                invoice_id=invoice.id,
                tenant_id=tenant_id,
                workspace_id=workspace_id,
                project_id=project_id,
                environment_id=environment_id,
                position=position,
                line_item_type=item.line_item_type,
                description=item.description,
                quantity=_as_money(item.quantity),
                unit=item.unit,
                unit_price_usd=_as_money(item.unit_price_usd),
                amount_usd=_as_money(item.amount_usd),
                attributes=item.attributes,
            )
        )

    session.flush()
    return invoice


def list_invoice_line_items(session: Session, *, invoice_id: str) -> list[InvoiceLineItem]:
    query = (
        select(InvoiceLineItem)
        .where(InvoiceLineItem.invoice_id == invoice_id)
        .order_by(InvoiceLineItem.position.asc())
    )
    return list(session.scalars(query))


def list_invoices(session: Session, *, project_id: str) -> list[Invoice]:
    query = (
        select(Invoice).where(Invoice.project_id == project_id).order_by(Invoice.period_end.desc())
    )
    return list(session.scalars(query))


def _sum_decimal(session: Session, statement) -> Decimal:
    value = session.scalar(statement)
    if value is None:
        return Decimal("0")
    return _as_money(value)


def build_billing_overview(session: Session, *, project_id: str) -> BillingOverview:
    ownership_mode = (
        session.scalar(select(Project.ownership_mode).where(Project.id == project_id))
        or OwnershipMode.MODE_B
    )
    policy = resolve_mode_aware_policy(ownership_mode)

    total_gross_cost_usd = _sum_decimal(
        session,
        select(func.sum(CostRecord.gross_cost_usd)).where(CostRecord.project_id == project_id),
    )
    total_net_cost_usd = _sum_decimal(
        session,
        select(func.sum(CostRecord.net_cost_usd)).where(CostRecord.project_id == project_id),
    )
    total_savings_usd = _sum_decimal(
        session,
        select(func.sum(SavingsRecord.savings_usd)).where(SavingsRecord.project_id == project_id),
    )
    total_due_usd = _sum_decimal(
        session,
        select(func.sum(Invoice.total_due_usd)).where(
            Invoice.project_id == project_id,
            Invoice.status != InvoiceStatus.VOID,
        ),
    )
    platform_fees_usd = _sum_decimal(
        session,
        select(func.sum(InvoiceLineItem.amount_usd))
        .join(Invoice, Invoice.id == InvoiceLineItem.invoice_id)
        .where(
            Invoice.project_id == project_id,
            InvoiceLineItem.line_item_type == InvoiceLineItemType.PLATFORM_FEE,
        ),
    )
    ops_fees_usd = _sum_decimal(
        session,
        select(func.sum(InvoiceLineItem.amount_usd))
        .join(Invoice, Invoice.id == InvoiceLineItem.invoice_id)
        .where(
            Invoice.project_id == project_id,
            InvoiceLineItem.line_item_type == InvoiceLineItemType.OPS_FEE,
        ),
    )
    commission_usd = _sum_decimal(
        session,
        select(func.sum(InvoiceLineItem.amount_usd))
        .join(Invoice, Invoice.id == InvoiceLineItem.invoice_id)
        .where(
            Invoice.project_id == project_id,
            InvoiceLineItem.line_item_type == InvoiceLineItemType.COMMISSION,
        ),
    )
    invoice_count = int(
        session.scalar(select(func.count(Invoice.id)).where(Invoice.project_id == project_id)) or 0
    )

    return BillingOverview(
        project_id=project_id,
        total_gross_cost_usd=total_gross_cost_usd,
        total_net_cost_usd=total_net_cost_usd,
        total_savings_usd=total_savings_usd,
        total_due_usd=total_due_usd,
        platform_fees_usd=platform_fees_usd,
        ops_fees_usd=ops_fees_usd,
        commission_usd=commission_usd,
        invoice_count=invoice_count,
        policy=policy,
    )


def build_internal_billing_report(session: Session, *, project_id: str) -> InternalBillingReport:
    overview = build_billing_overview(session, project_id=project_id)
    invoices = [
        InternalBillingInvoiceRow(
            invoice_id=invoice.id,
            invoice_number=invoice.invoice_number,
            status=invoice.status,
            period_start=invoice.period_start,
            period_end=invoice.period_end,
            total_due_usd=_as_money(invoice.total_due_usd),
            total_savings_usd=_as_money(invoice.total_savings_usd),
        )
        for invoice in list_invoices(session, project_id=project_id)
    ]
    return InternalBillingReport(overview=overview, invoices=invoices)
