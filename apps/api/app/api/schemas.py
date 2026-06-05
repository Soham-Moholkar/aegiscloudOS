"""Pydantic request and response models."""

from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field
from services.auth.models import ApiKeyKind
from services.billing.models import CostSource, InvoiceLineItemType, InvoiceStatus
from services.mcp.models import MCPServerStatus
from services.orchestration.models import (
    ActionExecutionStatus,
    ActionVerificationStatus,
    ApprovalState,
    RiskLevel,
)
from services.projects.models import OwnershipMode
from services.providers.models import CapabilityMaturity
from services.runtime_graph.models import RuntimeGraphHealth, RuntimeGraphNodeType
from services.savings.models import SavingsBaselineKind
from services.telemetry.models import TelemetrySource


class HealthResponse(BaseModel):
    status: str
    app: str
    environment: str


class BootstrapFoundationRequest(BaseModel):
    tenant_name: str = Field(min_length=2, max_length=120)
    workspace_name: str = Field(min_length=2, max_length=120)
    project_name: str = Field(min_length=2, max_length=120)
    environment_name: str = Field(min_length=2, max_length=120)
    ownership_mode: OwnershipMode = OwnershipMode.MODE_B
    provider: str = Field(default="aws", min_length=2, max_length=64)
    region: str | None = Field(default="us-east-1", max_length=64)
    tenant_slug: str | None = Field(default=None, max_length=120)
    workspace_slug: str | None = Field(default=None, max_length=120)
    project_slug: str | None = Field(default=None, max_length=120)
    environment_slug: str | None = Field(default=None, max_length=120)
    project_description: str | None = Field(default=None, max_length=400)
    is_production: bool = True


class FoundationBootstrapResponse(BaseModel):
    tenant_id: str
    tenant_slug: str
    workspace_id: str
    workspace_slug: str
    project_id: str
    project_slug: str
    environment_id: str
    environment_slug: str
    ownership_mode: OwnershipMode


class CreateSessionRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    subject_id: str = Field(min_length=2, max_length=120)
    subject_email: EmailStr | None = None
    scopes: list[str] = Field(default_factory=list)


class SessionResponse(BaseModel):
    session_id: str
    session_token: str
    expires_at: str
    subject_id: str
    scopes: list[str]


class CreateApiKeyRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    key_kind: ApiKeyKind
    label: str = Field(min_length=2, max_length=120)
    scopes: list[str] = Field(default_factory=list)


class ApiKeyResponse(BaseModel):
    api_key_id: str
    key_kind: ApiKeyKind
    key_prefix: str
    raw_key: str
    scopes: list[str]
    project_id: str
    environment_id: str | None


class TelemetryEventInput(BaseModel):
    event_name: str = Field(min_length=1, max_length=120)
    occurred_at: datetime
    properties: dict[str, object] = Field(default_factory=dict)
    correlation_id: str | None = Field(default=None, max_length=120)
    request_id: str | None = Field(default=None, max_length=120)
    session_id: str | None = Field(default=None, max_length=120)


class TelemetryBatchRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    events: list[TelemetryEventInput] = Field(min_length=1)


class OTLPTraceIngestRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    resource_spans: list[dict[str, object]] = Field(
        alias="resourceSpans",
        default_factory=list,
        min_length=1,
    )


class TelemetryIngestResponse(BaseModel):
    accepted: int
    source: TelemetrySource
    project_id: str


class DashboardOverviewResponse(BaseModel):
    project_id: str
    total_events: int
    web_events: int
    server_events: int
    custom_events: int
    recent_event_names: list[str]


class DashboardEventResponse(BaseModel):
    id: str
    source: TelemetrySource
    event_name: str
    occurred_at: str
    received_at: str
    correlation_id: str | None
    properties: dict[str, object]


class CreateCostRecordRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    ownership_mode: OwnershipMode
    cost_source: CostSource
    provider: str = Field(min_length=1, max_length=120)
    category: str = Field(min_length=1, max_length=120)
    usage_quantity: float = Field(ge=0)
    usage_unit: str = Field(min_length=1, max_length=32)
    gross_cost_usd: float = Field(ge=0)
    net_cost_usd: float = Field(ge=0)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    recorded_at: datetime | None = None
    resource_ref: str | None = Field(default=None, max_length=255)
    description: str | None = Field(default=None, max_length=400)
    attributes: dict[str, object] = Field(default_factory=dict)


