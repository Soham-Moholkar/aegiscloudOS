import Link from "next/link";
import { AlertTriangle, LoaderCircle } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { linkButtonVariants } from "@/lib/button-styles";
import { cn } from "@/lib/utils";

export function PortalLoadingState() {
  return (
    <div className="grid gap-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-40 animate-pulse rounded-3xl border border-border/70 bg-surface/70"
          />
        ))}
      </div>
      <div className="grid gap-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="h-52 animate-pulse rounded-3xl border border-border/70 bg-surface/70"
          />
        ))}
      </div>
    </div>
  );
}

export function PortalErrorState({
  title,
  detail,
}: {
  title: string;
  detail: string;
}) {
  return (
    <Card className="border border-amber-500/40 bg-amber-500/10 shadow-panel">
      <CardHeader className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border border-amber-500/30 bg-background/70 p-3 text-amber-200">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle className="text-2xl text-foreground">{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="max-w-3xl text-sm leading-7 text-muted-foreground">{detail}</p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/login"
            className={cn(linkButtonVariants({ size: "sm" }), "bg-primary text-primary-foreground")}
          >
            Return to login
          </Link>
          <Link href="/" className={linkButtonVariants({ variant: "outline", size: "sm" })}>
            Open public site
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export function PortalInlinePending({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-surface/70 px-4 py-3 text-sm text-muted-foreground">
      <LoaderCircle className="size-4 animate-spin text-primary" />
      {label}
    </div>
  );
}
