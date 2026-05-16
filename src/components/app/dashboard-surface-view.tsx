"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Funnel,
  FunnelChart,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowUpRight, Download } from "lucide-react";

import type { DashboardRuntimeGraphEdge, DashboardSurfaceDocument } from "@/lib/dashboard-types";
import { DatabaseExplorerPanel } from "@/components/app/database-explorer-panel";
import { ChartHeader, ChartLegend, ChartWrapper, getResponsiveChartSizing } from "@/components/ui/chart";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const chartTones: Record<string, string> = {
  value: "var(--chart-1)",
  compare_value: "var(--chart-4)",
  secondary_value: "var(--chart-2)",
  tertiary_value: "var(--destructive)",
};
const pieColors = ["#88a9cc", "#6fb9b0", "#d3a36f", "#72879c", "#e5edf5"];

function formatCompactValue(value: number | null | undefined, unit?: string | null) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "-";
  }

  const formatted = new Intl.NumberFormat("en-US", {
    notation: Math.abs(value) >= 1000 ? "compact" : "standard",
    maximumFractionDigits: Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2,
  }).format(value);

  if (unit === "USD") {
    return `$${formatted}`;
  }
  if (unit === "ms") {
    return `${formatted} ms`;
  }
  if (unit) {
    return `${formatted} ${unit}`;
  }
  return formatted;
}

