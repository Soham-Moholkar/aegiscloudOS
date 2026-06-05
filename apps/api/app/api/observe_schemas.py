"""Typed schemas for observability console APIs."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class ObserveMetric(BaseModel):
    label: str
    value: str
    detail: str | None = None
    delta: str | None = None
    tone: str


class ObserveHealthCell(BaseModel):
    id: str
    label: str
    value: str
    detail: str | None = None
    tone: str
    kind: str
    href: str | None = None


class ObserveChartPoint(BaseModel):
    label: str
    value: float
    compare_value: float | None = None
    secondary_value: float | None = None


class ObserveChart(BaseModel):
    key: str
    title: str
    variant: str
    unit: str | None = None
    description: str | None = None
    points: list[ObserveChartPoint]


class ObserveRegionStat(BaseModel):
    id: str
    label: str
    code: str
    country_code: str
    city: str
    latitude: float
    longitude: float
    x: float
    y: float
    traffic: int
    sessions: int
    latency_ms: float
    error_rate: float
    problem_count: int
    hosts: int
    clusters: int
    provider: str
    tone: str
    href: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class ObserveActivityItem(BaseModel):
    id: str
    title: str
    detail: str | None = None
    tone: str
    href: str | None = None
    subtitle: str | None = None


class ObserveProblem(BaseModel):
    id: str
    title: str
    severity: str
    status: str
    impact_summary: str
    entity_name: str
    entity_href: str | None = None
    summary: str
    trace_id: str | None = None
    log_query: str | None = None
    topology_node_id: str | None = None
    tags: list[str]
    metrics: dict[str, Any]


class ObserveProblemOpsItem(BaseModel):
    id: str
    label: str
    value: str
    detail: str | None = None
    tone: str
    href: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class ObserveService(BaseModel):
    id: str
    title: str
    category: str
    provider: str
    health: str
    avg_latency_ms: float
    throughput: int
    error_rate: float
    deployment: str
    routes: list[str]
    dependencies: list[str]
    entrypoint: bool
    href: str


class ObserveTraceSpan(BaseModel):
    id: str
    name: str
    service: str
    start_ms: float
    duration_ms: float
    status: str


class ObserveTrace(BaseModel):
    id: str
    title: str
    service_id: str | None = None
    service_name: str
    route: str
    latency_ms: int
    status_code: int
    span_count: int
    spans: list[ObserveTraceSpan]
    href: str


class ObserveTopologyNode(BaseModel):
    id: str
    label: str
    kind: str
    health: str
    group: str
    href: str | None = None
    x: float
    y: float
    size: str = "md"
    metrics: dict[str, Any] = Field(default_factory=dict)
    tags: list[str] = Field(default_factory=list)


class ObserveTopologyEdge(BaseModel):
    id: str
    source: str
    target: str
    relationship: str
    health: str
    direction: str = "directed"
    weight: float = 1.0
    metrics: dict[str, Any] = Field(default_factory=dict)


class ObserveGraphCluster(BaseModel):
    key: str
    label: str
    tone: str
    node_ids: list[str]


class ObserveGraphView(BaseModel):
    key: str
    label: str
    description: str | None = None
    nodes: list[ObserveTopologyNode]
    edges: list[ObserveTopologyEdge]
    clusters: list[ObserveGraphCluster] = Field(default_factory=list)
    filters: list[str] = Field(default_factory=list)
    summary: list[ObserveMetric] = Field(default_factory=list)
    focus_node_id: str | None = None
    legend: list[str] = Field(default_factory=list)
    inspector: dict[str, Any] | None = None


class ObserveTopologyGraph(BaseModel):
    nodes: list[ObserveTopologyNode]
    edges: list[ObserveTopologyEdge]
    summary: list[ObserveMetric]
    clusters: list[ObserveGraphCluster] = Field(default_factory=list)
    filters: list[str] = Field(default_factory=list)
    focus_node_id: str | None = None
    legend: list[str] = Field(default_factory=list)
    views: list[ObserveGraphView] = Field(default_factory=list)
    inspector: dict[str, Any] | None = None


class ObserveInfraEntity(BaseModel):
    id: str
    label: str
    kind: str
    health: str
    cpu: int
    memory: int
    zone: str


class ObserveInfraGroup(BaseModel):
    key: str
    title: str
    items: list[ObserveInfraEntity]


class ObserveLogFacetValue(BaseModel):
    label: str
    value: int
    tone: str


class ObserveLogRecord(BaseModel):
    id: str
    timestamp: str
    level: str
    service: str
    route: str
    message: str
    trace_id: str | None = None
    attributes: dict[str, Any]


class ObserveProcessFlow(BaseModel):
    id: str
    source_label: str
    target_label: str
    direction: str
    transfer_kbps: float
    retransmits: int
    connectivity: str
    trace_count: int
    latency_ms: float
    href: str | None = None


class ObserveSavedFilter(BaseModel):
    label: str
    query: str


class ObserveKubernetesQuotaRow(BaseModel):
    namespace: str
    resource: str
    used: float
    limit: float
    unit: str
    utilization: float


class ObserveCloudAccountSummary(BaseModel):
    id: str
    label: str
    provider: str
    region: str
    instances: int
    healthy: bool
    error_count: int
    cost_window_usd: float
    href: str


class ObserveMapMode(BaseModel):
    key: str
    label: str
    summary: list[ObserveMetric]
    regions: list[ObserveRegionStat]


class ObserveDashboardSummary(BaseModel):
    id: str
    slug: str
    title: str
    description: str | None = None
    tags: list[str]
    widget_count: int
    is_default: bool
    updated_at: str
    href: str


class ObserveWidgetLibraryItem(BaseModel):
    key: str
    title: str
    source_app: str
    source_ref: str
    visualization: str


class ObserveDashboardWidgetGrid(BaseModel):
    x: int
    y: int
    w: int
    h: int
    position: int


class ObserveDashboardWidget(BaseModel):
    id: str
    title: str
    description: str | None = None
    widget_type: str
    source_app: str | None = None
    source_ref: str | None = None
    visualization: str
    grid: ObserveDashboardWidgetGrid
    points: list[ObserveChartPoint]
    rows: list[dict[str, Any]]
    config: dict[str, Any]


class ObserveNotebookSummary(BaseModel):
    id: str
    slug: str
    title: str
    summary: str | None = None
    tags: list[str]
    href: str
    updated_at: str


class ObserveNotebookDetail(BaseModel):
    id: str
    slug: str
    title: str
    summary: str | None = None
    tags: list[str]
    sections: list[dict[str, Any]]
    updated_at: str


class ObserveHomeHighlights(BaseModel):
    infra: list[ObserveInfraGroup]
    default_dashboard: dict[str, Any] | None = None


class ObserveHomeResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    charts: list[ObserveChart]
    problems: list[ObserveProblem]
    services: list[ObserveService]
    dashboards: list[ObserveDashboardSummary]
    activity: list[ObserveActivityItem]
    highlights: ObserveHomeHighlights
    health_cells: list[ObserveHealthCell] = Field(default_factory=list)
    problem_regions: list[ObserveRegionStat] = Field(default_factory=list)


class ObserveProblemsResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    charts: list[ObserveChart]
    problems: list[ObserveProblem]
    activity: list[ObserveActivityItem]
    regions: list[ObserveRegionStat] = Field(default_factory=list)
    triage_lanes: list[ObserveProblemOpsItem] = Field(default_factory=list)
    impacted_services: list[ObserveProblemOpsItem] = Field(default_factory=list)
    runbooks: list[ObserveProblemOpsItem] = Field(default_factory=list)
    automation_queue: list[ObserveProblemOpsItem] = Field(default_factory=list)


class ObserveProblemDetailResponse(BaseModel):
    title: str
    problem: ObserveProblem
    summary: list[ObserveMetric]
    timeline: list[ObserveActivityItem]
    guides: list[str]
    related_services: list[ObserveService]
    related_traces: list[ObserveTrace]
    regions: list[ObserveRegionStat] = Field(default_factory=list)


class ObserveServicesResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    charts: list[ObserveChart]
    services: list[ObserveService]
    health_cells: list[ObserveHealthCell] = Field(default_factory=list)


class ObserveServiceDependency(BaseModel):
    id: str
    label: str
    relationship: str
    href: str


class ObserveServiceDetailResponse(BaseModel):
    title: str
    service: ObserveService
    summary: list[ObserveMetric]
    charts: list[ObserveChart]
    dependencies: list[ObserveServiceDependency]
    traces: list[ObserveTrace]
    deployments: list[ObserveActivityItem]
    related_problems: list[ObserveProblem] = Field(default_factory=list)
    topology_href: str | None = None
    logs_href: str | None = None


class ObserveTracesResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    charts: list[ObserveChart]
    traces: list[ObserveTrace]
    distribution_chart: ObserveChart | None = None


class ObserveTraceDetailResponse(BaseModel):
    title: str
    trace: ObserveTrace
    summary: list[ObserveMetric]
    waterfall: list[ObserveTraceSpan]
    related_logs: list[ObserveLogRecord]
    related_service_href: str | None = None
    process_graph_href: str | None = None
    problem_href: str | None = None


class ObserveTopologyResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    graph: ObserveTopologyGraph
    taxonomy: list[ObserveMetric] = Field(default_factory=list)


class ObserveInfraResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    charts: list[ObserveChart]
    groups: list[ObserveInfraGroup]
    health_cells: list[ObserveHealthCell] = Field(default_factory=list)


class ObserveLogsResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    charts: list[ObserveChart]
    facets: dict[str, list[ObserveLogFacetValue]]
    records: list[ObserveLogRecord]
    saved_filters: list[ObserveSavedFilter] = Field(default_factory=list)
    query_hint: str | None = None


class ObserveProcessesResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    graph: ObserveTopologyGraph
    flows: list[ObserveProcessFlow]
    charts: list[ObserveChart]
    inspector: dict[str, Any] | None = None


class ObserveInfraKubernetesResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    charts: list[ObserveChart]
    clusters: list[dict[str, Any]]
    workloads: list[dict[str, Any]]
    quotas: list[ObserveKubernetesQuotaRow]


class ObserveInfraCloudResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    charts: list[ObserveChart]
    accounts: list[ObserveCloudAccountSummary]
    services: list[ObserveInfraEntity]
    regions: list[ObserveRegionStat]


class ObserveMapResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    default_mode: str
    legend: list[str]
    modes: list[ObserveMapMode]


class ObserveMapRegionDetailResponse(BaseModel):
    title: str
    mode: str
    region: ObserveRegionStat
    peers: list[ObserveRegionStat]
    summary: list[ObserveMetric]


class ObserveDashboardsResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    dashboards: list[ObserveDashboardSummary]
    widget_library: list[ObserveWidgetLibraryItem]


class ObserveDashboardDetailResponse(BaseModel):
    title: str
    dashboard: ObserveDashboardSummary
    variables: dict[str, Any]
    saved_filters: dict[str, Any]
    widgets: list[ObserveDashboardWidget]
    widget_library: list[ObserveWidgetLibraryItem]


class ObserveNotebooksResponse(BaseModel):
    title: str
    summary: list[ObserveMetric]
    notebooks: list[ObserveNotebookSummary]


class ObserveNotebookDetailResponse(BaseModel):
    title: str
    notebook: ObserveNotebookDetail


class CreateObserveDashboardRequest(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=600)
    project_id: str | None = None
    environment_id: str | None = None
    variables: dict[str, Any] = Field(default_factory=dict)
    saved_filters: dict[str, Any] = Field(default_factory=dict)


class UpdateObserveDashboardRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=600)
    variables: dict[str, Any] | None = None
    saved_filters: dict[str, Any] | None = None


class CreateObserveDashboardWidgetRequest(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    widget_type: str = Field(min_length=2, max_length=48)
    description: str | None = Field(default=None, max_length=600)
    source_app: str | None = Field(default=None, max_length=64)
    source_ref: str | None = Field(default=None, max_length=160)
    visualization: str = Field(default="timeseries", max_length=48)
    grid_x: int = 0
    grid_y: int = 0
    grid_w: int = 6
    grid_h: int = 3
    query_state: dict[str, Any] = Field(default_factory=dict)
    config: dict[str, Any] = Field(default_factory=dict)


class UpdateObserveDashboardWidgetRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=600)
    visualization: str | None = Field(default=None, max_length=48)
    grid_x: int | None = None
    grid_y: int | None = None
    grid_w: int | None = None
    grid_h: int | None = None
    position: int | None = None
    query_state: dict[str, Any] | None = None
    config: dict[str, Any] | None = None


class PinObserveWidgetRequest(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    source_app: str = Field(min_length=2, max_length=64)
    source_ref: str = Field(min_length=2, max_length=160)
    visualization: str = Field(default="timeseries", max_length=48)
    config: dict[str, Any] = Field(default_factory=dict)
