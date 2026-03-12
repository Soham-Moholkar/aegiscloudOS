import { buildPageMetadata } from "@/lib/metadata";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildPageMetadata({
  title: "Terms",
  description: "High-level terms guidance for using the AegisCloud OS website and requesting a product discussion.",
  path: "/terms",
});

const termSections = [
  {
    title: "Informational use",
    detail: "The public site is intended to explain the AegisCloud product model, operating posture, and fit discussion process.",
  },
  {
    title: "No production commitment from browsing",
    detail: "A public page or contact request does not by itself create a managed-services commitment or operational engagement.",
  },
  {
    title: "Evaluation path",
    detail: "Workload review, cloud ownership fit, security diligence, and commercial scoping are expected before any production operating relationship is established.",
  },
];

export default function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 pt-20 pb-20 lg:px-10">
      <div className="space-y-4">
        <p className="text-xs uppercase tracking-[0.24em] text-primary">Terms</p>
        <h1 className="font-display text-5xl leading-none text-foreground sm:text-6xl">Terms guidance for the public site and evaluation flow</h1>
        <p className="max-w-3xl text-lg leading-8 text-muted-foreground">
          This page gives a concise public-facing overview of how the site and request process are intended to be used. It can be replaced or expanded with formal production terms during deployment.
        </p>
      </div>
      <div className="mt-10 grid gap-5">
        {termSections.map((section) => (
          <Card key={section.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
            <CardHeader className="space-y-3">
              <CardTitle className="text-2xl text-foreground">{section.title}</CardTitle>
              <CardDescription className="text-base leading-7 text-muted-foreground">{section.detail}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </main>
  );
}
