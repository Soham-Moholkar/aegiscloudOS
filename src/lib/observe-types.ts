export interface ObserveMetric {
  label: string;
  value: string;
  detail?: string | null;
  delta?: string | null;
  tone: string;
}

export interface ObserveHealthCell {
  id: string;
  label: string;
  value: string;
  detail?: string | null;
  tone: string;
  kind: string;
  href?: string | null;
}

export interface ObserveChartPoint {
  label: string;
  value: number;
  compare_value?: number | null;
  secondary_value?: number | null;
}

export interface ObserveChart {
  key: string;
  title: string;
  variant: string;
  unit?: string | null;
  description?: string | null;
  points: ObserveChartPoint[];
}

export interface ObserveRegionStat {
  id: string;
  label: string;
  code: string;
  country_code: string;
  city: string;
  latitude: number;
  longitude: number;
  x: number;
  y: number;
  traffic: number;
  sessions: number;
  latency_ms: number;
  error_rate: number;
  problem_count: number;
  hosts: number;
  clusters: number;
  provider: string;
  tone: string;
  href?: string | null;
  metadata: Record<string, unknown>;
}

export interface ObserveActivityItem {
  id: string;
  title: string;
  detail?: string | null;
  tone: string;
  href?: string | null;
  subtitle?: string | null;
}

export interface ObserveProblem {
  id: string;
  title: string;
  severity: string;
  status: string;
  impact_summary: string;
  entity_name: string;
  entity_href?: string | null;
  summary: string;
  trace_id?: string | null;
  log_query?: string | null;
  topology_node_id?: string | null;
  tags: string[];
  metrics: Record<string, unknown>;
}

export interface ObserveProblemOpsItem {
  id: string;
  label: string;
  value: string;
  detail?: string | null;
  tone: string;
  href?: string | null;
  metadata: Record<string, unknown>;
}

export interface ObserveService {
  id: string;
  title: string;
  category: string;
  provider: string;
  health: string;
  avg_latency_ms: number;
  throughput: number;
  error_rate: number;
  deployment: string;
  routes: string[];
  dependencies: string[];
  entrypoint: boolean;
  href: string;
}

export interface ObserveTraceSpan {
  id: string;
  name: string;
  service: string;
  start_ms: number;
  duration_ms: number;
  status: string;
}

export interface ObserveTrace {
  id: string;
  title: string;
  service_id?: string | null;
  service_name: string;
  route: string;
  latency_ms: number;
  status_code: number;
  span_count: number;
  spans: ObserveTraceSpan[];
  href: string;
}

export interface ObserveTopologyNode {
  id: string;
  label: string;
  kind: string;
  health: string;
  group: string;
  href?: string | null;
  x: number;
  y: number;
  size: string;
  metrics: Record<string, unknown>;
  tags: string[];
}

export interface ObserveTopologyEdge {
  id: string;
  source: string;
  target: string;
  relationship: string;
  health: string;
  direction: string;
  weight: number;
  metrics: Record<string, unknown>;
}

export interface ObserveGraphCluster {
  key: string;
  label: string;
  tone: string;
  node_ids: string[];
}

export interface ObserveGraphView {
  key: string;
  label: string;
  description?: string | null;
  nodes: ObserveTopologyNode[];
  edges: ObserveTopologyEdge[];
  clusters: ObserveGraphCluster[];
  filters: string[];
  summary: ObserveMetric[];
  focus_node_id?: string | null;
  legend: string[];
  inspector?: Record<string, unknown> | null;
}

export interface ObserveTopologyGraph {
  nodes: ObserveTopologyNode[];
  edges: ObserveTopologyEdge[];
  summary: ObserveMetric[];
  clusters: ObserveGraphCluster[];
  filters: string[];
  focus_node_id?: string | null;
  legend: string[];
  views: ObserveGraphView[];
  inspector?: Record<string, unknown> | null;
}

