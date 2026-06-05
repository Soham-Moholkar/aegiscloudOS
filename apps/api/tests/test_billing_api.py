from __future__ import annotations

from fastapi.testclient import TestClient
from services.audit.models import AuditEvent
from sqlalchemy import select
from sqlalchemy.orm import Session


def _bootstrap_project(
    client: TestClient, setup_headers: dict[str, str]
) -> tuple[dict[str, str], str, str]:
    bootstrap = client.post(
        "/api/v1/foundation/bootstrap",
        headers=setup_headers,
        json={
            "tenant_name": "Billing Works",
            "workspace_name": "Finance",
            "project_name": "Ledger API",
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
            "subject_id": "usr_finops_admin",
            "scopes": ["admin:keys", "billing:write"],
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
            "label": "Billing Reader",
            "scopes": ["billing:read"],
        },
    ).json()
    return bootstrap, session["session_token"], secret["raw_key"]


def test_billing_foundation_endpoints_work(
    client: TestClient,
    db_session: Session,
    setup_headers: dict[str, str],
) -> None:
    bootstrap, session_token, secret_key = _bootstrap_project(client, setup_headers)

    cost_record = client.post(
        "/api/v1/billing/cost-records",
        headers={"X-Session-Token": session_token, "X-Correlation-ID": "corr_cost_record"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "ownership_mode": "mode_b",
            "cost_source": "cloud_provider",
            "provider": "aws",
            "category": "compute",
            "usage_quantity": 150,
            "usage_unit": "instance_hour",
            "gross_cost_usd": 150,
            "net_cost_usd": 120,
            "resource_ref": "cluster-primary",
            "description": "March compute",
            "attributes": {"region": "us-east-1"},
        },
    )
    assert cost_record.status_code == 201

    baseline = client.post(
        "/api/v1/billing/savings-baselines",
        headers={"X-Session-Token": session_token, "X-Correlation-ID": "corr_baseline"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "ownership_mode": "mode_b",
            "baseline_kind": "projected_without_optimization",
            "model_key": "baseline-v1",
            "reference_window_days": 30,
            "parameters": {"method": "trailing-average"},
        },
    )
    assert baseline.status_code == 201
    baseline_payload = baseline.json()

    savings = client.post(
        "/api/v1/billing/savings-records",
        headers={"X-Session-Token": session_token, "X-Correlation-ID": "corr_savings"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "baseline_model_id": baseline_payload["baseline_model_id"],
            "ownership_mode": "mode_b",
            "category": "rightsizing",
            "gross_cost_usd": 150,
            "optimized_cost_usd": 120,
            "savings_usd": 30,
            "attributes": {"automation": "preview"},
        },
    )
    assert savings.status_code == 201

    ml_pipeline = client.post(
        "/api/v1/billing/ml-pipeline/train",
        headers={"X-Session-Token": session_token, "X-Correlation-ID": "corr_finance_ml"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "persist_artifact": False,
        },
    )
    assert ml_pipeline.status_code == 200
    ml_payload = ml_pipeline.json()
    assert ml_payload["status"] == "trained"
    assert ml_payload["sample_count"] >= 1
    assert len(ml_payload["model_cards"]) == 3

    invoice = client.post(
        "/api/v1/billing/invoices",
        headers={"X-Session-Token": session_token, "X-Correlation-ID": "corr_invoice"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "ownership_mode": "mode_b",
            "period_start": "2026-03-01",
            "period_end": "2026-03-31",
            "status": "issued",
            "line_items": [
                {
                    "line_item_type": "usage",
                    "description": "Managed cloud usage",
                    "quantity": 1,
                    "unit": "month",
                    "unit_price_usd": 120,
                    "amount_usd": 120,
                    "attributes": {},
                },
                {
                    "line_item_type": "platform_fee",
                    "description": "Platform fee",
                    "quantity": 1,
                    "unit": "month",
                    "unit_price_usd": 12,
                    "amount_usd": 12,
                    "attributes": {},
                },
                {
                    "line_item_type": "commission",
                    "description": "Commission",
                    "quantity": 1,
                    "unit": "month",
                    "unit_price_usd": 4,
                    "amount_usd": 4,
                    "attributes": {},
                },
                {
                    "line_item_type": "savings_credit",
                    "description": "Savings credit",
                    "quantity": 1,
                    "unit": "month",
                    "unit_price_usd": 30,
                    "amount_usd": 30,
                    "attributes": {},
                },
            ],
        },
    )
    assert invoice.status_code == 201
    invoice_payload = invoice.json()
    assert invoice_payload["total_due_usd"] == 106.0
    assert len(invoice_payload["line_items"]) == 4

    overview = client.get(
        "/api/v1/billing/overview",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": bootstrap["project_id"]},
    )
    assert overview.status_code == 200
    assert overview.json() == {
        "project_id": bootstrap["project_id"],
        "total_gross_cost_usd": 150.0,
        "total_net_cost_usd": 120.0,
        "total_savings_usd": 30.0,
        "total_due_usd": 106.0,
        "platform_fees_usd": 12.0,
        "ops_fees_usd": 0.0,
        "commission_usd": 4.0,
        "invoice_count": 1,
        "mode_policy": {
            "ownership_mode": "mode_b",
            "platform_fee_rate": 0.04,
            "ops_fee_rate": 0.02,
            "commission_rate": 0.1,
        },
    }

    invoices = client.get(
        "/api/v1/billing/invoices",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": bootstrap["project_id"]},
    )
    assert invoices.status_code == 200
    assert len(invoices.json()) == 1

    report = client.get(
        "/api/v1/billing/internal-report",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": bootstrap["project_id"]},
    )
    assert report.status_code == 200
    assert report.json()["invoices"][0]["total_due_usd"] == 106.0

    audit_actions = db_session.scalars(
        select(AuditEvent.action).order_by(AuditEvent.created_at.asc())
    ).all()
    assert audit_actions[-5:] == [
        "billing.cost_record.created",
        "billing.savings_baseline.created",
        "billing.savings_record.created",
        "billing.finance_ml.trained",
        "billing.invoice.created",
    ]
