import { CtaBand } from "@/components/sections/cta-band";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import { aboutIntroStats, differencePoints, missionCards, stackProblems } from "@/content/about";
import { buildPageMetadata } from "@/lib/metadata";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildPageMetadata({
  title: "About",
  description: "Why AegisCloud exists, why the current cloud plus AI ops stack is fragmented, and what makes the AegisCloud OS model different.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="About and vision"
        title="AegisCloud exists because modern product operations are broader than most teams can coordinate by themselves"
        description="Cloud infrastructure, releases, AI systems, recommendation quality, and cost accountability keep getting more connected while the average tool stack remains fragmented. AegisCloud OS is built to close that gap with a managed control plane."
        primaryHref="/contact"
        primaryLabel="Start a working session"
        secondaryHref="/product"
        secondaryLabel="Return to product overview"
        stats={aboutIntroStats}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Mission"
          title="A calm, operator-grade answer to fragmented modern operations"
          description="The site should communicate a point of view, not a manifesto. The point of view is simple: teams need a credible way to delegate broad operational work without surrendering clarity or control."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {missionCards.map((item) => (
            <Card key={item.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <CardTitle className="text-2xl text-foreground">{item.title}</CardTitle>
                <CardDescription className="text-base leading-7 text-muted-foreground">{item.detail}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Problem with the current stack"
          title="Most teams are still forced to coordinate too many disconnected systems"
          description="The result is operational drift: nobody has one reliable view of what changed, why it changed, what it affected, and what commercial impact followed."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {stackProblems.map((problem) => (
            <Card key={problem.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <CardTitle className="text-2xl text-foreground">{problem.title}</CardTitle>
                <CardDescription className="text-base leading-7 text-muted-foreground">{problem.detail}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Why AegisCloud is different"
          title="The platform is intentionally broader than a typical observability or cost tool"
          description="AegisCloud OS is designed around the operational surfaces teams actually have to coordinate, not the category boundaries vendors inherited."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {differencePoints.map((item) => (
            <Card key={item.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <CardTitle className="text-2xl text-foreground">{item.title}</CardTitle>
                <CardDescription className="text-base leading-7 text-muted-foreground">{item.detail}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <CtaBand
        eyebrow="Next move"
        title="If the vision resonates, the right next step is a concrete operating conversation"
        description="The contact flow is built to collect workload, cloud-mode preference, and the operational pain points that actually determine fit."
        primaryHref="/contact"
        primaryLabel="Book a discussion"
        secondaryHref="/pricing"
        secondaryLabel="Review pricing"
      />
    </main>
  );
}
