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
    <div className="relative min-h-screen overflow-hidden bg-[#000103] text-foreground">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(86,165,255,0.07),transparent_24%),radial-gradient(circle_at_82%_10%,rgba(109,255,205,0.035),transparent_16%),linear-gradient(180deg,rgba(1,3,5,1),rgba(0,1,3,1))]" />
      <div className="relative flex min-h-screen">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppTopbar context={context} />
          <main className="flex-1 px-3 py-4 md:px-4 xl:px-5 2xl:px-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