function clampNumber(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function extractNumericMagnitude(value: string) {
  const match = value.replaceAll(",", "").match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

function toneAccentClass(tone: string) {
  if (tone.includes("critical") || tone.includes("risk") || tone.includes("error")) {
    return "from-rose-400/85 to-orange-300/70";
  }
  if (tone.includes("warning") || tone.includes("watch")) {
    return "from-amber-300/85 to-orange-300/70";
  }
  if (tone.includes("healthy") || tone.includes("good") || tone.includes("stable")) {
    return "from-emerald-300/85 to-cyan-300/70";
  }
  return "from-sky-300/80 to-indigo-300/65";
}

function buildMetricMicroBars(metricValue: string, index: number, count = 18) {
  const seed = Math.max(extractNumericMagnitude(metricValue), 12);
  return Array.from({ length: count }, (_, barIndex) => {
    const wave = ((barIndex + index * 3) % 6) / 10;
    return clampNumber(seed * (0.35 + wave), 12, seed);
  });
}

function buildSurfacePulse(surface: DashboardSurfaceDocument) {
  const totalRows = surface.tables.reduce((sum, table) => sum + table.rows.length, 0);
  const totalFeedItems = surface.feed.reduce((sum, feed) => sum + feed.items.length, 0);
  const totalGraphNodes = surface.runtime_graph?.nodes.length ?? 0;

  return [
    { label: "Charts", value: String(surface.charts.length), detail: "Rendered telemetry frames" },
    { label: "Tables", value: String(surface.tables.length), detail: `${totalRows} visible rows` },
    { label: "Feed", value: String(totalFeedItems), detail: "Timeline and event items" },
    {
      label: "Runtime",
      value: totalGraphNodes ? String(totalGraphNodes) : surface.database ? "DB" : "Live",
      detail: totalGraphNodes ? "Connected graph nodes" : surface.database ? "Database explorer active" : "Live surface only",
    },
  ];
}

function buildPreviewSeries(surface: DashboardSurfaceDocument) {
  const firstChart = surface.charts.find((chart) => chart.points.length);
  if (firstChart) {
    return firstChart.points.slice(-12).map((point) => ({
      label: point.label,
      value: point.value,
      compare_value: point.compare_value ?? null,
    }));
  }

  return surface.summary.slice(0, 6).map((metric, index) => ({
    label: metric.label,
    value: Math.max(extractNumericMagnitude(metric.value), index + 1),
    compare_value: Math.max(extractNumericMagnitude(metric.value) * 0.82, 1),
  }));
}

function buildSummaryGridClass(count: number) {
  if (count >= 6) {
    return "grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6";
  }
  if (count === 5) {
    return "grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5";
  }
  if (count === 4) {
    return "grid gap-3 md:grid-cols-2 xl:grid-cols-4";
  }
  if (count === 3) {
    return "grid gap-3 md:grid-cols-2 xl:grid-cols-3";
  }
  if (count === 2) {
    return "grid gap-3 md:grid-cols-2";
  }
  return "grid gap-3";
}

function buildCardsGridClass(count: number) {
  if (count >= 4) {
    return "grid gap-4 md:grid-cols-2 xl:grid-cols-4";
  }
  if (count === 3) {
    return "grid gap-4 md:grid-cols-2 xl:grid-cols-3";
  }
  if (count === 2) {
    return "grid gap-4 md:grid-cols-2";
  }
  return "grid gap-4";
}

function buildChartGridClass(count: number) {
  if (count >= 4) {
    return "grid gap-4 xl:grid-cols-2";
  }
  if (count === 3) {
    return "grid gap-4 xl:grid-cols-2";
  }
  if (count === 2) {
    return "grid gap-4 xl:grid-cols-2";
  }
  return "grid gap-4";
}

function shouldFeaturePrimaryChart(surface: DashboardSurfaceDocument) {
  return surface.charts.length >= 2 && surface.section !== "database";
}

function buildChartStats(chart: DashboardSurfaceDocument["charts"][number]) {
  if (!chart.points.length) {
    return [];
  }

  const latestPoint = chart.points[chart.points.length - 1];
  const highestPoint = chart.points.reduce((currentHighest, point) =>
    point.value > currentHighest.value ? point : currentHighest,
  );
  const hasCompare = chart.points.some(
    (point) => point.compare_value !== undefined && point.compare_value !== null,
  );
  const hasSecondary = chart.points.some(
    (point) => point.secondary_value !== undefined && point.secondary_value !== null,
  );
  const secondaryLegend =
    chart.legend.find((legendItem) => legendItem.data_key === "secondary_value")?.label ??
    "Secondary";

  if (chart.variant === "timeline") {
    return [
      { label: "Stages", value: String(chart.points.length), detail: "Execution phases in view" },
      { label: "Current stage", value: latestPoint.label, detail: "Latest rendered state" },
      {
        label: "Transitions",
        value: String(Math.max(chart.points.length - 1, 0)),
        detail: "Visible state changes",
      },
    ];
  }

  if (
    chart.variant === "donut" ||
    chart.variant === "funnel" ||
    chart.variant === "bar" ||
    chart.variant === "stacked-bar" ||
    chart.variant === "waterfall"
  ) {
    return [
      {
        label: "Top segment",
        value: highestPoint.label,
        detail: formatCompactValue(highestPoint.value, chart.unit),
      },
      hasCompare
        ? {
            label: "Baseline",
            value: formatCompactValue(highestPoint.compare_value, chart.unit),
            detail: "Comparison series",
          }
        : { label: "Visible points", value: String(chart.points.length), detail: "Categories in view" },
      hasSecondary
        ? {
            label: secondaryLegend,
            value: formatCompactValue(highestPoint.secondary_value, chart.unit),
            detail: "Secondary series",
          }
        : {
            label: "Peak value",
            value: formatCompactValue(highestPoint.value, chart.unit),
            detail: highestPoint.label,
          },
    ];
  }

  return [
    {
      label: "Latest",
      value: formatCompactValue(latestPoint.value, chart.unit),
      detail: latestPoint.label,
    },
    hasCompare
      ? {
          label: "Baseline",
          value: formatCompactValue(latestPoint.compare_value, chart.unit),
          detail: "Comparison window",
        }
      : {
          label: "Peak",
          value: formatCompactValue(highestPoint.value, chart.unit),
          detail: highestPoint.label,
        },
    hasSecondary
      ? {
          label: secondaryLegend,
          value: formatCompactValue(latestPoint.secondary_value, chart.unit),
          detail: "Secondary series",
        }
      : { label: "Samples", value: String(chart.points.length), detail: "Visible data points" },
  ];
}

function MetricSignalBars({
  metricValue,
  index,
  tone,
}: {
  metricValue: string;
  index: number;
  tone: string;
}) {
  const bars = buildMetricMicroBars(metricValue, index);
  const max = Math.max(...bars, 1);

  return (
    <div className="mt-4 flex h-11 items-end gap-1 rounded-[0.9rem] border border-white/6 bg-black/20 px-3 py-2">
      {bars.map((bar, barIndex) => (
        <div key={`${metricValue}-${barIndex}`} className="flex-1">
          <div
            className={cn(
              "w-full rounded-full bg-gradient-to-t opacity-95",
              toneAccentClass(tone),
              barIndex % 4 === 0 && "opacity-70",
            )}
            style={{ height: `${clampNumber((bar / max) * 100, 24, 100)}%` }}
          />
        </div>
      ))}
    </div>
  );
}

function DashboardMissionControl({
  exportHref,
  surface,
}: {
  exportHref?: string;
  surface: DashboardSurfaceDocument;
}) {
  const previewSeries = buildPreviewSeries(surface);
  const pulseStats = buildSurfacePulse(surface);
  const operatorQueue = [...surface.alerts, ...surface.cards, ...surface.feed.flatMap((feed) => feed.items)].slice(0, 4);

  return (
    <Card className="overflow-hidden border border-white/6 bg-[radial-gradient(circle_at_top_left,rgba(76,121,255,0.18),transparent_24%),radial-gradient(circle_at_80%_0%,rgba(73,198,173,0.14),transparent_20%),linear-gradient(180deg,#141922,#0b1017)] shadow-[0_24px_80px_rgba(2,8,20,0.55)]">
      <CardContent className="grid gap-5 px-5 py-5 xl:grid-cols-[1.2fr_0.8fr] xl:px-6">
        <div className="grid gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-white/12 bg-white/6 text-slate-100">
              Authenticated surface
            </Badge>
            <Badge variant="secondary" className="bg-white/8 text-slate-200">
              {surface.section.replace(/-/g, " ")}
            </Badge>
          </div>
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="max-w-3xl">
              <h1 className="text-3xl font-semibold text-slate-50 xl:text-[2.45rem]">{surface.title}</h1>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300/88">{surface.description}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {exportHref ? (
                <a
                  href={exportHref}
                  className={cn(buttonVariants({ variant: "outline" }), "inline-flex border-white/10 bg-white/5 text-slate-100 hover:bg-white/10")}
                >
                  <Download className="size-4" />
                  Export
                </a>
              ) : null}
              <Link href="/sdk" className={cn(buttonVariants({ variant: "outline" }), "border-white/10 bg-white/5 text-slate-100 hover:bg-white/10")}>
                Public SDK
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-4">
            {surface.summary.slice(0, 4).map((metric, index) => (
              <div
                key={`mission-${metric.label}`}
                className="rounded-[1.2rem] border border-white/8 bg-white/[0.045] px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
              >
                <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">{metric.label}</p>
                <p className="mt-3 text-[1.9rem] leading-none text-slate-50">{metric.value}</p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-400">{metric.detail ?? "Control plane snapshot"}</p>
                  {metric.delta ? <Badge className="border-white/10 bg-white/8 text-slate-100">{metric.delta}</Badge> : null}
                </div>
                <MetricSignalBars metricValue={metric.value} index={index} tone={metric.tone} />
              </div>
            ))}
          </div>

          {previewSeries.length ? (
            <div className="rounded-[1.25rem] border border-white/8 bg-black/18 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Telemetry preview</p>
                  <p className="mt-2 text-sm text-slate-200">
                    Live pulse from the lead chart, framed as the surface overview band.
                  </p>
                </div>
                <Badge variant="outline" className="border-white/12 bg-white/5 text-slate-100">
                  {surface.charts[0]?.title ?? "Overview"}
                </Badge>
              </div>
              <div className="mt-4 h-40 rounded-[1rem] border border-white/6 bg-[linear-gradient(180deg,rgba(255,255,255,0.02),rgba(0,0,0,0.2))] px-2 py-2">
                <ResponsiveContainer {...getResponsiveChartSizing(160, { fillParent: true })}>
                  <AreaChart data={previewSeries}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: "rgba(203, 213, 225, 0.75)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis hide />
                    <SurfaceTooltip />
                    <Area type="monotone" dataKey="compare_value" stroke="#4f8cf9" fill="#4f8cf9" fillOpacity={0.08} strokeWidth={1.6} />
                    <Area type="monotone" dataKey="value" stroke="#8ed5ff" fill="#8ed5ff" fillOpacity={0.2} strokeWidth={2.2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : null}
        </div>

        <div className="grid gap-4">
          <div className="rounded-[1.2rem] border border-white/8 bg-white/[0.045] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-50">Surface pulse</p>
              <Badge variant="outline" className="border-white/12 bg-white/5 text-slate-100">
                Mission control
              </Badge>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {pulseStats.map((stat) => (
                <div key={`pulse-${stat.label}`} className="rounded-[1rem] border border-white/8 bg-black/18 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-[0.24em] text-slate-400">{stat.label}</p>
                  <p className="mt-2 text-xl font-medium text-slate-50">{stat.value}</p>
                  <p className="mt-1 text-xs leading-6 text-slate-400">{stat.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[1.2rem] border border-white/8 bg-white/[0.045] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-50">Operator queue</p>
              <Badge variant="secondary" className="bg-white/8 text-slate-200">
                {operatorQueue.length}
              </Badge>
            </div>
            <div className="mt-4 grid gap-3">
              {operatorQueue.length ? (
                operatorQueue.map((item) => (
                  <div key={`queue-${item.id}`} className="rounded-[1rem] border border-white/8 bg-black/18 px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-50">{item.title}</p>
                        {item.subtitle ? <p className="mt-1 text-xs text-slate-400">{item.subtitle}</p> : null}
                      </div>
                      {item.status ? (
                        <Badge variant="outline" className="border-white/12 bg-white/5 text-slate-100">
                          {item.status}
                        </Badge>
                      ) : null}
                    </div>
                    {item.detail ? <p className="mt-2 text-xs leading-6 text-slate-400">{item.detail}</p> : null}
                  </div>
                ))
              ) : (
                <div className="rounded-[1rem] border border-dashed border-white/12 bg-black/18 px-4 py-8 text-sm text-slate-400">
                  No operator queue items were attached to this surface.
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function DashboardSummary({ surface }: { surface: DashboardSurfaceDocument }) {
  return (
    <div className={buildSummaryGridClass(surface.summary.length)}>
      {surface.summary.map((metric, index) => (
        <Card
          key={metric.label}
          className="overflow-hidden border border-white/6 bg-[linear-gradient(180deg,rgba(22,28,38,0.92),rgba(8,12,18,0.92))] shadow-[0_18px_55px_rgba(0,0,0,0.32)]"
        >
          <CardHeader className="space-y-3 pb-3">
            <div className={cn("h-1 w-16 rounded-full bg-gradient-to-r", toneAccentClass(metric.tone))} />
            <CardDescription className="text-[10px] uppercase tracking-[0.24em] text-slate-400">
              {metric.label}
            </CardDescription>
            <CardTitle className="text-[1.9rem] leading-none text-slate-50">{metric.value}</CardTitle>
          </CardHeader>
          <CardContent className="border-t border-white/6 pt-3">
            <div className="flex items-end justify-between gap-3">
              {metric.detail ? (
                <p className="text-xs leading-6 text-slate-400">{metric.detail}</p>
              ) : (
                <span />
              )}
              {metric.delta ? <Badge className="border-white/10 bg-white/8 text-slate-100">{metric.delta}</Badge> : null}
            </div>
            <MetricSignalBars metricValue={metric.value} index={index} tone={metric.tone} />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function DashboardAlerts({ surface }: { surface: DashboardSurfaceDocument }) {
  if (!surface.alerts.length) {
    return null;
  }
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {surface.alerts.map((alert) => (
        <div
          key={alert.id}
          className="rounded-[1.5rem] border border-amber-500/30 bg-amber-500/10 p-4"
        >
          <p className="text-sm font-medium text-foreground">{alert.title}</p>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">{alert.detail}</p>
        </div>
      ))}
    </div>
  );
}

function DashboardCards({ surface }: { surface: DashboardSurfaceDocument }) {
  if (!surface.cards.length) {
    return null;
  }
  return (
    <div className={buildCardsGridClass(surface.cards.length)}>
      {surface.cards.map((card) => (
        <Card key={card.id} className="border border-border/70 bg-surface/75 shadow-panel">
          <CardHeader className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <CardTitle className="text-xl text-foreground">{card.title}</CardTitle>
              {card.status ? <Badge variant="outline">{card.status}</Badge> : null}
            </div>
            {card.detail ? (
              <CardDescription className="text-sm leading-7 text-muted-foreground">
                {card.detail}
              </CardDescription>
            ) : null}
          </CardHeader>
          {card.tags.length ? (
            <CardContent className="flex flex-wrap gap-2">
              {card.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  {tag}
                </Badge>
              ))}
            </CardContent>
          ) : null}
        </Card>
      ))}
    </div>
  );
}

function SurfaceTooltip() {
  return (
    <Tooltip
      contentStyle={{
        borderRadius: 18,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(4, 7, 11, 0.96)",
        boxShadow: "0 20px 60px rgba(0,0,0,0.55)",
      }}
    />
  );
}

function DashboardChartCard({
  chart,
  className,
  featured = false,
}: {
  chart: DashboardSurfaceDocument["charts"][number];
  className?: string;
  featured?: boolean;
}) {
  const hasLegend = chart.legend.length > 0;
  const chartStats = buildChartStats(chart);
  const chartHeight = featured ? 340 : 280;

  const chartNode = useMemo(() => {
    const lineKeys = hasLegend
      ? chart.legend
      : [{ label: "Value", data_key: "value", tone: "neutral" }];

    if (chart.variant === "donut") {
      return (
        <ResponsiveContainer {...getResponsiveChartSizing(featured ? 320 : 260)}>
          <PieChart>
            <Pie
              data={chart.points}
              dataKey="value"
              nameKey="label"
              innerRadius={54}
              outerRadius={90}
              paddingAngle={3}
            >
              {chart.points.map((point, index) => (
                <Cell key={point.label} fill={pieColors[index % pieColors.length]} />
              ))}
            </Pie>
            <SurfaceTooltip />
          </PieChart>
        </ResponsiveContainer>
      );
    }

    if (chart.variant === "funnel") {
      return (
        <ResponsiveContainer {...getResponsiveChartSizing(featured ? 320 : 260)}>
          <FunnelChart>
            <SurfaceTooltip />
            <Funnel data={chart.points} dataKey="value" isAnimationActive={false} fill="#88a9cc">
              <LabelList position="right" fill="#edf2f7" stroke="none" dataKey="label" />
            </Funnel>
          </FunnelChart>
        </ResponsiveContainer>
      );
    }

    if (chart.variant === "bar" || chart.variant === "stacked-bar" || chart.variant === "waterfall") {
      return (
        <ResponsiveContainer {...getResponsiveChartSizing(chartHeight)}>
          <BarChart data={chart.points}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "rgba(214, 225, 236, 0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(214, 225, 236, 0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <SurfaceTooltip />
            <Bar dataKey="value" fill="var(--chart-1)" radius={[10, 10, 0, 0]} stackId={chart.variant === "stacked-bar" ? "stack" : undefined} />
            {chart.points.some((point) => point.secondary_value !== undefined && point.secondary_value !== null) ? (
              <Bar dataKey="secondary_value" fill="var(--chart-2)" radius={[10, 10, 0, 0]} stackId={chart.variant === "stacked-bar" ? "stack" : undefined} />
            ) : null}
            {chart.points.some((point) => point.tertiary_value !== undefined && point.tertiary_value !== null) ? (
              <Bar dataKey="tertiary_value" fill="var(--chart-3)" radius={[10, 10, 0, 0]} stackId={chart.variant === "stacked-bar" ? "stack" : undefined} />
            ) : null}
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (chart.variant === "timeline") {
      return (
        <div className="grid gap-3">
          {chart.points.map((point, index) => (
            <div key={`${chart.key}-${point.label}`} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/50 px-4 py-3">
              <div className="flex size-8 items-center justify-center rounded-full border border-border/70 bg-surface text-xs text-muted-foreground">
                {index + 1}
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">{point.label}</p>
                <p className="text-xs text-muted-foreground">Execution stage</p>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (chart.variant === "area") {
      return (
        <ResponsiveContainer {...getResponsiveChartSizing(chartHeight)}>
          <AreaChart data={chart.points}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "rgba(214, 225, 236, 0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(214, 225, 236, 0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <SurfaceTooltip />
            <Area type="monotone" dataKey="compare_value" stroke="var(--chart-4)" fill="var(--chart-4)" fillOpacity={0.08} strokeWidth={1.5} />
            <Area type="monotone" dataKey="value" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.22} strokeWidth={2.5} />
          </AreaChart>
        </ResponsiveContainer>
      );
    }

    return (
      <ResponsiveContainer {...getResponsiveChartSizing(chartHeight)}>
        <LineChart data={chart.points}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "rgba(214, 225, 236, 0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "rgba(214, 225, 236, 0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <SurfaceTooltip />
          {lineKeys.map((legendItem) => (
            <Line
              key={legendItem.data_key}
              type="monotone"
              dataKey={legendItem.data_key}
              stroke={chartTones[legendItem.data_key] ?? "var(--chart-1)"}
              strokeWidth={legendItem.data_key === "value" ? 2.75 : 1.8}
              dot={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }, [chart, chartHeight, featured, hasLegend]);

  return (
    <ChartWrapper
      className={cn(
        "overflow-hidden border-white/6 bg-[linear-gradient(180deg,rgba(18,23,32,0.95),rgba(8,11,17,0.96))] shadow-[0_18px_60px_rgba(0,0,0,0.36)]",
        featured && "p-5",
        className,
      )}
    >
      <ChartHeader
        title={chart.title}
        description={chart.description ?? undefined}
        actions={
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="border-white/10 bg-white/5 text-slate-100">
              {featured ? "Focus chart" : chart.variant.replace(/-/g, " ")}
            </Badge>
            <Badge variant="secondary" className="bg-white/8 text-slate-200">
              {chart.points.length} points
            </Badge>
          </div>
        }
      />
      {chartNode}
      {chartStats.length ? (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {chartStats.map((stat) => (
            <div
              key={`${chart.key}-${stat.label}`}
              className="rounded-2xl border border-white/8 bg-black/18 px-4 py-3"
            >
              <p className="text-[11px] uppercase tracking-[0.22em] text-slate-400">
                {stat.label}
              </p>
              <p className="mt-2 text-lg font-medium text-slate-50">{stat.value}</p>
              <p className="mt-1 text-xs leading-6 text-slate-400">{stat.detail}</p>
            </div>
          ))}
        </div>
      ) : null}
      {hasLegend ? (
        <ChartLegend
          items={chart.legend.map((legendItem) => ({
            label: legendItem.label,
            colorClassName:
              legendItem.data_key === "value"
                ? "bg-[var(--chart-1)]"
                : legendItem.data_key === "compare_value"
                  ? "bg-[var(--chart-4)]"
                  : legendItem.data_key === "secondary_value"
                    ? "bg-[var(--chart-2)]"
                    : "bg-[var(--destructive)]",
          }))}
        />
      ) : null}
    </ChartWrapper>
  );
}

function DashboardCharts({ surface }: { surface: DashboardSurfaceDocument }) {
  if (!surface.charts.length) {
    return null;
  }

  const featurePrimary = shouldFeaturePrimaryChart(surface);
  const chartGridClass = buildChartGridClass(surface.charts.length);

  return (
    <div className={chartGridClass}>
      {surface.charts.map((chart, index) => {
        const featured = featurePrimary && index === 0;
        return (
          <DashboardChartCard
            key={chart.key}
            chart={chart}
            featured={featured}
            className={cn(featured && "xl:col-span-2")}
          />
        );
      })}
    </div>
  );
}

function DashboardTables({ surface }: { surface: DashboardSurfaceDocument }) {
  return (
    <div className="grid gap-6">
      {surface.tables.map((table) => (
        <Card key={table.key} className="border border-border/70 bg-surface/78 shadow-panel">
          <CardHeader className="space-y-3">
            <CardTitle className="text-2xl text-foreground">{table.title}</CardTitle>
            {table.description ? (
              <CardDescription className="text-sm leading-7 text-muted-foreground">
                {table.description}
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="border-border/60">
                  {table.columns.map((column) => (
                    <TableHead key={column}>{column}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.map((row) => (
                  <TableRow key={row.id} className="border-border/60">
                    {table.columns.map((column, index) => {
                      let value = row.title;
                      if (index === 1) {
                        value = row.subtitle ?? row.detail ?? "-";
                      }
                      if (index === 2) {
                        value = row.detail ?? row.status ?? "-";
                      }
                      if (index === 3) {
                        value = row.status ?? "-";
                      }
                      return (
                        <TableCell
                          key={`${row.id}-${column}`}
                          className={index === 0 ? "font-medium text-foreground" : "text-muted-foreground"}
                        >
                          {value}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function DashboardFeed({ surface }: { surface: DashboardSurfaceDocument }) {
  if (!surface.feed.length) {
    return null;
  }
  return (
    <div className="grid gap-6">
      {surface.feed.map((feed) => (
        <Card key={feed.key} className="border border-border/70 bg-surface/78 shadow-panel">
          <CardHeader className="space-y-3">
            <CardTitle className="text-2xl text-foreground">{feed.title}</CardTitle>
            {feed.description ? (
              <CardDescription className="text-sm leading-7 text-muted-foreground">
                {feed.description}
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent className="grid gap-4">
            {feed.items.map((item) => (
              <div key={item.id} className="flex gap-4">
                <div className="flex w-4 flex-col items-center">
                  <span className="mt-1 size-2 rounded-full bg-primary/80" />
                  <span className="mt-2 flex-1 w-px bg-border/70" />
                </div>
                <div className="min-w-0 flex-1 border-b border-border/50 pb-4 last:border-b-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.title}</p>
                      {item.subtitle ? (
                        <p className="mt-1 text-xs text-muted-foreground">{item.subtitle}</p>
                      ) : null}
                    </div>
                    {item.status ? <Badge variant="outline">{item.status}</Badge> : null}
                  </div>
                  {item.detail ? (
                    <p className="mt-3 text-sm leading-7 text-muted-foreground">{item.detail}</p>
                  ) : null}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function RuntimeGraphCard({
  edges,
  title,
  description,
  nodes,
}: {
  edges: DashboardRuntimeGraphEdge[];
  title: string;
  description?: string | null;
  nodes: NonNullable<DashboardSurfaceDocument["runtime_graph"]>["nodes"];
}) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(nodes[0]?.id ?? null);
  const selectedNode = nodes.find((node) => node.id === selectedNodeId) ?? nodes[0];
  const selectedNodeEdges = selectedNode
    ? edges.filter((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id)
    : [];

  return (
    <Card className="border border-border/70 bg-surface/78 shadow-panel">
      <CardHeader className="space-y-3">
        <CardTitle className="text-2xl text-foreground">{title}</CardTitle>
        {description ? (
          <CardDescription className="text-sm leading-7 text-muted-foreground">{description}</CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="grid gap-3 md:grid-cols-2">
          {nodes.map((node) => {
            const nodeEdges = edges.filter((edge) => edge.source === node.id || edge.target === node.id);
            return (
            <Drawer key={node.id}>
              <DrawerTrigger
                data-testid="runtime-graph-node"
                data-node-id={node.id}
                aria-label={`Inspect runtime node ${node.title}`}
                aria-pressed={selectedNodeId === node.id}
                className={cn(
                  "rounded-2xl border border-border/70 bg-background/60 p-4 text-left transition hover:border-primary/50 hover:bg-surface-strong/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/45",
                  selectedNodeId === node.id && "border-primary/60 bg-surface-strong/70",
                )}
                onClick={() => setSelectedNodeId(node.id)}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-foreground">{node.title}</p>
                  {node.status ? <Badge variant="outline">{node.status}</Badge> : null}
                </div>
                {node.detail ? <p className="mt-2 text-xs leading-6 text-muted-foreground">{node.detail}</p> : null}
              </DrawerTrigger>
              <DrawerContent data-testid="runtime-graph-node-drawer" side="right" className="w-[94vw] max-w-lg border-border/70 bg-[#050a0f] text-foreground">
                <DrawerHeader>
                  <DrawerTitle>{node.title}</DrawerTitle>
                  <DrawerDescription>{node.detail ?? "Runtime graph node detail"}</DrawerDescription>
                </DrawerHeader>
                <div className="grid gap-3 px-4 pb-6">
                  <div className="flex flex-wrap gap-2">
                    {node.tags.map((tag) => (
                      <Badge key={tag} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground">
                    Status: {node.status ?? "unknown"}
                  </div>
                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Connected edges</p>
                    <div className="mt-3 grid gap-2">
                      {nodeEdges.length ? (
                        nodeEdges.map((edge) => (
                          <div key={`drawer-edge-${edge.id}`} className="rounded-xl border border-border/70 bg-surface px-3 py-2">
                            <p className="text-sm font-medium text-foreground">{edge.relationship}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {edge.source} {" -> "} {edge.target}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">No connected runtime edges.</p>
                      )}
                    </div>
                  </div>
                  {node.href ? (
                    <Link href={node.href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      Open related page
                    </Link>
                  ) : null}
                </div>
              </DrawerContent>
            </Drawer>
            );
          })}
        </div>
        <div className="rounded-[1.75rem] border border-border/70 bg-background/60 p-4">
          <p className="text-sm font-medium text-foreground">Edges and node detail</p>
          {selectedNode ? (
            <div className="mt-4 rounded-2xl border border-border/70 bg-surface px-4 py-4">
              <p className="text-sm font-medium text-foreground">{selectedNode.title}</p>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">{selectedNode.detail}</p>
            </div>
          ) : null}
          <div className="mt-4 grid gap-3">
            {selectedNodeEdges.length ? (
              selectedNodeEdges.map((edge) => (
                <div key={edge.id} className="rounded-2xl border border-border/70 bg-surface px-4 py-3">
                  <p className="text-sm font-medium text-foreground">{edge.relationship}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Source: {edge.source}</p>
                  <p className="text-xs text-muted-foreground">Target: {edge.target}</p>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 bg-surface px-4 py-6 text-sm text-muted-foreground">
                Select a runtime node with connected relationships to inspect edges.
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function DashboardPackages({ surface }: { surface: DashboardSurfaceDocument }) {
  if (!surface.packages.length) {
    return null;
  }
  return (
    <div className={buildCardsGridClass(surface.packages.length)}>
      {surface.packages.map((pkg) => (
        <Card key={pkg.slug} className="border border-border/70 bg-surface/78 shadow-panel">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <Badge variant="outline">{pkg.runtime}</Badge>
              <Badge variant="secondary">{pkg.status}</Badge>
            </div>
            <CardTitle className="text-xl text-foreground">{pkg.title}</CardTitle>
            <CardDescription className="font-mono text-xs text-muted-foreground">
              {pkg.package_name}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-border/70 bg-background/60 px-3 py-3 font-mono text-xs text-muted-foreground">
              {pkg.install_command}
            </div>
            <div className="grid gap-2">
              {pkg.capabilities.slice(0, 3).map((capability) => (
                <div key={capability} className="rounded-2xl border border-border/70 bg-background/60 px-3 py-2 text-sm text-muted-foreground">
                  {capability}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <a href={pkg.bundle_href} className={buttonVariants({ size: "sm" })}>
                <Download className="size-4" />
                Bundle
              </a>
              <Link href={pkg.detail_href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                Guide
              </Link>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function DashboardRightRail({ surface }: { surface: DashboardSurfaceDocument }) {
  const railFeedItems = surface.feed.flatMap((feed) => feed.items).slice(0, 8);
  const pulseStats = buildSurfacePulse(surface);

  if (!surface.alerts.length && !surface.cards.length && !railFeedItems.length) {
    return null;
  }

  return (
    <div className="grid gap-4 xl:sticky xl:top-24 xl:self-start">
      <Card className="border border-white/6 bg-[linear-gradient(180deg,rgba(18,23,32,0.95),rgba(8,11,17,0.96))] shadow-[0_18px_55px_rgba(0,0,0,0.34)]">
        <CardHeader className="space-y-2">
          <CardTitle className="text-lg text-slate-50">Coverage</CardTitle>
          <CardDescription className="text-sm text-slate-400">
            How much of the surface is currently populated.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {pulseStats.map((stat, index) => (
            <div key={`rail-${stat.label}`} className="rounded-xl border border-white/8 bg-black/18 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-100">{stat.label}</p>
                <span className="text-sm text-slate-50">{stat.value}</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">{stat.detail}</p>
              <MetricSignalBars metricValue={stat.value} index={index} tone="healthy" />
            </div>
          ))}
        </CardContent>
      </Card>

      {surface.alerts.length ? (
        <Card className="border border-white/6 bg-[linear-gradient(180deg,rgba(18,23,32,0.95),rgba(8,11,17,0.96))] shadow-[0_18px_55px_rgba(0,0,0,0.34)]">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-slate-50">Attention</CardTitle>
            <CardDescription className="text-sm text-slate-400">
              Signals that need operator review.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {surface.alerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-xl border-l border-amber-400/60 bg-amber-500/8 px-4 py-3"
              >
                <p className="text-sm font-medium text-slate-50">{alert.title}</p>
                {alert.detail ? (
                  <p className="mt-2 text-sm leading-6 text-slate-400">{alert.detail}</p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {surface.cards.length ? (
        <Card className="border border-white/6 bg-[linear-gradient(180deg,rgba(18,23,32,0.95),rgba(8,11,17,0.96))] shadow-[0_18px_55px_rgba(0,0,0,0.34)]">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-slate-50">Signals</CardTitle>
            <CardDescription className="text-sm text-slate-400">
              Quick state snapshots for the current surface.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {surface.cards.map((card) => (
              <div key={card.id} className="border-b border-border/50 pb-3 last:border-b-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-slate-50">{card.title}</p>
                  {card.status ? <Badge variant="outline" className="border-white/10 bg-white/5 text-slate-100">{card.status}</Badge> : null}
                </div>
                {card.detail ? (
                  <p className="mt-2 text-sm leading-7 text-slate-400">{card.detail}</p>
                ) : null}
                {card.tags.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {card.tags.map((tag) => (
                      <Badge key={`${card.id}-${tag}`} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {railFeedItems.length ? (
        <Card className="border border-white/6 bg-[linear-gradient(180deg,rgba(18,23,32,0.95),rgba(8,11,17,0.96))] shadow-[0_18px_55px_rgba(0,0,0,0.34)]">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-slate-50">Recent timeline</CardTitle>
            <CardDescription className="text-sm text-slate-400">
              Mixed messages, actions, and platform changes.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {railFeedItems.map((item) => (
              <div key={item.id} className="border-l border-border/70 pl-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-50">{item.title}</p>
                    {item.subtitle ? (
                      <p className="mt-1 text-xs text-slate-400">{item.subtitle}</p>
                    ) : null}
                  </div>
                  {item.status ? <Badge variant="outline" className="border-white/10 bg-white/5 text-slate-100">{item.status}</Badge> : null}
                </div>
                {item.detail ? (
                  <p className="mt-2 text-sm leading-6 text-slate-400">{item.detail}</p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

export function DashboardSurfaceView({
  exportHref,
  surface,
}: {
  exportHref?: string;
  surface: DashboardSurfaceDocument;
}) {
  const hasRightRail =
    surface.alerts.length > 0 || surface.cards.length > 0 || surface.feed.length > 0;

  return (
    <div className="space-y-3">
      <DashboardMissionControl exportHref={exportHref} surface={surface} />

      <DashboardSummary surface={surface} />

      <div className={cn("grid gap-4", hasRightRail && "xl:grid-cols-[minmax(0,1fr)_18.75rem]")}>
        <div className="grid gap-4">
          {surface.database ? <DatabaseExplorerPanel database={surface.database} /> : null}

          {surface.packages.length ? <DashboardPackages surface={surface} /> : null}

          <DashboardCharts surface={surface} />

          {surface.runtime_graph ? (
            <RuntimeGraphCard
              title={surface.runtime_graph.title}
              description={surface.runtime_graph.description}
              nodes={surface.runtime_graph.nodes}
              edges={surface.runtime_graph.edges}
            />
          ) : null}

          <DashboardTables surface={surface} />

          {!hasRightRail ? (
            <>
              <DashboardAlerts surface={surface} />
              <DashboardCards surface={surface} />
              <DashboardFeed surface={surface} />
            </>
          ) : null}
        </div>

        {hasRightRail ? <DashboardRightRail surface={surface} /> : null}
      </div>
    </div>
  );
}
