import { buildPageMetadata } from "@/lib/metadata";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import {
  billingRows,
  heroActivity,
  heroSignals,
  orchestrationNotes,
  sdkFamilies,
  trustHighlights,
} from "@/content/home";
import { ActionLoop } from "@/components/sections/action-loop";
import { CapabilityGrid } from "@/components/sections/capability-grid";
import { CtaBand } from "@/components/sections/cta-band";
import { LazyDashboardPreview } from "@/components/sections/lazy-dashboard-preview";
import { ModeComparison } from "@/components/sections/mode-comparison";
import { SectionHeading } from "@/components/sections/section-heading";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { linkButtonVariants } from "@/lib/button-styles";

export const metadata = buildPageMetadata({
  title: "AegisCloud OS",
  description: "A managed control plane for cloud orchestration, AI observability, recommendation intelligence, savings attribution, and approval-aware automation.",
  path: "/",
});

export default function Home() {
  return (
    <main className="pb-20">
      <section className="mx-auto grid w-full max-w-7xl gap-10 px-6 pt-20 pb-16 lg:grid-cols-[1.05fr_0.95fr] lg:px-10">
        <div className="space-y-8">
          <div className="space-y-5">
            <Badge variant="outline" className="border-border/70 bg-surface-muted/80 text-muted-foreground">
              Hybrid managed cloud orchestration
            </Badge>
            <h1 className="max-w-5xl font-display text-5xl leading-none text-foreground sm:text-6xl lg:text-7xl">
              Integrate once. Hand cloud operations, AI observability, and autonomous optimization to a serious control plane.
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-muted-foreground sm:text-xl">
              AegisCloud OS combines managed cloud operations, deployment coordination, model and recommendation
              observability, savings attribution, and approval-aware automation for product teams that need real
              operational accountability.
            </p>
          </div>

          <div className="grid gap-3">
            {heroSignals.map((signal) => (
              <div key={signal} className="flex items-start gap-3 rounded-2xl border border-border/60 bg-surface/70 px-4 py-3">
                <CheckCircle2 className="mt-1 size-4 shrink-0 text-accent" />
                <p className="text-sm leading-7 text-muted-foreground">{signal}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/app/overview" className={linkButtonVariants({ size: "lg" })}>
              Open app
              <ArrowRight className="size-4" />
            </Link>
            <Link href="/sdk" className={linkButtonVariants({ variant: "outline", size: "lg" })}>
              Download SDK
            </Link>
            <Link href="/contact" className={linkButtonVariants({ variant: "outline", size: "lg" })}>
              Book demo
            </Link>
          </div>
        </div>

        <Card className="border border-border/70 bg-surface/82 shadow-panel backdrop-blur">
          <CardHeader className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-primary">Control plane state</p>
                <CardTitle className="mt-2 text-2xl text-foreground">Operator snapshot</CardTitle>
              </div>
              <div className="rounded-full border border-border/70 bg-surface-muted/80 px-3 py-1 text-xs text-muted-foreground">
                Live across both modes
              </div>
            </div>
            <CardDescription className="text-base leading-7 text-muted-foreground">
              AegisCloud OS is designed to make broad operational surface area understandable enough to automate and accountable enough to trust.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Workloads under policy</p>
                <p className="mt-3 text-3xl font-medium text-foreground">12</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">SaaS services, AI pipelines, and personalization jobs.</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Spend delta</p>
                <p className="mt-3 text-3xl font-medium text-foreground">-14.2%</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Attributed to capacity tuning, idle reduction, and release-safe remediation.</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Approval queue</p>
                <p className="mt-3 text-3xl font-medium text-foreground">3</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Reserved for higher-risk changes that exceed policy thresholds.</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Model health review</p>
                <p className="mt-3 text-3xl font-medium text-foreground">2 alerts</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Escalated before ranking quality or inference latency widened into user-visible impact.</p>
              </div>
            </div>
            <div className="rounded-[1.5rem] border border-border/60 bg-surface-muted/70 p-5">
              <p className="text-xs uppercase tracking-[0.24em] text-primary">Recent actions</p>
              <div className="mt-4 space-y-3">
                {heroActivity.map((item) => (
                  <div key={item} className="rounded-2xl border border-border/60 bg-surface/70 p-4 text-sm leading-7 text-muted-foreground">
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-5 px-6 py-4 md:grid-cols-3 lg:px-10">
        {trustHighlights.map((highlight) => (
          <Card key={highlight.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
            <CardHeader className="space-y-3">
              <CardTitle className="text-xl text-foreground">{highlight.title}</CardTitle>
              <CardDescription className="text-sm leading-7 text-muted-foreground">
                {highlight.detail}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>

      <ModeComparison />

      <CapabilityGrid />

      <section className="mx-auto w-full max-w-7xl px-6 py-18 lg:px-10">
        <SectionHeading
          eyebrow="Agents and MCP orchestration"
          title="A managed automation loop that stays reviewable"
          description="AegisCloud OS uses multi-agent orchestration and provider adapters to move from signal to action, but the system is deliberately designed around policy, approvals, and operator accountability."
          aside={
            <Link href="/platform" className={linkButtonVariants({ variant: "outline", size: "sm" })}>
              Read the architecture page
            </Link>
          }
        />
        <div className="mt-10 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="grid gap-4">
            {orchestrationNotes.map((note) => (
              <Card key={note.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
                <CardHeader className="space-y-3">
                  <p className="text-xs uppercase tracking-[0.24em] text-primary">{note.title}</p>
                  <CardDescription className="text-base leading-7 text-muted-foreground">{note.detail}</CardDescription>
                </CardHeader>
              </Card>
            ))}
            <Card className="border border-border/70 bg-[linear-gradient(135deg,rgba(143,170,196,0.18),rgba(11,21,33,0.9))] shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <p className="text-xs uppercase tracking-[0.24em] text-primary">Approval model</p>
                <CardTitle className="text-2xl text-foreground">Autonomous where it is safe, operator-led where it matters</CardTitle>
                <CardDescription className="text-base leading-7 text-muted-foreground">
                  Low-risk tuning and repeatable remediation can run automatically. Higher-impact changes stay queued with context, risk framing, and rollback implications attached.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
          <ActionLoop />
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-18 lg:px-10">
        <SectionHeading
          eyebrow="SDK breadth"
          title="A wide SDK family so the control plane sees the full operating picture"
          description="The platform is meant to observe and manage more than infra metrics. It needs application, deployment, model, recommendation, billing, and audit signals in the same system."
        />
        <div className="mt-10 grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="grid gap-4 md:grid-cols-2">
            {sdkFamilies.map((family) => (
              <Card key={family.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
                <CardHeader className="space-y-3">
                  <CardTitle className="text-xl text-foreground">{family.title}</CardTitle>
                  <CardDescription className="text-sm leading-7 text-muted-foreground">{family.summary}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {family.examples.map((example) => (
                    <div key={example} className="rounded-2xl border border-border/60 bg-surface-muted/70 px-4 py-3 text-sm text-muted-foreground">
                      {example}
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
          <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
            <CardHeader className="space-y-4">
              <p className="text-xs uppercase tracking-[0.24em] text-primary">Package map preview</p>
              <CardTitle className="text-2xl text-foreground">Integration should look systematic, not improvised</CardTitle>
              <CardDescription className="text-base leading-7 text-muted-foreground">
                The SDK family is structured to make instrumentation, deployments, cloud connectivity, and commercial visibility feel like one operating system rather than disconnected packages.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-[1.5rem] border border-border/60 bg-[#040a10] p-5">
                <pre className="overflow-x-auto font-mono text-sm leading-7 text-slate-200">
                  <code>{`@aegiscloud/web
@aegiscloud/node
@aegiscloud/python
@aegiscloud/edge
@aegiscloud/model-observe
@aegiscloud/recsys
@aegiscloud/deploy
@aegiscloud/cloud-connect
@aegiscloud/billing
@aegiscloud/audit`}</code>
                </pre>
              </div>
              <div className="rounded-2xl border border-border/60 bg-surface-muted/70 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Why this matters</p>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">
                  Broad SDK coverage is what makes hybrid managed operations believable. AegisCloud OS can only automate responsibly if it sees the application, the models, the cloud state, and the resulting business signal together.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-18 lg:px-10">
        <SectionHeading
          eyebrow="Dashboard preview"
          title="Believable product surfaces for operators, not decorative analytics"
          description="The UI needs to explain what changed, why it matters, what the system proposes next, and how that affects spend, model health, and rollout safety."
        />
        <div className="mt-10">
          <LazyDashboardPreview />
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-18 lg:px-10">
        <SectionHeading
          eyebrow="Billing and savings logic"
          title="Commercial framing that shows how value and fees connect"
          description="AegisCloud OS is not just another cloud bill viewer. The platform explains what changed, what savings were captured, how managed work was applied, and how the relationship stays economically legible."
        />
        <div className="mt-10 grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
          <div className="grid gap-4">
            <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <p className="text-xs uppercase tracking-[0.24em] text-primary">Pricing preview</p>
                <CardTitle className="text-2xl text-foreground">Platform fee, managed ops fee, optimization commission</CardTitle>
                <CardDescription className="text-base leading-7 text-muted-foreground">
                  Both operating modes keep the business model legible. The difference is who owns the cloud account and where the operational responsibility envelope begins.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <p className="text-xs uppercase tracking-[0.24em] text-primary">Operator reassurance</p>
                <CardDescription className="text-base leading-7 text-muted-foreground">
                  Billing visibility belongs next to audit visibility. If the system proposes a savings action, the client should also be able to see the mechanism, effect, and fee relationship clearly.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
          <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
            <CardHeader className="space-y-3">
              <CardTitle className="text-2xl text-foreground">Illustrative monthly savings example</CardTitle>
              <CardDescription className="text-base leading-7 text-muted-foreground">
                Example values show how the operating model can remain commercially understandable across both deployment modes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table className="min-w-full">
                <TableHeader>
                  <TableRow className="border-border/60 hover:bg-transparent">
                    <TableHead className="text-muted-foreground">Line item</TableHead>
                    <TableHead className="text-right text-muted-foreground">Mode A</TableHead>
                    <TableHead className="text-right text-muted-foreground">Mode B</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {billingRows.map((row) => (
                    <TableRow key={row.lineItem} className="border-border/60">
                      <TableCell className="whitespace-normal font-medium text-foreground">{row.lineItem}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{row.modeA}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{row.modeB}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </section>

      <CtaBand
        eyebrow="Next step"
        title="Bring your current cloud and AI operating model into one reviewable system"
        description="If you want to validate fit, the right first conversation is about deployment mode, runtime risks, cloud ownership preferences, and where savings attribution needs to become more trustworthy."
        primaryHref="/contact"
        primaryLabel="Book a demo"
        secondaryHref="/product"
        secondaryLabel="Read the product overview"
      />
    </main>
  );
}
