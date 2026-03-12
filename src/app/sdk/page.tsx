import { CtaBand } from "@/components/sections/cta-band";
import { CodeBlock } from "@/components/sections/code-block";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import { packageRows, sdkIntroStats, sdkPrinciples, sdkSnippets } from "@/content/sdk";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buildPageMetadata } from "@/lib/metadata";

export const metadata = buildPageMetadata({
  title: "SDK",
  description: "Real AegisCloud OS SDK packages for web, Node, Python, AI core, recommendation telemetry, and billing metering.",
  path: "/sdk",
});

export default function SdkPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="SDK family"
        title="A broad SDK family so the control plane can see enough to act responsibly"
        description="AegisCloud OS now ships real SDK packages for web, Node, Python, AI core, recommendation telemetry, and billing metering. They share one contract layer so application context, model behavior, ranking outcomes, and commercial signals arrive in the control plane with a consistent shape."
        primaryHref="/app/integrations"
        primaryLabel="Open real integrations"
        secondaryHref="/login"
        secondaryLabel="Sign in to portal"
        stats={sdkIntroStats}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Integration principles"
          title="The SDK model is layered so teams can adopt incrementally"
          description="Most teams should not need to buy into every SDK surface on day one. The system is designed to let instrumentation, deployment visibility, cloud connectivity, and audit coverage deepen over time."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {sdkPrinciples.map((principle) => (
            <Card
              key={principle.title}
              className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur"
            >
              <CardHeader className="space-y-3">
                <CardTitle className="text-2xl text-foreground">{principle.title}</CardTitle>
                <CardDescription className="text-base leading-7 text-muted-foreground">
                  {principle.detail}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Package map"
          title="Packages are grouped by the operating surfaces they unlock"
          description="These are real packages in the workspace now, not placeholder claims. The package map stays broad, but every row needs a concrete runtime or contract responsibility."
        />
        <Card className="mt-10 border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
          <CardContent className="p-0">
            <Table className="min-w-full">
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="text-muted-foreground">Package</TableHead>
                  <TableHead className="text-muted-foreground">Surface</TableHead>
                  <TableHead className="text-muted-foreground">Why it exists</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {packageRows.map((row) => (
                  <TableRow key={row.package} className="border-border/60">
                    <TableCell className="font-mono text-foreground">{row.package}</TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">{row.surface}</TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">{row.purpose}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Integration examples"
          title="Instrumentation should look like normal product engineering, not a separate platform ritual"
          description="The examples below mirror the actual exported package APIs in this repo. The goal is still the same: attach to real product surfaces without demanding a rebuild."
        />
        <Tabs defaultValue="web" className="mt-10">
          <TabsList variant="line" className="bg-transparent p-0">
            <TabsTrigger value="web">Web</TabsTrigger>
            <TabsTrigger value="node">Node</TabsTrigger>
            <TabsTrigger value="python">Python</TabsTrigger>
          </TabsList>
          <TabsContent value="web" className="mt-6">
            <CodeBlock
              label="Frontend SDK"
              title="Capture web and personalization context"
              code={sdkSnippets.web}
            />
          </TabsContent>
          <TabsContent value="node" className="mt-6">
            <CodeBlock
              label="Backend SDK"
              title="Track service, AI, and metering signals through one client"
              code={sdkSnippets.node}
            />
          </TabsContent>
          <TabsContent value="python" className="mt-6">
            <CodeBlock
              label="Python SDK"
              title="Submit job events and metrics from Python services"
              code={sdkSnippets.python}
            />
          </TabsContent>
        </Tabs>
      </section>

      <CtaBand
        eyebrow="Next move"
        title="Once the SDK surface is credible, the remaining questions are commercial and operational trust"
        description="Next the site needs to show believable dashboard surfaces, pricing logic, security controls, and workload-specific positioning."
        primaryHref="/observability"
        primaryLabel="Go to observability"
        secondaryHref="/contact"
        secondaryLabel="Talk through integration"
      />
    </main>
  );
}
