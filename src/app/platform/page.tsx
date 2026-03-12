import { ArchitectureStack } from "@/components/sections/architecture-stack";
import { CtaBand } from "@/components/sections/cta-band";
import { ModeComparison } from "@/components/sections/mode-comparison";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import {
  architectureLayers,
  credentialLifecycle,
  platformEntities,
  platformIntroStats,
  rollbackSteps,
} from "@/content/platform";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildPageMetadata } from "@/lib/metadata";

export const metadata = buildPageMetadata({
  title: "Platform",
  description: "The layered architecture behind AegisCloud OS, including policy, MCP orchestration, provider adapters, execution controls, and auditability.",
  path: "/platform",
});

export default function PlatformPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="Platform and architecture"
        title="A control architecture built to orchestrate broad action without hiding risk"
        description="AegisCloud OS separates control, orchestration, execution, and audit responsibilities so the platform can manage real infrastructure and AI operations without turning into an opaque black box."
        primaryHref="/contact"
        primaryLabel="Review your architecture fit"
        secondaryHref="/sdk"
        secondaryLabel="See the SDK family"
        stats={platformIntroStats}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Architecture stack"
          title="Every layer exists to make action execution safer and more legible"
          description="The platform needs explicit structure because it spans policy, execution, cloud ownership modes, provider adapters, and commercial attribution."
        />
        <div className="mt-10">
          <ArchitectureStack layers={architectureLayers} />
        </div>
      </section>

      <ModeComparison />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Security and credential lifecycle"
          title="Delegated access is part of the architecture, not a side note"
          description="Platform trust depends on how credentials are handled, how approvals are routed, and whether change history is preserved as a first-class system output."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {credentialLifecycle.map((item) => (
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
          eyebrow="Runtime graph scope"
          title="The runtime graph connects technical entities that are usually split across tools"
          description="The graph has to include more than cloud resources or service metrics, otherwise the system cannot reason about model behavior, releases, spend, and approvals in one place."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {platformEntities.map((entity) => (
            <Card key={entity} className="border border-border/70 bg-surface/78 p-5 shadow-panel backdrop-blur">
              <p className="text-sm leading-7 text-muted-foreground">{entity}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Action verification and rollback"
          title="Execution without rollback confidence is not a credible operating model"
          description="The platform architecture assumes that some actions will be wrong or mistimed. The job of the system is to detect that quickly and contain the blast radius."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {rollbackSteps.map((step) => (
            <Card key={step.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <CardTitle className="text-xl text-foreground">{step.title}</CardTitle>
                <CardDescription className="text-sm leading-7 text-muted-foreground">{step.detail}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <CtaBand
        eyebrow="Next move"
        title="Once the architecture makes sense, the next question is how teams instrument into it"
        description="The SDK family is how AegisCloud OS gets a full enough picture to operate responsibly across web, backend, AI, recommendation, deployment, billing, and audit surfaces."
        primaryHref="/sdk"
        primaryLabel="Read the SDK page"
        secondaryHref="/contact"
        secondaryLabel="Discuss delegated access"
      />
    </main>
  );
}
