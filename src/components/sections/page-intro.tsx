import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { linkButtonVariants } from "@/lib/button-styles";

type IntroStat = {
  label: string;
  value: string;
  detail: string;
};

type PageIntroProps = {
  eyebrow: string;
  title: string;
  description: string;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref: string;
  secondaryLabel: string;
  stats: IntroStat[];
};

export function PageIntro({
  eyebrow,
  title,
  description,
  primaryHref,
  primaryLabel,
  secondaryHref,
  secondaryLabel,
  stats,
}: PageIntroProps) {
  return (
    <section className="mx-auto w-full max-w-7xl px-6 pt-20 pb-14 lg:px-10">
      <div className="grid gap-8 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-6">
          <Badge variant="outline" className="border-border/70 bg-surface-muted/80 text-muted-foreground">
            {eyebrow}
          </Badge>
          <div className="space-y-4">
            <h1 className="font-display text-5xl leading-none text-foreground sm:text-6xl">{title}</h1>
            <p className="max-w-2xl text-lg leading-8 text-muted-foreground">{description}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href={primaryHref} className={linkButtonVariants({ size: "lg" })}>
              {primaryLabel}
              <ArrowRight className="size-4" />
            </Link>
            <Link href={secondaryHref} className={linkButtonVariants({ variant: "outline", size: "lg" })}>
              {secondaryLabel}
            </Link>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-1">
          {stats.map((stat) => (
            <Card key={stat.label} className="border border-border/70 bg-surface/78 p-5 shadow-panel backdrop-blur">
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{stat.label}</p>
              <p className="mt-3 text-3xl font-medium text-foreground">{stat.value}</p>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">{stat.detail}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
