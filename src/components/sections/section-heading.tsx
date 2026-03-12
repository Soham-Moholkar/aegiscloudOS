import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description: string;
  align?: "left" | "center";
  aside?: ReactNode;
  className?: string;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  aside,
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between",
        align === "center" && "mx-auto max-w-3xl text-center lg:items-center",
        className,
      )}
    >
      <div className={cn("max-w-3xl space-y-4", align === "center" && "mx-auto")}>
        <Badge variant="outline" className="border-border/70 bg-surface-muted/80 text-muted-foreground">
          {eyebrow}
        </Badge>
        <div className="space-y-3">
          <h2 className="font-display text-4xl leading-none text-foreground sm:text-5xl">{title}</h2>
          <p className="max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">{description}</p>
        </div>
      </div>
      {aside ? <div className="max-w-sm">{aside}</div> : null}
    </div>
  );
}
