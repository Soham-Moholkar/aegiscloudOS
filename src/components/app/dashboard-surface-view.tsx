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
import { ChartHeader, ChartLegend, ChartWrapper } from "@/components/ui/chart";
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
    return "grid gap-6 xl:grid-cols-2";
  }
  if (count === 3) {
    return "grid gap-6 xl:grid-cols-2";
  }
  if (count === 2) {
    return "grid gap-6 xl:grid-cols-2";
  }
  return "grid gap-6";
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

function DashboardSummary({ surface }: { surface: DashboardSurfaceDocument }) {
  return (
    <div className={buildSummaryGridClass(surface.summary.length)}>
      {surface.summary.map((metric) => (
        <Card
          key={metric.label}
          className="overflow-hidden border border-border/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.015),rgba(0,0,0,0.2))] shadow-panel"
        >
          <CardHeader className="space-y-3 pb-3">
            <CardDescription className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground/80">
              {metric.label}
            </CardDescription>
            <CardTitle className="text-[1.9rem] leading-none text-foreground">{metric.value}</CardTitle>
          </CardHeader>
          <CardContent className="border-t border-border/50 pt-3">
            <div className="flex items-end justify-between gap-3">
              {metric.detail ? (
                <p className="text-xs leading-6 text-muted-foreground">{metric.detail}</p>
              ) : (
                <span />
              )}
              {metric.delta ? <Badge variant="secondary">{metric.delta}</Badge> : null}
            </div>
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
        <ResponsiveContainer width="100%" height={featured ? 320 : 260}>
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
        <ResponsiveContainer width="100%" height={featured ? 320 : 260}>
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
        <ResponsiveContainer width="100%" height={chartHeight}>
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
        <ResponsiveContainer width="100%" height={chartHeight}>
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
      <ResponsiveContainer width="100%" height={chartHeight}>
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
    <ChartWrapper className={cn(featured && "p-5", className)}>
      <ChartHeader
        title={chart.title}
        description={chart.description ?? undefined}
        actions={<Badge variant="outline">{featured ? "Primary" : chart.variant}</Badge>}
      />
      {chartNode}
      {chartStats.length ? (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {chartStats.map((stat) => (
            <div
              key={`${chart.key}-${stat.label}`}
              className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3"
            >
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                {stat.label}
              </p>
              <p className="mt-2 text-lg font-medium text-foreground">{stat.value}</p>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">{stat.detail}</p>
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

  return (
    <Card className="border border-border/70 bg-surface/78 shadow-panel">
      <CardHeader className="space-y-3">
        <CardTitle className="text-2xl text-foreground">{title}</CardTitle>
        {description ? (
          <CardDescription className="text-sm leading-7 text-muted-foreground">{description}</CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="grid gap-3 md:grid-cols-2">
          {nodes.map((node) => (
            <Drawer key={node.id}>
              <DrawerTrigger
                className={cn(
                  "rounded-2xl border border-border/70 bg-background/60 p-4 text-left transition hover:border-primary/50 hover:bg-surface-strong/60",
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
              <DrawerContent side="right" className="w-[94vw] max-w-lg border-border/70 bg-[#050a0f] text-foreground">
                <DrawerHeader>
                  <DrawerTitle>{node.title}</DrawerTitle>
                  <DrawerDescription>{node.detail ?? "Runtime graph node detail"}</DrawerDescription>
                </DrawerHeader>
                <div className="grid gap-3 px-4 pb-6">
                  {node.tags.map((tag) => (
                    <Badge key={tag} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground">
                    Status: {node.status ?? "unknown"}
                  </div>
                </div>
              </DrawerContent>
            </Drawer>
          ))}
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
            {edges.map((edge) => (
              <div key={edge.id} className="rounded-2xl border border-border/70 bg-surface px-4 py-3">
                <p className="text-sm font-medium text-foreground">{edge.relationship}</p>
                <p className="mt-1 text-xs text-muted-foreground">Source: {edge.source}</p>
                <p className="text-xs text-muted-foreground">Target: {edge.target}</p>
              </div>
            ))}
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

  if (!surface.alerts.length && !surface.cards.length && !railFeedItems.length) {
    return null;
  }

  return (
    <div className="grid gap-4 xl:sticky xl:top-24 xl:self-start">
      {surface.alerts.length ? (
        <Card className="border border-border/60 bg-surface/82 shadow-panel">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-foreground">Attention</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Signals that need operator review.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {surface.alerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-xl border-l border-amber-400/60 bg-amber-500/8 px-4 py-3"
              >
                <p className="text-sm font-medium text-foreground">{alert.title}</p>
                {alert.detail ? (
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{alert.detail}</p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {surface.cards.length ? (
        <Card className="border border-border/60 bg-surface/82 shadow-panel">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-foreground">Signals</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Quick state snapshots for the current surface.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {surface.cards.map((card) => (
              <div key={card.id} className="border-b border-border/50 pb-3 last:border-b-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-foreground">{card.title}</p>
                  {card.status ? <Badge variant="outline">{card.status}</Badge> : null}
                </div>
                {card.detail ? (
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">{card.detail}</p>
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
        <Card className="border border-border/60 bg-surface/82 shadow-panel">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-foreground">Recent timeline</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Mixed messages, actions, and platform changes.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {railFeedItems.map((item) => (
              <div key={item.id} className="border-l border-border/70 pl-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{item.title}</p>
                    {item.subtitle ? (
                      <p className="mt-1 text-xs text-muted-foreground">{item.subtitle}</p>
                    ) : null}
                  </div>
                  {item.status ? <Badge variant="outline">{item.status}</Badge> : null}
                </div>
                {item.detail ? (
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.detail}</p>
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
    <div className="space-y-5">
      <div className="rounded-[1.65rem] border border-border/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.02),rgba(0,0,0,0.18))] px-5 py-5 shadow-panel md:px-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-4xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">Authenticated surface</Badge>
              <Badge variant="secondary">{surface.section.replace(/-/g, " ")}</Badge>
            </div>
            <h1 className="mt-4 text-3xl font-semibold text-foreground xl:text-[2.2rem]">
              {surface.title}
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
              {surface.description}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {exportHref ? (
              <a href={exportHref} className={cn(buttonVariants({ variant: "outline" }), "inline-flex")}>
                <Download className="size-4" />
                Export
              </a>
            ) : null}
            <Link href="/sdk" className={buttonVariants({ variant: "outline" })}>
              Public SDK
              <ArrowUpRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>

      <DashboardSummary surface={surface} />

      <div className={cn("grid gap-5", hasRightRail && "xl:grid-cols-[minmax(0,1fr)_18.75rem]")}>
        <div className="grid gap-6">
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
