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
    <div className="relative min-h-screen overflow-hidden bg-[#04101a] text-foreground">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(86,165,255,0.14),transparent_34%),radial-gradient(circle_at_80%_8%,rgba(109,255,205,0.08),transparent_24%),linear-gradient(180deg,rgba(5,14,23,1),rgba(3,11,18,1))]" />
      <div className="relative flex min-h-screen">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppTopbar context={context} />
          <main className="flex-1 px-4 py-6 md:px-6 xl:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
