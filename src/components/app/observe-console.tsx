"use client";

import { startTransition, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  LayoutGrid,
  Plus,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import type {
  ObserveActivityItem,
  ObserveChart,
  ObserveDashboardDetailResponse,
  ObserveDashboardsResponse,
  ObserveDashboardWidget,
  ObserveHomeResponse,
  ObserveInfraGroup,
  ObserveInfraResponse,
  ObserveLogRecord,
  ObserveLogsResponse,
  ObserveNotebookDetailResponse,
  ObserveNotebooksResponse,
  ObserveProblem,
  ObserveProblemDetailResponse,
  ObserveProblemsResponse,
  ObserveService,
  ObserveServiceDetailResponse,
  ObserveServicesResponse,
  ObserveTopologyResponse,
  ObserveTrace,
  ObserveTraceDetailResponse,
  ObserveTracesResponse,
} from "@/lib/observe-types";
import { csrfFetch } from "@/lib/browser-csrf";
import { PortalInlinePending } from "@/components/app/portal-state";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getResponsiveChartSizing } from "@/components/ui/chart";
import { ChartHeader, ChartLegend, ChartWrapper } from "@/components/ui/chart";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const pieColors = ["#88a9cc", "#6fb9b0", "#d3a36f", "#72879c", "#e5edf5"];

