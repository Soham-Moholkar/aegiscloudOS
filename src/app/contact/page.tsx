import { ContactForm } from "@/components/sections/contact-form";
import { CtaBand } from "@/components/sections/cta-band";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import { contactIntroStats, contactTracks } from "@/content/contact";
import { buildPageMetadata } from "@/lib/metadata";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildPageMetadata({
  title: "Contact",
  description: "Book a demo or working session with AegisCloud and share cloud-mode, workload, and operations context through a validated intake form.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="Contact and book demo"
        title="Start with the workload, the cloud mode, and where current operations feel overloaded"
        description="The best first conversation is usually a working session: what you run today, which ownership model fits, where releases or AI systems create risk, and where savings visibility needs to get sharper."
        primaryHref="#contact-form"
        primaryLabel="Open the intake form"
        secondaryHref="/about"
        secondaryLabel="Read the vision"
        stats={contactIntroStats}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Conversation tracks"
          title="The request can start from architecture, migration, or optimization pressure"
          description="AegisCloud engagements typically start in one of these three places. The intake form is designed to make that visible quickly."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {contactTracks.map((track) => (
            <Card key={track.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <CardTitle className="text-2xl text-foreground">{track.title}</CardTitle>
                <CardDescription className="text-base leading-7 text-muted-foreground">{track.detail}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section id="contact-form" className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Qualification form"
          title="A validated intake flow ready to wire into a CRM or workflow"
          description="This build validates the request locally through a Next.js API route. The UI is ready to connect to an external CRM, email workflow, or ticketing system during launch-readiness work."
        />
        <div className="mt-10 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <ContactForm />
          <div className="grid gap-4">
            <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <p className="text-xs uppercase tracking-[0.24em] text-primary">What to bring</p>
                <CardDescription className="text-base leading-7 text-muted-foreground">
                  Share your preferred cloud ownership model, primary workload, the most painful operational bottleneck, and any timing or migration constraints.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <p className="text-xs uppercase tracking-[0.24em] text-primary">Good fit signals</p>
                <CardDescription className="text-base leading-7 text-muted-foreground">
                  Teams that feel cloud, AI, deployment, and cost visibility are all touching the same operational pain usually get the clearest value from the first discussion.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      <CtaBand
        eyebrow="Alternate path"
        title="If you are not ready to submit the form yet, keep reading the product and trust model"
        description="The site now covers the product mechanics, architecture, dashboard, pricing, security posture, and workload fit in enough detail for a serious first pass."
        primaryHref="/product"
        primaryLabel="Read the product page"
        secondaryHref="/security"
        secondaryLabel="Read security"
      />
    </main>
  );
}
