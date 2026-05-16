"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

function getResponsiveChartSizing(
  height: number,
  options: { fillParent?: boolean } = {},
) {
  return {
    width: "100%" as const,
    height: options.fillParent ? ("100%" as const) : height,
    minWidth: 0,
    minHeight: height,
    initialDimension: { width: 1, height },
  };
}

const ChartWrapper = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-[1.4rem] border border-border/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.015),rgba(0,0,0,0.22))] p-4 shadow-panel",
      className,
    )}
    {...props}
  />
));
ChartWrapper.displayName = "ChartWrapper";

function ChartHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div>
        <p className="text-[0.95rem] font-medium text-foreground">{title}</p>
        {description ? (
          <p className="mt-1 max-w-2xl text-xs leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  );
}

function ChartLegend({
  items,
}: {
  items: Array<{ label: string; colorClassName: string }>;
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-3">
      {items.map((item) => (
        <div
          key={item.label}
          className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-3 py-1.5 text-xs text-muted-foreground"
        >
          <span className={cn("size-2 rounded-full", item.colorClassName)} />
          {item.label}
        </div>
      ))}
    </div>
  );
}

export { ChartHeader, ChartLegend, ChartWrapper, getResponsiveChartSizing };
