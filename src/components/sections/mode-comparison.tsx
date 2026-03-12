import { operatingModes } from "@/content/home";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SectionHeading } from "@/components/sections/section-heading";

export function ModeComparison() {
  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-18 lg:px-10">
      <SectionHeading
        eyebrow="Operating modes"
        title="Two ways to run the same control plane"
        description="AegisCloud OS works when you want a fully managed cloud relationship and when you need to keep cloud-account ownership in-house."
      />
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {operatingModes.map((mode) => (
          <Card key={mode.mode} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
            <CardHeader className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-[0.28em] text-primary">{mode.mode}</span>
                <span className="rounded-full border border-border/70 bg-surface-muted/80 px-3 py-1 text-xs text-muted-foreground">
                  Same control plane
                </span>
              </div>
              <div className="space-y-3">
                <CardTitle className="text-2xl text-foreground">{mode.title}</CardTitle>
                <p className="text-base leading-7 text-muted-foreground">{mode.summary}</p>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-2xl border border-primary/25 bg-primary/8 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-primary">Best fit</p>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{mode.fit}</p>
              </div>
              <div className="space-y-3">
                {mode.bullets.map((bullet) => (
                  <div key={bullet} className="rounded-2xl border border-border/60 bg-surface-muted/70 p-4 text-sm leading-7 text-muted-foreground">
                    {bullet}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
