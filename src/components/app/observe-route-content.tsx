import { notFound, redirect } from "next/navigation";

import { CommunicationPanel } from "@/components/app/communication-panel";
import { DashboardSurfaceView } from "@/components/app/dashboard-surface-view";
import { IntegrationsPanel } from "@/components/app/integrations-panel";
import { LocalAiMonitorPanel } from "@/components/app/local-ai-monitor-panel";
import {
  AutomationActionPanel,
  FinanceActionPanel,
  OrchestrationActionPanel,
} from "@/components/app/tool-action-panels";
import {
  ObserveDashboardDetailView,
  ObserveDashboardsView,
  ObserveHomeView,
  ObserveInfraCloudView,
  ObserveInfraKubernetesView,
  ObserveInfraView,
  ObserveLogsView,
  ObserveMapView,
  ObserveNotebookDetailView,
  ObserveNotebooksView,
  ObserveProblemDetailView,
  ObserveProblemsView,
  ObserveProcessesView,
  ObserveServiceDetailView,
  ObserveServicesView,
  ObserveTopologyView,
  ObserveTraceDetailView,
  ObserveTracesView,
} from "@/components/app/observe-console-workbench";
import { PortalLiveBridge } from "@/components/app/portal-live-bridge";
import { PortalErrorState } from "@/components/app/portal-state";
import { buildPortalQueryString } from "@/lib/app-portal";
import { getAppSessionToken } from "@/lib/app-session";
import {
  isToolRoute,
  legacyAppRedirects,
  toolRouteToLegacySection,
} from "@/lib/app-navigation";
import {
  fetchDashboardSurface,
  fetchObserveDashboardDetail,
  fetchObserveDashboards,
  fetchObserveHome,
  fetchObserveInfraCloud,
  fetchObserveInfraKubernetes,
  fetchObserveInfra,
  fetchObserveLogs,
  fetchObserveMap,
  fetchObserveNotebookDetail,
  fetchObserveNotebooks,
  fetchObserveProblemDetail,
  fetchObserveProblems,
  fetchObserveProcesses,
  fetchObserveServiceDetail,
  fetchObserveServices,
  fetchObserveTopology,
  fetchObserveTraceDetail,
  fetchObserveTraces,
  fetchPortalContext,
} from "@/lib/backend-api";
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
import type { PortalContextDocument } from "@/lib/portal-types";

type SearchParamsRecord = Record<string, string | string[] | undefined>;

type ObservePayload =
  | { kind: "home"; data: ObserveHomeResponse }
  | { kind: "problems"; data: ObserveProblemsResponse }
  | { kind: "problem-detail"; data: ObserveProblemDetailResponse }
  | { kind: "services"; data: ObserveServicesResponse }
  | { kind: "service-detail"; data: ObserveServiceDetailResponse }
  | { kind: "traces"; data: ObserveTracesResponse }
  | { kind: "trace-detail"; data: ObserveTraceDetailResponse }
  | { kind: "topology"; data: ObserveTopologyResponse }
  | { kind: "processes"; data: ObserveProcessesResponse }
  | { kind: "infra"; data: ObserveInfraResponse }
  | { kind: "infra-kubernetes"; data: ObserveInfraKubernetesResponse }
  | { kind: "infra-cloud"; data: ObserveInfraCloudResponse }
  | { kind: "logs"; data: ObserveLogsResponse }
  | { kind: "map"; data: ObserveMapResponse }
  | { kind: "dashboards"; data: ObserveDashboardsResponse }
  | { kind: "dashboard-detail"; data: ObserveDashboardDetailResponse }
  | { kind: "notebooks"; data: ObserveNotebooksResponse }
  | { kind: "notebook-detail"; data: ObserveNotebookDetailResponse };

