"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";

import { appNavigation } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

function NavLinks() {
  const pathname = usePathname();
  const groupedItems = Object.entries(
    appNavigation.reduce<Record<string, typeof appNavigation>>((groups, item) => {
      if (!groups[item.group]) {
        groups[item.group] = [];
      }
      groups[item.group].push(item);
      return groups;
    }, {}),
  ) as Array<[string, typeof appNavigation]>;

  return (
    <div className="grid gap-5">
      {groupedItems.map(([group, items]) => (
        <div key={group} className="grid gap-2">
          <p className="px-2 text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
            {group}
          </p>
          <div className="grid gap-1.5">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group rounded-2xl border border-transparent bg-transparent px-3 py-3 transition hover:border-border/70 hover:bg-surface/70",
                    isActive && "border-border/80 bg-surface-strong/90 shadow-panel",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "mt-0.5 rounded-xl border border-border/70 bg-background/70 p-2 text-muted-foreground transition group-hover:text-primary",
                        isActive && "text-primary",
                      )}
                    >
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-foreground">{item.label}</p>
                        {isActive ? (
                          <span className="rounded-full bg-primary/14 px-2 py-0.5 text-[10px] uppercase tracking-[0.22em] text-primary">
                            live
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs leading-5 text-muted-foreground">{item.summary}</p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function SidebarHeader() {
  return (
    <div className="mb-6 rounded-[1.75rem] border border-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(0,0,0,0.16))] p-4 shadow-panel">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em] text-muted-foreground">
            Authenticated app
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-foreground">AegisCloud Portal</h2>
        </div>
        <div className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] uppercase tracking-[0.22em] text-primary">
          operator
        </div>
      </div>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Dense project controls inspired by modern infra consoles, tuned for operations,
        orchestration, finance, and database visibility.
      </p>
    </div>
  );
}

function SidebarFooter() {
  return (
    <div className="mt-6 rounded-[1.5rem] border border-border/70 bg-background/60 p-4">
      <p className="text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
        Environment posture
      </p>
      <div className="mt-3 grid gap-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Live updates</span>
          <span className="text-foreground">SSE ready</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Database explorer</span>
          <span className="text-foreground">Read-only</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Auth mode</span>
          <span className="text-foreground">Demo isolated</span>
        </div>
      </div>
    </div>
  );
}

export function AppSidebar() {
  return (
    <>
      <aside className="hidden w-[18.5rem] shrink-0 border-r border-border/70 bg-[#010409]/96 px-4 py-5 lg:block xl:w-[19.75rem]">
        <SidebarHeader />
        <NavLinks />
        <SidebarFooter />
      </aside>

      <div className="lg:hidden">
        <Sheet>
          <SheetTrigger
            className={cn(
              buttonVariants({ variant: "outline", size: "icon-sm" }),
              "border-border/80 bg-surface/70 text-foreground",
            )}
            aria-label="Open app navigation"
          >
            <Menu className="size-4" />
          </SheetTrigger>
          <SheetContent
            side="left"
            className="w-[88vw] border-border/70 bg-surface p-0 text-foreground sm:max-w-sm"
          >
            <SheetHeader className="border-b border-border/70 pb-4">
              <SheetTitle className="text-foreground">AegisCloud Portal</SheetTitle>
              <SheetDescription className="text-muted-foreground">
                Authenticated workspace for client operations and collaboration.
              </SheetDescription>
            </SheetHeader>
            <div className="p-4">
              <SidebarHeader />
              <NavLinks />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
