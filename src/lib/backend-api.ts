import fs from "node:fs";
import path from "node:path";

import type {
  PortalApiKeyResult,
  PortalAuthResponse,
  PortalContextDocument,
  PortalItem,
  PortalPageDocument,
} from "@/lib/portal-types";
import type { DashboardSurfaceDocument } from "@/lib/dashboard-types";
import type {
  ObserveDashboardDetailResponse,
  ObserveDashboardsResponse,
  ObserveHomeResponse,
  ObserveInfraCloudResponse,
  ObserveInfraKubernetesResponse,
  ObserveInfraResponse,
  ObserveLogsResponse,
  ObserveMapResponse,
  ObserveNotebookDetailResponse,
  ObserveNotebooksResponse,
  ObserveProblemDetailResponse,
  ObserveProblemsResponse,
  ObserveProcessesResponse,
  ObserveServiceDetailResponse,
  ObserveServicesResponse,
  ObserveTopologyResponse,
  ObserveTraceDetailResponse,
  ObserveTracesResponse,
} from "@/lib/observe-types";

const EXPLICIT_BACKEND_BASE_URL = process.env.AEGISCLOUD_BACKEND_URL?.trim() || null;
const RUNTIME_BACKEND_BASE_URL = (() => {
  if (typeof window !== "undefined") {
    return null;
  }
  try {
    const runtimeManifestPath = path.join(process.cwd(), ".runtime", "current-runtime.json");
    const payload = JSON.parse(fs.readFileSync(runtimeManifestPath, "utf8")) as {
      backend?: { url?: string | null };
    };
    return payload.backend?.url?.trim() || null;
  } catch {
    return null;
  }
})();
const DEFAULT_BACKEND_CANDIDATES = [
  EXPLICIT_BACKEND_BASE_URL,
  RUNTIME_BACKEND_BASE_URL,
  "http://127.0.0.1:8102",
  "http://127.0.0.1:8101",
  "http://127.0.0.1:8100",
  "http://localhost:8102",
  "http://localhost:8101",
  "http://localhost:8100",
].filter((value, index, array): value is string => Boolean(value) && array.indexOf(value) === index);

let preferredBackendBaseUrl = EXPLICIT_BACKEND_BASE_URL ?? RUNTIME_BACKEND_BASE_URL;