function renderObservePayload(payload: ObservePayload) {
  switch (payload.kind) {
    case "home":
      return <ObserveHomeView data={payload.data} />;
    case "problems":
      return <ObserveProblemsView data={payload.data} />;
    case "problem-detail":
      return <ObserveProblemDetailView data={payload.data} />;
    case "services":
      return <ObserveServicesView data={payload.data} />;
    case "service-detail":
      return <ObserveServiceDetailView data={payload.data} />;
    case "traces":
      return <ObserveTracesView data={payload.data} />;
    case "trace-detail":
      return <ObserveTraceDetailView data={payload.data} />;
    case "topology":
      return <ObserveTopologyView data={payload.data} />;
    case "processes":
      return <ObserveProcessesView data={payload.data} />;
    case "infra":
      return <ObserveInfraView data={payload.data} />;
    case "infra-kubernetes":
      return <ObserveInfraKubernetesView data={payload.data} />;
    case "infra-cloud":
      return <ObserveInfraCloudView data={payload.data} />;
    case "logs":
      return <ObserveLogsView data={payload.data} />;
    case "map":
      return <ObserveMapView data={payload.data} />;
    case "dashboards":
      return <ObserveDashboardsView data={payload.data} />;
    case "dashboard-detail":
      return <ObserveDashboardDetailView data={payload.data} />;
    case "notebooks":
      return <ObserveNotebooksView data={payload.data} />;
    case "notebook-detail":
      return <ObserveNotebookDetailView data={payload.data} />;
  }
}

function renderObservedPage({
  liveEnabled,
  payload,
  query,
}: {
  liveEnabled: boolean;
  payload: ObservePayload;
  query: string;
}) {
  return (
    <div className="space-y-3">
      <PortalLiveBridge enabled={liveEnabled} query={query} />
      {renderObservePayload(payload)}
    </div>
  );
}

function renderToolPage({
  context,
  exportHref,
  liveEnabled,
  query,
  surface,
  tool,
}: {
  context: PortalContextDocument;
  exportHref?: string;
  liveEnabled: boolean;
  query: string;
  surface: DashboardSurfaceDocument;
  tool: string;
}) {
  const renderedSurface =
    tool === "integrations" ? { ...surface, packages: [] } : surface;

  return (
    <div className="space-y-3">
      <PortalLiveBridge enabled={liveEnabled} query={query} />
      {tool === "integrations" ? (
        <IntegrationsPanel context={context} packages={surface.packages} />
      ) : null}
      {tool === "communication" ? (
        <CommunicationPanel context={context} surface={surface} />
      ) : null}
      {tool === "automation" ? (
        <AutomationActionPanel context={context} surface={surface} />
      ) : null}
      {tool === "orchestration" ? (
        <OrchestrationActionPanel context={context} surface={surface} />
      ) : null}
      {tool === "finance" ? (
        <FinanceActionPanel context={context} />
      ) : null}
      {tool === "ai" ? <LocalAiMonitorPanel /> : null}
      <DashboardSurfaceView surface={renderedSurface} exportHref={exportHref} />
    </div>
  );
}