class CostRecordResponse(BaseModel):
    cost_record_id: str
    project_id: str
    ownership_mode: OwnershipMode
    cost_source: CostSource
    gross_cost_usd: float
    net_cost_usd: float
    recorded_at: str


class CreateSavingsBaselineRequest(BaseModel):
    model_config = {"protected_namespaces": ()}

    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    ownership_mode: OwnershipMode
    baseline_kind: SavingsBaselineKind
    model_key: str = Field(min_length=1, max_length=120)
    reference_window_days: int = Field(ge=1, le=365)
    parameters: dict[str, object] = Field(default_factory=dict)
    notes: str | None = Field(default=None, max_length=400)


class SavingsBaselineResponse(BaseModel):
    model_config = {"protected_namespaces": ()}

    baseline_model_id: str
    project_id: str
    ownership_mode: OwnershipMode
    baseline_kind: SavingsBaselineKind
    model_key: str


class CreateSavingsRecordRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    baseline_model_id: str | None = None
    ownership_mode: OwnershipMode
    category: str = Field(min_length=1, max_length=120)
    gross_cost_usd: float = Field(ge=0)
    optimized_cost_usd: float = Field(ge=0)
    savings_usd: float | None = Field(default=None, ge=0)
    recorded_at: datetime | None = None
    attributes: dict[str, object] = Field(default_factory=dict)


class SavingsRecordResponse(BaseModel):
    savings_record_id: str
    project_id: str
    category: str
    savings_usd: float
    savings_ratio: float


class TrainFinanceMLPipelineRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    persist_artifact: bool = True


class FinanceMLModelCardResponse(BaseModel):
    key: str
    algorithm: str
    trained_on_records: int
    quality_score: float
    drift_score: float
    status: str
    summary: str


class FinanceMLPipelineResponse(BaseModel):
    project_id: str
    trained_at: str
    status: str
    sample_count: int
    feature_count: int
    forecast_next_cycle_usd: float
    anomaly_count: int
    optimization_potential_usd: float
    confidence: float
    model_cards: list[FinanceMLModelCardResponse]
    forecast_points: list[dict[str, object]]
    anomalies: list[dict[str, object]]
    recommendations: list[str]
    artifact_path: str | None = None


class CreateInvoiceLineItemInput(BaseModel):
    line_item_type: InvoiceLineItemType
    description: str = Field(min_length=1, max_length=255)
    quantity: float = Field(ge=0)
    unit: str = Field(min_length=1, max_length=32)
    unit_price_usd: float = Field(ge=0)
    amount_usd: float = Field(ge=0)
    attributes: dict[str, object] = Field(default_factory=dict)


class CreateInvoiceRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    ownership_mode: OwnershipMode
    period_start: date
    period_end: date
    status: InvoiceStatus = InvoiceStatus.DRAFT
    currency: str = Field(default="USD", min_length=3, max_length=3)
    invoice_number: str | None = Field(default=None, max_length=40)
    notes: str | None = Field(default=None, max_length=400)
    line_items: list[CreateInvoiceLineItemInput] = Field(min_length=1)


class InvoiceLineItemResponse(BaseModel):
    invoice_line_item_id: str
    line_item_type: InvoiceLineItemType
    description: str
    quantity: float
    unit: str
    unit_price_usd: float
    amount_usd: float
    attributes: dict[str, object]


class InvoiceResponse(BaseModel):
    invoice_id: str
    invoice_number: str
    status: InvoiceStatus
    ownership_mode: OwnershipMode
    period_start: date
    period_end: date
    currency: str
    subtotal_usd: float
    total_savings_usd: float
    total_fees_usd: float
    total_due_usd: float
    line_items: list[InvoiceLineItemResponse]


class BillingModePolicyResponse(BaseModel):
    ownership_mode: OwnershipMode
    platform_fee_rate: float
    ops_fee_rate: float
    commission_rate: float


class BillingOverviewResponse(BaseModel):
    project_id: str
    total_gross_cost_usd: float
    total_net_cost_usd: float
    total_savings_usd: float
    total_due_usd: float
    platform_fees_usd: float
    ops_fees_usd: float
    commission_usd: float
    invoice_count: int
    mode_policy: BillingModePolicyResponse


class InternalBillingInvoiceRowResponse(BaseModel):
    invoice_id: str
    invoice_number: str
    status: InvoiceStatus
    period_start: date
    period_end: date
    total_due_usd: float
    total_savings_usd: float


class InternalBillingReportResponse(BaseModel):
    overview: BillingOverviewResponse
    invoices: list[InternalBillingInvoiceRowResponse]


class CreateRuntimeGraphNodeRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    node_key: str = Field(min_length=1, max_length=120)
    node_type: RuntimeGraphNodeType
    display_name: str = Field(min_length=1, max_length=160)
    provider: str | None = Field(default=None, max_length=120)
    domain: str | None = Field(default=None, max_length=120)
    is_entrypoint: bool = False
    health_status: RuntimeGraphHealth = RuntimeGraphHealth.UNKNOWN
    attributes: dict[str, object] = Field(default_factory=dict)


class RuntimeGraphNodeResponse(BaseModel):
    runtime_node_id: str
    node_key: str
    node_type: RuntimeGraphNodeType
    display_name: str
    provider: str | None
    domain: str | None
    is_entrypoint: bool
    health_status: RuntimeGraphHealth
    attributes: dict[str, object]


class CreateRuntimeGraphEdgeRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    source_node_id: str
    target_node_id: str
    relationship: str = Field(min_length=1, max_length=120)
    attributes: dict[str, object] = Field(default_factory=dict)


class RuntimeGraphEdgeResponse(BaseModel):
    runtime_edge_id: str
    source_node_id: str
    target_node_id: str
    relationship: str
    attributes: dict[str, object]


class RuntimeGraphSnapshotResponse(BaseModel):
    project_id: str
    nodes: list[RuntimeGraphNodeResponse]
    edges: list[RuntimeGraphEdgeResponse]


class CreateProviderCapabilityRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    provider_name: str = Field(min_length=1, max_length=120)
    domain_name: str = Field(min_length=1, max_length=120)
    capability_key: str = Field(min_length=1, max_length=120)
    capability_type: str = Field(min_length=1, max_length=120)
    maturity: CapabilityMaturity = CapabilityMaturity.BETA
    requires_approval: bool = True
    supports_dry_run: bool = True
    connector_key: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=255)
    capability_metadata: dict[str, object] = Field(default_factory=dict)


class ProviderCapabilityResponse(BaseModel):
    capability_id: str
    provider_name: str
    domain_name: str
    capability_key: str
    capability_type: str
    maturity: CapabilityMaturity
    requires_approval: bool
    supports_dry_run: bool
    connector_key: str
    description: str | None
    capability_metadata: dict[str, object]


class CreateMCPServerRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    name: str = Field(min_length=1, max_length=120)
    transport: str = Field(min_length=1, max_length=64)
    endpoint_url: str = Field(min_length=1, max_length=255)
    auth_scheme: str = Field(min_length=1, max_length=64)
    connector_ref: str | None = Field(default=None, max_length=120)
    status: MCPServerStatus = MCPServerStatus.ACTIVE
    capabilities: list[str] = Field(default_factory=list)
    scopes: list[str] = Field(default_factory=list)
    registration_metadata: dict[str, object] = Field(default_factory=dict)


class MCPServerResponse(BaseModel):
    mcp_server_id: str
    name: str
    transport: str
    endpoint_url: str
    auth_scheme: str
    connector_ref: str | None
    status: MCPServerStatus
    capabilities: list[str]
    scopes: list[str]
    registration_metadata: dict[str, object]


class CreateActionPlanRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    runtime_node_id: str | None = None
    capability_id: str | None = None
    mcp_server_id: str | None = None
    action_type: str = Field(min_length=1, max_length=120)
    target_ref: str = Field(min_length=1, max_length=255)
    rationale: str = Field(min_length=1, max_length=400)
    desired_outcome: str | None = Field(default=None, max_length=400)
    risk_level: RiskLevel = RiskLevel.MEDIUM
    approval_state: ApprovalState = ApprovalState.PENDING
    provider_hint: str | None = Field(default=None, max_length=120)
    requested_by_subject: str = Field(min_length=1, max_length=120)
    plan_metadata: dict[str, object] = Field(default_factory=dict)


class ActionPlanResponse(BaseModel):
    action_plan_id: str
    action_type: str
    target_ref: str
    risk_level: RiskLevel
    approval_state: ApprovalState
    requested_by_subject: str


class OrchestrationAIAdvisorRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    action_type: str = Field(min_length=1, max_length=120)
    target_ref: str = Field(min_length=1, max_length=255)
    rationale: str = Field(min_length=1, max_length=700)
    desired_outcome: str | None = Field(default=None, max_length=700)
    risk_level: RiskLevel = RiskLevel.MEDIUM
    approval_state: ApprovalState = ApprovalState.PENDING
    provider_hint: str | None = Field(default=None, max_length=120)
    operator_prompt: str | None = Field(default=None, max_length=700)


