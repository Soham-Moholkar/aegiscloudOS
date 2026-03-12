import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";

import { CtaBand } from "@/components/sections/cta-band";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { sdkCatalog } from "@/content/sdk-catalog";
import { linkButtonVariants } from "@/lib/button-styles";
import { buildPageMetadata } from "@/lib/metadata";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  return sdkCatalog.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const entry = sdkCatalog.find((item) => item.slug === slug);
  if (!entry) {
    return buildPageMetadata({
      title: "SDK Package",
      description: "AegisCloud SDK package guide.",
      path: `/sdk/packages/${slug}`,
    });
  }
  return buildPageMetadata({
    title: entry.title,
    description: entry.summary,
    path: entry.detailHref,
  });
}

export default async function SdkPackageDetailPage({ params }: Props) {
  const { slug } = await params;
  const entry = sdkCatalog.find((item) => item.slug === slug);
  if (!entry) {
    notFound();
  }

  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="Package guide"
        title={`${entry.title} is the public explanation page for ${entry.packageName}.`}
        description={entry.summary}
        primaryHref={entry.downloadHref}
        primaryLabel="Download starter bundle"
        secondaryHref="/app/integrations"
        secondaryLabel="Open app integrations"
        stats={[
          { label: "Runtime", value: entry.runtime, detail: "The environment this package is designed for first." },
          { label: "Key posture", value: entry.keyType, detail: "The package page makes the key boundary explicit before install." },
          { label: "Starter files", value: String(entry.starterFiles.length), detail: "Each bundle includes a README, example, env template, and start guide." },
        ]}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <Card className="border border-border/70 bg-surface/78 shadow-panel">
            <CardHeader className="space-y-4">
              <div className="flex items-center gap-3">
                <Badge variant="outline">{entry.runtime}</Badge>
                <Badge variant="secondary">{entry.keyType}</Badge>
              </div>
              <CardTitle className="text-3xl text-foreground">{entry.packageName}</CardTitle>
              <CardDescription className="text-base leading-7 text-muted-foreground">
                Install this package when you want the signals below to flow into the real AegisCloud app and backend.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-3xl border border-border/70 bg-background/60 px-4 py-3 font-mono text-xs text-muted-foreground">
                {entry.installCommand}
              </div>
              <div className="flex flex-wrap gap-3">
                <a href={entry.downloadHref} className={linkButtonVariants({ size: "sm" })}>
                  <Download className="size-4" />
                  Download starter
                </a>
                <Link
                  href="/sdk/packages"
                  className={linkButtonVariants({ variant: "outline", size: "sm" })}
                >
                  Back to package index
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/70 bg-surface/78 shadow-panel">
            <CardHeader>
              <CardTitle className="text-2xl text-foreground">What this package unlocks</CardTitle>
              <CardDescription className="text-sm leading-7 text-muted-foreground">
                The package guide should make the dashboard effect obvious before a team installs anything.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              {entry.capabilities.map((capability) => (
                <div
                  key={capability}
                  className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3 text-sm text-muted-foreground"
                >
                  {capability}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="What is in the starter bundle"
          title="The download is a real starter kit, not a placeholder text file"
          description="Every starter bundle is generated from actual workspace files plus a small bootstrap guide and env template."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {entry.starterFiles.map((file) => (
            <Card key={file} className="border border-border/70 bg-surface/78 shadow-panel">
              <CardHeader className="space-y-3">
                <CardTitle className="text-lg text-foreground">{file}</CardTitle>
                <CardDescription className="text-sm leading-7 text-muted-foreground">
                  Included in the generated starter bundle for this package.
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Operational notes"
          title="Use the public guide for explanation and the app for key and readiness workflows"
          description="The website explains the package. The app integrations surface handles project-scoped keys, install readiness, and the operational path to going live."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {entry.docsNotes.map((note) => (
            <Card key={note} className="border border-border/70 bg-surface/78 shadow-panel">
              <CardHeader>
                <CardDescription className="text-sm leading-7 text-muted-foreground">{note}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <CtaBand
        eyebrow="Next move"
        title={`Download ${entry.title}, then switch to the real integrations surface when you need keys and project context.`}
        description="The public SDK page should help evaluation. The authenticated app should handle the operational install and backend connection path."
        primaryHref={entry.downloadHref}
        primaryLabel="Download starter bundle"
        secondaryHref="/app/integrations"
        secondaryLabel="Open app integrations"
      />
    </main>
  );
}
