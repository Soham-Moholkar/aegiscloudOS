import { CtaBand } from "@/components/sections/cta-band";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import { solutionCards, solutionLevers, solutionsIntroStats } from "@/content/solutions";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildPageMetadata } from "@/lib/metadata";

export const metadata = buildPageMetadata({
  title: "Solutions",
  description: "How AegisCloud OS fits SaaS platforms, AI apps, recommendation systems, internal tools, and teams under cost pressure.",
  path: "/solutions",
});

export default function SolutionsPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="Solutions"
        title="Different workloads share one operating problem: too many disconnected systems"
        description="AegisCloud OS is useful where cloud operations, releases, AI behavior, recommendation quality, and commercial visibility are all part of the same operational burden. The exact mix changes by team and workload."
        primaryHref="/contact"
        primaryLabel="Talk through your workload"
        secondaryHref="/product"
        secondaryLabel="Return to product overview"
        stats={solutionsIntroStats}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Workload fit"
          title="Solution stories grounded in the actual operating surface"
          description="Each segment below is framed around what changes operationally when AegisCloud OS is introduced, rather than generic industry copy."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {solutionCards.map((item) => (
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
          eyebrow="What changes"
          title="The same platform delivers value through different operational levers"
          description="Some teams care most about deployment control. Others care most about model visibility or cost pressure. The platform is broad enough to support all three without splintering into separate products."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {solutionLevers.map((item) => (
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
        title="Choose the operating mode and workload that matter most, then review fit directly"
        description="The next stage is usually a more concrete conversation about cloud ownership mode, deployment model, AI or recommendation stack, and where current operations feel overloaded."
        primaryHref="/contact"
        primaryLabel="Book a demo"
        secondaryHref="/pricing"
        secondaryLabel="Review pricing"
      />
    </main>
  );
}