function formatValue(value: number | null | undefined, unit?: string | null) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "-";
  }

  const formatted = new Intl.NumberFormat("en-US", {
    notation: Math.abs(value) >= 1000 ? "compact" : "standard",
    maximumFractionDigits: Math.abs(value) >= 100 ? 0 : 1,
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

function surfaceToneClass(value: string) {
  if (value.includes("critical") || value.includes("failed") || value.includes("major")) {
    return "border-rose-500/30 bg-rose-500/10 text-rose-100";
  }
  if (value.includes("warning") || value.includes("degraded") || value.includes("watch")) {
    return "border-amber-500/30 bg-amber-500/10 text-amber-100";
  }
  if (value.includes("healthy") || value.includes("open") || value.includes("stable")) {
    return "border-emerald-500/25 bg-emerald-500/10 text-emerald-100";
  }
  return "border-border/60 bg-background/60 text-muted-foreground";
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

function MetricStrip({
  title,
  summary,
  eyebrow = "Observability",
  actions,
}: {
  title: string;
  summary: Array<{ label: string; value: string; detail?: string | null; delta?: string | null }>;
  eyebrow?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-[1.65rem] border border-border/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.018),rgba(0,0,0,0.18))] px-5 py-5 shadow-panel md:px-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-4xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{eyebrow}</Badge>
              <Badge variant="secondary">Authenticated console</Badge>
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground xl:text-[2.35rem]">
              {title}
            </h1>
          </div>
          {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {summary.map((metric) => (
          <Card
            key={metric.label}
            className="overflow-hidden border border-border/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.015),rgba(0,0,0,0.22))] shadow-panel"
          >
            <CardHeader className="space-y-2 pb-3">
              <CardDescription className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground/80">
                {metric.label}
              </CardDescription>
              <CardTitle className="text-[1.75rem] leading-none text-foreground">
                {metric.value}
              </CardTitle>
            </CardHeader>
            {(metric.detail || metric.delta) && (
              <CardContent className="border-t border-border/60 pt-3">
                <div className="flex items-end justify-between gap-3">
                  <p className="text-xs leading-6 text-muted-foreground">
                    {metric.detail ?? ""}
                  </p>
                  {metric.delta ? <Badge variant="secondary">{metric.delta}</Badge> : null}
                </div>
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

function ObserveChartCard({
  chart,
  featured = false,
}: {
  chart: ObserveChart;
  featured?: boolean;
}) {
  const chartHeight = featured ? 320 : 260;
  const hasCompare = chart.points.some(
    (point) => point.compare_value !== undefined && point.compare_value !== null,
  );
  const hasSecondary = chart.points.some(
    (point) => point.secondary_value !== undefined && point.secondary_value !== null,
  );

  const stats = useMemo(() => {
    if (!chart.points.length) {
      return [];
    }
    const latest = chart.points[chart.points.length - 1];
    const peak = chart.points.reduce((winner, point) =>
      point.value > winner.value ? point : winner,
    );
    return [
      {
        label: "Latest",
        value: formatValue(latest.value, chart.unit),
        detail: latest.label,
      },
      {
        label: hasCompare ? "Baseline" : "Peak",
        value: formatValue(hasCompare ? latest.compare_value : peak.value, chart.unit),
        detail: hasCompare ? "Comparison window" : peak.label,
      },
      {
        label: hasSecondary ? "Secondary" : "Samples",
        value: hasSecondary
          ? formatValue(latest.secondary_value, chart.unit)
          : String(chart.points.length),
        detail: hasSecondary ? "Secondary series" : "Visible points",
      },
    ];
  }, [chart.points, chart.unit, hasCompare, hasSecondary]);

  return (
    <ChartWrapper className={cn(featured && "p-5")}>
      <ChartHeader
        title={chart.title}
        description={chart.description ?? undefined}
        actions={<Badge variant="outline">{chart.variant}</Badge>}
      />
      {chart.variant === "donut" ? (
        <ResponsiveContainer {...getResponsiveChartSizing(chartHeight)}>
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
                <Cell key={`${chart.key}-${point.label}-${index}`} fill={pieColors[index % pieColors.length]} />
              ))}
            </Pie>
            <SurfaceTooltip />
          </PieChart>
        </ResponsiveContainer>
      ) : chart.variant === "bar" || chart.variant === "stacked-bar" ? (
        <ResponsiveContainer {...getResponsiveChartSizing(chartHeight)}>
          <BarChart data={chart.points}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "rgba(214,225,236,0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(214,225,236,0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <SurfaceTooltip />
            <Bar dataKey="value" fill="var(--chart-1)" radius={[10, 10, 0, 0]} />
            {hasSecondary ? (
              <Bar dataKey="secondary_value" fill="var(--chart-2)" radius={[10, 10, 0, 0]} />
            ) : null}
          </BarChart>
        </ResponsiveContainer>
      ) : chart.variant === "area" ? (
        <ResponsiveContainer {...getResponsiveChartSizing(chartHeight)}>
          <AreaChart data={chart.points}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "rgba(214,225,236,0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(214,225,236,0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <SurfaceTooltip />
            {hasCompare ? (
              <Area type="monotone" dataKey="compare_value" stroke="var(--chart-4)" fill="var(--chart-4)" fillOpacity={0.08} strokeWidth={1.5} />
            ) : null}
            <Area type="monotone" dataKey="value" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.22} strokeWidth={2.4} />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <ResponsiveContainer {...getResponsiveChartSizing(chartHeight)}>
          <LineChart data={chart.points}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "rgba(214,225,236,0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(214,225,236,0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <SurfaceTooltip />
            {hasCompare ? (
              <Line type="monotone" dataKey="compare_value" stroke="var(--chart-4)" strokeWidth={1.7} dot={false} />
            ) : null}
            {hasSecondary ? (
              <Line type="monotone" dataKey="secondary_value" stroke="var(--chart-2)" strokeWidth={1.8} dot={false} />
            ) : null}
            <Line type="monotone" dataKey="value" stroke="var(--chart-1)" strokeWidth={2.7} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {stats.map((item) => (
          <div
            key={`${chart.key}-${item.label}`}
            className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3"
          >
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              {item.label}
            </p>
            <p className="mt-2 text-lg font-medium text-foreground">{item.value}</p>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">{item.detail}</p>
          </div>
        ))}
      </div>
      <ChartLegend
        items={[
          { label: "Primary", colorClassName: "bg-[var(--chart-1)]" },
          ...(hasCompare ? [{ label: "Baseline", colorClassName: "bg-[var(--chart-4)]" }] : []),
          ...(hasSecondary
            ? [{ label: "Secondary", colorClassName: "bg-[var(--chart-2)]" }]
            : []),
        ]}
      />
    </ChartWrapper>
  );
}

function ObserveCharts({ charts }: { charts: ObserveChart[] }) {
  if (!charts.length) {
    return null;
  }
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      {charts.map((chart, index) => (
        <div key={chart.key} className={cn(index === 0 && charts.length > 2 && "xl:col-span-2")}>
          <ObserveChartCard chart={chart} featured={index === 0 && charts.length > 2} />
        </div>
      ))}
    </div>
  );
}

function ActivityTimeline({
  items,
  title = "Recent activity",
}: {
  items: ObserveActivityItem[];
  title?: string;
}) {
  if (!items.length) {
    return null;
  }
  return (
    <Card className="border border-border/60 bg-surface/82 shadow-panel">
      <CardHeader className="space-y-2">
        <CardTitle className="text-lg text-foreground">{title}</CardTitle>
        <CardDescription className="text-sm text-muted-foreground">
          Cross-linked incidents, platform signals, and operator actions.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {items.map((item) => (
          <div key={item.id} className="border-l border-border/70 pl-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">{item.title}</p>
                {item.subtitle ? (
                  <p className="mt-1 text-xs text-muted-foreground">{item.subtitle}</p>
                ) : null}
              </div>
              <Badge className={surfaceToneClass(item.tone)}>{item.tone}</Badge>
            </div>
            {item.detail ? (
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.detail}</p>
            ) : null}
            {item.href ? (
              <Link href={item.href} className="mt-2 inline-flex items-center gap-2 text-xs text-primary">
                Open linked view
                <ArrowUpRight className="size-3.5" />
              </Link>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function ProblemsTable({ problems }: { problems: ObserveProblem[] }) {
  return (
    <Card className="border border-border/60 bg-surface/82 shadow-panel">
      <CardHeader className="space-y-2">
        <CardTitle className="text-lg text-foreground">Active problems</CardTitle>
        <CardDescription className="text-sm text-muted-foreground">
          Severity, impact, entity ownership, and investigation shortcuts.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow className="border-border/60">
              <TableHead>Problem</TableHead>
              <TableHead>Severity</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>Impact</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {problems.map((problem) => (
              <TableRow key={problem.id} className="border-border/60">
                <TableCell className="min-w-[260px]">
                  <div>
                    <Link href={`/app/problems/${problem.id}`} className="font-medium text-foreground transition hover:text-primary">
                      {problem.title}
                    </Link>
                    <p className="mt-1 text-xs leading-6 text-muted-foreground">{problem.summary}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge className={surfaceToneClass(problem.severity)}>{problem.severity}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{problem.status}</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">{problem.entity_name}</TableCell>
                <TableCell className="text-muted-foreground">{problem.impact_summary}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function ServicesTable({ services }: { services: ObserveService[] }) {
  return (
    <Card className="border border-border/60 bg-surface/82 shadow-panel">
      <CardHeader className="space-y-2">
        <CardTitle className="text-lg text-foreground">Service inventory</CardTitle>
        <CardDescription className="text-sm text-muted-foreground">
          Endpoint health, deployment posture, and dependency reach.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow className="border-border/60">
              <TableHead>Service</TableHead>
              <TableHead>Health</TableHead>
              <TableHead>Latency</TableHead>
              <TableHead>Throughput</TableHead>
              <TableHead>Error rate</TableHead>
              <TableHead>Dependencies</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {services.map((service) => (
              <TableRow key={service.id} className="border-border/60">
                <TableCell className="min-w-[230px]">
                  <Link href={service.href} className="font-medium text-foreground hover:text-primary">
                    {service.title}
                  </Link>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {service.category} · {service.provider}
                  </p>
                </TableCell>
                <TableCell>
                  <Badge className={surfaceToneClass(service.health)}>{service.health}</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">{formatValue(service.avg_latency_ms, "ms")}</TableCell>
                <TableCell className="text-muted-foreground">{formatValue(service.throughput, "rpm")}</TableCell>
                <TableCell className="text-muted-foreground">{(service.error_rate * 100).toFixed(1)}%</TableCell>
                <TableCell className="text-muted-foreground">{service.dependencies.length}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function TracesTable({ traces }: { traces: ObserveTrace[] }) {
  return (
    <Card className="border border-border/60 bg-surface/82 shadow-panel">
      <CardHeader className="space-y-2">
        <CardTitle className="text-lg text-foreground">Trace explorer</CardTitle>
        <CardDescription className="text-sm text-muted-foreground">
          Trace summaries wired to waterfall detail and linked services.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow className="border-border/60">
              <TableHead>Trace</TableHead>
              <TableHead>Service</TableHead>
              <TableHead>Route</TableHead>
              <TableHead>Latency</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Spans</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {traces.map((trace) => (
              <TableRow key={trace.id} className="border-border/60">
                <TableCell className="min-w-[220px]">
                  <Link href={trace.href} className="font-medium text-foreground hover:text-primary">
                    {trace.title}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">{trace.service_name}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">{trace.route}</TableCell>
                <TableCell className="text-muted-foreground">{formatValue(trace.latency_ms, "ms")}</TableCell>
                <TableCell>
                  <Badge className={surfaceToneClass(String(trace.status_code))}>{trace.status_code}</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">{trace.span_count}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function ServiceHealthStrip({ services }: { services: ObserveService[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {services.slice(0, 4).map((service) => (
        <Link
          key={service.id}
          href={service.href}
          className="rounded-[1.35rem] border border-border/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.015),rgba(0,0,0,0.18))] p-4 shadow-panel transition hover:border-primary/30"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground">{service.title}</p>
            <Badge className={surfaceToneClass(service.health)}>{service.health}</Badge>
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span>{formatValue(service.avg_latency_ms, "ms")}</span>
            <span>{formatValue(service.throughput, "rpm")}</span>
            <span>{(service.error_rate * 100).toFixed(1)}% err</span>
          </div>
        </Link>
      ))}
    </div>
  );
}

function InfraGroups({ groups }: { groups: ObserveInfraGroup[] }) {
  return (
    <div className="grid gap-5 xl:grid-cols-3">
      {groups.map((group) => (
        <Card key={group.key} className="border border-border/60 bg-surface/82 shadow-panel">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-foreground">{group.title}</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Curated entities grouped by estate type and zone.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {group.items.map((item) => (
              <div key={item.id} className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-foreground">{item.label}</p>
                  <Badge className={surfaceToneClass(item.health)}>{item.health}</Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span>{item.kind}</span>
                  <span>cpu {item.cpu}%</span>
                  <span>mem {item.memory}%</span>
                  <span>{item.zone}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function TopologyGraphPanel({ data }: { data: ObserveTopologyResponse }) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    data.graph.nodes[0]?.id ?? null,
  );
  const selectedNode =
    data.graph.nodes.find((node) => node.id === selectedNodeId) ?? data.graph.nodes[0];

  return (
    <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
      <Card className="border border-border/60 bg-surface/82 shadow-panel">
        <CardHeader className="space-y-2">
          <CardTitle className="text-lg text-foreground">Smartscape-style entity graph</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Select an entity to inspect relationships and linked health signals.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {data.graph.nodes.map((node) => (
            <Drawer key={node.id}>
              <DrawerTrigger
                onClick={() => setSelectedNodeId(node.id)}
                className={cn(
                  "rounded-2xl border px-4 py-4 text-left transition",
                  selectedNodeId === node.id
                    ? "border-primary/40 bg-primary/10"
                    : "border-border/70 bg-background/60 hover:border-primary/25",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-foreground">{node.label}</p>
                  <Badge className={surfaceToneClass(node.health)}>{node.health}</Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {node.kind} · {node.group}
                </p>
              </DrawerTrigger>
              <DrawerContent
                side="right"
                className="w-[94vw] max-w-lg border-border/70 bg-[#050a0f] text-foreground"
              >
                <DrawerHeader>
                  <DrawerTitle>{node.label}</DrawerTitle>
                  <DrawerDescription>
                    {node.kind} entity with linked health overlays.
                  </DrawerDescription>
                </DrawerHeader>
                <div className="grid gap-3 px-4 pb-6">
                  <Badge className={surfaceToneClass(node.health)}>{node.health}</Badge>
                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground">
                    Group: {node.group}
                  </div>
                  {node.href ? (
                    <Link href={node.href} className={buttonVariants({ variant: "outline" })}>
                      Open related entity
                    </Link>
                  ) : null}
                </div>
              </DrawerContent>
            </Drawer>
          ))}
        </CardContent>
      </Card>

      <Card className="border border-border/60 bg-surface/82 shadow-panel">
        <CardHeader className="space-y-2">
          <CardTitle className="text-lg text-foreground">Relationship detail</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Source-to-target edges for the selected entity cluster.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {selectedNode ? (
            <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
              <p className="text-sm font-medium text-foreground">{selectedNode.label}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {selectedNode.kind} · {selectedNode.group}
              </p>
            </div>
          ) : null}
          {data.graph.edges.map((edge) => (
            <div key={edge.id} className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-foreground">
                <span>{edge.source}</span>
                <ArrowRight className="size-3.5 text-muted-foreground" />
                <span>{edge.target}</span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {edge.relationship} · {edge.health}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function LogsPanel({ data }: { data: ObserveLogsResponse }) {
  const [selectedLog, setSelectedLog] = useState<ObserveLogRecord | null>(data.records[0] ?? null);

  return (
    <div className="grid gap-5 xl:grid-cols-[0.72fr_1.28fr]">
      <Card className="border border-border/60 bg-surface/82 shadow-panel">
        <CardHeader className="space-y-2">
          <CardTitle className="text-lg text-foreground">Facets</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Clickable filters for fast narrowing before query mode.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {Object.entries(data.facets).map(([label, values]) => (
            <div key={label} className="grid gap-2">
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                {label}
              </p>
              <div className="flex flex-wrap gap-2">
                {values.map((value) => (
                  <button
                    key={`${label}-${value.label}`}
                    type="button"
                    onClick={() => {
                      const record = data.records.find(
                        (item) =>
                          item.level === value.label ||
                          item.service === value.label ||
                          item.route === value.label,
                      );
                      if (record) {
                        setSelectedLog(record);
                      }
                    }}
                    className="rounded-full border border-border/70 bg-background/60 px-3 py-1.5 text-xs text-muted-foreground transition hover:border-primary/25 hover:text-foreground"
                  >
                    {value.label} · {value.value}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
            <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
              Query mode
            </p>
            <p className="mt-2 text-sm text-foreground">service:checkout AND level:error</p>
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              Hybrid UX: filter chips for quick slicing, then power-user query refinement.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border/60 bg-surface/82 shadow-panel">
        <CardHeader className="space-y-2">
          <CardTitle className="text-lg text-foreground">Log records</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Histogram-linked records with detail drawer context.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <ScrollArea className="max-h-[560px] pr-3">
            <div className="grid gap-3">
              {data.records.map((record) => (
                <button
                  type="button"
                  key={record.id}
                  onClick={() => setSelectedLog(record)}
                  className={cn(
                    "rounded-2xl border px-4 py-3 text-left transition",
                    selectedLog?.id === record.id
                      ? "border-primary/40 bg-primary/10"
                      : "border-border/70 bg-background/60 hover:border-primary/25",
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Badge className={surfaceToneClass(record.level)}>{record.level}</Badge>
                      <p className="text-sm font-medium text-foreground">{record.service}</p>
                    </div>
                    <p className="text-xs text-muted-foreground">{record.timestamp}</p>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{record.message}</p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">{record.route}</p>
                </button>
              ))}
            </div>
          </ScrollArea>
          {selectedLog ? (
            <div className="rounded-[1.35rem] border border-border/70 bg-background/60 p-4">
              <p className="text-sm font-medium text-foreground">Selected record</p>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">{selectedLog.message}</p>
              <pre className="mt-4 overflow-x-auto rounded-2xl border border-border/60 bg-[#041019] p-4 text-xs text-slate-200">
                <code>{JSON.stringify(selectedLog.attributes, null, 2)}</code>
              </pre>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

function WidgetChart({ widget }: { widget: ObserveDashboardWidget }) {
  const points = widget.points;
  if (!points.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-background/50 px-4 py-10 text-center text-sm text-muted-foreground">
        No series is attached to this widget yet.
      </div>
    );
  }

  if (widget.visualization === "donut") {
    return (
      <ResponsiveContainer {...getResponsiveChartSizing(220)}>
        <PieChart>
          <Pie data={points} dataKey="value" nameKey="label" innerRadius={40} outerRadius={72}>
            {points.map((point, index) => (
              <Cell key={`${widget.id}-${point.label}-${index}`} fill={pieColors[index % pieColors.length]} />
            ))}
          </Pie>
          <SurfaceTooltip />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  if (widget.visualization === "bar") {
    return (
      <ResponsiveContainer {...getResponsiveChartSizing(220)}>
        <BarChart data={points}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "rgba(214,225,236,0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "rgba(214,225,236,0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <SurfaceTooltip />
          <Bar dataKey="value" fill="var(--chart-1)" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer {...getResponsiveChartSizing(220)}>
      <LineChart data={points}>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="label" tick={{ fill: "rgba(214,225,236,0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: "rgba(214,225,236,0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
        <SurfaceTooltip />
        <Line type="monotone" dataKey="value" stroke="var(--chart-1)" strokeWidth={2.4} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

function WidgetCard({
  dashboardId,
  widget,
}: {
  dashboardId: string;
  widget: ObserveDashboardWidget;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function mutateWidget(
    input: RequestInfo | URL,
    init: RequestInit,
    successMessage: string,
  ) {
    setPending(true);
    const response = await csrfFetch(input, init);
    setPending(false);

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({ detail: "Widget update failed." }))) as {
        detail?: string;
      };
      toast.error(payload.detail ?? "Widget update failed.");
      return;
    }

    toast.success(successMessage);
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <Card className="h-full border border-border/60 bg-surface/82 shadow-panel">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-lg text-foreground">{widget.title}</CardTitle>
            {widget.description ? (
              <CardDescription className="mt-1 text-sm text-muted-foreground">
                {widget.description}
              </CardDescription>
            ) : null}
          </div>
          <Badge variant="outline">{widget.visualization}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <WidgetChart widget={widget} />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pending || widget.grid.position <= 0}
            onClick={() =>
              mutateWidget(
                `/api/app/observe/dashboards/${dashboardId}/widgets/${widget.id}`,
                {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ position: Math.max(widget.grid.position - 1, 0) }),
                },
                "Widget moved up.",
              )
            }
          >
            <ChevronLeft className="size-4" />
            Move up
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              mutateWidget(
                `/api/app/observe/dashboards/${dashboardId}/widgets/${widget.id}`,
                {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ position: widget.grid.position + 1 }),
                },
                "Widget moved down.",
              )
            }
          >
            <ChevronRight className="size-4" />
            Move down
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              mutateWidget(
                `/api/app/observe/dashboards/${dashboardId}/widgets/${widget.id}`,
                { method: "DELETE" },
                "Widget removed.",
              )
            }
          >
            <Trash2 className="size-4" />
            Remove
          </Button>
        </div>
        {pending ? <PortalInlinePending label="Updating dashboard widget." /> : null}
      </CardContent>
    </Card>
  );
}

function widgetGridSpan(value: number, fallback: number) {
  return Math.min(12, Math.max(3, Number.isFinite(value) ? value : fallback));
}

function widgetMinHeight(value: number) {
  return `${Math.min(520, Math.max(260, value * 96))}px`;
}

function DashboardBuilder({ data }: { data: ObserveDashboardDetailResponse }) {
  const router = useRouter();
  const [newWidgetTitle, setNewWidgetTitle] = useState("Pinned chart");
  const [newWidgetDescription, setNewWidgetDescription] = useState(
    "Investigation widget created from the observability builder.",
  );
  const [newWidgetType, setNewWidgetType] = useState("chart");
  const [newVisualization, setNewVisualization] = useState("line");
  const [pending, setPending] = useState(false);

  async function mutate(
    input: RequestInfo | URL,
    init: RequestInit,
    successMessage: string,
  ) {
    setPending(true);
    const response = await csrfFetch(input, init);
    setPending(false);

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({ detail: "Dashboard mutation failed." }))) as {
        detail?: string;
      };
      toast.error(payload.detail ?? "Dashboard mutation failed.");
      return null;
    }

    const payload = (await response.json()) as ObserveDashboardDetailResponse;
    toast.success(successMessage);
    startTransition(() => {
      router.refresh();
    });
    return payload;
  }

  async function handleCreateWidget(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await mutate(
      `/api/app/observe/dashboards/${data.dashboard.id}/widgets`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newWidgetTitle,
          description: newWidgetDescription,
          widget_type: newWidgetType,
          visualization: newVisualization,
        }),
      },
      "Widget added to dashboard.",
    );
  }

  async function handleClone() {
    const payload = await mutate(
      `/api/app/observe/dashboards/${data.dashboard.id}/clone`,
      { method: "POST" },
      "Dashboard cloned.",
    );
    if (payload?.dashboard?.id) {
      startTransition(() => {
        router.push(`/app/dashboards/${payload.dashboard.id}`);
      });
    }
  }

  async function handlePinLibraryItem(
    title: string,
    sourceApp: string,
    sourceRef: string,
    visualization: string,
  ) {
    await mutate(
      `/api/app/observe/dashboards/${data.dashboard.id}/pin`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          source_app: sourceApp,
          source_ref: sourceRef,
          visualization,
        }),
      },
      "Pinned library item into dashboard.",
    );
  }

  return (
    <div className="space-y-5">
      <MetricStrip
        title={data.dashboard.title}
        eyebrow="Dashboards"
        summary={[
          { label: "Widgets", value: String(data.widgets.length), detail: "Current dashboard canvas inventory" },
          { label: "Library items", value: String(data.widget_library.length), detail: "Pin targets available from app views" },
          { label: "Variables", value: String(Object.keys(data.variables).length), detail: "Saved variable keys" },
          { label: "Filters", value: String(Object.keys(data.saved_filters).length), detail: "Persisted query filters" },
        ]}
        actions={
          <>
            <Button variant="outline" onClick={handleClone} disabled={pending}>
              <CopyPlus className="size-4" />
              Clone dashboard
            </Button>
            <Link href="/app/dashboards" className={buttonVariants({ variant: "outline" })}>
              Back to dashboards
            </Link>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[0.72fr_1.28fr]">
        <div className="grid gap-5">
          <Card className="border border-border/60 bg-surface/82 shadow-panel">
            <CardHeader className="space-y-2">
              <CardTitle className="text-lg text-foreground">Dashboard builder</CardTitle>
              <CardDescription className="text-sm text-muted-foreground">
                Add widgets, pin library views, and reorder the layout without leaving the console.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <form className="grid gap-3" onSubmit={handleCreateWidget}>
                <label className="grid gap-2 text-sm text-muted-foreground">
                  <span>Widget title</span>
                  <Input value={newWidgetTitle} onChange={(event) => setNewWidgetTitle(event.target.value)} />
                </label>
                <label className="grid gap-2 text-sm text-muted-foreground">
                  <span>Description</span>
                  <Textarea value={newWidgetDescription} onChange={(event) => setNewWidgetDescription(event.target.value)} />
                </label>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="grid gap-2 text-sm text-muted-foreground">
                    <span>Widget type</span>
                    <select
                      className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
                      value={newWidgetType}
                      onChange={(event) => setNewWidgetType(event.target.value)}
                    >
                      <option value="chart">Chart</option>
                      <option value="table">Table</option>
                      <option value="feed">Feed</option>
                    </select>
                  </label>
                  <label className="grid gap-2 text-sm text-muted-foreground">
                    <span>Visualization</span>
                    <select
                      className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
                      value={newVisualization}
                      onChange={(event) => setNewVisualization(event.target.value)}
                    >
                      <option value="line">Line</option>
                      <option value="bar">Bar</option>
                      <option value="donut">Donut</option>
                    </select>
                  </label>
                </div>
                <Button type="submit" disabled={pending}>
                  <Plus className="size-4" />
                  Add widget
                </Button>
              </form>
              {pending ? <PortalInlinePending label="Mutating dashboard builder state." /> : null}
            </CardContent>
          </Card>

          <Card className="border border-border/60 bg-surface/82 shadow-panel">
            <CardHeader className="space-y-2">
              <CardTitle className="text-lg text-foreground">Widget library</CardTitle>
              <CardDescription className="text-sm text-muted-foreground">
                Pin observability views into this dashboard from the shared library.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {data.widget_library.map((item) => (
                <div key={item.key} className="rounded-2xl border border-border/70 bg-background/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.source_app} · {item.visualization}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        handlePinLibraryItem(
                          item.title,
                          item.source_app,
                          item.source_ref,
                          item.visualization,
                        )
                      }
                      disabled={pending}
                    >
                      Pin
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="grid auto-rows-auto grid-cols-1 gap-4 lg:grid-cols-12" style={{ gridAutoFlow: "dense" }}>
          {data.widgets.map((widget) => (
            <div
              key={widget.id}
              className="min-w-0 lg:[grid-column:span_var(--widget-span)_/_span_var(--widget-span)]"
              style={{
                "--widget-span": widgetGridSpan(widget.grid.w, 6),
                minHeight: widgetMinHeight(widget.grid.h),
              } as CSSProperties}
            >
              <WidgetCard dashboardId={data.dashboard.id} widget={widget} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DashboardsLanding({ data }: { data: ObserveDashboardsResponse }) {
  const router = useRouter();
  const [title, setTitle] = useState("Checkout war room");
  const [description, setDescription] = useState(
    "Live dashboard for problem review, service health, and trace anomalies.",
  );
  const [pending, setPending] = useState(false);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const response = await csrfFetch("/api/app/observe/dashboards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description }),
    });
    setPending(false);

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({ detail: "Dashboard creation failed." }))) as {
        detail?: string;
      };
      toast.error(payload.detail ?? "Dashboard creation failed.");
      return;
    }

    const payload = (await response.json()) as ObserveDashboardDetailResponse;
    toast.success("Dashboard created.");
    startTransition(() => {
      router.push(`/app/dashboards/${payload.dashboard.id}`);
    });
  }

  return (
    <div className="space-y-5">
      <MetricStrip
        title={data.title}
        summary={data.summary}
        eyebrow="Dashboards"
        actions={<Link href="/app/notebooks" className={buttonVariants({ variant: "outline" })}>Open notebooks</Link>}
      />

      <div className="grid gap-5 xl:grid-cols-[0.75fr_1.25fr]">
        <Card className="border border-border/60 bg-surface/82 shadow-panel">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-foreground">Create dashboard</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Persist a new dashboard shell, then add widgets from the shared library.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <form className="grid gap-3" onSubmit={handleCreate}>
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Title</span>
                <Input value={title} onChange={(event) => setTitle(event.target.value)} />
              </label>
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Description</span>
                <Textarea value={description} onChange={(event) => setDescription(event.target.value)} />
              </label>
              <Button type="submit" disabled={pending}>
                <LayoutGrid className="size-4" />
                Create dashboard
              </Button>
            </form>
            {pending ? <PortalInlinePending label="Creating dashboard in observability storage." /> : null}
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {data.dashboards.map((dashboard) => (
            <Card key={dashboard.id} className="border border-border/60 bg-surface/82 shadow-panel">
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-lg text-foreground">{dashboard.title}</CardTitle>
                  {dashboard.is_default ? <Badge variant="secondary">default</Badge> : null}
                </div>
                {dashboard.description ? (
                  <CardDescription className="text-sm text-muted-foreground">
                    {dashboard.description}
                  </CardDescription>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {dashboard.tags.map((tag) => (
                    <Badge key={`${dashboard.id}-${tag}`} variant="outline">
                      {tag}
                    </Badge>
                  ))}
                </div>
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>{dashboard.widget_count} widgets</span>
                  <span>{dashboard.updated_at}</span>
                </div>
                <Link href={dashboard.href} className={buttonVariants({ variant: "outline" })}>
                  Open dashboard
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

function NotebookSection({ section }: { section: Record<string, unknown> }) {
  const kind = String(section.kind ?? "text");
  if (kind === "list") {
    const items = Array.isArray(section.items) ? section.items : [];
    return (
      <div className="rounded-[1.35rem] border border-border/70 bg-background/60 p-5">
        <p className="text-lg font-medium text-foreground">{String(section.title ?? "List")}</p>
        <ul className="mt-4 grid gap-2">
          {items.map((item, index) => (
            <li key={`${String(section.title ?? "section")}-${index}`} className="text-sm text-muted-foreground">
              {String(item)}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (kind === "query") {
    return (
      <div className="rounded-[1.35rem] border border-border/70 bg-background/60 p-5">
        <p className="text-lg font-medium text-foreground">{String(section.title ?? "Saved query")}</p>
        <pre className="mt-4 overflow-x-auto rounded-2xl border border-border/60 bg-[#041019] p-4 text-xs text-slate-200">
          <code>{JSON.stringify(section.payload ?? {}, null, 2)}</code>
        </pre>
      </div>
    );
  }
  return (
    <div className="rounded-[1.35rem] border border-border/70 bg-background/60 p-5">
      <p className="text-lg font-medium text-foreground">{String(section.title ?? "Section")}</p>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">
        {String(section.body ?? "")}
      </p>
    </div>
  );
}

export function ObserveHomeView({ data }: { data: ObserveHomeResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip
        title={data.title}
        summary={data.summary}
        actions={
          <>
            <Link href="/app/dashboards" className={buttonVariants({ variant: "outline" })}>Open dashboards</Link>
            <Link href="/app/problems" className={buttonVariants({ variant: "outline" })}>Investigate problems</Link>
          </>
        }
      />
      <ServiceHealthStrip services={data.services} />
      <ObserveCharts charts={data.charts} />
      <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="grid gap-5">
          <ProblemsTable problems={data.problems} />
          <ServicesTable services={data.services} />
        </div>
        <div className="grid gap-5">
          <InfraGroups groups={data.highlights.infra} />
          <ActivityTimeline items={data.activity} title="Investigation timeline" />
        </div>
      </div>
    </div>
  );
}

export function ObserveProblemsView({ data }: { data: ObserveProblemsResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip title={data.title} summary={data.summary} eyebrow="Problems" />
      <ObserveCharts charts={data.charts} />
      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <ProblemsTable problems={data.problems} />
        <ActivityTimeline items={data.activity} title="Problem activity" />
      </div>
    </div>
  );
}

export function ObserveProblemDetailView({ data }: { data: ObserveProblemDetailResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip
        title={data.problem.title}
        summary={data.summary}
        eyebrow="Problem detail"
        actions={<Link href="/app/problems" className={buttonVariants({ variant: "outline" })}>Back to problems</Link>}
      />
      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="grid gap-5">
          <Card className="border border-border/60 bg-surface/82 shadow-panel">
            <CardHeader className="space-y-2">
              <CardTitle className="text-lg text-foreground">Problem briefing</CardTitle>
              <CardDescription className="text-sm text-muted-foreground">
                Root-cause hints, entity scope, and investigation links.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="flex flex-wrap gap-2">
                <Badge className={surfaceToneClass(data.problem.severity)}>{data.problem.severity}</Badge>
                <Badge variant="outline">{data.problem.status}</Badge>
                {data.problem.tags.map((tag) => (
                  <Badge key={tag} variant="secondary">{tag}</Badge>
                ))}
              </div>
              <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                <p className="text-sm font-medium text-foreground">{data.problem.impact_summary}</p>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{data.problem.summary}</p>
              </div>
            </CardContent>
          </Card>
          <ActivityTimeline items={data.timeline} title="Problem timeline" />
        </div>
        <Card className="border border-border/60 bg-surface/82 shadow-panel">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-foreground">Troubleshooting guides</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Opinionated operator steps adapted from the AegisCloud demo data.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {data.guides.map((guide, index) => (
              <div key={`${guide}-${index}`} className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3">
                <p className="text-sm text-muted-foreground">{guide}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function ObserveServicesView({ data }: { data: ObserveServicesResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip title={data.title} summary={data.summary} eyebrow="Services" />
      <ObserveCharts charts={data.charts} />
      <ServicesTable services={data.services} />
    </div>
  );
}

export function ObserveServiceDetailView({ data }: { data: ObserveServiceDetailResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip
        title={data.service.title}
        summary={data.summary}
        eyebrow="Service detail"
        actions={<Link href="/app/services" className={buttonVariants({ variant: "outline" })}>Back to services</Link>}
      />
      <ObserveCharts charts={data.charts} />
      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="border border-border/60 bg-surface/82 shadow-panel">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-foreground">Dependency map</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Neighbour services and downstream relationships.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {data.dependencies.map((dependency) => (
              <Link key={dependency.id} href={dependency.href} className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-foreground">{dependency.label}</p>
                  <Badge variant="outline">{dependency.relationship}</Badge>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
        <div className="grid gap-5">
          <TracesTable traces={data.traces} />
          <ActivityTimeline items={data.deployments} title="Deployments and changes" />
        </div>
      </div>
    </div>
  );
}

export function ObserveTracesView({ data }: { data: ObserveTracesResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip title={data.title} summary={data.summary} eyebrow="Traces" />
      <ObserveCharts charts={data.charts} />
      <TracesTable traces={data.traces} />
    </div>
  );
}

export function ObserveTraceDetailView({ data }: { data: ObserveTraceDetailResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip
        title={data.trace.title}
        summary={data.summary}
        eyebrow="Trace detail"
        actions={<Link href="/app/traces" className={buttonVariants({ variant: "outline" })}>Back to traces</Link>}
      />
      <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="border border-border/60 bg-surface/82 shadow-panel">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-foreground">Waterfall</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Span timing across the traced execution path.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {data.waterfall.map((span) => (
              <div key={span.id} className="rounded-2xl border border-border/70 bg-background/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{span.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{span.service}</p>
                  </div>
                  <Badge className={surfaceToneClass(span.status)}>{span.status}</Badge>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-background">
                  <div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${Math.min(100, Math.max(8, span.duration_ms / 12))}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{span.start_ms} ms</span>
                  <span>{span.duration_ms} ms</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="border border-border/60 bg-surface/82 shadow-panel">
          <CardHeader className="space-y-2">
            <CardTitle className="text-lg text-foreground">Related logs</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Log lines linked by correlation and route scope.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {data.related_logs.map((record) => (
              <div key={record.id} className="rounded-2xl border border-border/70 bg-background/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <Badge className={surfaceToneClass(record.level)}>{record.level}</Badge>
                  <p className="text-xs text-muted-foreground">{record.timestamp}</p>
                </div>
                <p className="mt-3 text-sm text-foreground">{record.message}</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">{record.route}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function ObserveTopologyView({ data }: { data: ObserveTopologyResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip title={data.title} summary={data.summary} eyebrow="Topology" />
      <TopologyGraphPanel data={data} />
    </div>
  );
}

export function ObserveInfraView({ data }: { data: ObserveInfraResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip title={data.title} summary={data.summary} eyebrow="Infrastructure" />
      <ObserveCharts charts={data.charts} />
      <InfraGroups groups={data.groups} />
    </div>
  );
}

export function ObserveLogsView({ data }: { data: ObserveLogsResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip title={data.title} summary={data.summary} eyebrow="Logs" />
      <ObserveCharts charts={data.charts} />
      <LogsPanel data={data} />
    </div>
  );
}

export function ObserveDashboardsView({ data }: { data: ObserveDashboardsResponse }) {
  return <DashboardsLanding data={data} />;
}

export function ObserveDashboardDetailView({ data }: { data: ObserveDashboardDetailResponse }) {
  return <DashboardBuilder data={data} />;
}

export function ObserveNotebooksView({ data }: { data: ObserveNotebooksResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip title={data.title} summary={data.summary} eyebrow="Notebooks" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.notebooks.map((notebook) => (
          <Card key={notebook.id} className="border border-border/60 bg-surface/82 shadow-panel">
            <CardHeader className="space-y-2">
              <CardTitle className="text-lg text-foreground">{notebook.title}</CardTitle>
              {notebook.summary ? (
                <CardDescription className="text-sm text-muted-foreground">
                  {notebook.summary}
                </CardDescription>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {notebook.tags.map((tag) => (
                  <Badge key={`${notebook.id}-${tag}`} variant="outline">{tag}</Badge>
                ))}
              </div>
              <div className="text-xs text-muted-foreground">{notebook.updated_at}</div>
              <Link href={notebook.href} className={buttonVariants({ variant: "outline" })}>
                Open notebook
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ObserveNotebookDetailView({ data }: { data: ObserveNotebookDetailResponse }) {
  return (
    <div className="space-y-5">
      <MetricStrip
        title={data.notebook.title}
        summary={[
          { label: "Sections", value: String(data.notebook.sections.length), detail: "Rendered read-only notebook blocks" },
          { label: "Tags", value: String(data.notebook.tags.length), detail: "Notebook classification tags" },
          { label: "Updated", value: data.notebook.updated_at, detail: "Latest snapshot timestamp" },
          { label: "Mode", value: "Read only", detail: "Editing is deferred in v1" },
        ]}
        eyebrow="Notebook detail"
        actions={<Link href="/app/notebooks" className={buttonVariants({ variant: "outline" })}>Back to notebooks</Link>}
      />
      {data.notebook.summary ? (
        <Card className="border border-border/60 bg-surface/82 shadow-panel">
          <CardContent className="pt-6">
            <p className="text-sm leading-7 text-muted-foreground">{data.notebook.summary}</p>
          </CardContent>
        </Card>
      ) : null}
      <div className="grid gap-4">
        {data.notebook.sections.map((section, index) => (
          <NotebookSection key={`${data.notebook.id}-${index}`} section={section} />
        ))}
      </div>
    </div>
  );
}
