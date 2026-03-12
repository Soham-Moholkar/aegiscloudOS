import { CtaBand } from "@/components/sections/cta-band";
import { FaqList } from "@/components/sections/faq-list";
import { PageIntro } from "@/components/sections/page-intro";
import { SectionHeading } from "@/components/sections/section-heading";
import {
  modeCommercialNotes,
  pricingComponents,
  pricingFaq,
  pricingIntroStats,
  savingsExampleRows,
} from "@/content/pricing";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { buildPageMetadata } from "@/lib/metadata";

export const metadata = buildPageMetadata({
  title: "Pricing",
  description: "How AegisCloud prices the platform, managed operations, optimization commission, and savings attribution across both operating modes.",
  path: "/pricing",
});

export default function PricingPage() {
  return (
    <main className="pb-20">
      <PageIntro
        eyebrow="Pricing and business model"
        title="A commercial model that shows how managed operations and savings attribution actually work"
        description="AegisCloud OS needs pricing that is credible to operators and finance stakeholders. The product story only works if platform value, managed work, optimization outcomes, and billing visibility stay explicit."
        primaryHref="/contact"
        primaryLabel="Talk through pricing fit"
        secondaryHref="/observability"
        secondaryLabel="See the dashboard"
        stats={pricingIntroStats}
      />

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="Pricing components"
          title="Four commercial components explain the relationship clearly"
          description="The point is not to create an artificially complex pricing model. It is to make the business model transparent enough that buyers can understand what they are paying for and why."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {pricingComponents.map((item) => (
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
          eyebrow="Mode framing"
          title="The commercial model changes by cloud ownership, not by product category"
          description="The same control plane exists in both operating modes. The commercial difference is tied to who owns the cloud environment and where AegisCloud takes on direct operational responsibility."
        />
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {modeCommercialNotes.map((item) => (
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
          eyebrow="Illustrative example"
          title="Savings should remain visible after fees, not vanish into a vague managed-services story"
          description="An example table helps show how optimization captured, managed work, and retained value can coexist without making the commercial model feel slippery."
        />
        <Card className="mt-10 border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
          <CardContent className="p-0">
            <Table className="min-w-full">
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="text-muted-foreground">Line item</TableHead>
                  <TableHead className="text-right text-muted-foreground">Illustrative amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {savingsExampleRows.map((row) => (
                  <TableRow key={row.lineItem} className="border-border/60">
                    <TableCell className="whitespace-normal font-medium text-foreground">{row.lineItem}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{row.amount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-10">
        <SectionHeading
          eyebrow="FAQ"
          title="Questions serious buyers will ask"
          description="The pricing page should anticipate skepticism about incentives, scope, and commercial clarity."
        />
        <div className="mt-10">
          <FaqList items={pricingFaq} />
        </div>
      </section>

      <CtaBand
        eyebrow="Next move"
        title="If the pricing model is credible, the remaining diligence is about security and operational trust"
        description="The security page explains tenant boundaries, credential lifecycle, approval thresholds, and operator accountability in the same mechanism-led style."
        primaryHref="/security"
        primaryLabel="Read security"
        secondaryHref="/contact"
        secondaryLabel="Review commercial fit"
      />
    </main>
  );
}