class OrchestrationAIAdvisorResponse(BaseModel):
    model: str
    available: bool
    summary: str
    recommendations: list[str] = Field(default_factory=list)
    raw_response: str | None = None


class CreateActionExecutionRequest(BaseModel):
    action_plan_id: str
    status: ActionExecutionStatus = ActionExecutionStatus.PENDING
    executor_kind: str = Field(min_length=1, max_length=120)
    run_reference: str | None = Field(default=None, max_length=255)
    started_at: datetime
    completed_at: datetime | None = None
    execution_metadata: dict[str, object] = Field(default_factory=dict)


class ActionExecutionResponse(BaseModel):
    action_execution_id: str
    action_plan_id: str
    status: ActionExecutionStatus
    executor_kind: str
    run_reference: str | None


class CreateActionVerificationRequest(BaseModel):
    action_execution_id: str
    verification_status: ActionVerificationStatus = ActionVerificationStatus.PENDING
    verifier_type: str = Field(min_length=1, max_length=120)
    summary: str | None = Field(default=None, max_length=400)
    evidence: dict[str, object] = Field(default_factory=dict)
    verified_at: datetime | None = None


class ActionVerificationResponse(BaseModel):
    action_verification_id: str
    action_execution_id: str
    verification_status: ActionVerificationStatus
    verifier_type: str
    summary: str | None


class OrchestrationOverviewResponse(BaseModel):
    project_id: str
    total_action_plans: int
    pending_approvals: int
    running_executions: int
    passed_verifications: int
    runtime_node_count: int
    provider_capability_count: int
    mcp_server_count: int


class PortalAuthLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=120)
    project_slug: str | None = Field(default=None, max_length=120)


class PortalUserResponse(BaseModel):
    user_id: str | None = None
    email: EmailStr
    name: str
    role_label: str
    membership_role: str | None = None
    permissions: list[str] = Field(default_factory=list)


class PortalContextItemResponse(BaseModel):
    tenant_id: str
    tenant_name: str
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


class PortalMetricResponse(BaseModel):
    label: str
    value: str
    detail: str | None = None
    delta: str | None = None
    tone: str = "neutral"


class PortalSeriesPointResponse(BaseModel):
    label: str
    value: float
    compare_value: float | None = None


class PortalItemResponse(BaseModel):
    id: str
    title: str
    subtitle: str | None = None
    detail: str | None = None
    status: str | None = None
    tone: str = "neutral"
    href: str | None = None
    tags: list[str] = Field(default_factory=list)
    metrics: dict[str, object] = Field(default_factory=dict)


class PortalSectionResponse(BaseModel):
    key: str
    title: str
    description: str | None = None
    view: str
    items: list[PortalItemResponse] = Field(default_factory=list)
    series: list[PortalSeriesPointResponse] = Field(default_factory=list)
    columns: list[str] = Field(default_factory=list)
    metadata: dict[str, object] = Field(default_factory=dict)


class PortalPageResponse(BaseModel):
    title: str
    summary: list[PortalMetricResponse]
    alerts: list[PortalItemResponse] = Field(default_factory=list)
    sections: list[PortalSectionResponse]
    active_thread_id: str | None = None


class PortalContextResponse(BaseModel):
    user: PortalUserResponse
    current_context: PortalContextItemResponse
    contexts: list[PortalContextItemResponse]
    notifications: list[PortalItemResponse] = Field(default_factory=list)


class PortalFeatureMutationResponse(BaseModel):
    method: str
    path: str
    purpose: str


class PortalFeatureResponse(BaseModel):
    key: str
    label: str
    group: str
    kind: str
    frontend_href: str
    legacy_section: str | None = None
    backend_page_path: str | None = None
    backend_surface_path: str | None = None
    detail_backend_surface_path: str | None = None
    export_path: str | None = None
    summary: str
    supports_live: bool
    supports_export: bool
    query_params: list[str] = Field(default_factory=list)
    mutations: list[PortalFeatureMutationResponse] = Field(default_factory=list)


class PortalFeatureMapResponse(BaseModel):
    live_stream_path: str
    supports_live_refresh: bool
    feature_count: int
    mutation_count: int
    features: list[PortalFeatureResponse] = Field(default_factory=list)


