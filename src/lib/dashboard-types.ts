import type { PortalItem, PortalMetric } from "@/lib/portal-types";

export interface DashboardLegendItem {
  label: string;
  data_key: string;
  tone: string;
}

export interface DashboardChartPoint {
  label: string;
  value: number;
  compare_value?: number | null;
  secondary_value?: number | null;
  tertiary_value?: number | null;
  metadata: Record<string, unknown>;
}

export interface DashboardChart {
  key: string;
  title: string;
  description?: string | null;
  variant: string;
  unit?: string | null;
  legend: DashboardLegendItem[];
  points: DashboardChartPoint[];
}

export interface DashboardTable {
  key: string;
  title: string;
  description?: string | null;
  columns: string[];
  rows: PortalItem[];
}

export interface DashboardFeed {
  key: string;
  title: string;
  description?: string | null;
  items: PortalItem[];
}

export interface DashboardRuntimeGraphEdge {
  id: string;
  source: string;
  target: string;
  relationship: string;
}

export interface DashboardRuntimeGraph {
  title: string;
  description?: string | null;
  nodes: PortalItem[];
  edges: DashboardRuntimeGraphEdge[];
}

export interface DashboardPackage {
  slug: string;
  package_name: string;
  title: string;
  runtime: string;
  install_command: string;
  bundle_href: string;
  detail_href: string;
  status: string;
  capabilities: string[];
}

export interface DashboardDatabaseColumn {
  name: string;
  data_type: string;
  nullable: boolean;
  indexed: boolean;
  scope_field: boolean;
}

export interface DashboardDatabaseTable {
  name: string;
  label: string;
  description?: string | null;
  row_count: number;
  scoped_row_count: number;
  scope_fields: string[];
}

export interface DashboardDatabaseRow {
  values: Record<string, string | number | boolean | null>;
}

export interface DashboardDatabaseExplorer {
  title: string;
  description?: string | null;
  engine: string;
  dialect: string;
  selected_table: string;
  row_limit: number;
  note?: string | null;
  tables: DashboardDatabaseTable[];
  columns: DashboardDatabaseColumn[];
  rows: DashboardDatabaseRow[];
}

export interface DashboardSurfaceDocument {
  section: string;
  title: string;
  description: string;
  summary: PortalMetric[];
  alerts: PortalItem[];
  charts: DashboardChart[];
  tables: DashboardTable[];
  cards: PortalItem[];
  feed: DashboardFeed[];
  runtime_graph?: DashboardRuntimeGraph | null;
  packages: DashboardPackage[];
  database?: DashboardDatabaseExplorer | null;
  active_thread_id?: string | null;
}
