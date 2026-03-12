import Link from "next/link";

import { footerNavigationGroups } from "@/content/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/70 bg-[#02070d]/92">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-6 py-14 lg:grid-cols-[1.2fr_1fr_1fr_0.8fr] lg:px-10">
        <div className="space-y-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-foreground">AegisCloud</p>
            <p className="mt-2 max-w-sm text-sm leading-7 text-muted-foreground">
              Managed cloud orchestration, AI observability, runtime accountability, and autonomous optimization
              for teams that need serious operational posture.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/login" className="text-sm text-muted-foreground transition hover:text-foreground">
              Sign in
            </Link>
            <Link href="/app/overview" className="text-sm text-muted-foreground transition hover:text-foreground">
              Open app
            </Link>
            <Link href="/sdk" className="text-sm text-muted-foreground transition hover:text-foreground">
              Download SDK
            </Link>
            <Link href="/app/integrations" className="text-sm text-muted-foreground transition hover:text-foreground">
              View integrations
            </Link>
          </div>
        </div>

        {footerNavigationGroups.map((group) => (
          <div key={group.title} className="space-y-4">
            <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">{group.title}</p>
            <div className="grid gap-3">
              {group.items.map((item) => (
                <Link key={item.href} href={item.href} className="text-sm text-muted-foreground transition hover:text-foreground">
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-border/60">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-6 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <p>AegisCloud OS - operator-grade managed cloud and AI operations.</p>
          <div className="flex gap-4">
            <Link href="/privacy" className="transition hover:text-foreground">
              Privacy
            </Link>
            <Link href="/terms" className="transition hover:text-foreground">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
