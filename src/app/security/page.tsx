import { CtaBand } from "@/components/sections/cta-band";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import {
  accountabilityRows,
  complianceNotes,
  lifecycleCards,
  securityIntroStats,
  trustPillars,
} from "@/content/security";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildPageMetadata } from "@/lib/metadata";

export const metadata = buildPageMetadata({
  title: "Security",
  description: "How AegisCloud handles tenant isolation, delegated access, approval thresholds, auditability, and operator accountability.",
  path: "/security",
});

export default function SecurityPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="Security and trust"
        title="Security is communicated through mechanisms, boundaries, and auditability"
        description="AegisCloud OS has to earn trust through how it handles delegated access, approval thresholds, execution boundaries, and reviewable change history. Generic trust language is not enough here."
        primaryHref="/contact"
        primaryLabel="Discuss security posture"
        secondaryHref="/platform"
        secondaryLabel="Return to architecture"
        stats={securityIntroStats}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Trust pillars"
          title="The product is designed to make operator trust defensible"
          description="Security and trust are not separate from the operating model. They shape what the platform is allowed to do, how it authenticates, and how actions are reviewed."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {trustPillars.map((pillar) => (
            <Card key={pillar.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <CardTitle className="text-xl text-foreground">{pillar.title}</CardTitle>
                <CardDescription className="text-sm leading-7 text-muted-foreground">{pillar.detail}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Credential lifecycle"
          title="Delegated access stays scoped, bounded, and reviewable"
          description="Especially in Mode B, the trust model depends on how access is issued, constrained, executed, and audited over time."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {lifecycleCards.map((item) => (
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
          eyebrow="Compliance-minded design"
          title="The platform should support diligence conversations without making unsupported certification claims"
          description="Security communication stays strongest when it stays grounded in scope, policy, logging, and control boundaries."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {complianceNotes.map((item) => (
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
          eyebrow="Operator accountability"
          title="Reviewability is part of the product, not a support promise"
          description="The platform needs to prove that its actions stay legible to both Aegis operators and client stakeholders."
        />
        <div className="mt-10 grid gap-4">
          {accountabilityRows.map((row) => (
            <Card key={row} className="border border-border/70 bg-surface/78 p-5 shadow-panel backdrop-blur">
              <p className="text-sm leading-7 text-muted-foreground">{row}</p>
            </Card>
          ))}
        </div>
      </section>

      <CtaBand
        eyebrow="Next move"
        title="Trust matters most when the operating model also matches the workload"
        description="The solutions page turns the platform into concrete stories for SaaS teams, AI apps, recommendation systems, and teams under cost pressure."
        primaryHref="/solutions"
        primaryLabel="Read solutions"
        secondaryHref="/contact"
        secondaryLabel="Discuss trust requirements"
      />
    </main>
  );
}
