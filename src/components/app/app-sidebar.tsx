"use client";

import Link from "next/link";
import { PanelLeftOpen } from "lucide-react";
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

function RailLinks() {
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
    <div className="grid gap-3">
      {groupedItems.map(([group, items]) => (
        <div key={group} className="grid gap-1.5">
          <p className="text-center text-[9px] uppercase tracking-[0.22em] text-white/28">
            {group.slice(0, 3)}
          </p>
          <div className="grid gap-1.5">
            {items.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/app"
                  ? pathname === "/app"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={`${item.label} - ${item.summary}`}
                  className={cn(
                    "group flex items-center justify-center rounded-[0.45rem] border px-1.5 py-1.5 text-center transition",
                    active
                      ? "border-[#87a7cd]/35 bg-[#87a7cd]/12 text-[#cfe0f5] shadow-[0_8px_24px_rgba(0,0,0,0.22)]"
                      : "border-transparent bg-transparent text-white/42 hover:border-white/8 hover:bg-white/[0.03] hover:text-white/80",
                  )}
                >
                  <div
                    className={cn(
                      "rounded-[0.35rem] border border-white/6 bg-black/20 p-1.5 transition",
                      active && "border-[#87a7cd]/25 bg-[#87a7cd]/10 text-[#cfe0f5]",
                    )}
                  >
                    <Icon className="size-[0.95rem]" />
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

function SidebarInner() {
  return (
    <>
      <div className="mb-3 flex flex-col items-center gap-1 rounded-[0.55rem] border border-white/6 bg-white/[0.015] p-1.5">
        <div className="flex size-8 items-center justify-center rounded-[0.35rem] border border-white/8 bg-black/20 text-[10px] font-semibold text-white/90">
          AC
        </div>
      </div>
      <RailLinks />
      <div className="mt-auto flex items-center justify-center py-2">
        <span className="h-2 w-2 rounded-full bg-[#8fd13c]" />
      </div>
    </>
  );
}

export function AppSidebar() {
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[3.55rem] shrink-0 border-r border-white/6 bg-[#0b0b0b]/98 px-1 py-2.5 backdrop-blur-xl lg:flex lg:flex-col">
        <SidebarInner />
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
            <PanelLeftOpen className="size-4" />
          </SheetTrigger>
          <SheetContent
            side="left"
            className="w-[84vw] border-border/70 bg-surface p-0 text-foreground sm:max-w-xs"
          >
            <SheetHeader className="border-b border-border/70 pb-4">
              <SheetTitle className="text-foreground">AegisCloud Console</SheetTitle>
              <SheetDescription className="text-muted-foreground">
                Dense observability and operations workspace.
              </SheetDescription>
            </SheetHeader>
            <div className="p-4">
              <SidebarInner />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
