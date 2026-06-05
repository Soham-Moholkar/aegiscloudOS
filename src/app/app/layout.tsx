import { redirect } from "next/navigation";

import { AppSidebar } from "@/components/app/app-sidebar";
import { AppTopbar } from "@/components/app/app-topbar";
import { fetchPortalContext } from "@/lib/backend-api";
import { getAppSessionToken } from "@/lib/app-session";
import type { PortalContextDocument } from "@/lib/portal-types";

export default async function PortalAppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const sessionToken = await getAppSessionToken();
  if (!sessionToken) {
    redirect("/login");
  }

  let context: PortalContextDocument;
  try {
    context = await fetchPortalContext(sessionToken);
  } catch {
    redirect("/login");
  }

  return (
    <div className="relative h-screen overflow-hidden bg-[#050505] text-foreground">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(86,165,255,0.05),transparent_22%),radial-gradient(circle_at_82%_10%,rgba(109,255,205,0.025),transparent_14%),linear-gradient(180deg,#050505,#060606)]" />
      <div className="relative flex h-full min-h-0">
        <AppSidebar />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <AppTopbar context={context} />
          <main className="min-h-0 flex-1 overflow-y-auto px-1 py-1.5 md:px-2 xl:px-3">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
