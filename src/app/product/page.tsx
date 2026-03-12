import { ActionLoop } from "@/components/sections/action-loop";
import { CtaBand } from "@/components/sections/cta-band";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import { productIntroStats, productCoreNarrative, controlPlaneCards, runtimeGraphEntities, actionMatrix } from "@/content/product";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { buildPageMetadata } from "@/lib/metadata";

export const metadata = buildPageMetadata({
  title: "Product",
  description: "How AegisCloud OS works across the control plane, runtime graph, automation loop, and approval-aware operating model.",
  path: "/product",
});

export default function ProductPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="Product overview"
        title="A managed operating system for the layers between code, cloud, models, and spend"
        description="AegisCloud OS is built for teams whose operational risk does not stop at infrastructure metrics. It links deployments, cloud state, AI and recommendation behavior, approvals, and commercial outcomes inside one managed control plane."
        primaryHref="/contact"
        primaryLabel="Talk through your operating model"
        secondaryHref="/platform"
        secondaryLabel="See the architecture"
        stats={productIntroStats}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="What the product actually is"
          title="The platform is designed to operate, not just observe"
          description="The product narrative has to be precise because the category is easy to blur. AegisCloud OS is not a cloud broker, not just an observability suite, and not a free-running automation engine."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {productCoreNarrative.map((item) => (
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
          eyebrow="Control plane and data plane"
          title="The product keeps the operating brain separate from the workloads it manages"
          description="That separation is what lets AegisCloud OS coordinate broad operational behavior without pretending the client needs to relocate their application into a proprietary runtime."
        />
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {controlPlaneCards.map((item) => (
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
          eyebrow="Shared runtime graph"
          title="A single operating model for technical and commercial state"
          description="The runtime graph is the connective tissue that lets AegisCloud OS reason across releases, cloud resources, model behavior, recommendation outcomes, approvals, and spend."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {runtimeGraphEntities.map((entity) => (
            <Card key={entity.title} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
              <CardHeader className="space-y-3">
                <CardTitle className="text-xl text-foreground">{entity.title}</CardTitle>
                <CardDescription className="text-sm leading-7 text-muted-foreground">{entity.detail}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Six-step automation loop"
          title="Managed automation stays explicit at every stage"
          description="AegisCloud OS moves from signal to action through a stable loop so teams can understand how observations become proposals, approvals, execution, and outcome attribution."
        />
        <div className="mt-10">
          <ActionLoop />
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Action policy"
          title="Autonomy is conditional, not ideological"
          description="The product needs to make the line between safe automation and approval-required change very obvious. That line is part of the product, not an implementation detail."
        />
        <Card className="mt-10 border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
          <CardContent className="p-0">
            <Table className="min-w-full">
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="text-muted-foreground">Action class</TableHead>
                  <TableHead className="text-muted-foreground">Examples</TableHead>
                  <TableHead className="text-muted-foreground">When it proceeds</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {actionMatrix.map((row) => (
                  <TableRow key={row.category} className="border-border/60">
                    <TableCell className="whitespace-normal font-medium text-foreground">{row.category}</TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">{row.examples}</TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">{row.condition}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </section>

      <CtaBand
        eyebrow="Next move"
        title="Use the product page as a technical briefing, not a category pitch"
        description="The next level of detail is the platform architecture: how AegisCloud OS routes work, handles credentials, verifies actions, and preserves rollback confidence."
        primaryHref="/platform"
        primaryLabel="Read the architecture page"
        secondaryHref="/contact"
        secondaryLabel="Book a product review"
      />
    </main>
  );
}