async function fetchBackendCandidate(
  baseUrl: string,
  path: string,
  options: RequestInit,
) {
  return fetch(`${baseUrl}/api/v1${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
    signal: AbortSignal.timeout(EXPLICIT_BACKEND_BASE_URL ? 8000 : 2500),
  });
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let detail = "Request failed.";
    try {
      const payload = (await response.json()) as { detail?: string };
      detail = payload.detail ?? detail;
    } catch {
      // ignore parsing errors
    }
    throw new Error(detail);
  }

  return (await response.json()) as T;
}

export async function portalBackendFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const lockedBackendBaseUrl = EXPLICIT_BACKEND_BASE_URL ?? RUNTIME_BACKEND_BASE_URL;
  const candidates = lockedBackendBaseUrl
    ? [lockedBackendBaseUrl]
    : preferredBackendBaseUrl
      ? [
          preferredBackendBaseUrl,
          ...DEFAULT_BACKEND_CANDIDATES.filter((candidate) => candidate !== preferredBackendBaseUrl),
        ]
      : DEFAULT_BACKEND_CANDIDATES;

  let lastError: unknown = null;

  for (const candidate of candidates) {
    try {
      const response = await fetchBackendCandidate(candidate, path, options);
      if (!lockedBackendBaseUrl && response.status >= 500) {
        lastError = new Error(`Backend candidate ${candidate} returned ${response.status}.`);
        continue;
      }
      preferredBackendBaseUrl = candidate;
      return parseResponse<T>(response);
    } catch (error) {
      lastError = error;
      if (lockedBackendBaseUrl) {
        break;
      }
    }
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error("Unable to reach the AegisCloud backend.");
}

export async function loginToPortal(email: string, password: string, projectSlug?: string) {
  return portalBackendFetch<PortalAuthResponse>("/portal-auth/login", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      project_slug: projectSlug ?? null,
    }),
  });
}

export async function logoutFromPortal(sessionToken: string) {
  return portalBackendFetch<{ success: boolean }>("/portal-auth/logout", {
    method: "POST",
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchPortalContext(sessionToken: string, query = "") {
  return portalBackendFetch<PortalContextDocument>(`/portal/context${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchPortalPage(sessionToken: string, route: string, query = "") {
  return portalBackendFetch<PortalPageDocument>(`/portal/${route}${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchDashboardSurface(
  sessionToken: string,
  route: string,
  query = "",
) {
  return portalBackendFetch<DashboardSurfaceDocument>(`/portal-data/${route}${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveHome(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveHomeResponse>(`/observe/home${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveProblems(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveProblemsResponse>(`/observe/problems${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveProblemDetail(
  sessionToken: string,
  problemId: string,
  query = "",
) {
  return portalBackendFetch<ObserveProblemDetailResponse>(
    `/observe/problems/${problemId}${query}`,
    {
      headers: {
        "X-Session-Token": sessionToken,
      },
    },
  );
}

export async function fetchObserveServices(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveServicesResponse>(`/observe/services${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveServiceDetail(
  sessionToken: string,
  serviceId: string,
  query = "",
) {
  return portalBackendFetch<ObserveServiceDetailResponse>(
    `/observe/services/${serviceId}${query}`,
    {
      headers: {
        "X-Session-Token": sessionToken,
      },
    },
  );
}

export async function fetchObserveTraces(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveTracesResponse>(`/observe/traces${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveTraceDetail(
  sessionToken: string,
  traceId: string,
  query = "",
) {
  return portalBackendFetch<ObserveTraceDetailResponse>(
    `/observe/traces/${traceId}${query}`,
    {
      headers: {
        "X-Session-Token": sessionToken,
      },
    },
  );
}

export async function fetchObserveTopology(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveTopologyResponse>(`/observe/topology${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveProcesses(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveProcessesResponse>(`/observe/processes${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveInfra(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveInfraResponse>(`/observe/infra${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveInfraKubernetes(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveInfraKubernetesResponse>(
    `/observe/infra/kubernetes${query}`,
    {
      headers: {
        "X-Session-Token": sessionToken,
      },
    },
  );
}

export async function fetchObserveInfraCloud(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveInfraCloudResponse>(`/observe/infra/cloud${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveLogs(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveLogsResponse>(`/observe/logs${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveMap(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveMapResponse>(`/observe/map${query}`, {
    headers: {
      "X-Session-Token": sessionToken,
    },
  });
}

export async function fetchObserveDashboards(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveDashboardsResponse>(
    `/observe/dashboards${query}`,
    {
      headers: {
        "X-Session-Token": sessionToken,
      },
    },
  );
}

export async function fetchObserveDashboardDetail(
  sessionToken: string,
  dashboardId: string,
  query = "",
) {
  return portalBackendFetch<ObserveDashboardDetailResponse>(
    `/observe/dashboards/${dashboardId}${query}`,
    {
      headers: {
        "X-Session-Token": sessionToken,
      },
    },
  );
}

export async function fetchObserveNotebooks(sessionToken: string, query = "") {
  return portalBackendFetch<ObserveNotebooksResponse>(
    `/observe/notebooks${query}`,
    {
      headers: {
        "X-Session-Token": sessionToken,
      },
    },
  );
}

export async function fetchObserveNotebookDetail(
  sessionToken: string,
  notebookId: string,
  query = "",
) {
  return portalBackendFetch<ObserveNotebookDetailResponse>(
    `/observe/notebooks/${notebookId}${query}`,
    {
      headers: {
        "X-Session-Token": sessionToken,
      },
    },
  );
}

export async function createPortalThread(
  sessionToken: string,
  payload: {
    tenant_id: string;
    workspace_id: string;
    project_id: string;
    environment_id: string;
    thread_type: string;
    title: string;
    summary?: string;
    tags?: string[];
    participants?: string[];
    related_entity_type?: string;
    related_entity_id?: string;
  },
) {
  return portalBackendFetch<PortalItem>("/portal/communication/threads", {
    method: "POST",
    headers: {
      "X-Session-Token": sessionToken,
    },
    body: JSON.stringify(payload),
  });
}

export async function createPortalMessage(
  sessionToken: string,
  threadId: string,
  payload: {
    actor_name: string;
    actor_role: string;
    body: string;
    attachments?: Array<Record<string, unknown>>;
  },
) {
  return portalBackendFetch<PortalItem>(`/portal/communication/threads/${threadId}/messages`, {
    method: "POST",
    headers: {
      "X-Session-Token": sessionToken,
    },
    body: JSON.stringify(payload),
  });
}

export async function createPortalApiKey(
  sessionToken: string,
  payload: {
    tenant_id: string;
    workspace_id: string;
    project_id: string;
    environment_id?: string | null;
    key_kind: "publishable" | "secret";
    label: string;
    scopes?: string[];
  },
) {
  return portalBackendFetch<PortalApiKeyResult>("/auth/api-keys", {
    method: "POST",
    headers: {
      "X-Session-Token": sessionToken,
    },
    body: JSON.stringify(payload),
  });
}

export async function createObserveDashboard(
  sessionToken: string,
  payload: {
    title: string;
    description?: string | null;
    project_id?: string | null;
    environment_id?: string | null;
    variables?: Record<string, unknown>;
    saved_filters?: Record<string, unknown>;
  },
) {
  return portalBackendFetch<ObserveDashboardDetailResponse>("/observe/dashboards", {
    method: "POST",
    headers: {
      "X-Session-Token": sessionToken,
    },
    body: JSON.stringify(payload),
  });
}

export async function updateObserveDashboard(
  sessionToken: string,
  dashboardId: string,
  payload: {
    title?: string;
    description?: string | null;
    variables?: Record<string, unknown>;
    saved_filters?: Record<string, unknown>;
  },
) {
  return portalBackendFetch<ObserveDashboardDetailResponse>(
    `/observe/dashboards/${dashboardId}`,
    {
      method: "PATCH",
      headers: {
        "X-Session-Token": sessionToken,
      },
      body: JSON.stringify(payload),
    },
  );
}

export async function cloneObserveDashboard(sessionToken: string, dashboardId: string) {
  return portalBackendFetch<ObserveDashboardDetailResponse>(
    `/observe/dashboards/${dashboardId}/clone`,
    {
      method: "POST",
      headers: {
        "X-Session-Token": sessionToken,
      },
    },
  );
}

export async function createObserveDashboardWidget(
  sessionToken: string,
  dashboardId: string,
  payload: {
    title: string;
    widget_type: string;
    description?: string | null;
    source_app?: string | null;
    source_ref?: string | null;
    visualization?: string;
    grid_x?: number;
    grid_y?: number;
    grid_w?: number;
    grid_h?: number;
    query_state?: Record<string, unknown>;
    config?: Record<string, unknown>;
  },
) {
  return portalBackendFetch<ObserveDashboardDetailResponse>(
    `/observe/dashboards/${dashboardId}/widgets`,
    {
      method: "POST",
      headers: {
        "X-Session-Token": sessionToken,
      },
      body: JSON.stringify(payload),
    },
  );
}

export async function updateObserveDashboardWidget(
  sessionToken: string,
  dashboardId: string,
  widgetId: string,
  payload: {
    title?: string;
    description?: string | null;
    visualization?: string;
    grid_x?: number;
    grid_y?: number;
    grid_w?: number;
    grid_h?: number;
    position?: number;
    query_state?: Record<string, unknown>;
    config?: Record<string, unknown>;
  },
) {
  return portalBackendFetch<ObserveDashboardDetailResponse>(
    `/observe/dashboards/${dashboardId}/widgets/${widgetId}`,
    {
      method: "PATCH",
      headers: {
        "X-Session-Token": sessionToken,
      },
      body: JSON.stringify(payload),
    },
  );
}

export async function deleteObserveDashboardWidget(
  sessionToken: string,
  dashboardId: string,
  widgetId: string,
) {
  return portalBackendFetch<ObserveDashboardDetailResponse>(
    `/observe/dashboards/${dashboardId}/widgets/${widgetId}`,
    {
      method: "DELETE",
      headers: {
        "X-Session-Token": sessionToken,
      },
    },
  );
}

export async function pinObserveWidget(
  sessionToken: string,
  dashboardId: string,
  payload: {
    title: string;
    source_app: string;
    source_ref: string;
    visualization?: string;
    config?: Record<string, unknown>;
  },
) {
  return portalBackendFetch<ObserveDashboardDetailResponse>(
    `/observe/dashboards/${dashboardId}/pin`,
    {
      method: "POST",
      headers: {
        "X-Session-Token": sessionToken,
      },
      body: JSON.stringify(payload),
    },
  );
}
