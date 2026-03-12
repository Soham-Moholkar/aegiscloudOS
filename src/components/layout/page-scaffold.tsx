import Link from "next/link";
import { ArrowRight, CircleCheck, Compass } from "lucide-react";

import { pageList, sitePages, type SitePageKey } from "@/content/site";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { linkButtonVariants } from "@/lib/button-styles";

type PageScaffoldProps = {
  pageKey: Exclude<SitePageKey, "home">;
};

export function PageScaffold({ pageKey }: PageScaffoldProps) {
  const page = sitePages[pageKey];
  const Icon = page.icon;
  const relatedPages = pageList
    .filter((candidate) => candidate.key !== "home" && candidate.key !== pageKey)
    .slice(0, 3);

  return (
    <main className="pb-20">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pt-20 pb-12 lg:px-10">
        <div className="max-w-3xl space-y-5">
          <Badge variant="outline" className="border-border/80 bg-surface-muted/70 text-foreground">
            Phase 0 route scaffold
          </Badge>
          <div className="flex items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-full border border-border/70 bg-surface-strong/90 shadow-lift">
              <Icon className="size-6 text-primary" />
            </div>
            <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">{page.phase}</p>
          </div>
          <h1 className="font-display text-5xl leading-none sm:text-6xl">{page.title}</h1>
          <p className="max-w-2xl text-lg leading-8 text-muted-foreground">{page.summary}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/contact" className={linkButtonVariants({ size: "lg" })}>
            Book a working session
            <ArrowRight className="size-4" />
          </Link>
          <Link href="/" className={linkButtonVariants({ variant: "outline", size: "lg" })}>
            Return to the phase map
          </Link>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-6 px-6 py-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-10">
        <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
          <CardHeader className="space-y-3">
            <Badge variant="outline" className="w-fit border-border/70 bg-surface-muted/80 text-muted-foreground">
              Planned narrative
            </Badge>
            <CardTitle className="text-2xl text-foreground">Sections locked for implementation</CardTitle>
            <CardDescription className="text-base leading-7 text-muted-foreground">
              This route is scaffolded so the later phase can focus on fully composed storytelling, diagrams, and trust details.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {page.plannedSections.map((section) => (
              <div key={section} className="flex items-start gap-3 rounded-2xl border border-border/60 bg-surface-muted/70 p-4">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-accent" />
                <p className="text-sm leading-7 text-muted-foreground">{section}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
          <CardHeader className="space-y-3">
            <Badge variant="outline" className="w-fit border-border/70 bg-surface-muted/80 text-muted-foreground">
              Proof requirements
            </Badge>
            <CardTitle className="text-2xl text-foreground">What this page has to prove later</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {page.proofPoints.map((point) => (
              <div key={point} className="rounded-2xl border border-border/60 bg-surface-muted/70 p-4">
                <p className="text-sm leading-7 text-muted-foreground">{point}</p>
              </div>
            ))}
            <Separator className="bg-border/60" />
            <div className="rounded-2xl border border-primary/30 bg-primary/8 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-primary">Delivery note</p>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                Phase sign-off is blocked until the real implementation, tests, fixes, and a `PROJECT_CONTEXT.md` update are complete.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-8 lg:px-10">
        <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
          <CardHeader className="space-y-3">
            <div className="flex items-center gap-3">
              <Compass className="size-5 text-primary" />
              <CardTitle className="text-2xl text-foreground">Related routes already mapped</CardTitle>
            </div>
            <CardDescription className="text-base leading-7 text-muted-foreground">
              Adjacent pages are scaffolded now so the overall journey remains coherent as this route becomes fully designed later.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            {relatedPages.map((related) => (
              <Link
                key={related.href}
                href={related.href}
                className="rounded-2xl border border-border/70 bg-surface-muted/75 p-4 transition hover:border-primary/60 hover:bg-surface-strong/90"
              >
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{related.phase}</p>
                <h2 className="mt-3 text-lg font-medium text-foreground">{related.label}</h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{related.summary}</p>
              </Link>
            ))}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
