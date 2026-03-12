import { buildPageMetadata } from "@/lib/metadata";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildPageMetadata({
  title: "Privacy",
  description: "High-level privacy and data-handling guidance for the AegisCloud OS website and intake flows.",
  path: "/privacy",
});

const privacySections = [
  {
    title: "Website and intake data",
    detail: "The site only collects the information entered into the contact form and the technical telemetry required to operate the web experience.",
  },
  {
    title: "Use of submitted information",
    detail: "Contact submissions are used to evaluate fit, respond to requests, and route follow-up through the appropriate operating or commercial workflow.",
  },
  {
    title: "Operational diligence",
    detail: "Security, delegated access, and tenant-boundary principles described on the public site also shape how intake and operational data should be handled in fuller deployments.",
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 pt-20 pb-20 lg:px-10">
      <div className="space-y-4">
        <p className="text-xs uppercase tracking-[0.24em] text-primary">Privacy</p>
        <h1 className="font-display text-5xl leading-none text-foreground sm:text-6xl">Privacy guidance for the public site and intake flow</h1>
        <p className="max-w-3xl text-lg leading-8 text-muted-foreground">
          This page provides a concise overview of how the public-facing website and contact flow are intended to handle submitted information. It is not a substitute for a full production privacy policy and can be expanded during deployment.
        </p>
      </div>
      <div className="mt-10 grid gap-5">
        {privacySections.map((section) => (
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
