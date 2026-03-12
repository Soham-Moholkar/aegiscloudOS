import Link from "next/link";
import { ArrowRight, Boxes, Download, ShieldCheck } from "lucide-react";

import { CtaBand } from "@/components/sections/cta-band";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { linkButtonVariants } from "@/lib/button-styles";
import { sdkCatalog } from "@/content/sdk-catalog";
import { buildPageMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

export const metadata = buildPageMetadata({
  title: "SDK Hub",
  description:
    "Public SDK hub for AegisCloud OS with package guides, install commands, starter downloads, and integration guidance.",
  path: "/sdk",
});

const comparisonRows = [
  ["Frontend telemetry", "sdk-web", "Page views, performance, errors, conversion funnels"],
  ["Backend services", "sdk-node", "Latency, deployments, service health, metering"],
  ["Python pipelines", "sdk-python", "Events, metrics, jobs, and ML services"],
  ["Model intelligence", "sdk-ai-core", "Provider, model, tokens, fallback, cache, quality"],
  ["Recommendation intelligence", "sdk-recsys", "Impressions, clicks, conversions, freshness, uplift"],
  ["Finance and usage", "sdk-billing-metering", "Metered usage, budgets, categories, forecast markers"],
];

export default function SdkPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="Public SDK hub"
        title="Choose the right AegisCloud SDK, download a real starter bundle, and wire it into the control plane without guesswork."
        description="The public SDK surface now does three things clearly: explain the package family, show what each SDK unlocks in the dashboard, and give teams a real starter bundle they can use immediately."
        primaryHref="/sdk/packages"
        primaryLabel="Browse SDK packages"
        secondaryHref="/app/integrations"
        secondaryLabel="Open app integrations"
        stats={[
          { label: "Starter bundles", value: "7", detail: "Each package family now has a real downloadable bundle." },
          { label: "Package surfaces", value: "Operational", detail: "Public SDK pages explain the packages, while /app/integrations handles keys and install ops." },
          { label: "Key posture", value: "Explicit", detail: "Publishable and secret boundaries remain visible across every package page." },
        ]}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Package map"
          title="The SDK family now maps directly to the product surface"
          description="Each package exists because a specific dashboard surface needs specific signals. The public SDK hub should make that relationship obvious."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {sdkCatalog.map((entry) => (
            <Card
              key={entry.slug}
              className="flex h-full flex-col border border-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(0,0,0,0.12))] shadow-panel"
            >
              <CardHeader className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="outline">{entry.runtime}</Badge>
                  <Badge variant="secondary">{entry.keyType}</Badge>
                </div>
                <div>
                  <CardTitle className="text-2xl text-foreground">{entry.title}</CardTitle>
                  <CardDescription className="mt-2 text-sm leading-7 text-muted-foreground">
                    {entry.summary}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-5">
                <div className="rounded-3xl border border-border/70 bg-background/60 px-4 py-3 font-mono text-xs text-muted-foreground">
                  {entry.installCommand}
                </div>
                <div className="grid gap-2">
                  {entry.capabilities.slice(0, 4).map((capability) => (
                    <div
                      key={capability}
                      className="rounded-2xl border border-border/70 bg-surface-muted/70 px-3 py-2 text-sm text-muted-foreground"
                    >
                      {capability}
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-border/70 bg-background/45 px-4 py-3">
                  <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                    Dashboard impact
                  </p>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">
                    {entry.docsNotes[0]}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {entry.starterFiles.slice(0, 4).map((file) => (
                    <Badge key={file} variant="outline" className="bg-background/50 text-muted-foreground">
                      {file}
                    </Badge>
                  ))}
                </div>
                <div className="mt-auto flex flex-wrap gap-3">
                  <a href={entry.downloadHref} className={linkButtonVariants({ size: "sm" })}>
                    <Download className="size-4" />
                    Download starter
                  </a>
                  <Link
                    href={entry.detailHref}
                    className={linkButtonVariants({ variant: "outline", size: "sm" })}
                  >
                    Open package guide
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-5 grid gap-5 xl:grid-cols-[1.08fr_0.92fr] xl:items-start">
          <Card className="border border-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(0,0,0,0.14))] shadow-panel">
            <CardHeader className="space-y-4">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border/70 bg-background/60 px-3 py-1.5 text-xs uppercase tracking-[0.24em] text-muted-foreground">
                <Boxes className="size-3.5" />
                Which SDK should I use?
              </div>
              <CardTitle className="text-3xl text-foreground">Pick the package that matches the signal you need.</CardTitle>
              <CardDescription className="text-base leading-7 text-muted-foreground">
                The SDK family is organized by operating surface, not language alone. Teams usually start with one transport SDK and then add the AI, recommendation, or billing helpers that match the dashboard depth they want.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <Table>
                <TableHeader>
                  <TableRow className="border-border/60">
                    <TableHead>Need</TableHead>
                    <TableHead>Package</TableHead>
                    <TableHead>Why</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {comparisonRows.map((row) => (
                    <TableRow key={row[0]} className="border-border/60">
                      <TableCell className="font-medium text-foreground">{row[0]}</TableCell>
                      <TableCell className="font-mono text-xs text-primary">{row[1]}</TableCell>
                      <TableCell className="text-muted-foreground">{row[2]}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="rounded-[1.75rem] border border-border/70 bg-surface-muted/80 p-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-1 size-5 text-accent" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Key boundaries stay explicit.</p>
                    <p className="mt-2 text-sm leading-7 text-muted-foreground">
                      Browser bundles stay publishable-key only. Server, AI, recommendation, and billing packages assume secret-key or trusted transport usage. That separation is now enforced consistently across the public SDK hub and the app integrations surface.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-5">
            <Card className="border border-border/70 bg-[linear-gradient(180deg,rgba(136,169,204,0.08),rgba(0,0,0,0.14))] shadow-panel">
              <CardHeader className="space-y-4">
                <CardTitle className="text-2xl text-foreground">How teams usually adopt the SDK family</CardTitle>
                <CardDescription className="text-sm leading-7 text-muted-foreground">
                  Start with the runtime that sends your baseline signals, then layer the specialized helpers that power deeper dashboard views.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                {[
                  "Browser products start with sdk-web, then add AI or recommendation helpers through server-side transport.",
                  "Platform and backend teams start with sdk-node or sdk-python to establish correlation, service health, and usage metering.",
                  "Finance, recommendation, and model-specific packages should be added only when those dashboard surfaces need real signals instead of generic telemetry.",
                ].map((note) => (
                  <div
                    key={note}
                    className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3 text-sm leading-7 text-muted-foreground"
                  >
                    {note}
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border border-border/70 bg-surface/78 shadow-panel">
              <CardHeader className="space-y-3">
                <CardTitle className="text-2xl text-foreground">Operational path</CardTitle>
                <CardDescription className="text-sm leading-7 text-muted-foreground">
                  Use the public SDK hub for evaluation and starter downloads. Use the authenticated app when you need project-scoped keys, install readiness, and package-by-package operations.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Link href="/sdk/packages" className={linkButtonVariants({ size: "sm" })}>
                  Browse package guides
                </Link>
                <Link href="/app/integrations" className={linkButtonVariants({ variant: "outline", size: "sm" })}>
                  Open app integrations
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Operational tie-in"
          title="Public explanation on the website, install operations in the app"
          description="The website explains what the SDK family is for. The authenticated app handles keys, package readiness, and operational install flows."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          <Card className="border border-border/70 bg-surface/78 shadow-panel">
            <CardHeader>
              <CardTitle className="text-xl text-foreground">Public SDK hub</CardTitle>
              <CardDescription className="text-sm leading-7 text-muted-foreground">
                Package chooser, install commands, starter downloads, and package-by-package explanation pages.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card className="border border-border/70 bg-surface/78 shadow-panel">
            <CardHeader>
              <CardTitle className="text-xl text-foreground">Portal integrations</CardTitle>
              <CardDescription className="text-sm leading-7 text-muted-foreground">
                API key creation, integration readiness, bundle access, and operational install flows tied to the real backend.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card className="border border-border/70 bg-surface/78 shadow-panel">
            <CardHeader>
              <CardTitle className="text-xl text-foreground">Live dashboard impact</CardTitle>
              <CardDescription className="text-sm leading-7 text-muted-foreground">
                Every SDK package now maps directly to a visible dashboard capability: operations, AI, finance, orchestration, security, or communication.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Starter bundle anatomy"
          title="Every download now carries the handoff material a team actually needs"
          description="The SDK downloads are not placeholder archives. Each bundle includes enough structure to move from evaluation into a real project setup quickly."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {[
            {
              title: "README and start guide",
              detail: "Every starter explains setup, key type, what signals are emitted, and how the package maps back to the portal.",
            },
            {
              title: "Runnable example",
              detail: "Each bundle includes a real starter snippet or sample file so teams can validate transport and contracts immediately.",
            },
            {
              title: "Env template",
              detail: "Publishable and secret-key boundaries stay explicit through the included environment template and install path.",
            },
            {
              title: "Portal and docs linkage",
              detail: "Bundles point back to the public SDK hub, package guides, authenticated integrations surface, and shared docs.",
            },
          ].map((item) => (
            <Card key={item.title} className="border border-border/70 bg-surface/78 shadow-panel">
              <CardHeader className="space-y-3">
                <CardTitle className="text-xl text-foreground">{item.title}</CardTitle>
                <CardDescription className="text-sm leading-7 text-muted-foreground">
                  {item.detail}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <div className="rounded-[2rem] border border-border/70 bg-[linear-gradient(180deg,rgba(136,169,204,0.08),rgba(0,0,0,0.12))] p-8 shadow-panel">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">Next step</p>
              <h2 className="mt-3 text-4xl font-semibold text-foreground">Go package-by-package, or jump straight into the operational install surface.</h2>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                If you already know what you need, download the starter bundle. If you need to provision keys, compare packages, and verify integration readiness, open the authenticated app.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/sdk/packages" className={linkButtonVariants({ size: "lg" })}>
                Explore package pages
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/app/integrations"
                className={cn(
                  linkButtonVariants({ variant: "outline", size: "lg" }),
                  "border-border/80 bg-surface/70",
                )}
              >
                Open app integrations
              </Link>
            </div>
          </div>
        </div>
      </section>

      <CtaBand
        eyebrow="Continue"
        title="The SDK surface is now public, downloadable, and tied directly to the real product."
        description="Use the website to choose the SDK family. Use the app to create keys, verify readiness, and connect the package to a live project."
        primaryHref="/app/integrations"
        primaryLabel="Open integrations"
        secondaryHref="/contact"
        secondaryLabel="Book demo"
      />
    </main>
  );
}
