import { capabilities } from "@/content/home";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SectionHeading } from "@/components/sections/section-heading";

export function CapabilityGrid() {
  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-18 lg:px-10">
      <SectionHeading
        eyebrow="Core capabilities"
        title="Operate infrastructure, AI systems, and savings logic through one managed surface"
        description="The product story is intentionally broad because the operational problems are connected. AegisCloud OS links them instead of leaving teams to reconcile separate tools."
      />
      <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {capabilities.map((capability) => {
          const Icon = capability.icon;

          return (
            <Card key={capability.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-4">
                <div className="flex size-12 items-center justify-center rounded-full border border-border/70 bg-surface-strong/90">
                  <Icon className="size-5 text-primary" />
                </div>
                <div className="space-y-3">
                  <CardTitle className="text-xl text-foreground">{capability.title}</CardTitle>
                  <p className="text-sm leading-7 text-muted-foreground">{capability.description}</p>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-2xl border border-border/60 bg-surface-muted/70 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-primary">Mechanism</p>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">{capability.mechanism}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
