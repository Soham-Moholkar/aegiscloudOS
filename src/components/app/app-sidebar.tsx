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

  return (
    <div className="grid gap-2">
      {appNavigation.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href;

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "rounded-2xl border border-border/70 bg-surface/70 px-4 py-3 transition hover:border-primary/60 hover:bg-surface-strong/80",
              isActive && "border-primary/60 bg-surface-strong/90",
            )}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-xl border border-border/70 bg-background/60 p-2 text-primary">
                <Icon className="size-4" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">{item.label}</p>
                <p className="text-xs leading-5 text-muted-foreground">{item.summary}</p>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function AppSidebar() {
  return (
    <>
      <aside className="hidden w-80 shrink-0 border-r border-border/70 bg-[#06111a]/85 p-5 lg:block">
        <Link href="/app/overview" className="mb-6 block rounded-2xl border border-border/70 bg-surface-strong/70 p-4">
          <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">Authenticated app</p>
          <h2 className="mt-3 text-2xl font-semibold text-foreground">AegisCloud Portal</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Client-facing operations, finance, orchestration, and communication surfaces.
          </p>
        </Link>
        <NavLinks />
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
          <SheetContent side="left" className="w-[88vw] border-border/70 bg-surface p-0 text-foreground sm:max-w-sm">
            <SheetHeader className="border-b border-border/70 pb-4">
              <SheetTitle className="text-foreground">AegisCloud Portal</SheetTitle>
              <SheetDescription className="text-muted-foreground">
                Authenticated workspace for client operations and collaboration.
              </SheetDescription>
            </SheetHeader>
            <div className="p-4">
              <NavLinks />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