async function resolveObservePayload(
  sessionToken: string,
  slug: string[],
  query: string,
): Promise<ObservePayload | null> {
  if (slug.length === 0) {
    return { kind: "home", data: await fetchObserveHome(sessionToken, query) };
  }
  if (slug.length === 1 && slug[0] === "problems") {
    return { kind: "problems", data: await fetchObserveProblems(sessionToken, query) };
  }
  if (slug.length === 2 && slug[0] === "problems") {
    return {
      kind: "problem-detail",
      data: await fetchObserveProblemDetail(sessionToken, slug[1], query),
    };
  }
  if (slug.length === 1 && slug[0] === "services") {
    return { kind: "services", data: await fetchObserveServices(sessionToken, query) };
  }
  if (slug.length === 2 && slug[0] === "services") {
    return {
      kind: "service-detail",
      data: await fetchObserveServiceDetail(sessionToken, slug[1], query),
    };
  }
  if (slug.length === 1 && slug[0] === "traces") {
    return { kind: "traces", data: await fetchObserveTraces(sessionToken, query) };
  }
  if (slug.length === 2 && slug[0] === "traces") {
    return {
      kind: "trace-detail",
      data: await fetchObserveTraceDetail(sessionToken, slug[1], query),
    };
  }
  if (slug.length === 1 && slug[0] === "topology") {
    return { kind: "topology", data: await fetchObserveTopology(sessionToken, query) };
  }
  if (slug.length === 1 && slug[0] === "processes") {
    return { kind: "processes", data: await fetchObserveProcesses(sessionToken, query) };
  }
  if (slug.length === 1 && slug[0] === "infra") {
    return { kind: "infra", data: await fetchObserveInfra(sessionToken, query) };
  }
  if (slug.length === 2 && slug[0] === "infra" && slug[1] === "kubernetes") {
    return {
      kind: "infra-kubernetes",
      data: await fetchObserveInfraKubernetes(sessionToken, query),
    };
  }
  if (slug.length === 2 && slug[0] === "infra" && slug[1] === "cloud") {
    return {
      kind: "infra-cloud",
      data: await fetchObserveInfraCloud(sessionToken, query),
    };
  }
  if (slug.length === 1 && slug[0] === "logs") {
    return { kind: "logs", data: await fetchObserveLogs(sessionToken, query) };
  }
  if (slug.length === 1 && slug[0] === "map") {
    return { kind: "map", data: await fetchObserveMap(sessionToken, query) };
  }
  if (slug.length === 1 && slug[0] === "dashboards") {
    return { kind: "dashboards", data: await fetchObserveDashboards(sessionToken, query) };
  }
  if (slug.length === 2 && slug[0] === "dashboards") {
    return {
      kind: "dashboard-detail",
      data: await fetchObserveDashboardDetail(sessionToken, slug[1], query),
    };
  }
  if (slug.length === 1 && slug[0] === "notebooks") {
    return { kind: "notebooks", data: await fetchObserveNotebooks(sessionToken, query) };
  }
  if (slug.length === 2 && slug[0] === "notebooks") {
    return {
      kind: "notebook-detail",
      data: await fetchObserveNotebookDetail(sessionToken, slug[1], query),
    };
  }
  return null;
}

export async function ObservabilityRouteContent({
  slug = [],
  searchParams = {},
}: {
  slug?: string[];
  searchParams?: SearchParamsRecord;
}) {
  const query = buildPortalQueryString(searchParams);
  const liveEnabled = searchParams.live === "1";
  const sessionToken = await getAppSessionToken();

  if (!sessionToken) {
    redirect("/login");
  }

  if (slug.length === 1 && slug[0] in legacyAppRedirects) {
    const destination = legacyAppRedirects[slug[0] as keyof typeof legacyAppRedirects];
    redirect(`${destination}${query}`);
  }

  if (slug[0] === "tools") {
    const tool = slug[1];
    if (!tool || !isToolRoute(tool) || slug.length !== 2) {
      notFound();
    }

    try {
      const [context, surface] = await Promise.all([
        fetchPortalContext(sessionToken, query),
        fetchDashboardSurface(sessionToken, toolRouteToLegacySection[tool], query),
      ]);

      const exportHref =
        toolRouteToLegacySection[tool] === "audit"
          ? `/api/app/audit/export${query}`
          : undefined;

      return renderToolPage({
        context,
        exportHref,
        liveEnabled,
        query,
        surface,
        tool,
      });
    } catch (error) {
      return (
        <PortalErrorState
          title="Tool surface could not be loaded"
          detail={
            error instanceof Error
              ? error.message
              : "The portal backend returned an unexpected response."
          }
        />
      );
    }
  }

  let payload: ObservePayload | null = null;
  try {
    payload = await resolveObservePayload(sessionToken, slug, query);
  } catch (error) {
    return (
      <PortalErrorState
        title="Observability route could not be loaded"
        detail={
          error instanceof Error
            ? error.message
            : "The observe backend returned an unexpected response."
        }
        />
      );
  }

  if (!payload) {
    notFound();
  }

  return renderObservedPage({ liveEnabled, payload, query });
}