export interface ObserveInfraEntity {
  id: string;
  label: string;
  kind: string;
  health: string;
  cpu: number;
  memory: number;
  zone: string;
}

export interface ObserveInfraGroup {
  key: string;
  title: string;
  items: ObserveInfraEntity[];
}

export interface ObserveLogFacetValue {
  label: string;
  value: number;
  tone: string;
}

export interface ObserveLogRecord {
  id: string;
  timestamp: string;
  level: string;
  service: string;
  route: string;
  message: string;
  trace_id?: string | null;
  attributes: Record<string, unknown>;
}

export interface ObserveProcessFlow {
  id: string;
  source_label: string;
  target_label: string;
  direction: string;
  transfer_kbps: number;
  retransmits: number;
  connectivity: string;
  trace_count: number;
  latency_ms: number;
  href?: string | null;
}

export interface ObserveSavedFilter {
  label: string;
  query: string;
}

export interface ObserveKubernetesQuotaRow {
  namespace: string;
  resource: string;
  used: number;
  limit: number;
  unit: string;
  utilization: number;
}

export interface ObserveCloudAccountSummary {
  id: string;
  label: string;
  provider: string;
  region: string;
  instances: number;
  healthy: boolean;
  error_count: number;
  cost_window_usd: number;
  href: string;
}

export interface ObserveMapMode {
  key: string;
  label: string;
  summary: ObserveMetric[];
  regions: ObserveRegionStat[];
}

export interface ObserveDashboardSummary {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  tags: string[];
  widget_count: number;
  is_default: boolean;
  updated_at: string;
  href: string;
}

export interface ObserveWidgetLibraryItem {
  key: string;
  title: string;
  source_app: string;
  source_ref: string;
  visualization: string;
}

export interface ObserveDashboardWidgetGrid {
  x: number;
  y: number;
  w: number;
  h: number;
  position: number;
}

export interface ObserveDashboardWidget {
  id: string;
  title: string;
  description?: string | null;
  widget_type: string;
  source_app?: string | null;
  source_ref?: string | null;
  visualization: string;
  grid: ObserveDashboardWidgetGrid;
  points: ObserveChartPoint[];
  rows: Array<Record<string, unknown>>;
  config: Record<string, unknown>;
}

export interface ObserveNotebookSummary {
  id: string;
  slug: string;
  title: string;
  summary?: string | null;
  tags: string[];
  href: string;
  updated_at: string;
}

export interface ObserveNotebookDetail {
  id: string;
  slug: string;
  title: string;
  summary?: string | null;
  tags: string[];
  sections: Array<Record<string, unknown>>;
  updated_at: string;
}

export interface ObserveHomeResponse {
  title: string;
  summary: ObserveMetric[];
  charts: ObserveChart[];
  problems: ObserveProblem[];
  services: ObserveService[];
  dashboards: ObserveDashboardSummary[];
  activity: ObserveActivityItem[];
  highlights: {
    infra: ObserveInfraGroup[];
    default_dashboard?: {
      dashboard: ObserveDashboardSummary;
      widgets: ObserveDashboardWidget[];
    } | null;
  };
  health_cells: ObserveHealthCell[];
  problem_regions: ObserveRegionStat[];
}

export interface ObserveProblemsResponse {
  title: string;
  summary: ObserveMetric[];
  charts: ObserveChart[];
  problems: ObserveProblem[];
  activity: ObserveActivityItem[];
  regions: ObserveRegionStat[];
  triage_lanes: ObserveProblemOpsItem[];
  impacted_services: ObserveProblemOpsItem[];
  runbooks: ObserveProblemOpsItem[];
  automation_queue: ObserveProblemOpsItem[];
}

export interface ObserveProblemDetailResponse {
  title: string;
  problem: ObserveProblem;
  summary: ObserveMetric[];
  timeline: ObserveActivityItem[];
  guides: string[];
  related_services: ObserveService[];
  related_traces: ObserveTrace[];
  regions: ObserveRegionStat[];
}

