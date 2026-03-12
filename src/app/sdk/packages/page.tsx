import Link from "next/link";
import { Download } from "lucide-react";

import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { sdkCatalog } from "@/content/sdk-catalog";
import { linkButtonVariants } from "@/lib/button-styles";
import { buildPageMetadata } from "@/lib/metadata";

export const metadata = buildPageMetadata({
  title: "SDK Packages",
  description:
    "Package-by-package public guides for the AegisCloud SDK family, including install commands, capabilities, and starter bundle downloads.",
  path: "/sdk/packages",
});

export default function SdkPackagesPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="Package guides"
        title="Every SDK now has a public package guide, not just a line item on a marketing page."
        description="Use these pages to understand the exact runtime, key posture, capabilities, and starter files for each SDK family."
        primaryHref="/sdk"
        primaryLabel="Back to SDK hub"
        secondaryHref="/app/integrations"
        secondaryLabel="Open app integrations"
        stats={[
          { label: "Package guides", value: "7", detail: "Public pages for each SDK surface and the shared foundations layer." },
          { label: "Download path", value: "Starter bundles", detail: "Each package guide links to a generated starter bundle based on the workspace files." },
          { label: "Install path", value: "Operational", detail: "The app integrations surface remains the place to create keys and verify readiness." },
        ]}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Package index"
          title="Find the package that matches your runtime and dashboard need"
          description="These pages stay public so teams can evaluate the SDK family without needing portal access first."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {sdkCatalog.map((entry) => (
            <Card key={entry.slug} className="border border-border/70 bg-surface/78 shadow-panel">
              <CardHeader className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="outline">{entry.runtime}</Badge>
                  <Badge variant="secondary">{entry.keyType}</Badge>
                </div>
                <div>
                  <CardTitle className="text-2xl text-foreground">{entry.title}</CardTitle>
                  <CardDescription className="mt-2 text-sm leading-7 text-muted-foreground">
                    {entry.summary}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3 font-mono text-xs text-muted-foreground">
                  {entry.installCommand}
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link href={entry.detailHref} className={linkButtonVariants({ size: "sm" })}>
                    Open guide
                  </Link>
                  <a
                    href={entry.downloadHref}
                    className={linkButtonVariants({ variant: "outline", size: "sm" })}
                  >
                    <Download className="size-4" />
                    Download
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
