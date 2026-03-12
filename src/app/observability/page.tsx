import { CtaBand } from "@/components/sections/cta-band";
import { ObservabilityConsole } from "@/components/sections/observability-console";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import { commandCenterCards, observabilityIntroStats, visibilityCards } from "@/content/observability";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildPageMetadata } from "@/lib/metadata";

export const metadata = buildPageMetadata({
  title: "Observability",
  description: "Believable dashboard surfaces for performance, savings, billing, model health, incidents, approvals, and audit history.",
  path: "/observability",
});

export default function ObservabilityPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="Dashboard and observability"
        title="One console for performance, savings, billing, model health, and operator actions"
        description="The dashboard has to feel like a real operating surface. It needs to connect releases, cloud state, AI behavior, cost deltas, approvals, and execution history instead of scattering them across disconnected tools."
        primaryHref="/contact"
        primaryLabel="Review your visibility gaps"
        secondaryHref="/pricing"
        secondaryLabel="See pricing logic"
        stats={observabilityIntroStats}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Primary views"
          title="The dashboard is broad because the operating picture is broad"
          description="AegisCloud OS is not credible if it only sees metrics in one layer. Operators need the relationship between traffic, latency, deployments, savings, models, incidents, approvals, and audit state."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {visibilityCards.map((item) => (
            <Card key={item.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <CardTitle className="text-xl text-foreground">{item.title}</CardTitle>
                <CardDescription className="text-sm leading-7 text-muted-foreground">{item.detail}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Console preview"
          title="Believable data surfaces for operators, finance, and platform leads"
          description="The dashboard preview emphasizes signal, labels, and operational context rather than decorative charts."
        />
        <div className="mt-10">
          <ObservabilityConsole />
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Command center"
          title="The UI is there to support decisions, not decorate telemetry"
          description="Incident handling, agent orchestration, and audit review should all reinforce that AegisCloud OS is operating real systems under policy."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {commandCenterCards.map((item) => (
            <Card key={item.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <CardTitle className="text-xl text-foreground">{item.title}</CardTitle>
                <CardDescription className="text-sm leading-7 text-muted-foreground">{item.detail}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <CtaBand
        eyebrow="Next move"
        title="Once the dashboard feels credible, the next question is how the model prices and secures that operating work"
        description="The next pages make the commercial structure and security posture explicit enough for real evaluation."
        primaryHref="/pricing"
        primaryLabel="Read pricing"
        secondaryHref="/security"
        secondaryLabel="Read security"
      />
    </main>
  );
}
