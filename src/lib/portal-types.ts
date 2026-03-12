export interface PortalUser {
  user_id?: string | null;
  email: string;
  name: string;
  role_label: string;
  membership_role?: string | null;
  permissions?: string[];
}

export interface PortalContextItem {
  tenant_id: string;
  tenant_name: string;
  workspace_id: string;
  workspace_name: string;
  workspace_slug: string;
  project_id: string;
  project_name: string;
  project_slug: string;
  environment_id: string;
  environment_name: string;
  environment_slug: string;
  ownership_mode: string;
  provider: string;
  region: string;
}

export interface PortalMetric {
  label: string;
  value: string;
  detail?: string | null;
  delta?: string | null;
  tone: string;
}

export interface PortalItem {
  id: string;
  title: string;
  subtitle?: string | null;
  detail?: string | null;
  status?: string | null;
  tone: string;
  href?: string | null;
  tags: string[];
  metrics: Record<string, unknown>;
}

export interface PortalSeriesPoint {
  label: string;
  value: number;
  compare_value?: number | null;
}

export interface PortalSection {
  key: string;
  title: string;
  description?: string | null;
  view: string;
  items: PortalItem[];
  series: PortalSeriesPoint[];
  columns: string[];
  metadata: Record<string, unknown>;
}

export interface PortalPageDocument {
  title: string;
  summary: PortalMetric[];
  alerts: PortalItem[];
  sections: PortalSection[];
  active_thread_id?: string | null;
}

export interface PortalContextDocument {
  user: PortalUser;
  current_context: PortalContextItem;
  contexts: PortalContextItem[];
  notifications: PortalItem[];
}

export interface PortalAuthResponse {
  session_id: string;
  session_token: string;
  user: PortalUser;
  current_context: PortalContextItem;
  contexts: PortalContextItem[];
}

export interface PortalApiKeyResult {
  api_key_id: string;
  key_kind: string;
  key_prefix: string;
  raw_key: string;
  scopes: string[];
  project_id: string;
  environment_id?: string | null;
}
