import { notFound, redirect } from "next/navigation";

import { CommunicationPanel } from "@/components/app/communication-panel";
import { DashboardSurfaceView } from "@/components/app/dashboard-surface-view";
import { IntegrationsPanel } from "@/components/app/integrations-panel";
import { PortalLiveBridge } from "@/components/app/portal-live-bridge";
import { PortalErrorState } from "@/components/app/portal-state";
import { isPortalSection, buildPortalQueryString } from "@/lib/app-portal";
import { getAppSessionToken } from "@/lib/app-session";
import { fetchDashboardSurface, fetchPortalContext } from "@/lib/backend-api";
import type { DashboardSurfaceDocument } from "@/lib/dashboard-types";
import type { PortalContextDocument } from "@/lib/portal-types";

export default async function PortalSectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { section } = await params;
  if (!isPortalSection(section)) {
    notFound();
  }

  const resolvedSearchParams = await searchParams;
  const query = buildPortalQueryString(resolvedSearchParams);
  const sessionToken = await getAppSessionToken();
  if (!sessionToken) {
    redirect("/login");
  }

  let context: PortalContextDocument;
  let surface: DashboardSurfaceDocument;
  try {
    [context, surface] = await Promise.all([
      fetchPortalContext(sessionToken, query),
      fetchDashboardSurface(sessionToken, section, query),
    ]);
  } catch (error) {
    return (
      <PortalErrorState
        title="Portal data could not be loaded"
        detail={
          error instanceof Error
            ? error.message
            : "The portal backend returned an unexpected response."
        }
      />
    );
  }

  const exportHref = section === "audit" ? `/api/app/audit/export${query}` : undefined;
  const liveEnabled = resolvedSearchParams.live === "1";
  const renderedSurface =
    section === "integrations" ? { ...surface, packages: [] } : surface;

  return (
    <div className="space-y-6">
      <PortalLiveBridge enabled={liveEnabled} query={query} />
      {section === "integrations" ? (
        <IntegrationsPanel context={context} packages={surface.packages} />
      ) : null}
      {section === "communication" ? (
        <CommunicationPanel context={context} surface={surface} />
      ) : null}
      <DashboardSurfaceView surface={renderedSurface} exportHref={exportHref} />
    </div>
  );
}
