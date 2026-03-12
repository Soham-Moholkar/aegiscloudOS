import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { linkButtonVariants } from "@/lib/button-styles";

type CtaBandProps = {
  eyebrow: string;
  title: string;
  description: string;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref: string;
  secondaryLabel: string;
};

export function CtaBand({
  eyebrow,
  title,
  description,
  primaryHref,
  primaryLabel,
  secondaryHref,
  secondaryLabel,
}: CtaBandProps) {
  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-18 lg:px-10">
      <div className="rounded-[2rem] border border-border/70 bg-[linear-gradient(135deg,rgba(143,170,196,0.16),rgba(11,21,33,0.88))] px-6 py-10 shadow-panel backdrop-blur sm:px-10 sm:py-12">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div className="space-y-4">
            <Badge variant="outline" className="border-border/70 bg-surface/70 text-muted-foreground">
              {eyebrow}
            </Badge>
            <h2 className="font-display text-4xl leading-none text-foreground sm:text-5xl">{title}</h2>
            <p className="max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">{description}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
            <Link href={primaryHref} className={linkButtonVariants({ size: "lg" })}>
              {primaryLabel}
              <ArrowRight className="size-4" />
            </Link>
            <Link href={secondaryHref} className={linkButtonVariants({ variant: "outline", size: "lg" })}>
              {secondaryLabel}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
