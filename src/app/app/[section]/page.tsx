import { notFound, redirect } from "next/navigation";

import { CommunicationPanel } from "@/components/app/communication-panel";
import { IntegrationsPanel } from "@/components/app/integrations-panel";
import { PortalErrorState } from "@/components/app/portal-state";
import { PortalPageView } from "@/components/app/portal-page-view";
import { isPortalSection, buildPortalQueryString } from "@/lib/app-portal";
import { getAppSessionToken } from "@/lib/app-session";
import { fetchPortalContext, fetchPortalPage } from "@/lib/backend-api";
import type { PortalContextDocument, PortalPageDocument } from "@/lib/portal-types";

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
  let page: PortalPageDocument;
  try {
    [context, page] = await Promise.all([
      fetchPortalContext(sessionToken, query),
      fetchPortalPage(sessionToken, section, query),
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

  return (
    <div className="space-y-6">
      {section === "integrations" ? <IntegrationsPanel context={context} /> : null}
      {section === "communication" ? <CommunicationPanel context={context} page={page} /> : null}
      <PortalPageView page={page} exportHref={exportHref} />
    </div>
  );
}
