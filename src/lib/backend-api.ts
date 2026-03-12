import type {
  PortalApiKeyResult,
  PortalAuthResponse,
  PortalContextDocument,
  PortalItem,
  PortalPageDocument,
} from "@/lib/portal-types";
import type { DashboardSurfaceDocument } from "@/lib/dashboard-types";

const BACKEND_BASE_URL = process.env.AEGISCLOUD_BACKEND_URL ?? "http://127.0.0.1:8100";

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
  const response = await fetch(`${BACKEND_BASE_URL}/api/v1${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });

  return parseResponse<T>(response);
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