class PortalAuthResponse(BaseModel):
    session_id: str
    session_token: str
    user: PortalUserResponse
    current_context: PortalContextItemResponse
    contexts: list[PortalContextItemResponse]


class DashboardLegendItemResponse(BaseModel):
    label: str
    data_key: str
    tone: str = "neutral"


class DashboardChartPointResponse(BaseModel):
    label: str
    value: float
    compare_value: float | None = None
    secondary_value: float | None = None
    tertiary_value: float | None = None
    metadata: dict[str, object] = Field(default_factory=dict)


class DashboardChartResponse(BaseModel):
    key: str
    title: str
    description: str | None = None
    variant: str
    unit: str | None = None
    legend: list[DashboardLegendItemResponse] = Field(default_factory=list)
    points: list[DashboardChartPointResponse] = Field(default_factory=list)


class DashboardTableResponse(BaseModel):
    key: str
    title: str
    description: str | None = None
    columns: list[str] = Field(default_factory=list)
    rows: list[PortalItemResponse] = Field(default_factory=list)


class DashboardFeedResponse(BaseModel):
    key: str
    title: str
    description: str | None = None
    items: list[PortalItemResponse] = Field(default_factory=list)


class DashboardRuntimeGraphEdgeResponse(BaseModel):
    id: str
    source: str
    target: str
    relationship: str


class DashboardRuntimeGraphResponse(BaseModel):
    title: str
    description: str | None = None
    nodes: list[PortalItemResponse] = Field(default_factory=list)
    edges: list[DashboardRuntimeGraphEdgeResponse] = Field(default_factory=list)


class DashboardPackageResponse(BaseModel):
    slug: str
    package_name: str
    title: str
    runtime: str
    install_command: str
    bundle_href: str
    detail_href: str
    status: str
    capabilities: list[str] = Field(default_factory=list)


class DashboardDatabaseColumnResponse(BaseModel):
    name: str
    data_type: str
    nullable: bool
    indexed: bool = False
    scope_field: bool = False


class DashboardDatabaseTableResponse(BaseModel):
    name: str
    label: str
    description: str | None = None
    row_count: int
    scoped_row_count: int
    scope_fields: list[str] = Field(default_factory=list)


class DashboardDatabaseRowResponse(BaseModel):
    values: dict[str, str | int | float | bool | None] = Field(default_factory=dict)


class DashboardDatabaseExplorerResponse(BaseModel):
    title: str
    description: str | None = None
    engine: str
    dialect: str
    selected_table: str
    row_limit: int
    note: str | None = None
    tables: list[DashboardDatabaseTableResponse] = Field(default_factory=list)
    columns: list[DashboardDatabaseColumnResponse] = Field(default_factory=list)
    rows: list[DashboardDatabaseRowResponse] = Field(default_factory=list)


class DashboardSurfaceResponse(BaseModel):
    section: str
    title: str
    description: str
    summary: list[PortalMetricResponse] = Field(default_factory=list)
    alerts: list[PortalItemResponse] = Field(default_factory=list)
    charts: list[DashboardChartResponse] = Field(default_factory=list)
    tables: list[DashboardTableResponse] = Field(default_factory=list)
    cards: list[PortalItemResponse] = Field(default_factory=list)
    feed: list[DashboardFeedResponse] = Field(default_factory=list)
    runtime_graph: DashboardRuntimeGraphResponse | None = None
    packages: list[DashboardPackageResponse] = Field(default_factory=list)
    database: DashboardDatabaseExplorerResponse | None = None
    active_thread_id: str | None = None


class PortalLiveEventResponse(BaseModel):
    event: str
    project_id: str
    environment_id: str | None = None
    correlation_id: str
    counters: dict[str, int] = Field(default_factory=dict)
    latest_ids: dict[str, str] = Field(default_factory=dict)


class CreateCommunicationThreadRequest(BaseModel):
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str | None = None
    thread_type: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=2, max_length=160)
    summary: str | None = Field(default=None, max_length=255)
    tags: list[str] = Field(default_factory=list)
    participants: list[str] = Field(default_factory=list)
    related_entity_type: str | None = Field(default=None, max_length=64)
    related_entity_id: str | None = Field(default=None, max_length=120)


class CreateCommunicationMessageRequest(BaseModel):
    actor_name: str = Field(min_length=2, max_length=120)
    actor_role: str = Field(min_length=1, max_length=32)
    body: str = Field(min_length=2, max_length=4000)
    attachments: list[dict[str, object]] = Field(default_factory=list)
