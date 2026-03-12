"use client";

import { usePathname } from "next/navigation";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export function RootFrame({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname() ?? "/";
  const isPortalSurface = pathname === "/login" || pathname.startsWith("/app");

  if (isPortalSurface) {
    return <div className="relative min-h-screen">{children}</div>;
  }

  return (
    <div className="relative min-h-screen">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}