export interface ObserveServicesResponse {
  title: string;
  summary: ObserveMetric[];
  charts: ObserveChart[];
  services: ObserveService[];
  health_cells: ObserveHealthCell[];
}

export interface ObserveServiceDetailResponse {
  title: string;
  service: ObserveService;
  summary: ObserveMetric[];
  charts: ObserveChart[];
  dependencies: Array<{
    id: string;
    label: string;
    relationship: string;
    href: string;
  }>;
  traces: ObserveTrace[];
  deployments: ObserveActivityItem[];
  related_problems: ObserveProblem[];
  topology_href?: string | null;
  logs_href?: string | null;
}

export interface ObserveTracesResponse {
  title: string;
  summary: ObserveMetric[];
  charts: ObserveChart[];
  traces: ObserveTrace[];
  distribution_chart?: ObserveChart | null;
}

export interface ObserveTraceDetailResponse {
  title: string;
  trace: ObserveTrace;
  summary: ObserveMetric[];
  waterfall: ObserveTraceSpan[];
  related_logs: ObserveLogRecord[];
  related_service_href?: string | null;
  process_graph_href?: string | null;
  problem_href?: string | null;
}

export interface ObserveTopologyResponse {
  title: string;
  summary: ObserveMetric[];
  graph: ObserveTopologyGraph;
  taxonomy: ObserveMetric[];
}

export interface ObserveInfraResponse {
  title: string;
  summary: ObserveMetric[];
  charts: ObserveChart[];
  groups: ObserveInfraGroup[];
  health_cells: ObserveHealthCell[];
}

export interface ObserveLogsResponse {
  title: string;
  summary: ObserveMetric[];
  charts: ObserveChart[];
  facets: Record<string, ObserveLogFacetValue[]>;
  records: ObserveLogRecord[];
  saved_filters: ObserveSavedFilter[];
  query_hint?: string | null;
}

export interface ObserveProcessesResponse {
  title: string;
  summary: ObserveMetric[];
  graph: ObserveTopologyGraph;
  flows: ObserveProcessFlow[];
  charts: ObserveChart[];
  inspector?: Record<string, unknown> | null;
}

export interface ObserveInfraKubernetesResponse {
  title: string;
  summary: ObserveMetric[];
  charts: ObserveChart[];
  clusters: Array<Record<string, unknown>>;
  workloads: Array<Record<string, unknown>>;
  quotas: ObserveKubernetesQuotaRow[];
}

export interface ObserveInfraCloudResponse {
  title: string;
  summary: ObserveMetric[];
  charts: ObserveChart[];
  accounts: ObserveCloudAccountSummary[];
  services: ObserveInfraEntity[];
  regions: ObserveRegionStat[];
}

export interface ObserveMapResponse {
  title: string;
  summary: ObserveMetric[];
  default_mode: string;
  legend: string[];
  modes: ObserveMapMode[];
}

export interface ObserveMapRegionDetailResponse {
  title: string;
  mode: string;
  region: ObserveRegionStat;
  peers: ObserveRegionStat[];
  summary: ObserveMetric[];
}

export interface ObserveDashboardsResponse {
  title: string;
  summary: ObserveMetric[];
  dashboards: ObserveDashboardSummary[];
  widget_library: ObserveWidgetLibraryItem[];
}

export interface ObserveDashboardDetailResponse {
  title: string;
  dashboard: ObserveDashboardSummary;
  variables: Record<string, unknown>;
  saved_filters: Record<string, unknown>;
  widgets: ObserveDashboardWidget[];
  widget_library: ObserveWidgetLibraryItem[];
}

export interface ObserveNotebooksResponse {
  title: string;
  summary: ObserveMetric[];
  notebooks: ObserveNotebookSummary[];
}

export interface ObserveNotebookDetailResponse {
  title: string;
  notebook: ObserveNotebookDetail;
}
