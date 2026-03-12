"use client";

import Link from "next/link";
import { Menu, MoveUpRight } from "lucide-react";
import { usePathname } from "next/navigation";

import { primaryNavigation } from "@/content/site";
import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string) {
  if (href === "/") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname() ?? "/";

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-[#020406]/92 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-6 px-6 py-4 lg:px-10">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-full border border-border/70 bg-surface-strong text-sm font-semibold text-primary shadow-lift">
            AC
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-foreground">AegisCloud</p>
            <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">OS control plane</p>
          </div>
        </Link>

        <nav className="hidden items-center gap-2 lg:flex">
          {primaryNavigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-full px-3 py-2 text-sm text-muted-foreground transition hover:text-foreground",
                isActive(pathname, item.href) && "bg-surface-strong text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link href="/login" className="text-sm text-muted-foreground transition hover:text-foreground">
            Sign in
          </Link>
          <Link
            href="/app/overview"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "border-border/80 bg-surface/70 text-foreground",
            )}
          >
            Open app
          </Link>
          <Link
            href="/contact"
            className={cn(
              buttonVariants({ size: "sm" }),
              "bg-primary text-primary-foreground hover:bg-primary/90",
            )}
          >
            Book demo
            <MoveUpRight className="size-4" />
          </Link>
        </div>

        <Sheet>
          <SheetTrigger
            className={cn(
              buttonVariants({ variant: "outline", size: "icon-sm" }),
              "border-border/80 bg-surface/70 text-foreground md:hidden",
            )}
            aria-label="Open navigation"
          >
            <Menu className="size-4" />
          </SheetTrigger>
          <SheetContent
            side="right"
            className="w-[88vw] border-border/70 bg-surface p-0 text-foreground sm:max-w-sm"
          >
            <SheetHeader className="border-b border-border/70 pb-4">
              <SheetTitle className="text-foreground">AegisCloud OS</SheetTitle>
              <SheetDescription className="text-muted-foreground">
                Public product story outside. Authenticated control plane and operators inside.
              </SheetDescription>
            </SheetHeader>
            <div className="grid gap-2 p-4">
              {primaryNavigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-2xl border border-border/70 bg-surface-muted/80 px-4 py-3 text-sm text-muted-foreground transition hover:border-primary/60 hover:text-foreground",
                    isActive(pathname, item.href) && "border-primary/60 text-foreground",
                  )}
                >
                  <span className="block font-medium text-foreground">{item.label}</span>
                  <span className="mt-1 block leading-6 text-muted-foreground">{item.summary}</span>
                </Link>
              ))}
              <div className="mt-2 grid gap-2">
                <Link
                  href="/login"
                  className="rounded-2xl border border-border/70 bg-surface-muted/80 px-4 py-3 text-sm text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
                >
                  Sign in
                </Link>
                <Link
                  href="/app/overview"
                  className="rounded-2xl border border-border/70 bg-surface-muted/80 px-4 py-3 text-sm text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
                >
                  Open app
                </Link>
                <Link
                  href="/contact"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "bg-primary text-primary-foreground hover:bg-primary/90",
                  )}
                >
                  Book demo
                </Link>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
