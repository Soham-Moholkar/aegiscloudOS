"""Deterministic demo account, context, and seed helpers."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta
from decimal import Decimal

from services.audit.models import AuditEvent
from services.audit.service import record_audit_event
from services.auth.models import ApiKey, ApiKeyKind, AuthSource
from services.auth.service import (
    ensure_auth_catalog,
    ensure_workspace_membership,
    get_or_create_identity_user,
    get_role,
    issue_api_key,
)
from services.billing.models import CostRecord, CostSource, InvoiceLineItemType, InvoiceStatus
from services.billing.service import InvoiceLineItemInput, create_cost_record, create_invoice
from services.communication.models import (
    CommunicationAuthorRole,
    CommunicationThread,
    CommunicationThreadStatus,
    CommunicationThreadType,
)
from services.communication.service import create_thread, post_message
from services.mcp.models import MCPServerStatus
from services.mcp.service import register_mcp_server
from services.orchestration.models import (
    ActionExecutionStatus,
    ActionVerificationStatus,
    ApprovalState,
    RiskLevel,
)
from services.orchestration.service import (
    create_action_execution,
    create_action_plan,
    create_action_verification,
)
from services.projects.models import OwnershipMode, Project, ProjectEnvironment
from services.providers.models import CapabilityMaturity
from services.providers.service import register_provider_capability
from services.runtime_graph.models import RuntimeGraphHealth, RuntimeGraphNode, RuntimeGraphNodeType
from services.runtime_graph.service import create_runtime_graph_edge, create_runtime_graph_node
from services.savings.models import SavingsBaselineKind
from services.savings.service import create_baseline_model, create_savings_record
from services.telemetry.models import TelemetryEvent, TelemetrySource
from services.tenants.models import Tenant
from services.utils import slugify, utcnow
from services.workspaces.models import Workspace
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings


@dataclass(frozen=True, slots=True)
class DemoAccount:
    email: str
    password: str
    full_name: str
    role_label: str
    default_project_slug: str
    scopes: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class DemoContextSeed:
    tenant_name: str
    tenant_slug: str
    workspace_name: str
    workspace_slug: str
    project_name: str
    project_slug: str
    environment_name: str
    environment_slug: str
    ownership_mode: OwnershipMode
    provider: str
    region: str


@dataclass(slots=True)
class ResolvedDemoContext:
    tenant_id: str
    tenant_name: str
    tenant_slug: str
    workspace_id: str
    workspace_name: str
    workspace_slug: str
    project_id: str
    project_name: str
    project_slug: str
    environment_id: str
    environment_name: str
    environment_slug: str
    ownership_mode: OwnershipMode
    provider: str
    region: str


DEMO_ACCOUNTS = {
    "client@acme.demo": DemoAccount(
        email="client@acme.demo",
        password="demo-client-123",
        full_name="Nadia Rao",
        role_label="Client admin",
        default_project_slug="storefront-pulse",
        scopes=("portal:read",),
    ),
    "ops@aegiscloud.demo": DemoAccount(
        email="ops@aegiscloud.demo",
        password="demo-ops-123",
        full_name="Marcus Hale",
        role_label="Operator lead",
        default_project_slug="cloud-autopilot",
        scopes=("portal:read",),
    ),
    "careflow@aegiscloud.demo": DemoAccount(
        email="careflow@aegiscloud.demo",
        password="careflow-demo-123",
        full_name="Isha Mehta",
        role_label="CareFlow owner",
        default_project_slug="storefront-pulse",
        scopes=("portal:read",),
    ),
    "ledgerops@aegiscloud.demo": DemoAccount(
        email="ledgerops@aegiscloud.demo",
        password="ledgerops-demo-123",
        full_name="Dev Arora",
        role_label="LedgerOps operator",
        default_project_slug="cloud-autopilot",
        scopes=("portal:read",),
    ),
    "colorsense@aegiscloud.demo": DemoAccount(
        email="colorsense@aegiscloud.demo",
        password="colorsense-demo-123",
        full_name="Mira Shah",
        role_label="ColorSense product lead",
        default_project_slug="model-concierge",
        scopes=("portal:read",),
    ),
    "synthetic@aegiscloud.demo": DemoAccount(
        email="synthetic@aegiscloud.demo",
        password="synthetic-demo-123",
        full_name="Synthetic Load Runner",
        role_label="Synthetic data operator",
        default_project_slug="storefront-pulse",
        scopes=("portal:read",),
    ),
}


DEMO_CONTEXT_SEEDS = [
    DemoContextSeed(
        tenant_name="Acme Retail Group Demo",
        tenant_slug="demo-acme-retail-group",
        workspace_name="Growth Systems Demo",
        workspace_slug="demo-growth-systems",
        project_name="Storefront Pulse",
        project_slug="storefront-pulse",
        environment_name="Demo Production",
        environment_slug="demo-production",
        ownership_mode=OwnershipMode.MODE_B,
        provider="aws",
        region="us-east-1",
    ),
    DemoContextSeed(
        tenant_name="Acme Retail Group Demo",
        tenant_slug="demo-acme-retail-group",
        workspace_name="AI Intelligence Demo",
        workspace_slug="demo-ai-intelligence",
        project_name="Model Concierge",
        project_slug="model-concierge",
        environment_name="Demo Production",
        environment_slug="demo-production",
        ownership_mode=OwnershipMode.MODE_B,
        provider="gcp",
        region="us-central1",
    ),
    DemoContextSeed(
        tenant_name="Acme Retail Group Demo",
        tenant_slug="demo-acme-retail-group",
        workspace_name="Cloud Operations Demo",
        workspace_slug="demo-cloud-operations",
        project_name="Cloud Autopilot",
        project_slug="cloud-autopilot",
        environment_name="Demo Production",
        environment_slug="demo-production",
        ownership_mode=OwnershipMode.MODE_A,
        provider="aws",
        region="eu-west-1",
    ),
]


DEMO_ROLE_KEYS = {
    "client@acme.demo": "client_admin",
    "ops@aegiscloud.demo": "operator_lead",
    "careflow@aegiscloud.demo": "client_admin",
    "ledgerops@aegiscloud.demo": "operator_lead",
    "colorsense@aegiscloud.demo": "client_admin",
    "synthetic@aegiscloud.demo": "operator_lead",
}


def get_demo_account(email: str | None) -> DemoAccount | None:
    if email is None:
        return None
    return DEMO_ACCOUNTS.get(email.strip().lower())


def authenticate_demo_account(email: str, password: str) -> DemoAccount | None:
    account = get_demo_account(email)
    if account is None or account.password != password:
        return None
    return account


def _get_or_create_tenant(session: Session, seed: DemoContextSeed) -> Tenant:
    tenant = session.scalar(select(Tenant).where(Tenant.slug == seed.tenant_slug))
    if tenant is None:
        tenant = Tenant(name=seed.tenant_name, slug=seed.tenant_slug)
        session.add(tenant)
        session.flush()
    return tenant


def _get_or_create_workspace(
    session: Session,
    tenant: Tenant,
    seed: DemoContextSeed,
) -> Workspace:
    workspace = session.scalar(
        select(Workspace).where(
            Workspace.tenant_id == tenant.id,
            Workspace.slug == seed.workspace_slug,
        )
    )
    if workspace is None:
        workspace = Workspace(
            tenant_id=tenant.id,
            name=seed.workspace_name,
            slug=seed.workspace_slug,
        )
        session.add(workspace)
        session.flush()
    return workspace


def _get_or_create_project(
    session: Session,
    tenant: Tenant,
    workspace: Workspace,
    seed: DemoContextSeed,
) -> Project:
    project = session.scalar(
        select(Project).where(
            Project.workspace_id == workspace.id,
            Project.slug == seed.project_slug,
        )
    )
    if project is None:
        project = Project(
            tenant_id=tenant.id,
            workspace_id=workspace.id,
            name=seed.project_name,
            slug=seed.project_slug,
            description=f"Demo project for {seed.project_name}.",
            ownership_mode=seed.ownership_mode,
        )
        session.add(project)
        session.flush()
    return project


def _get_or_create_environment(
    session: Session,
    tenant: Tenant,
    workspace: Workspace,
    project: Project,
    seed: DemoContextSeed,
) -> ProjectEnvironment:
    environment = session.scalar(
        select(ProjectEnvironment).where(
            ProjectEnvironment.project_id == project.id,
            ProjectEnvironment.slug == seed.environment_slug,
        )
    )
    if environment is None:
        environment = ProjectEnvironment(
            tenant_id=tenant.id,
            workspace_id=workspace.id,
            project_id=project.id,
            name=seed.environment_name,
            slug=seed.environment_slug,
            provider=seed.provider,
            region=seed.region,
            is_production=True,
            ownership_mode=seed.ownership_mode,
        )
        session.add(environment)
        session.flush()
    return environment


def ensure_demo_contexts(session: Session) -> list[ResolvedDemoContext]:
    resolved: list[ResolvedDemoContext] = []

    for seed in DEMO_CONTEXT_SEEDS:
        tenant = _get_or_create_tenant(session, seed)
        workspace = _get_or_create_workspace(session, tenant, seed)
        project = _get_or_create_project(session, tenant, workspace, seed)
        environment = _get_or_create_environment(session, tenant, workspace, project, seed)
        resolved.append(
            ResolvedDemoContext(
                tenant_id=tenant.id,
                tenant_name=tenant.name,
                tenant_slug=tenant.slug,
                workspace_id=workspace.id,
                workspace_name=workspace.name,
                workspace_slug=workspace.slug,
                project_id=project.id,
                project_name=project.name,
                project_slug=project.slug,
                environment_id=environment.id,
                environment_name=environment.name,
                environment_slug=environment.slug,
                ownership_mode=environment.ownership_mode,
                provider=environment.provider,
                region=environment.region or "unknown",
            )
        )

    return resolved


def _seed_demo_identities(
    session: Session, contexts: list[ResolvedDemoContext]
) -> dict[str, str]:
    ensure_auth_catalog(session)
    identity_map: dict[str, str] = {}

    for email, account in DEMO_ACCOUNTS.items():
        user = get_or_create_identity_user(
            session,
            email=account.email,
            full_name=account.full_name,
            auth_source=AuthSource.DEMO,
            is_demo=True,
        )
        role = get_role(session, role_key=DEMO_ROLE_KEYS[email])
        for context in contexts:
            membership = ensure_workspace_membership(
                session,
                user_id=user.id,
                role_id=role.id,
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                membership_source=AuthSource.DEMO,
                permission_overrides=[],
            )
            identity_map[
                f"{email}:{context.project_id}:{context.environment_id}"
            ] = membership.id

    return identity_map


def _seed_api_keys(session: Session, context: ResolvedDemoContext) -> None:
    key_count = session.scalar(
        select(func.count(ApiKey.id)).where(ApiKey.project_id == context.project_id)
    )
    if key_count:
        return

    signing_secret = get_settings().api_secret
    issue_api_key(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        key_kind=ApiKeyKind.PUBLISHABLE,
        label="Portal web SDK",
        created_by_subject="seed-operator",
        scopes=["ingest:web"],
        signing_secret=signing_secret,
    )
    issue_api_key(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        key_kind=ApiKeyKind.SECRET,
        label="Portal server SDK",
        created_by_subject="seed-operator",
        scopes=["ingest:server", "metrics:write", "billing:write"],
        signing_secret=signing_secret,
    )


def _seed_telemetry(session: Session, context: ResolvedDemoContext) -> None:
    event_count = session.scalar(
        select(func.count(TelemetryEvent.id)).where(TelemetryEvent.project_id == context.project_id)
    )
    if event_count:
        return

    base_time = utcnow() - timedelta(hours=6)
    telemetry_rows: list[TelemetryEvent] = []

    web_signals = [
        ("/", "IN", "desktop", 1200, 860, 184),
        ("/pricing", "US", "desktop", 860, 610, 228),
        ("/sdk", "IE", "mobile", 540, 390, 212),
        ("/security", "SG", "tablet", 420, 286, 264),
        ("/contact", "BR", "mobile", 250, 170, 318),
    ]
    for index, (route, region, device, requests, sessions, latency_ms) in enumerate(web_signals, start=1):
        occurred_at = base_time + timedelta(minutes=index * 8)
        telemetry_rows.append(
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.WEB,
                event_name="page.view",
                occurred_at=occurred_at,
                received_at=occurred_at,
                correlation_id=f"seed-traffic-{index}",
                request_id=f"seed-traffic-{index}",
                session_id=f"seed-session-{index}",
                properties={
                    "route": route,
                    "device": device,
                    "region": region,
                    "requests": requests,
                    "page_views": sessions,
                    "latency_ms": latency_ms,
                },
            )
        )

    api_signals = [
        ("/api/search", "us-east-1", 184, 200, 420, 810, 260, "healthy", "healthy"),
        ("/api/recommendations", "us-west-2", 228, 200, 390, 720, 180, "healthy", "healthy"),
        ("/api/personalization", "eu-west-1", 264, 200, 460, 760, 140, "healthy", "healthy"),
        ("/api/checkout", "ap-south-1", 742, 503, 980, 1420, 96, "degraded", "degraded"),
        ("/api/deployments/current", "ap-southeast-1", 388, 200, 640, 940, 52, "warning", "warning"),
        ("/health", "sa-east-1", 82, 200, 120, 180, 40, "healthy", "healthy"),
    ]
    for index, (
        route,
        region,
        latency_ms,
        status_code,
        p95_ms,
        p99_ms,
        requests,
        service_health,
        dependency_health,
    ) in enumerate(api_signals, start=1):
        occurred_at = base_time + timedelta(minutes=44 + index * 9)
        telemetry_rows.append(
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.SERVER,
                event_name="api.latency",
                occurred_at=occurred_at,
                received_at=occurred_at,
                correlation_id=f"seed-op-{index}",
                request_id=f"seed-op-{index}",
                session_id=None,
                properties={
                    "route": route,
                    "latency_ms": latency_ms,
                    "p95_ms": p95_ms,
                    "p99_ms": p99_ms,
                    "status_code": status_code,
                    "requests": requests,
                    "service_health": service_health,
                    "dependency_health": dependency_health,
                    "region": region,
                    "provider_region": region,
                    "device": "api",
                },
            )
        )

    telemetry_rows.extend(
        [
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.CUSTOM,
                event_name="incident.opened",
                occurred_at=base_time + timedelta(minutes=118),
                received_at=base_time + timedelta(minutes=118),
                correlation_id="seed-incident-1",
                request_id="seed-incident-1",
                session_id=None,
                properties={
                    "severity": "high",
                    "title": f"{context.project_name} checkout latency anomaly",
                    "blast_radius": "checkout-search",
                    "region": "ap-south-1",
                    "route": "/api/checkout",
                    "remediation_state": "investigating",
                },
            ),
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.CUSTOM,
                event_name="deployment.health.check",
                occurred_at=base_time + timedelta(minutes=132),
                received_at=base_time + timedelta(minutes=132),
                correlation_id="seed-deploy-1",
                request_id="seed-deploy-1",
                session_id=None,
                properties={
                    "release": "2026.04.10-rc1",
                    "route": "/api/deployments/current",
                    "region": "ap-southeast-1",
                    "deploy_impact": "watching error budget",
                    "service_health": "degraded",
                },
            ),
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.SERVER,
                event_name="ai.model.invocation",
                occurred_at=base_time + timedelta(minutes=146),
                received_at=base_time + timedelta(minutes=146),
                correlation_id="seed-ai-1",
                request_id="seed-ai-1",
                session_id=None,
                properties={
                    "model_provider": "openai",
                    "model_name": "gpt-5",
                    "latency_ms": 640,
                    "input_tokens": 840,
                    "output_tokens": 280,
                    "total_tokens": 1120,
                    "estimated_spend_usd": 3.42,
                    "cache_hit_rate": 0.42,
                    "fallback_rate": 0.08,
                    "quality_feedback": "positive",
                },
            ),
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.CUSTOM,
                event_name="recsys.impression",
                occurred_at=base_time + timedelta(minutes=161),
                received_at=base_time + timedelta(minutes=161),
                correlation_id="seed-recsys-1",
                request_id="seed-recsys-1",
                session_id=None,
                properties={
                    "ranking_version": "ranker-v18",
                    "segment": "high-intent",
                    "feature_freshness_minutes": 14,
                    "embedding_freshness_minutes": 32,
                    "experiment_tag": "uplift-spring",
                    "items": 3200,
                },
            ),
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.CUSTOM,
                event_name="recsys.click",
                occurred_at=base_time + timedelta(minutes=166),
                received_at=base_time + timedelta(minutes=166),
                correlation_id="seed-recsys-2",
                request_id="seed-recsys-2",
                session_id=None,
                properties={
                    "ranking_version": "ranker-v18",
                    "segment": "high-intent",
                    "clicks": 244,
                    "uplift_summary": "+7.4% CTR",
                },
            ),
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.CUSTOM,
                event_name="recsys.conversion",
                occurred_at=base_time + timedelta(minutes=171),
                received_at=base_time + timedelta(minutes=171),
                correlation_id="seed-recsys-3",
                request_id="seed-recsys-3",
                session_id=None,
                properties={"conversions": 61, "segment": "high-intent"},
            ),
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.CUSTOM,
                event_name="cloud.optimization.suggested",
                occurred_at=base_time + timedelta(minutes=184),
                received_at=base_time + timedelta(minutes=184),
                correlation_id="seed-cloud-1",
                request_id="seed-cloud-1",
                session_id=None,
                properties={
                    "risk_score": 0.31,
                    "expected_savings_usd": 4180,
                    "ownership_mode": context.ownership_mode.value,
                    "rollback_status": "ready",
                },
            ),
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.CUSTOM,
                event_name="cloud.optimization.executed",
                occurred_at=base_time + timedelta(minutes=198),
                received_at=base_time + timedelta(minutes=198),
                correlation_id="seed-cloud-2",
                request_id="seed-cloud-2",
                session_id=None,
                properties={
                    "risk_score": 0.22,
                    "realized_savings_usd": 1670,
                    "rollback_status": "clear",
                },
            ),
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.CUSTOM,
                event_name="billing.usage",
                occurred_at=base_time + timedelta(minutes=212),
                received_at=base_time + timedelta(minutes=212),
                correlation_id="seed-billing-1",
                request_id="seed-billing-1",
                session_id=None,
                properties={
                    "category": "compute",
                    "usage_quantity": 940,
                    "amount_usd": 12480,
                },
            ),
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.CUSTOM,
                event_name="security.suspicious_usage",
                occurred_at=base_time + timedelta(minutes=228),
                received_at=base_time + timedelta(minutes=228),
                correlation_id="seed-security-1",
                request_id="seed-security-1",
                session_id=None,
                properties={
                    "summary": "Unusual geo for publishable key usage in a low-volume region.",
                    "severity": "medium",
                    "region": "BR",
                },
            ),
            TelemetryEvent(
                tenant_id=context.tenant_id,
                workspace_id=context.workspace_id,
                project_id=context.project_id,
                environment_id=context.environment_id,
                api_key_id=None,
                source=TelemetrySource.CUSTOM,
                event_name="communication.alert",
                occurred_at=base_time + timedelta(minutes=244),
                received_at=base_time + timedelta(minutes=244),
                correlation_id="seed-comm-1",
                request_id="seed-comm-1",
                session_id=None,
                properties={
                    "title": "Maintenance notice pending",
                    "channel": "communication",
                },
            ),
        ]
    )
    session.add_all(telemetry_rows)
    session.flush()


def _seed_billing(session: Session, context: ResolvedDemoContext) -> None:
    record_count = session.scalar(
        select(func.count(CostRecord.id)).where(CostRecord.project_id == context.project_id)
    )
    if record_count:
        return

    baseline = create_baseline_model(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        ownership_mode=context.ownership_mode,
        baseline_kind=SavingsBaselineKind.PROJECTED_WITHOUT_OPTIMIZATION,
        model_key=f"{slugify(context.project_slug)}-baseline",
        reference_window_days=30,
        parameters={"method": "trailing-average"},
        notes="Seeded demo baseline.",
    )
    create_cost_record(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        ownership_mode=context.ownership_mode,
        cost_source=CostSource.CLOUD_PROVIDER,
        provider=context.provider,
        category="compute",
        usage_quantity=920,
        usage_unit="instance_hour",
        gross_cost_usd=12480,
        net_cost_usd=10810,
        description="Seeded compute cost",
        attributes={"region": context.region},
    )
    create_savings_record(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        baseline_model_id=baseline.id,
        ownership_mode=context.ownership_mode,
        category="rightsizing",
        gross_cost_usd=12480,
        optimized_cost_usd=10810,
        savings_usd=1670,
        attributes={"source": "demo-seed"},
    )
    create_invoice(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        ownership_mode=context.ownership_mode,
        period_start=utcnow().date().replace(day=1),
        period_end=utcnow().date(),
        status=InvoiceStatus.ISSUED,
        line_items=[
            InvoiceLineItemInput(
                line_item_type=InvoiceLineItemType.USAGE,
                description="Managed cloud usage",
                quantity=Decimal("1"),
                unit="cycle",
                unit_price_usd=Decimal("10810"),
                amount_usd=Decimal("10810"),
                attributes={},
            ),
            InvoiceLineItemInput(
                line_item_type=InvoiceLineItemType.PLATFORM_FEE,
                description="Platform fee",
                quantity=Decimal("1"),
                unit="cycle",
                unit_price_usd=Decimal("432.40"),
                amount_usd=Decimal("432.40"),
                attributes={},
            ),
            InvoiceLineItemInput(
                line_item_type=InvoiceLineItemType.COMMISSION,
                description="Savings commission",
                quantity=Decimal("1"),
                unit="cycle",
                unit_price_usd=Decimal("167"),
                amount_usd=Decimal("167"),
                attributes={},
            ),
            InvoiceLineItemInput(
                line_item_type=InvoiceLineItemType.SAVINGS_CREDIT,
                description="Realized savings",
                quantity=Decimal("1"),
                unit="cycle",
                unit_price_usd=Decimal("1670"),
                amount_usd=Decimal("1670"),
                attributes={},
            ),
        ],
    )


def _seed_runtime_and_orchestration(session: Session, context: ResolvedDemoContext) -> None:
    node_count = session.scalar(
        select(func.count(RuntimeGraphNode.id)).where(
            RuntimeGraphNode.project_id == context.project_id
        )
    )
    if node_count:
        return

    api_node = create_runtime_graph_node(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        node_key=f"{context.project_slug}-api",
        node_type=RuntimeGraphNodeType.SERVICE,
        display_name=f"{context.project_name} API",
        provider=context.provider,
        domain="control-plane",
        is_entrypoint=True,
        health_status=RuntimeGraphHealth.HEALTHY,
        attributes={"tier": "frontend"},
    )
    queue_node = create_runtime_graph_node(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        node_key=f"{context.project_slug}-queue",
        node_type=RuntimeGraphNodeType.QUEUE,
        display_name="Action Queue",
        provider="redis",
        domain="execution",
        health_status=RuntimeGraphHealth.DEGRADED,
        attributes={"pending": 3},
    )
    mcp_node = create_runtime_graph_node(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        node_key=f"{context.project_slug}-mcp",
        node_type=RuntimeGraphNodeType.MCP_SERVER,
        display_name="Ops MCP",
        provider="internal",
        domain="mcp",
        health_status=RuntimeGraphHealth.HEALTHY,
        attributes={"connectors": 4},
    )
    create_runtime_graph_edge(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        source_node_id=api_node.id,
        target_node_id=queue_node.id,
        relationship="dispatches_to",
        attributes={"mode": "managed"},
    )
    create_runtime_graph_edge(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        source_node_id=queue_node.id,
        target_node_id=mcp_node.id,
        relationship="routes_to",
        attributes={"approval": "required"},
    )

    capability = register_provider_capability(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        provider_name=context.provider,
        domain_name="deployments",
        capability_key="rollback-and-rightsize",
        capability_type="safety-and-cost",
        maturity=CapabilityMaturity.GA,
        requires_approval=True,
        supports_dry_run=True,
        connector_key="ops-deploy",
        description="Rollback deployments and apply rightsizing plans.",
        capability_metadata={"seeded": True},
    )
    server = register_mcp_server(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        name="operations-mcp",
        transport="http",
        endpoint_url="https://mcp.aegiscloud.demo/ops",
        auth_scheme="bearer",
        connector_ref="ops-core",
        status=MCPServerStatus.ACTIVE,
        capabilities=["deploy.rollback", "cloud.optimize"],
        scopes=["orchestration:write"],
        registration_metadata={"seeded": True},
    )
    plan = create_action_plan(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        runtime_node_id=api_node.id,
        capability_id=capability.id,
        mcp_server_id=server.id,
        action_type="deployment.rollback",
        target_ref=f"{context.project_slug}-2026-03-12",
        rationale="Seeded anomaly response plan.",
        desired_outcome="Restore prior healthy release.",
        risk_level=RiskLevel.MEDIUM,
        approval_state=ApprovalState.APPROVED,
        provider_hint=context.provider,
        requested_by_subject="seed-operator",
        plan_metadata={"seeded": True},
    )
    execution = create_action_execution(
        session,
        action_plan_id=plan.id,
        status=ActionExecutionStatus.RUNNING,
        executor_kind="worker",
        run_reference=f"seed-{context.project_slug}-run",
        started_at=utcnow() - timedelta(minutes=12),
        completed_at=None,
        execution_metadata={"retry_count": 1},
    )
    create_action_verification(
        session,
        action_execution_id=execution.id,
        verification_status=ActionVerificationStatus.PASSED,
        verifier_type="policy-engine",
        summary="Seeded verification passed.",
        evidence={"latency_delta_ms": -112},
        verified_at=utcnow() - timedelta(minutes=5),
    )


def _seed_communication(session: Session, context: ResolvedDemoContext) -> None:
    thread_count = session.scalar(
        select(func.count(CommunicationThread.id)).where(
            CommunicationThread.project_id == context.project_id
        )
    )
    if thread_count:
        return

    support_thread = create_thread(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        thread_type=CommunicationThreadType.SUPPORT,
        title="Traffic spike review",
        summary="Client asked for confirmation on the last traffic anomaly.",
        participants=["Nadia Rao", "Marcus Hale"],
        tags=["traffic", "review"],
    )
    post_message(
        session,
        thread_id=support_thread.id,
        actor_role=CommunicationAuthorRole.CLIENT,
        actor_name="Nadia Rao",
        body=(
            "We saw the p95 jump during the campaign launch. "
            "Can you confirm whether the autoscaling change is still in effect?"
        ),
    )
    post_message(
        session,
        thread_id=support_thread.id,
        actor_role=CommunicationAuthorRole.OPERATOR,
        actor_name="Marcus Hale",
        body=(
            "Yes. We kept the scale-up profile active and queued a cache warm-up "
            "for the next burst window."
        ),
    )

    incident_thread = create_thread(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        thread_type=CommunicationThreadType.INCIDENT,
        title="Deployment anomaly discussion",
        summary="Shared incident thread for the current degraded deployment.",
        participants=["Nadia Rao", "Marcus Hale"],
        tags=["incident", "deployment"],
        status=CommunicationThreadStatus.MONITORING,
        related_entity_type="incident",
        related_entity_id=f"{context.project_slug}-incident-1",
    )
    post_message(
        session,
        thread_id=incident_thread.id,
        actor_role=CommunicationAuthorRole.SYSTEM,
        actor_name="AegisCloud System",
        body=(
            "Incident declared. Blast radius limited to recommendation search "
            "and checkout fallback."
        ),
    )

    release_thread = create_thread(
        session,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        thread_type=CommunicationThreadType.RELEASE,
        title="Maintenance and release notice",
        summary="Window scheduled for 02:30 UTC with no expected customer downtime.",
        participants=["Platform team", "Customer stakeholders"],
        tags=["maintenance", "release"],
        status=CommunicationThreadStatus.SCHEDULED,
    )
    post_message(
        session,
        thread_id=release_thread.id,
        actor_role=CommunicationAuthorRole.OPERATOR,
        actor_name="Marcus Hale",
        body=(
            "We are scheduling a controlled release window to promote the new "
            "ranking model and refresh the runtime graph baselines."
        ),
    )


def _seed_audit(session: Session, context: ResolvedDemoContext) -> None:
    audit_count = session.scalar(
        select(func.count(AuditEvent.id)).where(AuditEvent.project_id == context.project_id)
    )
    if audit_count:
        return

    record_audit_event(
        session,
        actor_type="operator",
        actor_id="seed-operator",
        action="deploy.release.promoted",
        target_type="project",
        target_id=context.project_id,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        summary="Seeded release promotion.",
        payload={"release": "2026.03.12-rc1"},
    )
    record_audit_event(
        session,
        actor_type="operator",
        actor_id="seed-operator",
        action="policy.violation.reviewed",
        target_type="project",
        target_id=context.project_id,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        severity="warning",
        summary="Seeded policy review event.",
        payload={"policy": "cloud-risk-threshold"},
    )
    record_audit_event(
        session,
        actor_type="client",
        actor_id="seed-client",
        action="approval.change.accepted",
        target_type="project",
        target_id=context.project_id,
        tenant_id=context.tenant_id,
        workspace_id=context.workspace_id,
        project_id=context.project_id,
        environment_id=context.environment_id,
        summary="Seeded approval acceptance.",
        payload={"action_type": "deployment.rollback"},
    )


def ensure_demo_seed_data(session: Session) -> list[ResolvedDemoContext]:
    contexts = ensure_demo_contexts(session)
    _seed_demo_identities(session, contexts)
    for context in contexts:
        _seed_api_keys(session, context)
        _seed_telemetry(session, context)
        _seed_billing(session, context)
        _seed_runtime_and_orchestration(session, context)
        _seed_communication(session, context)
        _seed_audit(session, context)
    session.flush()
    return contexts


def get_demo_context_for_project_slug(
    session: Session,
    *,
    project_slug: str,
) -> ResolvedDemoContext | None:
    for context in ensure_demo_contexts(session):
        if context.project_slug == project_slug:
            return context
    return None
