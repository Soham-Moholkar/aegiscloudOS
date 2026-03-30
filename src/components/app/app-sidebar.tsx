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
    <div className="grid gap-4">
      {groupedItems.map(([group, items]) => (
        <div key={group} className="grid gap-1.5">
          <p className="px-2 text-[10px] uppercase tracking-[0.28em] text-muted-foreground/80">
            {group}
          </p>
          <div className="grid gap-1">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group relative overflow-hidden rounded-xl border border-transparent px-2.5 py-2.5 transition hover:border-border/60 hover:bg-white/[0.02]",
                    isActive && "border-border/70 bg-white/[0.03] shadow-[0_12px_40px_rgba(0,0,0,0.24)]",
                  )}
                >
                  <span
                    className={cn(
                      "absolute bottom-2 left-0 top-2 w-px rounded-full bg-transparent transition",
                      isActive && "bg-primary/70",
                    )}
                  />
                  <div className="flex items-start gap-2.5">
                    <div
                      className={cn(
                        "mt-0.5 rounded-lg border border-border/60 bg-background/60 p-1.5 text-muted-foreground transition group-hover:border-primary/30 group-hover:text-primary",
                        isActive && "border-primary/20 bg-primary/10 text-primary",
                      )}
                    >
                      <Icon className="size-3.5" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-foreground">{item.label}</p>
                        {isActive ? (
                          <span className="rounded-full border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.22em] text-primary">
                            active
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={cn(
                          "truncate text-[11px] leading-5 text-muted-foreground/85 transition group-hover:text-muted-foreground",
                          !isActive && "xl:max-w-[10.25rem]",
                        )}
                      >
                        {item.summary}
                      </p>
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
    <div className="mb-4 rounded-[1.35rem] border border-border/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.02),rgba(0,0,0,0.16))] p-3.5 shadow-panel">
      <div className="flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-xl border border-border/70 bg-background/70 text-sm font-semibold text-foreground">
          AC
        </div>
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground/80">
            Client portal
          </p>
          <h2 className="mt-1 truncate text-lg font-semibold text-foreground">AegisCloud</h2>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-primary">
          Demo isolated
        </span>
        <span className="rounded-full border border-border/70 bg-background/60 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          SSE live
        </span>
      </div>
    </div>
  );
}

function SidebarFooter() {
  return (
    <div className="mt-auto rounded-[1.25rem] border border-border/60 bg-background/55 p-3">
      <p className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground/80">
        Posture
      </p>
      <div className="mt-3 grid gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Live channel</span>
          <span className="text-foreground">stream</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Data scope</span>
          <span className="text-foreground">project</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Database</span>
          <span className="text-foreground">read only</span>
        </div>
      </div>
    </div>
  );
}

export function AppSidebar() {
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[15.25rem] shrink-0 border-r border-border/60 bg-[#010409]/92 px-3 py-4 backdrop-blur-xl lg:block xl:w-[15.75rem]">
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
