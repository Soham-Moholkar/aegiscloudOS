"use client";

import { startTransition, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Boxes,
  BookOpenText,
  ChevronRight,
  Clock3,
  Compass,
  CopyPlus,
  DatabaseZap,
  Focus,
  GitBranch,
  Globe2,
  Layers3,
  LayoutGrid,
  LocateFixed,
  Minus,
  Network,
  Plus,
  Radar,
  Search,
  Server,
  Sparkles,
} from "lucide-react";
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

import type {
  ObserveActivityItem,
  ObserveChart,
  ObserveDashboardDetailResponse,
  ObserveDashboardsResponse,
  ObserveGraphView,
  ObserveHealthCell,
  ObserveHomeResponse,
  ObserveInfraCloudResponse,
  ObserveInfraGroup,
  ObserveInfraKubernetesResponse,
  ObserveInfraResponse,
  ObserveLogsResponse,
  ObserveMapResponse,
  ObserveNotebookDetailResponse,
  ObserveNotebooksResponse,
  ObserveProblem,
  ObserveProblemDetailResponse,
  ObserveProblemsResponse,
  ObserveProcessesResponse,
  ObserveRegionStat,
  ObserveService,
  ObserveServiceDetailResponse,
  ObserveServicesResponse,
  ObserveTopologyEdge,
  ObserveTopologyNode,
  ObserveTopologyResponse,
  ObserveTrace,
  ObserveTraceDetailResponse,
  ObserveTracesResponse,
} from "@/lib/observe-types";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getResponsiveChartSizing } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { csrfFetch } from "@/lib/browser-csrf";
import { PortalInlinePending } from "@/components/app/portal-state";
import {
  ObserveDashboardDetailView as LegacyObserveDashboardDetailView,
} from "@/components/app/observe-console";

const pieColors = ["#88a9cc", "#6fb9b0", "#d3a36f", "#72879c", "#e5edf5"];

function asArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

function valueClass(tone: string) {
  if (tone.includes("critical") || tone.includes("failed")) {
    return "border-rose-500/30 bg-rose-500/10 text-rose-100";
  }
  if (tone.includes("warning") || tone.includes("watch")) {
    return "border-amber-500/30 bg-amber-500/10 text-amber-100";
  }
  if (tone.includes("healthy") || tone.includes("stable")) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-100";
  }
  return "border-border/70 bg-background/70 text-muted-foreground";
}

function formatMetric(value: number | string | null | undefined, unit?: string | null) {
  if (value === null || value === undefined) {
    return "-";
  }
  if (typeof value === "string") {
    return value;
  }
  const formatted = new Intl.NumberFormat("en-US", {
    notation: Math.abs(value) >= 1000 ? "compact" : "standard",
    maximumFractionDigits: Math.abs(value) >= 100 ? 0 : 1,
  }).format(value);
  if (unit === "USD") return `$${formatted}`;
  if (unit === "ms") return `${formatted} ms`;
  if (unit) return `${formatted} ${unit}`;
  return formatted;
}

function SurfaceTooltip() {
  return (
    <Tooltip
      contentStyle={{
        borderRadius: 16,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(4, 7, 11, 0.97)",
        boxShadow: "0 20px 60px rgba(0,0,0,0.55)",
      }}
    />
  );
}

function Panel({
  title,
  description,
  icon,
  children,
  action,
  className,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "rounded-[0.35rem] border border-white/6 bg-[#2d2f33] shadow-[0_14px_40px_rgba(0,0,0,0.28)]",
        className,
      )}
    >
      <CardHeader className="space-y-1.5 px-3 pb-2 pt-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5">
            {icon ? (
              <div className="rounded-[0.3rem] border border-white/10 bg-black/25 p-1 text-[#88a9cc]">
                {icon}
              </div>
            ) : null}
            <div>
              <CardTitle className="text-sm text-[#eef1f3]">{title}</CardTitle>
              {description ? (
                <CardDescription className="mt-0.5 text-xs text-[#c7ccd2]">
                  {description}
                </CardDescription>
              ) : null}
            </div>
          </div>
          {action}
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 pt-0">{children}</CardContent>
    </Card>
  );
}

function BoardSectionLabel({ title }: { title: string }) {
  return (
    <div className="px-1">
      <p className="text-[11px] font-medium tracking-[0.02em] text-[#d4d8de]">{title}</p>
    </div>
  );
}

function HoneycombCluster({
  count,
  tone = "healthy",
}: {
  count: number;
  tone?: string;
}) {
  const cells = Array.from({ length: Math.max(8, Math.min(24, count || 8)) });
  const toneClass =
    tone.includes("critical") || tone.includes("failed")
      ? "bg-[#cf5353]"
      : tone.includes("warning")
        ? "bg-[#d7b15f]"
        : "bg-[#8fd13c]";

  return (
    <div className="grid w-[5.9rem] grid-cols-4 gap-x-0.5 gap-y-0">
      {cells.map((_, index) => (
        <div
          key={`hex-${index}`}
          className={cn("h-3.5 w-3.5", toneClass, index % 8 >= 4 && "translate-x-2", index >= 4 && "-mt-0.5")}
          style={{ clipPath: "polygon(25% 6%,75% 6%,100% 50%,75% 94%,25% 94%,0 50%)" }}
        />
      ))}
    </div>
  );
}

function SmartscapeGlyph() {
  return (
    <div className="relative h-10 w-14">
      <div className="absolute inset-x-2 top-1 h-2 skew-x-[-32deg] rounded-sm bg-white/70" />
      <div className="absolute inset-x-3 top-3.5 h-2 skew-x-[-32deg] rounded-sm bg-white/45" />
      <div className="absolute inset-x-4 top-6 h-2 skew-x-[-32deg] rounded-sm bg-[var(--chart-1)]" />
      <div className="absolute inset-x-5 top-[2.125rem] h-2 skew-x-[-32deg] rounded-sm bg-white/35" />
    </div>
  );
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function projectRegionToWorld(region: ObserveRegionStat) {
  const longitude = Number.isFinite(region.longitude)
    ? region.longitude
    : (region.x / 100) * 360 - 180;
  const latitude = Number.isFinite(region.latitude)
    ? region.latitude
    : 90 - (region.y / 100) * 180;

  return {
    x: clamp(((longitude + 180) / 360) * 1000, 36, 964),
    y: clamp(((90 - latitude) / 180) * 520, 30, 490),
  };
}

function regionMarkerSize(region: ObserveRegionStat) {
  const emphasis = Math.max(
    region.sessions,
    region.traffic,
    region.problem_count * 180,
    1,
  );
  return clamp(10 + Math.log10(emphasis + 1) * 5, 10, 28);
}

function buildMapNetworkNodes(region: ObserveRegionStat | null) {
  const regionPoint = region ? projectRegionToWorld(region) : { x: 505, y: 255 };
  const edgePoint = {
    x: clamp(regionPoint.x + (regionPoint.x < 500 ? 112 : -112), 120, 880),
    y: clamp(regionPoint.y - 62, 86, 430),
  };
  const loadBalancerPoint = {
    x: clamp((edgePoint.x + 505) / 2, 220, 780),
    y: clamp(edgePoint.y + 86, 120, 430),
  };

  return {
    edgePoint,
    loadBalancerPoint,
    corePoint: { x: 505, y: 255 },
  };
}

function CloneMiniTile({
  title,
  value,
  footer,
  accent = "neutral",
  cluster,
  wide = false,
  glyph,
}: {
  title: string;
  value: string;
  footer: string;
  accent?: "neutral" | "critical" | "healthy";
  cluster?: React.ReactNode;
  wide?: boolean;
  glyph?: React.ReactNode;
}) {
  const valueTone =
    accent === "critical"
      ? "text-[#f04a4a]"
      : accent === "healthy"
        ? "text-[#dbe8f3]"
        : "text-[#dbe8f3]";

  return (
    <div
      className={cn(
        "rounded-[0.35rem] border border-white/6 bg-[#111] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
        wide ? "col-span-2 min-h-[5.9rem]" : "min-h-[6.75rem]",
      )}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-2.5">
          <div>
            <p className="text-[11px] font-medium text-[#f0f2f4]">{title}</p>
            <div className="mt-1 h-px w-10 bg-white/10" />
          </div>
          {glyph}
        </div>
        <div className="mt-auto flex items-end justify-between gap-2.5">
          {cluster ? <div className="pb-0.5">{cluster}</div> : null}
          <div className="ml-auto text-right">
            <p className={cn("text-[1.72rem] leading-none", valueTone)}>{value}</p>
            <p className="mt-1 text-[11px] text-[#d0d3d7]">{footer}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function CloneWideTile({
  title,
  subtitle,
  stats,
}: {
  title: string;
  subtitle: string;
  stats: Array<{ value: string; label: string; accent?: boolean }>;
}) {
  return (
    <div className="rounded-[0.35rem] border border-white/6 bg-[#343434] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <div>
        <p className="text-[12px] font-medium text-[#eceff3]">{title}</p>
        <p className="mt-1 text-[11px] text-[#c7ccd2]">{subtitle}</p>
      </div>
      <div className="mt-2.5 flex items-end gap-3 border-t border-white/8 pt-2.5">
        {stats.map((stat) => (
          <div key={`${title}-${stat.label}`} className="min-w-0 flex-1">
            <p className={cn("text-[1.55rem] leading-none text-[#dfe8f1]", stat.accent && "text-[#59a9ff]")}>
              {stat.value}
            </p>
            <p className="mt-1 text-[10px] leading-3 text-[#b8bec5]">{stat.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function WorldMapTile({
  title,
  subtitle,
  regions,
  mode = "latency",
  light = false,
  selectedRegionCode,
  onRegionSelect,
  interactive = true,
}: {
  title: string;
  subtitle: string;
  regions?: ObserveRegionStat[] | null;
  mode?: "latency" | "apdex";
  light?: boolean;
  selectedRegionCode?: string | null;
  onRegionSelect?: (region: ObserveRegionStat) => void;
  interactive?: boolean;
}) {
  const resolvedRegions = asArray(regions);
  const [dialogRegion, setDialogRegion] = useState<ObserveRegionStat | null>(null);
  const selectedRegion =
    resolvedRegions.find((region) => region.code === selectedRegionCode) ??
    resolvedRegions[0] ??
    null;
  const peerRegions = resolvedRegions
    .filter((region) => region.code !== selectedRegion?.code)
    .sort((left, right) => (right.sessions || right.traffic) - (left.sessions || left.traffic))
    .slice(0, 3);
  const { corePoint, edgePoint, loadBalancerPoint } = buildMapNetworkNodes(selectedRegion);
  const inspectable = interactive && resolvedRegions.length > 0;
  const modeSummary = (region: ObserveRegionStat) =>
    mode === "apdex"
      ? `${Math.max(0, 100 - region.error_rate * 100).toFixed(1)}% apdex`
      : `${formatMetric(region.latency_ms, "ms")} latency`;
  const dotClass = (region: ObserveRegionStat, selected: boolean) => {
    const selectionClass = selected ? "ring-2 ring-white/90 ring-offset-2 ring-offset-black/50" : "";
    if (mode === "apdex") {
      if (region.error_rate >= 0.06 || region.problem_count >= 3) return cn("bg-[#ea3f2d]", selectionClass);
      if (region.error_rate >= 0.035 || region.problem_count >= 1) return cn("bg-[#f0b61e]", selectionClass);
      return cn("bg-[#67d296]", selectionClass);
    }
    if (region.latency_ms >= 450) return cn("bg-[#d59af7]", selectionClass);
    if (region.latency_ms >= 280) return cn("bg-[#a68af4]", selectionClass);
    return cn("bg-[#8f8bf0]", selectionClass);
  };
  function inspectRegion(region: ObserveRegionStat) {
    onRegionSelect?.(region);
    setDialogRegion(region);
  }

  return (
    <div className={cn("rounded-[0.35rem] border px-3 py-2.5", light ? "border-slate-300 bg-[#f5f7f9] text-slate-900" : "border-white/10 bg-[#151a20] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]")}>
      <div>
        <p className={cn("text-[12px] font-medium", light ? "text-slate-800" : "text-[#eef1f3]")}>{title}</p>
        <p className={cn("mt-1 text-[11px]", light ? "text-slate-500" : "text-[#c7ccd2]")}>{subtitle}</p>
      </div>
      <div className={cn("relative mt-2 h-[13.5rem] overflow-hidden rounded-[0.3rem] border", light ? "border-slate-300 bg-white/70" : "border-white/15 bg-[#02070c] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]")}>
        <div
          className={cn(
            "pointer-events-none absolute inset-0",
            light
              ? "bg-[radial-gradient(circle_at_50%_42%,rgba(14,165,233,0.10),transparent_52%)]"
              : "bg-[radial-gradient(circle_at_50%_42%,rgba(69,163,255,0.20),transparent_48%),linear-gradient(180deg,rgba(3,10,18,0.18),rgba(0,0,0,0.58))]",
          )}
        />
        <Image
          src="/maps/world-map-transparent.svg"
          alt=""
          aria-hidden="true"
          fill
          loading="eager"
          sizes="(max-width: 768px) 100vw, 44rem"
          className={cn(
            "pointer-events-none absolute inset-0 h-full w-full object-fill",
            light ? "opacity-90" : "opacity-90",
          )}
          style={{
            filter: light
              ? "contrast(1.25) drop-shadow(0 0 1px rgba(15,23,42,0.55)) drop-shadow(0 0 6px rgba(14,165,233,0.22))"
              : "invert(1) brightness(1.65) contrast(2.15) drop-shadow(0 0 2px rgba(255,255,255,0.95)) drop-shadow(0 0 10px rgba(255,255,255,0.26))",
          }}
        />
        <svg
          viewBox="0 0 1000 520"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {Array.from({ length: 6 }).map((_, index) => (
            <line
              key={`lat-${index}`}
              x1="0"
              y1={72 + index * 74}
              x2="1000"
              y2={72 + index * 74}
              stroke={light ? "rgba(71,85,105,0.18)" : "rgba(125,183,255,0.18)"}
              strokeDasharray="8 10"
            />
          ))}
          {Array.from({ length: 8 }).map((_, index) => (
            <line
              key={`lon-${index}`}
              x1={104 + index * 112}
              y1="0"
              x2={104 + index * 112}
              y2="520"
              stroke={light ? "rgba(71,85,105,0.12)" : "rgba(125,183,255,0.12)"}
              strokeDasharray="6 12"
            />
          ))}
          {selectedRegion
            ? [
                {
                  id: "selected-to-edge",
                  target: edgePoint,
                  stroke: light ? "rgba(14,165,233,0.70)" : "rgba(120,213,255,0.92)",
                  width: 8,
                  dash: "0",
                },
                {
                  id: "edge-to-lb",
                  target: loadBalancerPoint,
                  stroke: light ? "rgba(255,255,255,0.62)" : "rgba(255,255,255,0.86)",
                  width: 6,
                  dash: "12 10",
                },
                {
                  id: "lb-to-core",
                  target: corePoint,
                  stroke: light ? "rgba(52,211,153,0.52)" : "rgba(116,255,198,0.78)",
                  width: 5,
                  dash: "4 10",
                },
              ].map((route, index, routes) => {
                const source = index === 0 ? projectRegionToWorld(selectedRegion) : routes[index - 1].target;
                const target = route.target;
                const midX = (source.x + target.x) / 2;
                const arcLift = clamp(Math.abs(target.x - source.x) * 0.08 + 24, 18, 74);
                return (
                  <path
                    key={`network-${selectedRegion.id}-${route.id}`}
                    d={`M ${source.x} ${source.y} C ${midX} ${source.y - arcLift}, ${midX} ${target.y - arcLift}, ${target.x} ${target.y}`}
                    fill="none"
                    stroke={route.stroke}
                    strokeWidth={route.width}
                    strokeLinecap="round"
                    strokeDasharray={route.dash}
                    className="drop-shadow-[0_0_9px_rgba(103,208,255,0.45)]"
                  />
                );
              })
            : null}
          {selectedRegion
            ? peerRegions.map((region) => {
                const source = loadBalancerPoint;
                const target = projectRegionToWorld(region);
                const midX = (source.x + target.x) / 2;
                const arcLift = clamp(Math.abs(target.x - source.x) * 0.12 + 38, 34, 112);
                return (
                  <path
                    key={`lb-route-${selectedRegion.id}-${region.id}`}
                    d={`M ${source.x} ${source.y} C ${midX} ${source.y - arcLift}, ${midX} ${target.y - arcLift}, ${target.x} ${target.y}`}
                    fill="none"
                    stroke={light ? "rgba(14,165,233,0.42)" : "rgba(103,208,255,0.68)"}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="18 12"
                    className="drop-shadow-[0_0_8px_rgba(103,208,255,0.45)]"
              />
            );
          })
            : null}
        </svg>
        {selectedRegion ? (
          <>
            {[
              { key: "edge", label: "Edge", point: edgePoint, detail: "PoP" },
              { key: "lb", label: "LB", point: loadBalancerPoint, detail: "balancer" },
              { key: "core", label: "Core", point: corePoint, detail: "mesh" },
            ].map((node) => (
              <div
                key={`map-network-${node.key}`}
                className={cn(
                  "pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border text-center shadow-[0_0_20px_rgba(103,208,255,0.38)]",
                  light
                    ? "border-slate-700 bg-white/90 text-slate-900"
                    : "border-white/75 bg-[#08131f]/92 text-white",
                )}
                style={{
                  left: `${(node.point.x / 1000) * 100}%`,
                  top: `${(node.point.y / 520) * 100}%`,
                  width: node.key === "lb" ? "44px" : "40px",
                  height: node.key === "lb" ? "44px" : "40px",
                }}
              >
                <span className="flex h-full w-full flex-col items-center justify-center leading-none">
                  <span className="text-[10px] font-semibold">{node.label}</span>
                  <span className={cn("mt-0.5 text-[7px] uppercase", light ? "text-slate-500" : "text-white/55")}>{node.detail}</span>
                </span>
              </div>
            ))}
            <div
              className={cn(
                "pointer-events-none absolute right-3 top-3 w-[11.5rem] rounded-[0.85rem] border px-3 py-2 shadow-[0_12px_34px_rgba(0,0,0,0.28)]",
                light ? "border-slate-300 bg-white/90" : "border-white/12 bg-black/42 backdrop-blur",
              )}
            >
              <p className={cn("text-[10px] uppercase tracking-[0.2em]", light ? "text-slate-500" : "text-[#9ca5b0]")}>Connection key</p>
              <div className="mt-2 grid gap-1.5 text-[11px]">
                {[
                  ["Region -> Edge", "solid"],
                  ["Edge -> Load balancer", "dashed"],
                  ["Load balancer -> Core", "dotted"],
                ].map(([label, style]) => (
                  <div key={`map-legend-${label}`} className={cn("flex items-center gap-2", light ? "text-slate-700" : "text-[#dce6ef]")}>
                    <span
                      className={cn(
                        "h-px w-8 border-t-2",
                        style === "solid" && "border-sky-300",
                        style === "dashed" && "border-dashed border-white/75",
                        style === "dotted" && "border-dotted border-emerald-300",
                      )}
                    />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : null}
        {resolvedRegions.map((region) => {
          const point = projectRegionToWorld(region);
          const size = regionMarkerSize(region);
          const hitSize = Math.max(size + 16, 36);
          const isSelected = selectedRegion?.code === region.code;
          const markerContent = (
            <span className="flex h-full w-full items-center justify-center rounded-full">
              <span
                className={cn(
                  "block rounded-full shadow-[0_0_22px_rgba(0,0,0,0.3)] transition-transform group-hover:shadow-[0_0_28px_rgba(103,208,255,0.75)]",
                  dotClass(region, isSelected),
                  isSelected && "scale-110",
                )}
                style={{
                  width: `${size}px`,
                  height: `${size}px`,
                }}
              />
            </span>
          );

          return inspectable ? (
            <button
              key={region.id}
              type="button"
              onClick={() => inspectRegion(region)}
              data-testid="observe-map-region"
              data-region-code={region.code}
              data-region-label={region.label}
              className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-200/90"
              style={{
                left: `${(point.x / 1000) * 100}%`,
                top: `${(point.y / 520) * 100}%`,
                width: `${hitSize}px`,
                height: `${hitSize}px`,
              }}
              title={`${region.label}: ${formatMetric(mode === "apdex" ? Math.max(0, 100 - region.error_rate * 100) : region.latency_ms, mode === "apdex" ? "%" : "ms")}`}
              aria-label={`Inspect ${region.label}`}
              aria-pressed={isSelected}
            >
              {markerContent}
            </button>
          ) : (
            <span
              key={region.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: `${(point.x / 1000) * 100}%`,
                top: `${(point.y / 520) * 100}%`,
                width: `${hitSize}px`,
                height: `${hitSize}px`,
              }}
              title={`${region.label}: ${formatMetric(mode === "apdex" ? Math.max(0, 100 - region.error_rate * 100) : region.latency_ms, mode === "apdex" ? "%" : "ms")}`}
              aria-label={`${region.label} marker`}
            >
              {markerContent}
            </span>
          );
        })}
        {selectedRegion ? (
          <div className="pointer-events-none absolute left-3 top-3 grid min-w-[11rem] gap-2">
            <div className={cn("rounded-[0.85rem] border px-3 py-2", light ? "border-slate-300 bg-white/85" : "border-white/8 bg-black/26")}>
              <p className={cn("text-[10px] uppercase tracking-[0.22em]", light ? "text-slate-500" : "text-[#9ca5b0]")}>Selected region</p>
              <p className={cn("mt-1 text-sm font-medium", light ? "text-slate-900" : "text-white")}>{selectedRegion.label}</p>
              <p className={cn("mt-1 text-[11px]", light ? "text-slate-500" : "text-[#c7ccd2]")}>
                {modeSummary(selectedRegion)}
              </p>
            </div>
            <div className={cn("grid grid-cols-2 gap-2 rounded-[0.85rem] border px-3 py-2", light ? "border-slate-300 bg-white/80" : "border-white/8 bg-black/22")}>
              <div>
                <p className={cn("text-[10px] uppercase tracking-[0.2em]", light ? "text-slate-500" : "text-[#9ca5b0]")}>Traffic</p>
                <p className={cn("mt-1 text-sm font-medium", light ? "text-slate-900" : "text-white")}>{formatMetric(selectedRegion.traffic)}</p>
              </div>
              <div>
                <p className={cn("text-[10px] uppercase tracking-[0.2em]", light ? "text-slate-500" : "text-[#9ca5b0]")}>Sessions</p>
                <p className={cn("mt-1 text-sm font-medium", light ? "text-slate-900" : "text-white")}>{formatMetric(selectedRegion.sessions)}</p>
              </div>
            </div>
          </div>
        ) : null}
        {selectedRegion ? (
          <div className={cn("pointer-events-none absolute inset-x-3 bottom-3 rounded-[1rem] border px-3 py-3", light ? "border-slate-300 bg-white/88" : "border-white/8 bg-black/32 backdrop-blur")}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className={cn("text-sm font-medium", light ? "text-slate-900" : "text-white")}>{selectedRegion.city}</p>
                <p className={cn("mt-1 text-[11px]", light ? "text-slate-500" : "text-[#c7ccd2]")}>
                  {selectedRegion.provider} | {selectedRegion.code}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-right">
                <div>
                  <p className={cn("text-[10px] uppercase tracking-[0.2em]", light ? "text-slate-500" : "text-[#9ca5b0]")}>Hosts</p>
                  <p className={cn("mt-1 text-sm font-medium", light ? "text-slate-900" : "text-white")}>{selectedRegion.hosts}</p>
                </div>
                <div>
                  <p className={cn("text-[10px] uppercase tracking-[0.2em]", light ? "text-slate-500" : "text-[#9ca5b0]")}>Clusters</p>
                  <p className={cn("mt-1 text-sm font-medium", light ? "text-slate-900" : "text-white")}>{selectedRegion.clusters}</p>
                </div>
                <div>
                  <p className={cn("text-[10px] uppercase tracking-[0.2em]", light ? "text-slate-500" : "text-[#9ca5b0]")}>Issues</p>
                  <p className={cn("mt-1 text-sm font-medium", light ? "text-slate-900" : "text-white")}>{selectedRegion.problem_count}</p>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
      <div className="mt-3 grid gap-2">
        <div className={cn("grid gap-2 md:grid-cols-3", light ? "text-slate-700" : "text-[#d8dde4]")}>
          {[
            ["Edge system", "First regional entry point for user traffic"],
            ["Load balancer", "Routes live sessions across healthy regions"],
            ["Core mesh", "Shared service fabric and telemetry backbone"],
          ].map(([label, detail]) => (
            <div key={`connection-model-${label}`} className={cn("rounded-[0.85rem] border px-3 py-2", light ? "border-slate-300 bg-white/75" : "border-white/8 bg-black/18")}>
              <p className="text-[11px] font-medium">{label}</p>
              <p className={cn("mt-1 text-[10px] leading-4", light ? "text-slate-500" : "text-[#9ca5b0]")}>{detail}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {resolvedRegions.slice(0, 4).map((region) => {
            const isSelected = selectedRegion?.code === region.code;
            const pillClassName = cn(
              "rounded-full border px-2.5 py-1 text-[11px]",
              inspectable && "transition",
              isSelected
                ? "border-white/35 bg-white/10 text-white"
                : light
                  ? "border-slate-300 bg-white/70 text-slate-700"
                  : "border-white/10 bg-black/20 text-[#c7ccd2]",
            );
            return inspectable ? (
              <button
                key={`${title}-${region.id}`}
                type="button"
                onClick={() => inspectRegion(region)}
                className={pillClassName}
                aria-label={`Inspect ${region.label}`}
                aria-pressed={isSelected}
              >
                {region.label}
              </button>
            ) : (
              <span key={`${title}-${region.id}`} className={pillClassName}>
                {region.label}
              </span>
            );
          })}
        </div>
        {peerRegions.length ? (
          <div className="grid gap-2 md:grid-cols-3">
            {peerRegions.map((region) => {
              const cardClassName = cn(
                "rounded-[0.9rem] border px-3 py-2 text-left",
                inspectable && "transition",
                light
                  ? cn("border-slate-300 bg-white/75 text-slate-700", inspectable && "hover:border-sky-300")
                  : cn("border-white/8 bg-black/18 text-[#d8dde4]", inspectable && "hover:border-sky-300/35"),
              );
              const content = (
                <>
                  <p className="text-xs font-medium">{region.label}</p>
                  <p className={cn("mt-1 text-[11px]", light ? "text-slate-500" : "text-[#9ca5b0]")}>
                    {formatMetric(region.sessions || region.traffic)} / min
                  </p>
                </>
              );

              return inspectable ? (
                <button
                  key={`${title}-peer-${region.id}`}
                  type="button"
                  onClick={() => inspectRegion(region)}
                  className={cardClassName}
                  aria-label={`Inspect ${region.label}`}
                >
                  {content}
                </button>
              ) : (
                <div key={`${title}-peer-${region.id}`} className={cardClassName}>
                  {content}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
      <Dialog open={Boolean(dialogRegion)} onOpenChange={(open) => {
        if (!open) setDialogRegion(null);
      }}>
        <DialogContent
          data-testid="observe-map-region-dialog"
          className={cn(
            "max-w-2xl border-white/10 text-foreground",
            light ? "bg-white" : "bg-[#080b10]",
          )}
        >
          {dialogRegion ? (
            <>
              <DialogHeader>
                <DialogTitle>{dialogRegion.label}</DialogTitle>
                <DialogDescription>
                  {dialogRegion.city} | {dialogRegion.provider} | {dialogRegion.code}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3">
                <div className="grid gap-2 sm:grid-cols-4">
                  {[
                    ["Traffic", formatMetric(dialogRegion.traffic)],
                    ["Sessions", formatMetric(dialogRegion.sessions)],
                    ["Latency", formatMetric(dialogRegion.latency_ms, "ms")],
                    ["Problems", formatMetric(dialogRegion.problem_count)],
                  ].map(([label, value]) => (
                    <div key={`region-dialog-${label}`} className="rounded-[0.85rem] border border-border/70 bg-background/70 px-3 py-2">
                      <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
                      <p className="mt-1 text-sm font-medium text-foreground">{value}</p>
                    </div>
                  ))}
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="rounded-[0.85rem] border border-border/70 bg-background/70 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Hosts</p>
                    <p className="mt-1 text-sm font-medium text-foreground">{dialogRegion.hosts}</p>
                  </div>
                  <div className="rounded-[0.85rem] border border-border/70 bg-background/70 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Clusters</p>
                    <p className="mt-1 text-sm font-medium text-foreground">{dialogRegion.clusters}</p>
                  </div>
                  <div className="rounded-[0.85rem] border border-border/70 bg-background/70 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Mode summary</p>
                    <p className="mt-1 text-sm font-medium text-foreground">{modeSummary(dialogRegion)}</p>
                  </div>
                </div>
                <div className="rounded-[0.85rem] border border-border/70 bg-background/70 px-3 py-3">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Operating context</p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    Error rate {(dialogRegion.error_rate * 100).toFixed(2)}% across {dialogRegion.city}; alerts and
                    traffic are scoped to this region code. The selected route enters through the edge system, crosses the
                    load balancer, and fans out to peer regions through the core mesh.
                  </p>
                </div>
                {dialogRegion.href ? (
                  <Link href={dialogRegion.href} className={buttonVariants({ variant: "outline" })}>
                    Open regional drill-down
                  </Link>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RankedBarsTile({
  title,
  subtitle,
  entries,
  tone = "violet",
}: {
  title: string;
  subtitle: string;
  entries: Array<{ label: string; value: number; secondary?: string }>;
  tone?: "violet" | "blue";
}) {
  const color = tone === "blue" ? "bg-[#6d89ef]" : "bg-[#a181dc]";
  const mutedColor = tone === "blue" ? "bg-[#4f67b9]" : "bg-[#6c479f]";
  const max = Math.max(...entries.map((entry) => entry.value), 1);

  return (
    <div className="rounded-[0.35rem] border border-white/6 bg-[#343434] px-4 py-4">
      <div>
        <p className="text-[12px] font-medium text-[#eef1f3]">{title}</p>
        <p className="mt-1 text-[11px] text-[#c7ccd2]">{subtitle}</p>
      </div>
      <div className="mt-5 grid gap-3">
        {entries.map((entry, index) => (
          <div key={`${title}-${entry.label}-${index}`}>
            <div className="mb-1 flex items-center justify-between gap-3 text-[11px] text-[#cfd4dc]">
              <span className="truncate">{entry.label}</span>
              <span>{entry.secondary ?? formatMetric(entry.value)}</span>
            </div>
            <div className="flex h-16 items-end gap-1 rounded-[0.25rem] bg-black/15 px-2 pb-2 pt-3">
              {Array.from({ length: 16 }).map((_, barIndex) => {
                const factor = ((barIndex + 3 + index) % 6) / 10 + 0.4;
                const height = Math.max(10, Math.round((entry.value / max) * 42 * factor));
                return (
                  <div key={`${entry.label}-bar-${barIndex}`} className="flex-1">
                    <div className={cn("w-full rounded-sm", barIndex % 3 === 0 ? mutedColor : color)} style={{ height }} />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DenseHomeBoard({ data }: { data: ObserveHomeResponse }) {
  const infraGroups = asArray(data.highlights?.infra);
  const hosts = asArray(infraGroups.find((group) => group.key === "hosts")?.items);
  const kubernetes = asArray(infraGroups.find((group) => group.key === "k8s")?.items);
  const cloud = asArray(infraGroups.find((group) => group.key === "cloud")?.items);
  const databases = cloud.filter((item) => item.kind.includes("database"));
  const loadBalancers = cloud.filter((item) => item.kind.includes("load"));
  const problemRegions = asArray(data.problem_regions);
  const serviceLatencyPoints = asArray(data.charts[0]?.points);
  const serviceBars = (serviceLatencyPoints.length ? serviceLatencyPoints : asArray(data.services).map((service) => ({
    label: service.title,
    value: service.avg_latency_ms,
  }))).slice(0, 6);
  const providerEntries =
    (problemRegions.length ? problemRegions : [
      { id: "fallback-1", label: "aws", sessions: 88, traffic: 88, latency_ms: 260, error_rate: 0.01 },
      { id: "fallback-2", label: "mcp", sessions: 74, traffic: 74, latency_ms: 230, error_rate: 0.02 },
      { id: "fallback-3", label: "recsys", sessions: 73, traffic: 73, latency_ms: 210, error_rate: 0.03 },
    ]).slice(0, 3).map((region) => ({
      label: region.label,
      value: region.sessions || region.traffic,
      secondary: `${formatMetric(region.sessions || region.traffic)}/min`,
    }));

  const smartscapeCount =
    asArray(data.services).length +
    hosts.length +
    kubernetes.length +
    cloud.length +
    asArray(data.problems).length;

  return (
    <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] p-3 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
      <div className="grid gap-3 min-[1040px]:grid-cols-[1.02fr_1.16fr_0.95fr_0.95fr]">
        <div className="space-y-2">
          <BoardSectionLabel title="Quick overview" />
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-2">
            <CloneMiniTile
              title="Problems"
              value={`${asArray(data.problems).length}`}
              footer={`${Math.max(12, asArray(data.problems).length)} active`}
              accent="critical"
            />
            <CloneMiniTile title="Hosts" value={`${hosts.length}`} footer={`${Math.max(2, hosts.length)} observed`} />
            <CloneMiniTile
              title="Web checks"
              value={`${Math.max(8, problemRegions.length * 3 || 8)}`}
              footer="All fine"
              accent="healthy"
            />
            <CloneMiniTile
              title="Applications"
              value={`${Math.max(1, asArray(data.services).length + kubernetes.length)}`}
              footer="Observed"
              accent="healthy"
            />
            <CloneMiniTile
              title="Services"
              value={`${Math.max(1, asArray(data.services).length)}`}
              footer="All fine"
              accent="healthy"
              cluster={<HoneycombCluster count={Math.max(7, asArray(data.services).length * 4)} />}
            />
            <CloneMiniTile
              title="Databases"
              value={`${Math.max(1, databases.length)}`}
              footer="All fine"
              accent="healthy"
              cluster={<HoneycombCluster count={Math.max(6, databases.length * 5)} />}
            />
            <CloneMiniTile
              title="Smartscape"
              value={`${smartscapeCount}`}
              footer="Processes"
              wide
              glyph={<SmartscapeGlyph />}
            />
            <CloneMiniTile
              title="AI models"
              value={`${Math.max(2, asArray(data.activity).filter((item) => item.title.toLowerCase().includes("ai")).length || 2)}`}
              footer="Observed"
              accent="healthy"
              cluster={<HoneycombCluster count={12} tone="healthy" />}
            />
            <CloneMiniTile
              title="Cloud choices"
              value={`${Math.max(3, cloud.length + loadBalancers.length)}`}
              footer="Provider options"
              accent="healthy"
            />
            <CloneMiniTile
              title="Docker load"
              value={`${Math.max(2, kubernetes.length + hosts.length)}`}
              footer="Heavy sites"
              accent="healthy"
            />
          </div>
        </div>

        <div className="space-y-2">
          <BoardSectionLabel title="Cloud & infrastructure" />
          <div className="grid gap-2">
            <CloneWideTile
              title="AWS account"
              subtitle="demo environment"
              stats={[
                { value: `${Math.max(1, databases.length)}`, label: "RDS instances" },
                { value: `${Math.max(1, loadBalancers.length)}`, label: "Load balancers" },
                { value: `${Math.max(2, hosts.length)}`, label: "EC2 instances" },
              ]}
            />
            <CloneWideTile
              title="Kubernetes"
              subtitle="storefront-pulse-cluster"
              stats={[
                { value: `${Math.max(1, kubernetes.length)}`, label: "Namespaces" },
                { value: `${Math.max(2, kubernetes.length * 2)}`, label: "Workloads" },
                { value: `${Math.max(6, kubernetes.length * 5)}`, label: "Pods" },
              ]}
            />
            <CloneWideTile
              title="Database"
              subtitle={databases[0]?.label ?? "catalog datastore"}
              stats={[
                { value: formatMetric((databases[0]?.cpu ?? 34) * 3, null), label: "Transactions / min" },
                { value: formatMetric((databases[0]?.memory ?? 43) * 9, null), label: "Statements / min" },
                { value: `${Math.max(1, Math.round((databases[0]?.cpu ?? 34) / 18))}`, label: "Response time ms", accent: true },
              ]}
            />
            <CloneWideTile
              title="Container platform"
              subtitle="runtime estate"
              stats={[
                { value: `${Math.max(2, hosts.length)}`, label: "Container hosts" },
                { value: `${Math.max(12, kubernetes.length * 6)}`, label: "Containers" },
                { value: `${Math.max(8, cloud.length * 4)}`, label: "Images" },
              ]}
            />
          </div>
        </div>

        <div className="space-y-2">
          <BoardSectionLabel title="Application health" />
          <WorldMapTile
            title="Action duration"
            subtitle={asArray(data.services)[0]?.title ?? "Storefront Pulse API"}
            regions={problemRegions}
            mode="latency"
          />
          <RankedBarsTile
            title="Services"
            subtitle={asArray(data.services)[0]?.title ?? "Observed workload"}
            entries={serviceBars.map((point) => ({
              label: point.label,
              value: point.value || 12,
              secondary: `${formatMetric(point.value || 12, "ms")}`,
            }))}
            tone="blue"
          />
        </div>

        <div className="space-y-2">
          <BoardSectionLabel title="User experience" />
          <WorldMapTile
            title="Apdex"
            subtitle={asArray(data.services)[0]?.title ?? "Storefront Pulse API"}
            regions={problemRegions}
            mode="apdex"
          />
          <RankedBarsTile
            title="Most active providers"
            subtitle="Current environment"
            entries={providerEntries}
          />
        </div>
      </div>
    </div>
  );
}

function ProcessConnectionsBoard({ data }: { data: ObserveProcessesResponse }) {
  const flows = asArray(data.flows);
  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(flows[0]?.id ?? null);
  const selectedFlow =
    flows.find((flow) => flow.id === selectedFlowId) ??
    flows[0] ??
    null;
  const centerLabel = selectedFlow?.source_label ?? "storefront-pulse-api";
  const incomingLabels = Array.from(new Set(flows.slice(0, 3).map((flow) => flow.source_label))).slice(0, 3);
  const outgoingLabels = Array.from(new Set(flows.map((flow) => flow.target_label))).slice(0, 6);
  const relayLabels = Array.from(
    new Set(flows.map((flow) => flow.source_label).filter((label) => label !== centerLabel)),
  ).slice(0, 2);
  const callingFlows = flows.filter((flow) => flow.target_label === centerLabel).slice(0, 2);

  return (
    <div className="overflow-hidden rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] text-[#eef1f3] shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 bg-black/18 px-4 py-3">
        <div className="flex items-center gap-1 text-sm font-medium">
          <span>Processes</span>
          <ChevronRight className="size-4 text-muted-foreground" />
          <span>{centerLabel}</span>
          <ChevronRight className="size-4 text-muted-foreground" />
          <span>Process connections</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{flows.length} flows</Badge>
          <Badge variant="outline">{outgoingLabels.length} outgoing</Badge>
          <Badge variant="outline">{incomingLabels.length} incoming</Badge>
        </div>
      </div>
      <div className="grid gap-0 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="overflow-x-auto border-white/8 px-4 py-4 xl:border-r">
          <div className="min-w-[44rem]">
          <div className="grid grid-cols-[0.8fr_1.3fr_0.8fr] items-start gap-6">
            <div>
              <p className="text-[13px] text-[#eef1f3]">Incoming connections</p>
              <p className="mt-1 text-xs text-[#aeb7c2]">{incomingLabels.length} callers on active hosts</p>
            </div>
            <div className="text-center">
              <p className="text-[13px] text-[#eef1f3]">{centerLabel}</p>
            </div>
            <div className="text-right">
              <p className="text-[13px] text-[#eef1f3]">Outgoing connections</p>
              <p className="mt-1 text-xs text-[#aeb7c2]">{outgoingLabels.length} downstream dependencies</p>
            </div>
          </div>
          <div className="relative mt-4 h-[25rem] overflow-hidden rounded-[0.35rem] border border-white/8 bg-[radial-gradient(circle_at_center,rgba(36,48,63,0.98),rgba(15,28,42,1)_54%,rgba(7,13,21,1))]">
            <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:40px_40px]" />
            <div className="absolute inset-y-[13%] left-[36.5%] w-[3.8rem] rounded-full bg-white/8 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]" />
            <svg className="absolute inset-0 h-full w-full">
              <defs>
                <marker id="process-arrow" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
                  <path d="M 0 0 L 9 4.5 L 0 9 z" fill="#88c9ff" />
                </marker>
              </defs>
              {incomingLabels.map((label, index) => (
                <path
                  key={`in-${label}`}
                  d={`M 86 ${116 + index * 78} C 176 ${116 + index * 78}, 240 190, 318 190`}
                  fill="none"
                  stroke={index === 1 ? "#88c9ff" : "rgba(255,255,255,0.24)"}
                  strokeWidth={index === 1 ? 3.5 : 2}
                  markerEnd={index === 1 ? "url(#process-arrow)" : undefined}
                />
              ))}
              {relayLabels.map((label, index) => (
                <path
                  key={`relay-${label}`}
                  d={`M 350 ${140 + index * 86} C 396 ${152 + index * 72}, 420 ${190 + index * 34}, 438 230`}
                  fill="none"
                  stroke={index === 0 ? "#88c9ff" : "rgba(255,255,255,0.24)"}
                  strokeWidth={index === 0 ? 3.2 : 2}
                  markerEnd={index === 0 ? "url(#process-arrow)" : undefined}
                />
              ))}
              {outgoingLabels.map((label, index) => (
                <path
                  key={`out-${label}`}
                  d={`M 456 240 C 548 236, 600 ${92 + index * 48}, 680 ${92 + index * 48}`}
                  fill="none"
                  stroke={index < 4 ? "#88c9ff" : "rgba(255,255,255,0.24)"}
                  strokeWidth={index < 4 ? 3.5 : 2}
                  markerEnd={index < 4 ? "url(#process-arrow)" : undefined}
                />
              ))}
            </svg>
            {incomingLabels.map((label, index) => (
              <button
                key={`incoming-node-${label}`}
                type="button"
                onClick={() => setSelectedFlowId(flows.find((flow) => flow.source_label === label)?.id ?? null)}
                className={cn(
                  "absolute flex size-12 items-center justify-center rounded-full border bg-[#111b27] text-xs shadow-sm",
                  label === centerLabel ? "border-[#88c9ff] text-[#88c9ff]" : "border-white/15 text-[#c7d3df]",
                )}
                style={{ left: `${8 + index * 4}%`, top: `${18 + index * 18}%` }}
              >
                <Network className="size-4" />
              </button>
            ))}
            {relayLabels.map((label, index) => (
              <button
                key={`relay-node-${label}`}
                type="button"
                onClick={() => setSelectedFlowId(flows.find((flow) => flow.source_label === label)?.id ?? null)}
                className="absolute left-[36.4%] flex size-12 items-center justify-center rounded-full border border-white/15 bg-[#111b27] text-[#c7d3df] shadow-sm"
                style={{ top: `${20 + index * 18}%` }}
              >
                <LocateFixed className="size-4" />
              </button>
            ))}
            <div
              aria-hidden="true"
              data-testid="process-center-node"
              className="absolute left-[47%] top-[54%] flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-[#88c9ff] bg-[#08111d] text-[#88c9ff] shadow-[0_12px_36px_rgba(136,201,255,0.22)]"
            >
              <Compass className="size-5" />
            </div>
            {outgoingLabels.map((label, index) => (
              <button
                key={`outgoing-node-${label}`}
                type="button"
                onClick={() => setSelectedFlowId(flows.find((flow) => flow.target_label === label)?.id ?? null)}
                className={cn(
                  "absolute flex size-12 items-center justify-center rounded-full border bg-[#111b27] text-xs shadow-sm",
                  selectedFlow?.target_label === label ? "border-[#88c9ff] text-[#88c9ff]" : "border-white/15 text-[#c7d3df]",
                )}
                style={{ right: `${10 + (index % 2) * 2}%`, top: `${10 + index * 12}%` }}
              >
                <Server className="size-4" />
              </button>
            ))}
            <div className="absolute bottom-4 left-4 flex flex-wrap items-center gap-2 rounded-full border border-white/10 bg-black/35 px-3 py-2 text-[11px] text-[#c7d3df]">
              <span className="inline-flex items-center gap-2">
                <span className="size-2 rounded-full bg-[#88c9ff]" />
                Active transfer path
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="size-2 rounded-full bg-white/35" />
                Secondary dependency
              </span>
            </div>
            <div className="pointer-events-none absolute bottom-4 right-4 hidden w-52 rounded-[0.35rem] border border-white/10 bg-black/45 px-3 py-3 shadow-[0_12px_36px_rgba(0,0,0,0.28)] 2xl:block">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#9aa3ad]">Is called by</p>
              <div className="mt-3 grid gap-2">
                {(callingFlows.length ? callingFlows : flows.slice(0, 2)).map((flow) => (
                  <div key={`caller-${flow.id}`} className="rounded-[0.35rem] border border-white/8 bg-white/5 px-3 py-3">
                    <p className="text-sm font-medium text-[#88c9ff]">{flow.source_label}</p>
                    <p className="mt-1 text-xs text-[#aeb7c2]">
                      {formatMetric(flow.transfer_kbps, "kbps")} | last call within the active observation window
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          </div>
        </div>
        <div className="bg-black/14 px-4 py-4">
          <p className="text-sm font-medium text-[#88c9ff]">{selectedFlow?.target_label ?? "Selected process"}</p>
          <p className="mt-1 text-xs text-[#aeb7c2]">on active runtime host</p>
          <div className="mt-6 grid gap-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-[0.35rem] border border-white/8 bg-white/5 px-3 py-3">
                <p className="text-[11px] text-[#aeb7c2]">Transfer</p>
                <p className="mt-2 text-xl text-[#88c9ff]">{formatMetric(selectedFlow?.transfer_kbps ?? 0, "kbps")}</p>
              </div>
              <div className="rounded-[0.35rem] border border-white/8 bg-white/5 px-3 py-3">
                <p className="text-[11px] text-[#aeb7c2]">Connectivity</p>
                <p className="mt-2 text-xl text-[#88c9ff]">{selectedFlow?.connectivity ?? "100%"}</p>
              </div>
              <div className="rounded-[0.35rem] border border-white/8 bg-white/5 px-3 py-3">
                <p className="text-[11px] text-[#aeb7c2]">Retransmissions</p>
                <p className="mt-2 text-xl text-[#88c9ff]">{selectedFlow?.retransmits ?? 0}</p>
              </div>
            </div>
            <div className="grid gap-3">
              {selectedFlow ? (
                <div className="rounded-[0.35rem] border border-white/8 bg-white/5 px-3 py-3">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#9aa3ad]">Selected path</p>
                  <p className="mt-2 text-sm font-medium text-[#eef1f3]">{selectedFlow.source_label}</p>
                  <div className="mt-2 flex items-center gap-2 text-[11px] text-[#aeb7c2]">
                    <ArrowRight className="size-3" />
                    <span>{selectedFlow.target_label}</span>
                    <span>|</span>
                    <span>{formatMetric(selectedFlow.trace_count)} traces</span>
                  </div>
                </div>
              ) : null}
              <div className="rounded-[0.35rem] border border-white/8 bg-white/5 px-3 py-3">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#9aa3ad]">Callers</p>
                <div className="mt-2 grid gap-2">
                  {(callingFlows.length ? callingFlows : flows.slice(0, 2)).map((flow) => (
                    <button
                      key={`side-caller-${flow.id}`}
                      type="button"
                      onClick={() => setSelectedFlowId(flow.id)}
                      className="rounded-[0.3rem] border border-white/8 bg-black/18 px-2 py-2 text-left transition hover:border-[#88c9ff]/40"
                    >
                      <p className="text-xs font-medium text-[#88c9ff]">{flow.source_label}</p>
                      <p className="mt-1 text-[11px] text-[#aeb7c2]">
                        {formatMetric(flow.transfer_kbps, "kbps")} | {formatMetric(flow.latency_ms, "ms")}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
              {flows.slice(0, 5).map((flow) => (
                <button
                  key={`flow-card-${flow.id}`}
                  type="button"
                  onClick={() => setSelectedFlowId(flow.id)}
                  className={cn(
                    "rounded-[0.35rem] border border-white/8 bg-white/5 px-3 py-3 text-left transition hover:border-[#88c9ff]/40",
                    selectedFlow?.id === flow.id && "border-[#88c9ff] shadow-[0_0_0_1px_rgba(136,201,255,0.18)]",
                  )}
                >
                  <p className="text-sm font-medium text-[#88c9ff]">{flow.target_label}</p>
                  <p className="mt-1 text-xs text-[#aeb7c2]">
                    {formatMetric(flow.transfer_kbps, "kbps")} | {formatMetric(flow.latency_ms, "ms")} | {flow.retransmits} retransmits
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfraCloneBoard({ data }: { data: ObserveInfraResponse }) {
  const groups = asArray(data.groups);
  const hosts = asArray(groups.find((group) => group.key === "hosts")?.items);
  const k8s = asArray((groups.find((group) => group.key === "kubernetes") ?? groups.find((group) => group.key === "k8s"))?.items);
  const cloud = asArray(groups.find((group) => group.key === "cloud")?.items);
  const topApps = [...hosts, ...k8s].slice(0, 5);

  return (
    <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
      <div className="grid gap-4 xl:grid-cols-[0.95fr_1fr_1fr_1.05fr]">
        <div className="space-y-3">
          <BoardSectionLabel title="Quick overview" />
          <div className="grid gap-3">
            <CloneMiniTile title="Hosts" value={`${hosts.length}`} footer="Observed" />
            <CloneMiniTile title="Applications" value={`${topApps.length}`} footer="Healthy" accent="healthy" />
            <CloneMiniTile title="Databases" value={`${cloud.filter((item) => item.kind.includes("database")).length || 1}`} footer="Healthy" accent="healthy" />
          </div>
        </div>
        <div className="space-y-3">
          <BoardSectionLabel title="Infrastructure health" />
          <div className="grid gap-3">
            <CloneWideTile
              title="Service health"
              subtitle="Primary runtime estate"
              stats={[
                { value: `${hosts.filter((item) => item.health === "healthy").length}`, label: "Healthy" },
                { value: `${hosts.length + k8s.length}`, label: "Observed" },
                { value: `${cloud.length}`, label: "Cloud" },
              ]}
            />
            <CloneWideTile
              title="Top applications"
              subtitle="CPU and memory leaders"
              stats={topApps.slice(0, 3).map((item) => ({
                value: `${item.cpu}%`,
                label: item.label,
              }))}
            />
          </div>
        </div>
        <div className="space-y-3">
          <BoardSectionLabel title="Utilization" />
          <RankedBarsTile
            title="CPU and memory hotspots"
            subtitle="Primary and secondary resource pressure"
            entries={asArray(data.charts[0]?.points).slice(0, 4).map((point) => ({
              label: point.label,
              value: point.value,
              secondary: `${point.value}%`,
            }))}
            tone="blue"
          />
        </div>
        <div className="space-y-3">
          <BoardSectionLabel title="Cloud and containers" />
          <CloneWideTile
            title="Container platform"
            subtitle="Cluster, queue, and cloud posture"
            stats={[
              { value: `${Math.max(1, k8s.length)}`, label: "K8s entities" },
              { value: `${Math.max(1, cloud.length)}`, label: "Cloud services" },
              { value: `${Math.max(2, hosts.length)}`, label: "Runtime hosts" },
            ]}
          />
          <RegionBoard
            regions={[
              {
                id: "infra-us-east-1",
                label: "US East",
                code: "us-east-1",
                country_code: "US",
                city: "Ashburn",
                latitude: 39.04,
                longitude: -77.48,
                x: 22,
                y: 33,
                traffic: 122,
                sessions: 84,
                latency_ms: 214,
                error_rate: 0.01,
                problem_count: 1,
                hosts: hosts.length,
                clusters: k8s.length,
                provider: "aws",
                tone: "healthy",
                href: "/app/infra/cloud",
                metadata: {},
              },
            ]}
            title="Regional infrastructure posture"
          />
        </div>
      </div>
    </div>
  );
}

function CloneRouteHeader({
  eyebrow,
  title,
  summary,
  actions,
}: {
  eyebrow: string;
  title: string;
  summary: Array<{ label: string; value: string; detail?: string | null; tone?: string }>;
  actions?: React.ReactNode;
}) {
  return (
    <div className="rounded-[0.35rem] border border-white/6 bg-[#2d2f33] px-3 py-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.3)]">
      <div className="flex flex-col gap-2.5 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#9aa3ad]">{eyebrow}</p>
          <h1 className="mt-1 text-[1.35rem] font-semibold tracking-tight text-[#f1f4f7]">{title}</h1>
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      <div className="mt-2 grid gap-1.5 md:grid-cols-2 xl:grid-cols-4">
        {summary.map((metric) => (
          <div
            key={`${eyebrow}-${metric.label}`}
            className="rounded-[0.35rem] border border-white/8 bg-black/18 px-2.5 py-2"
          >
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#9aa3ad]">{metric.label}</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="text-sm font-medium text-[#eef1f3]">{metric.value}</p>
              {metric.tone ? (
                <span className={cn("rounded-full border px-2 py-0.5 text-[10px] uppercase", valueClass(metric.tone))}>
                  {metric.tone}
                </span>
              ) : null}
            </div>
            {metric.detail ? <p className="mt-1 text-[11px] text-[#c0c7cf]">{metric.detail}</p> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function DenseProblemsBoard({ data }: { data: ObserveProblemsResponse }) {
  const problems = asArray(data.problems);
  const criticalCount = problems.filter((problem) => problem.severity.toLowerCase().includes("critical")).length;
  const warningCount = problems.filter((problem) => problem.severity.toLowerCase().includes("warning")).length;
  const affectedEntities = Array.from(new Set(problems.map((problem) => problem.entity_name)));
  const regionEntries = asArray(data.regions)
    .slice(0, 4)
    .map((region) => ({
      label: region.label,
      value: region.problem_count || region.traffic || 1,
      secondary: `${region.problem_count} active`,
    }));
  const entityEntries = problems.slice(0, 5).map((problem, index) => ({
    label: problem.entity_name,
    value: Number(problem.metrics["requests"] ?? problem.metrics["impact"] ?? problems.length - index) || problems.length - index,
    secondary: problem.severity,
  }));

  return (
    <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] p-3 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
      <div className="grid gap-3 min-[1040px]:grid-cols-[0.9fr_1.15fr_0.95fr_0.95fr]">
        <div className="space-y-2">
          <BoardSectionLabel title="Problem posture" />
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-2">
            <CloneMiniTile title="Active problems" value={`${problems.length}`} footer="Investigation queue" accent="critical" />
            <CloneMiniTile title="Critical" value={`${criticalCount}`} footer="Immediate response" accent="critical" />
            <CloneMiniTile title="Warning" value={`${warningCount}`} footer="Watch list" />
            <CloneMiniTile title="Affected services" value={`${affectedEntities.length}`} footer="Linked entities" accent="healthy" />
            <CloneMiniTile title="Playbooks" value={`${Math.max(3, problems.length)}`} footer="Ready actions" accent="healthy" />
            <CloneMiniTile title="AI triage" value="on" footer="Suggested next step" accent="healthy" />
          </div>
        </div>
        <div className="space-y-2">
          <BoardSectionLabel title="Severity and burn" />
          <Panel
            title={data.charts[0]?.title ?? "Problem severity"}
            description={data.charts[0]?.description ?? "Open problem mix and problem-rate posture."}
            icon={<Radar className="size-4" />}
          >
            <CompactChart chart={data.charts[0] ?? { key: "problem-severity-fallback", title: "Problem severity", variant: "bar", points: [] }} height={168} />
          </Panel>
          <CloneWideTile
            title="Active queue"
            subtitle="Current incident posture"
            stats={asArray(data.summary).slice(0, 3).map((metric) => ({
              value: metric.value,
              label: metric.label,
              accent: metric.tone?.includes("critical"),
            }))}
          />
        </div>
        <div className="space-y-2">
          <BoardSectionLabel title="Regional distribution" />
          <WorldMapTile
            title="Problem regions"
            subtitle="Current operational spread"
            regions={data.regions}
            mode="apdex"
            interactive={false}
          />
        </div>
        <div className="space-y-2">
          <BoardSectionLabel title="Affected entities" />
          <RankedBarsTile
            title="Top impacted entities"
            subtitle="Highest visible blast radius"
            entries={entityEntries.length ? entityEntries : regionEntries}
            tone="violet"
          />
          <RankedBarsTile
            title="Regional pressure"
            subtitle="Hotspots by active problem count"
            entries={regionEntries.length ? regionEntries : [{ label: "No hotspot", value: 1, secondary: "0 active" }]}
            tone="blue"
          />
        </div>
      </div>
    </div>
  );
}

function ProblemsOpsStrip({ data }: { data: ObserveProblemsResponse }) {
  const problems = asArray(data.problems);
  const highCount = problems.filter((problem) => problem.severity.includes("high")).length;
  const linkedTraceCount = problems.filter((problem) => problem.trace_id).length;
  const lanes = asArray(data.triage_lanes).length
    ? asArray(data.triage_lanes)
    : [
        { id: "fallback-high", label: "High priority", value: `${highCount}`, detail: "Escalated investigations with service risk", tone: "warning", href: "/app/problems", metadata: {} },
        { id: "fallback-linked", label: "Linked traces", value: `${linkedTraceCount}`, detail: "Problems with trace evidence ready", tone: "healthy", href: "/app/traces", metadata: {} },
      ];
  const impactedServices = asArray(data.impacted_services).length
    ? asArray(data.impacted_services)
    : problems.slice(0, 6).map((problem) => ({
        id: `fallback-impact-${problem.id}`,
        label: problem.entity_name,
        value: "1",
        detail: problem.impact_summary,
        tone: problem.severity,
        href: problem.entity_href ?? "/app/topology",
        metadata: { problem_count: 1 },
      }));
  const runbooks = asArray(data.runbooks).length
    ? asArray(data.runbooks)
    : [
        { id: "fallback-traces", label: "Trace waterfall", value: `${linkedTraceCount}`, detail: "Open correlated trace evidence", tone: "healthy", href: "/app/traces", metadata: {} },
        { id: "fallback-logs", label: "Log query", value: `${problems.filter((problem) => problem.log_query).length}`, detail: "Jump to filtered logs", tone: "healthy", href: "/app/logs", metadata: {} },
      ];
  const automationQueue = asArray(data.automation_queue).length
    ? asArray(data.automation_queue)
    : [
        { id: "fallback-plans", label: "Action plans", value: "0", detail: "Prepared remediation plans", tone: "neutral", href: "/app/tools/automation", metadata: {} },
        { id: "fallback-checks", label: "Verifications", value: "0", detail: "Post-action checks", tone: "neutral", href: "/app/tools/automation", metadata: {} },
      ];

  return (
    <div className="grid gap-3 2xl:grid-cols-[0.9fr_1fr_1fr_0.85fr]">
      <Panel title="Triage lanes" description="Backend-scored queues for the current incident load." icon={<Compass className="size-4" />}>
        <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-1">
          {lanes.map((lane) => (
            <Link
              key={lane.id}
              href={lane.href ?? "/app/problems"}
              className="rounded-[0.45rem] border border-white/8 bg-black/18 px-3 py-2 transition hover:border-[#88a9cc]/45"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[12px] font-medium text-[#eef1f3]">{lane.label}</p>
                  {lane.detail ? <p className="mt-1 text-[10px] leading-4 text-[#aeb7c2]">{lane.detail}</p> : null}
                </div>
                <Badge className={valueClass(lane.tone)}>{lane.value}</Badge>
              </div>
            </Link>
          ))}
        </div>
      </Panel>

      <Panel title="Impacted services" description="Problem count mapped to service health and traffic." icon={<Server className="size-4" />}>
        <div className="grid gap-2">
          {impactedServices.map((service) => (
            <Link
              key={service.id}
              href={service.href ?? "/app/topology"}
              className="grid gap-2 rounded-[0.45rem] border border-white/8 bg-black/18 px-3 py-2 transition hover:border-[#88a9cc]/45"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-[12px] font-medium text-[#eef1f3]">{service.label}</p>
                <span className="text-[1.2rem] leading-none text-[#dfe8f1]">{service.value}</span>
              </div>
              {service.detail ? <p className="truncate text-[10px] text-[#aeb7c2]">{service.detail}</p> : null}
              <div className="h-1.5 overflow-hidden rounded-full bg-white/8">
                <div
                  className={cn("h-full rounded-full", service.tone.includes("degraded") ? "bg-[#f04a4a]" : service.tone.includes("warning") ? "bg-[#d7b15f]" : "bg-[#88a9cc]")}
                  style={{ width: `${Math.min(100, Math.max(18, Number(service.metadata.problem_count ?? service.value) * 24))}%` }}
                />
              </div>
            </Link>
          ))}
        </div>
      </Panel>

      <Panel title="Response playbooks" description="Prepared jumps into traces, logs, topology, and map context." icon={<BookOpenText className="size-4" />}>
        <div className="grid gap-2 sm:grid-cols-2">
          {runbooks.map((runbook) => (
            <Link
              key={runbook.id}
              href={runbook.href ?? "/app/problems"}
              className="rounded-[0.45rem] border border-white/8 bg-black/18 px-3 py-2 transition hover:border-[#88a9cc]/45"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[12px] font-medium text-[#eef1f3]">{runbook.label}</p>
                <Badge className={valueClass(runbook.tone)}>{runbook.value}</Badge>
              </div>
              {runbook.detail ? <p className="mt-1 text-[10px] leading-4 text-[#aeb7c2]">{runbook.detail}</p> : null}
            </Link>
          ))}
        </div>
      </Panel>

      <Panel title="Automation queue" description="Control-plane plans, executions, and verification checks." icon={<Sparkles className="size-4" />}>
        <div className="grid gap-2">
          {automationQueue.map((item) => (
            <Link
              key={item.id}
              href={item.href ?? "/app/tools/automation"}
              className="flex items-center justify-between gap-3 rounded-[0.45rem] border border-white/8 bg-black/18 px-3 py-2 transition hover:border-[#88a9cc]/45"
            >
              <div>
                <p className="text-[12px] font-medium text-[#eef1f3]">{item.label}</p>
                {item.detail ? <p className="mt-1 text-[10px] leading-4 text-[#aeb7c2]">{item.detail}</p> : null}
              </div>
              <Badge className={valueClass(item.tone)}>{item.value}</Badge>
            </Link>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function DenseServicesBoard({ data }: { data: ObserveServicesResponse }) {
  const services = asArray(data.services);
  const entrypoints = services.filter((service) => service.entrypoint).length;
  const degraded = services.filter((service) => service.health !== "healthy").length;
  const dependencyEntries = services.slice(0, 5).map((service) => ({
    label: service.title,
    value: service.dependencies.length || 1,
    secondary: `${Math.round(service.error_rate * 100)}% error`,
  }));

  return (
    <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] p-3 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="space-y-2">
          <BoardSectionLabel title="Service estate" />
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-2">
            <CloneMiniTile title="Services" value={`${services.length}`} footer="Observed workloads" accent="healthy" />
            <CloneMiniTile title="Entrypoints" value={`${entrypoints}`} footer="Public surfaces" />
            <CloneMiniTile title="Degraded" value={`${degraded}`} footer="Needs attention" accent={degraded ? "critical" : "healthy"} />
            <CloneMiniTile title="Dependencies" value={`${services.reduce((count, service) => count + service.dependencies.length, 0)}`} footer="Cross-service links" />
          </div>
        </div>
        <div className="space-y-2">
          <BoardSectionLabel title="Latency and throughput" />
          <Panel
            title={data.charts[0]?.title ?? "Latency and throughput"}
            description={data.charts[0]?.description ?? "Service health across response time and request rate."}
            icon={<Server className="size-4" />}
          >
            <CompactChart chart={data.charts[0] ?? { key: "service-latency-fallback", title: "Service latency", variant: "bar", points: [] }} height={184} />
          </Panel>
        </div>
        <div className="space-y-2">
          <BoardSectionLabel title="Health field" />
          <Panel title="Health matrix" description="Entrypoints and critical services." icon={<Focus className="size-4" />} className="bg-[#111]">
            <HexHealthGrid cells={data.health_cells} />
          </Panel>
        </div>
        <div className="space-y-2">
          <BoardSectionLabel title="Dependency reach" />
          <RankedBarsTile
            title="Dependency spread"
            subtitle="Service fan-out and error posture"
            entries={dependencyEntries}
            tone="blue"
          />
        </div>
      </div>
    </div>
  );
}

function DenseTracesBoard({ data }: { data: ObserveTracesResponse }) {
  const traces = asArray(data.traces);
  const slowTraces = traces.filter((trace) => trace.latency_ms >= 400).length;
  const servicesTouched = Array.from(new Set(traces.map((trace) => trace.service_name))).length;
  const topRoutes = traces.slice(0, 5).map((trace) => ({
    label: trace.route,
    value: trace.latency_ms,
    secondary: `${trace.span_count} spans`,
  }));

  return (
    <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
      <div className="grid gap-4 xl:grid-cols-[0.9fr_1fr_1fr_0.95fr]">
        <div className="space-y-3">
          <BoardSectionLabel title="Trace posture" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
            <CloneMiniTile title="Visible traces" value={`${traces.length}`} footer="Current dataset" accent="healthy" />
            <CloneMiniTile title="Slow traces" value={`${slowTraces}`} footer="Latency above threshold" accent={slowTraces ? "critical" : "healthy"} />
            <CloneMiniTile title="Services touched" value={`${servicesTouched}`} footer="Unique service paths" />
            <CloneMiniTile title="Avg spans" value={`${Math.round(traces.reduce((sum, trace) => sum + trace.span_count, 0) / Math.max(traces.length, 1))}`} footer="Per trace" />
          </div>
        </div>
        <div className="space-y-3">
          <BoardSectionLabel title="Latency trend" />
          <Panel title={data.charts[0]?.title ?? "Trace latency"} description={data.charts[0]?.description ?? "Trace latency trend over the selected range."} icon={<GitBranch className="size-4" />}>
            <CompactChart chart={data.charts[0] ?? { key: "trace-latency-fallback", title: "Trace latency", variant: "line", points: [] }} height={230} />
          </Panel>
        </div>
        <div className="space-y-3">
          <BoardSectionLabel title="Distribution" />
          <Panel
            title={data.distribution_chart?.title ?? "Latency distribution"}
            description={data.distribution_chart?.description ?? "Trace spread across the active sample."}
            icon={<Radar className="size-4" />}
          >
            <CompactChart chart={data.distribution_chart ?? { key: "trace-dist-fallback", title: "Trace distribution", variant: "bar", points: [] }} height={230} />
          </Panel>
        </div>
        <div className="space-y-3">
          <BoardSectionLabel title="Top routes" />
          <RankedBarsTile
            title="Slowest routes"
            subtitle="Latency and span fan-out"
            entries={topRoutes.length ? topRoutes : [{ label: "No routes", value: 1, secondary: "0 spans" }]}
            tone="violet"
          />
        </div>
      </div>
    </div>
  );
}

function DenseLogsBoard({ data }: { data: ObserveLogsResponse }) {
  const records = asArray(data.records);
  const services = Array.from(new Set(records.map((record) => record.service)));
  const errorCount = records.filter((record) => record.level.toLowerCase().includes("error")).length;
  const levelEntries = asArray(data.facets.level)
    .slice(0, 5)
    .map((facet) => ({ label: facet.label, value: facet.value, secondary: facet.tone }));
  const serviceEntries = asArray(data.facets.service)
    .slice(0, 5)
    .map((facet) => ({ label: facet.label, value: facet.value, secondary: `${facet.value} records` }));

  return (
    <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.15fr_0.95fr_0.95fr]">
        <div className="space-y-3">
          <BoardSectionLabel title="Log posture" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
            <CloneMiniTile title="Visible records" value={`${records.length}`} footer="Current query" accent="healthy" />
            <CloneMiniTile title="Errors" value={`${errorCount}`} footer="High-priority lines" accent={errorCount ? "critical" : "healthy"} />
            <CloneMiniTile title="Services" value={`${services.length}`} footer="Active sources" />
            <CloneMiniTile title="Saved filters" value={`${asArray(data.saved_filters).length}`} footer="Reusable views" />
          </div>
        </div>
        <div className="space-y-3">
          <BoardSectionLabel title="Volume" />
          <Panel title={data.charts[0]?.title ?? "Log volume"} description={data.charts[0]?.description ?? "Log volume over time for the active filter set."} icon={<DatabaseZap className="size-4" />}>
            <CompactChart chart={data.charts[0] ?? { key: "logs-volume-fallback", title: "Log volume", variant: "bar", points: [] }} height={230} />
          </Panel>
        </div>
        <div className="space-y-3">
          <BoardSectionLabel title="Facets" />
          <RankedBarsTile
            title="Log levels"
            subtitle="Current query distribution"
            entries={levelEntries.length ? levelEntries : [{ label: "INFO", value: 1, secondary: "healthy" }]}
            tone="blue"
          />
        </div>
        <div className="space-y-3">
          <BoardSectionLabel title="Saved views" />
          <RankedBarsTile
            title="Service concentration"
            subtitle={data.query_hint ?? "Top services in the current result set"}
            entries={serviceEntries.length ? serviceEntries : [{ label: "No service facet", value: 1, secondary: "0 records" }]}
            tone="violet"
          />
        </div>
      </div>
    </div>
  );
}

function CompactChart({ chart, height = 240 }: { chart: ObserveChart; height?: number }) {
  const points = asArray(chart.points);
  const hasCompare = points.some((point) => point.compare_value !== undefined && point.compare_value !== null);
  const hasSecondary = points.some((point) => point.secondary_value !== undefined && point.secondary_value !== null);
  const total = points.reduce((sum, point) => sum + Number(point.value || 0), 0);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{chart.title}</p>
          {chart.description ? (
            <p className="mt-1 text-xs text-muted-foreground">{chart.description}</p>
          ) : null}
        </div>
        <Badge variant="outline">{chart.variant}</Badge>
      </div>
      {chart.variant === "donut" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_13rem]">
          <ResponsiveContainer {...getResponsiveChartSizing(height)}>
            <PieChart>
              <Pie
                data={points}
                dataKey="value"
                nameKey="label"
                innerRadius={46}
                outerRadius={82}
                labelLine={false}
                label={({ percent }) => `${Math.round((percent ?? 0) * 100)}%`}
              >
                {points.map((point, index) => (
                  <Cell key={`${chart.key}-${point.label}-${index}`} fill={pieColors[index % pieColors.length]} />
                ))}
              </Pie>
              <SurfaceTooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid content-center gap-2">
            {points.map((point, index) => (
              <div key={`legend-${chart.key}-${point.label}-${index}`} className="rounded-[0.5rem] border border-white/8 bg-black/18 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-xs text-[#d8dde4]">
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: pieColors[index % pieColors.length] }} />
                    <span className="truncate">{point.label}</span>
                  </span>
                  <span className="text-xs font-medium text-foreground">{point.value}</span>
                </div>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {Math.round((Number(point.value || 0) / Math.max(total, 1)) * 100)}% of visible data
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : chart.variant === "bar" || chart.variant === "stacked-bar" ? (
        <ResponsiveContainer {...getResponsiveChartSizing(height)}>
          <BarChart data={points}>
            <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "rgba(214,225,236,0.68)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(214,225,236,0.68)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <SurfaceTooltip />
            <Bar dataKey="value" fill="var(--chart-1)" radius={[9, 9, 0, 0]} />
            {hasSecondary ? <Bar dataKey="secondary_value" fill="var(--chart-2)" radius={[9, 9, 0, 0]} /> : null}
          </BarChart>
        </ResponsiveContainer>
      ) : chart.variant === "area" ? (
        <ResponsiveContainer {...getResponsiveChartSizing(height)}>
          <AreaChart data={points}>
            <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "rgba(214,225,236,0.68)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(214,225,236,0.68)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <SurfaceTooltip />
            {hasCompare ? <Area type="monotone" dataKey="compare_value" stroke="var(--chart-4)" fill="var(--chart-4)" fillOpacity={0.08} strokeWidth={1.5} /> : null}
            <Area type="monotone" dataKey="value" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.24} strokeWidth={2.3} />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <ResponsiveContainer {...getResponsiveChartSizing(height)}>
          <LineChart data={points}>
            <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "rgba(214,225,236,0.68)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(214,225,236,0.68)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <SurfaceTooltip />
            {hasCompare ? <Line type="monotone" dataKey="compare_value" stroke="var(--chart-4)" strokeWidth={1.5} dot={false} /> : null}
            {hasSecondary ? <Line type="monotone" dataKey="secondary_value" stroke="var(--chart-2)" strokeWidth={1.5} dot={false} /> : null}
            <Line type="monotone" dataKey="value" stroke="var(--chart-1)" strokeWidth={2.5} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

function HexHealthGrid({ cells }: { cells?: ObserveHealthCell[] | null }) {
  const resolvedCells = asArray(cells);

  if (resolvedCells.length === 0) {
    return (
      <div className="rounded-[1.2rem] border border-dashed border-border/70 bg-background/50 px-4 py-10 text-sm text-muted-foreground">
        Health tiles will appear here when the active backend provides extended observe health data.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-y-0 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {resolvedCells.map((cell) => (
        <div key={cell.id} className={cn("min-w-0", "odd:translate-y-0 even:-translate-y-2", "sm:even:translate-x-5", "mt-2")}>
          <Link
            href={cell.href ?? "/app"}
            className={cn(
              "group relative block aspect-[2.05/1] min-h-[6.25rem] overflow-hidden text-[#dfe8f1] transition hover:scale-[1.025] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#88a9cc]",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-0 border border-white/8 bg-[#050607] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_12px_28px_rgba(0,0,0,0.28)] transition group-hover:border-[#88a9cc]/45",
                cell.tone.includes("warning") && "bg-[#17120a]",
                cell.tone.includes("critical") && "bg-[#19090f]",
              )}
              style={{ clipPath: "polygon(18% 0,82% 0,100% 50%,82% 100%,18% 100%,0 50%)" }}
            />
            <span className="relative z-10 grid h-full grid-cols-[minmax(0,1.15fr)_auto] items-center gap-2 px-[17%] py-3">
              <span className="min-w-0 space-y-1.5">
                <span className="block truncate text-[9px] uppercase tracking-[0.18em] text-[#8ca2b6]">{cell.kind}</span>
                <span className="block truncate text-[11px] font-semibold leading-4 text-[#eef4fb]">{cell.label}</span>
                {cell.detail ? <span className="block truncate text-[10px] text-[#99adbf]">{cell.detail}</span> : null}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-[1.05rem] font-semibold leading-none text-[#dfe8f1]">{cell.value}</span>
                <span className={cn("max-w-[4.75rem] truncate rounded-full border px-1.5 py-0.5 text-[8px] uppercase", valueClass(cell.tone))}>
                  {cell.tone}
                </span>
              </span>
            </span>
          </Link>
        </div>
      ))}
    </div>
  );
}

function ActivityFeed({ items, title }: { items: ObserveActivityItem[]; title: string }) {
  return (
    <Panel title={title} description="Linked actions, changes, and investigation flow." icon={<Clock3 className="size-4" />}>
      <div className="grid gap-3">
        {items.map((item) => (
          <div key={item.id} className="rounded-[1.1rem] border border-border/70 bg-background/65 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">{item.title}</p>
                {item.subtitle ? <p className="mt-1 text-xs text-muted-foreground">{item.subtitle}</p> : null}
              </div>
              <Badge className={valueClass(item.tone)}>{item.tone}</Badge>
            </div>
            {item.detail ? <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.detail}</p> : null}
            {item.href ? (
              <Link href={item.href} className="mt-3 inline-flex items-center gap-2 text-xs text-primary">
                Open related view
                <ArrowRight className="size-3.5" />
              </Link>
            ) : null}
          </div>
        ))}
      </div>
    </Panel>
  );
}

function ProblemTable({ problems }: { problems: ObserveProblem[] }) {
  return (
    <Panel title="Active problems" description="Severity, affected entity, and investigation shortcuts." icon={<Radar className="size-4" />}>
      <Table>
        <TableHeader>
          <TableRow className="border-border/60">
            <TableHead>Problem</TableHead>
            <TableHead>Severity</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Entity</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {problems.map((problem) => (
            <TableRow key={problem.id} className="border-border/60">
              <TableCell className="min-w-[220px]">
                <Link href={`/app/problems/${problem.id}`} className="font-medium text-foreground hover:text-primary">
                  {problem.title}
                </Link>
                <p className="mt-1 text-xs text-muted-foreground">{problem.summary}</p>
              </TableCell>
              <TableCell><Badge className={valueClass(problem.severity)}>{problem.severity}</Badge></TableCell>
              <TableCell><Badge variant="outline">{problem.status}</Badge></TableCell>
              <TableCell className="text-muted-foreground">{problem.entity_name}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}

function ServiceTable({ services }: { services: ObserveService[] }) {
  return (
    <Panel title="Service inventory" description="Latency, throughput, error rate, and deployment posture." icon={<Server className="size-4" />}>
      <Table>
        <TableHeader>
          <TableRow className="border-border/60">
            <TableHead>Service</TableHead>
            <TableHead>Health</TableHead>
            <TableHead>Latency</TableHead>
            <TableHead>Throughput</TableHead>
            <TableHead>Error</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {services.map((service) => (
            <TableRow key={service.id} className="border-border/60">
              <TableCell className="min-w-[220px]">
                <Link href={service.href} className="font-medium text-foreground hover:text-primary">
                  {service.title}
                </Link>
                <p className="mt-1 text-xs text-muted-foreground">{service.category} | {service.provider}</p>
              </TableCell>
              <TableCell><Badge className={valueClass(service.health)}>{service.health}</Badge></TableCell>
              <TableCell className="text-muted-foreground">{formatMetric(service.avg_latency_ms, "ms")}</TableCell>
              <TableCell className="text-muted-foreground">{formatMetric(service.throughput, "rpm")}</TableCell>
              <TableCell className="text-muted-foreground">{(service.error_rate * 100).toFixed(1)}%</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}

function TraceTable({ traces }: { traces: ObserveTrace[] }) {
  return (
    <Panel title="Trace explorer" description="Latency-ranked traces linked to waterfall detail." icon={<GitBranch className="size-4" />}>
      <Table>
        <TableHeader>
          <TableRow className="border-border/60">
            <TableHead>Trace</TableHead>
            <TableHead>Service</TableHead>
            <TableHead>Route</TableHead>
            <TableHead>Latency</TableHead>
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
              <TableCell className="text-muted-foreground">{formatMetric(trace.latency_ms, "ms")}</TableCell>
              <TableCell className="text-muted-foreground">{trace.span_count}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}

function RegionBoard({ regions, title }: { regions?: ObserveRegionStat[] | null; title: string }) {
  const resolvedRegions = asArray(regions);

  if (resolvedRegions.length === 0) {
    return (
      <Panel title={title} description="Regional overlays for traffic, latency, and problem hotspots." icon={<LocateFixed className="size-4" />}>
        <p className="rounded-[1rem] border border-dashed border-border/70 bg-background/50 px-4 py-8 text-sm text-muted-foreground">
          Regional overlays will appear here when geo-aware observe data is available.
        </p>
      </Panel>
    );
  }

  return (
    <Panel title={title} description="Regional overlays for traffic, latency, and problem hotspots." icon={<LocateFixed className="size-4" />}>
      <div className="grid gap-3">
        {resolvedRegions.map((region) => (
          <Link key={region.id} href={region.href ?? "/app/map"} className="rounded-[1.1rem] border border-border/70 bg-background/65 p-4 transition hover:border-primary/35">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">{region.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{region.city} | {region.code}</p>
              </div>
              <Badge className={valueClass(region.tone)}>{region.problem_count} issues</Badge>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <span>{formatMetric(region.traffic)} traffic</span>
              <span>{formatMetric(region.sessions)} sessions</span>
              <span>{formatMetric(region.latency_ms, "ms")} latency</span>
              <span>{(region.error_rate * 100).toFixed(1)}% error</span>
            </div>
          </Link>
        ))}
      </div>
    </Panel>
  );
}

function graphClusterTheme(tone: string) {
  if (tone.includes("critical")) {
    return {
      fill: "rgba(239,68,68,0.1)",
      border: "rgba(248,113,113,0.3)",
      badge: "border-rose-400/25 bg-rose-400/10 text-rose-100",
    };
  }
  if (tone.includes("warning")) {
    return {
      fill: "rgba(245,158,11,0.1)",
      border: "rgba(251,191,36,0.28)",
      badge: "border-amber-300/25 bg-amber-300/10 text-amber-100",
    };
  }
  if (tone.includes("healthy") || tone.includes("stable")) {
    return {
      fill: "rgba(34,197,94,0.1)",
      border: "rgba(110,231,183,0.28)",
      badge: "border-emerald-300/25 bg-emerald-300/10 text-emerald-100",
    };
  }
  return {
    fill: "rgba(96,165,250,0.1)",
    border: "rgba(125,211,252,0.24)",
    badge: "border-sky-300/25 bg-sky-300/10 text-sky-100",
  };
}

function buildClusterBounds(
  cluster: ObserveGraphView["clusters"][number],
  nodes: ObserveTopologyNode[],
) {
  const clusterNodes = nodes.filter((node) => cluster.node_ids.includes(node.id));
  if (!clusterNodes.length) {
    return null;
  }

  const xs = clusterNodes.map((node) => node.x);
  const ys = clusterNodes.map((node) => node.y);

  return {
    left: clamp(Math.min(...xs) - 8, 4, 86),
    top: clamp(Math.min(...ys) - 10, 4, 88),
    width: clamp(Math.max(...xs) - Math.min(...xs) + 16, 14, 92),
    height: clamp(Math.max(...ys) - Math.min(...ys) + 18, 14, 92),
    count: clusterNodes.length,
  };
}

function buildGraphCurve(source: ObserveTopologyNode, target: ObserveTopologyNode) {
  const midpointX = (source.x + target.x) / 2;
  const arcLift = clamp(Math.abs(target.x - source.x) * 0.22 + 8, 6, 18);
  return `M ${source.x} ${source.y} C ${midpointX} ${source.y - arcLift}, ${midpointX} ${target.y - arcLift}, ${target.x} ${target.y}`;
}

function GraphWorkbench({
  graph,
  title,
  taxonomy,
}: {
  graph: { views?: ObserveGraphView[] | null; nodes?: ObserveTopologyNode[] | null; edges?: ObserveTopologyEdge[] | null; focus_node_id?: string | null };
  title: string;
  taxonomy?: Array<{ label: string; value: string; detail?: string | null; tone: string }>;
}) {
  const views = asArray(graph.views);
  const initialViewKey = views[0]?.key ?? "system";
  const [selectedViewKey, setSelectedViewKey] = useState(initialViewKey);
  const selectedView = useMemo(
    () => views.find((view) => view.key === selectedViewKey) ?? views[0],
    [views, selectedViewKey],
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [focusMode, setFocusMode] = useState(false);
  const resolvedSelectedNodeId =
    selectedNodeId && selectedView?.nodes.some((node) => node.id === selectedNodeId)
      ? selectedNodeId
      : selectedView?.focus_node_id ?? selectedView?.nodes[0]?.id ?? null;
  const selectedNode =
    selectedView?.nodes.find((node) => node.id === resolvedSelectedNodeId) ??
    selectedView?.nodes[0] ??
    null;
  const connectedEdges = selectedView?.edges.filter(
    (edge) => edge.source === selectedNode?.id || edge.target === selectedNode?.id,
  ) ?? [];
  const [dialogNodeId, setDialogNodeId] = useState<string | null>(null);
  const dialogNode =
    selectedView?.nodes.find((node) => node.id === dialogNodeId) ??
    null;
  const dialogConnectedEdges = selectedView?.edges.filter(
    (edge) => edge.source === dialogNode?.id || edge.target === dialogNode?.id,
  ) ?? [];
  const clusterCards = useMemo(
    () =>
      asArray(selectedView?.clusters).map((cluster) => ({
        cluster,
        bounds: buildClusterBounds(cluster, asArray(selectedView?.nodes)),
        theme: graphClusterTheme(cluster.tone),
      })),
    [selectedView],
  );
  const graphTransformOrigin =
    focusMode && selectedNode ? `${selectedNode.x}% ${selectedNode.y}%` : "center";

  function focusGraph() {
    const nextNodeId = selectedView?.focus_node_id ?? selectedView?.nodes[0]?.id ?? null;
    setSelectedNodeId(nextNodeId);
    setFocusMode((current) => !current);
  }

  function inspectGraphNode(node: ObserveTopologyNode) {
    setSelectedNodeId(node.id);
    setDialogNodeId(node.id);
  }

  if (views.length === 0) {
    return (
      <Panel title={title} description="Graph data will render here once topology snapshots are available." icon={<Network className="size-4" />}>
        <p className="rounded-[1rem] border border-dashed border-border/70 bg-background/50 px-4 py-10 text-sm text-muted-foreground">
          No graph view is available for the current backend response.
        </p>
      </Panel>
    );
  }

  return (
    <div className="grid min-h-[calc(100vh-15rem)] gap-4 lg:grid-cols-[minmax(10rem,0.64fr)_minmax(28rem,2.25fr)_minmax(15rem,0.9fr)]">
      <Panel title={title} description="Entity taxonomy, graph modes, and graph filters." icon={<Network className="size-4" />} className="min-h-0 lg:h-full">
        <div className="grid gap-3">
          <div className="grid gap-2">
            {views.map((view) => (
              <button
                key={view.key}
                type="button"
                onClick={() => {
                  setSelectedViewKey(view.key);
                  setSelectedNodeId(view.focus_node_id ?? view.nodes[0]?.id ?? null);
                  setDialogNodeId(null);
                }}
                aria-pressed={view.key === selectedViewKey}
                className={cn(
                  "rounded-[1rem] border px-3 py-2 text-left transition",
                  view.key === selectedViewKey
                    ? "border-primary/35 bg-primary/10 text-foreground"
                    : "border-border/70 bg-background/65 text-muted-foreground hover:border-primary/25 hover:text-foreground",
                )}
              >
                <p className="text-sm font-medium">{view.label}</p>
                {view.description ? <p className="mt-1 text-xs">{view.description}</p> : null}
              </button>
            ))}
          </div>
          {asArray(selectedView?.summary).length ? (
            <div className="rounded-[0.35rem] border border-white/6 bg-[#353535] p-0">
              <div className="border-b border-white/6 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">View summary</p>
              </div>
              <div className="grid gap-px bg-white/6">
                {asArray(selectedView?.summary).slice(0, 4).map((metric) => (
                  <div key={metric.label} className="bg-[#353535] px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm text-[#d8dde4]">{metric.label}</p>
                      <span className="text-sm font-medium text-foreground">{metric.value}</span>
                    </div>
                    {metric.detail ? <p className="mt-1 text-[11px] text-muted-foreground">{metric.detail}</p> : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {taxonomy?.length ? (
            <div className="rounded-[0.35rem] border border-white/6 bg-[#353535] p-0">
              <div className="border-b border-white/6 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Taxonomy</p>
              </div>
              <div className="grid gap-px bg-white/6">
                {taxonomy.map((item) => (
                  <div key={item.label} className="bg-[#353535] px-4 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm text-[#d8dde4]">{item.label}</p>
                      <span className="text-base font-medium text-foreground">{item.value}</span>
                    </div>
                    {item.detail ? <p className="mt-1 text-[11px] text-muted-foreground">{item.detail}</p> : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {clusterCards.length ? (
            <div className="rounded-[0.35rem] border border-white/6 bg-[#353535] p-0">
              <div className="border-b border-white/6 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Clusters</p>
              </div>
              <div className="grid gap-px bg-white/6">
                {clusterCards.map(({ cluster, bounds, theme }) => (
                  <div key={cluster.key} className="bg-[#353535] px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm text-[#d8dde4]">{cluster.label}</p>
                      <Badge className={theme.badge}>{bounds?.count ?? 0}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <div className="rounded-[1rem] border border-border/70 bg-background/65 p-3">
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Filters</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {asArray(selectedView?.filters).map((filter) => (
                <Badge key={filter} variant="outline">{filter}</Badge>
              ))}
            </div>
          </div>
        </div>
      </Panel>

      <Panel title={selectedView?.label ?? title} description={`${selectedView?.description ?? "Graph canvas"} Click any node to inspect relationships and open drill-downs.`} icon={<Focus className="size-4" />} className="min-h-0 overflow-hidden border-white/6 bg-[#2b2b2b] lg:h-full">
        <div className="mb-3 flex items-center justify-end gap-2">
          <button
            type="button"
            aria-label="Zoom graph in"
            title="Zoom graph in"
            disabled={zoomLevel >= 1.4}
            onClick={() => setZoomLevel((current) => clamp(Math.round((current + 0.1) * 10) / 10, 0.8, 1.4))}
            className="rounded-md border border-white/8 bg-black/20 p-2 text-muted-foreground hover:text-foreground disabled:opacity-45"
          >
            <Plus className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom graph out"
            title="Zoom graph out"
            disabled={zoomLevel <= 0.8}
            onClick={() => setZoomLevel((current) => clamp(Math.round((current - 0.1) * 10) / 10, 0.8, 1.4))}
            className="rounded-md border border-white/8 bg-black/20 p-2 text-muted-foreground hover:text-foreground disabled:opacity-45"
          >
            <Minus className="size-4" />
          </button>
          <button
            type="button"
            aria-label={focusMode ? "Reset graph focus" : "Focus graph on selected node"}
            aria-pressed={focusMode}
            title={focusMode ? "Reset graph focus" : "Focus graph on selected node"}
            onClick={focusGraph}
            className="rounded-md border border-white/8 bg-black/20 p-2 text-muted-foreground hover:text-foreground aria-pressed:border-[#72c2ff]/40 aria-pressed:text-[#cfe0f5]"
          >
            <Focus className="size-4" />
          </button>
        </div>
        {asArray(selectedView?.summary).length ? (
          <div className="mb-3 grid gap-2 md:grid-cols-3">
            {asArray(selectedView?.summary).slice(0, 3).map((metric) => (
              <div key={`graph-summary-${metric.label}`} className="rounded-[0.9rem] border border-white/8 bg-black/18 px-3 py-3">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{metric.label}</p>
                <p className="mt-1 text-sm font-medium text-foreground">{metric.value}</p>
              </div>
            ))}
          </div>
        ) : null}
        <div className="relative h-[clamp(28rem,calc(100vh-20rem),40rem)] min-h-[28rem] overflow-auto rounded-[0.35rem] border border-white/6 bg-[radial-gradient(circle_at_top_left,rgba(124,158,196,0.12),transparent_20%),radial-gradient(circle_at_85%_15%,rgba(102,174,166,0.10),transparent_18%),linear-gradient(180deg,#171717,#111)]">
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:48px_48px]" />
          <div
            data-testid="observe-graph-transform"
            data-focus-mode={focusMode ? "true" : "false"}
            data-zoom-level={zoomLevel.toFixed(1)}
            className="absolute inset-0 transition-transform duration-200"
            style={{
              transform: `scale(${zoomLevel})`,
              transformOrigin: graphTransformOrigin,
            }}
          >
          {clusterCards.map(({ cluster, bounds, theme }) =>
            bounds ? (
              <div
                key={`cluster-${cluster.key}`}
                className="absolute rounded-[1.75rem] border backdrop-blur-[1px]"
                style={{
                  left: `${bounds.left}%`,
                  top: `${bounds.top}%`,
                  width: `${bounds.width}%`,
                  height: `${bounds.height}%`,
                  background: theme.fill,
                  borderColor: theme.border,
                }}
              >
                <div className="absolute left-3 top-3 rounded-full border border-white/10 bg-black/28 px-3 py-1 text-[11px] text-[#d9dfe6]">
                  {cluster.label}
                </div>
              </div>
            ) : null,
          )}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            {asArray(selectedView?.edges).map((edge) => {
              const source = asArray(selectedView?.nodes).find((node) => node.id === edge.source);
              const target = asArray(selectedView?.nodes).find((node) => node.id === edge.target);
              if (!source || !target) return null;
              const active = selectedNode ? edge.source === selectedNode.id || edge.target === selectedNode.id : false;
              return (
                <g key={edge.id}>
                  <path
                    d={buildGraphCurve(source, target)}
                    stroke={active ? "rgba(136,169,204,0.9)" : "rgba(255,255,255,0.14)"}
                    strokeWidth={active ? Math.max(2, edge.weight * 2.4) : Math.max(1, edge.weight * 1.5)}
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
              );
            })}
          </svg>
          {asArray(selectedView?.nodes).map((node) => {
            const active = node.id === selectedNode?.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => inspectGraphNode(node)}
                data-testid="observe-graph-node"
                data-node-id={node.id}
                aria-label={`Inspect ${node.label}`}
                aria-pressed={active}
                className={cn(
                  "absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-[1.1rem] border px-3 py-2 text-left shadow-[0_14px_40px_rgba(0,0,0,0.35)] transition hover:-translate-y-[52%] hover:scale-[1.025] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#72c2ff]/70",
                  active
                    ? "border-[#72c2ff]/50 bg-[#24303f] text-foreground"
                    : "border-white/10 bg-[#32373d]/88 text-muted-foreground hover:border-primary/25 hover:text-foreground",
                )}
                style={{
                  left: `${node.x}%`,
                  top: `${node.y}%`,
                  minWidth: node.size === "lg" ? 172 : node.size === "md" ? 142 : 118,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "size-3 rounded-full",
                        active ? "bg-[#72c2ff] shadow-[0_0_18px_rgba(114,194,255,0.85)]" : "bg-white/35",
                      )}
                    />
                    <p className="truncate text-sm font-medium">{node.label}</p>
                  </div>
                  <span className={cn("rounded-full border px-2 py-0.5 text-[10px] uppercase", valueClass(node.health))}>
                    {node.health}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-2">
                  <Badge variant="outline">{node.kind}</Badge>
                  {node.tags.slice(0, 1).map((tag) => (
                    <Badge key={`${node.id}-${tag}`} variant="secondary">{tag}</Badge>
                  ))}
                </div>
              </button>
            );
          })}
          </div>
          {asArray(selectedView?.legend).length ? (
            <div className="absolute bottom-4 left-4 flex flex-wrap gap-2">
              {asArray(selectedView?.legend).slice(0, 4).map((item) => (
                <Badge key={`legend-${item}`} variant="outline" className="border-white/10 bg-black/28 text-[#d9dfe6]">
                  {item}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      </Panel>

      <Panel title={selectedNode?.label ?? "Inspector"} description="Selected entity health, metrics, and related relationships." icon={<Layers3 className="size-4" />} className="min-h-0 border-white/6 bg-[#2b2b2b] lg:h-full lg:overflow-y-auto">
        {selectedNode ? (
          <div className="grid gap-4">
            <div className="rounded-[1rem] border border-border/70 bg-background/65 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">{selectedNode.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{selectedNode.kind}</p>
                </div>
                <Badge className={valueClass(selectedNode.health)}>{selectedNode.health}</Badge>
              </div>
            </div>
            {asArray(selectedView?.legend).length ? (
              <div className="rounded-[1rem] border border-border/70 bg-background/65 p-3">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Legend</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {asArray(selectedView?.legend).map((item) => (
                    <Badge key={`inspector-${item}`} variant="outline">{item}</Badge>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="grid gap-2">
              {Object.entries(selectedNode.metrics).map(([key, value]) => (
                <div key={key} className="rounded-xl border border-border/70 bg-background/65 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{key.replaceAll("_", " ")}</p>
                  <p className="mt-1 text-sm font-medium text-foreground">{String(value)}</p>
                </div>
              ))}
            </div>
            <div className="rounded-[1rem] border border-border/70 bg-background/65 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Connected relationships</p>
              <div className="mt-3 grid gap-2">
                {connectedEdges.map((edge) => (
                  <div key={edge.id} className="rounded-xl border border-border/70 bg-black/20 px-3 py-2">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs text-foreground">{edge.relationship}</p>
                      <Badge className={valueClass(edge.health)}>{edge.health}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {edge.source}
                      {" -> "}
                      {edge.target}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            {selectedNode.href ? (
              <Link href={selectedNode.href} className={buttonVariants({ variant: "outline" })}>
                Open related page
              </Link>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Select a node to inspect it.</p>
        )}
      </Panel>
      <Dialog open={Boolean(dialogNode)} onOpenChange={(open) => {
        if (!open) setDialogNodeId(null);
      }}>
        <DialogContent data-testid="observe-graph-node-dialog" className="max-w-2xl border-white/10 bg-[#080b10] text-foreground">
          {dialogNode ? (
            <>
              <DialogHeader>
                <DialogTitle>{dialogNode.label}</DialogTitle>
                <DialogDescription>
                  {dialogNode.kind} | {dialogNode.health} | {selectedView?.label ?? "Topology"}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3">
                <div className="flex flex-wrap gap-2">
                  <Badge className={valueClass(dialogNode.health)}>{dialogNode.health}</Badge>
                  {dialogNode.tags.map((tag) => (
                    <Badge key={`dialog-${dialogNode.id}-${tag}`} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {Object.entries(dialogNode.metrics).map(([key, value]) => (
                    <div key={`dialog-metric-${dialogNode.id}-${key}`} className="rounded-[0.85rem] border border-border/70 bg-background/70 px-3 py-2">
                      <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{key.replaceAll("_", " ")}</p>
                      <p className="mt-1 text-sm font-medium text-foreground">{String(value)}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-[0.85rem] border border-border/70 bg-background/70 px-3 py-3">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Connected edges</p>
                  <div className="mt-3 grid gap-2">
                    {dialogConnectedEdges.length ? (
                      dialogConnectedEdges.map((edge) => (
                        <div key={`dialog-edge-${edge.id}`} className="rounded-[0.75rem] border border-border/70 bg-black/20 px-3 py-2">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-xs font-medium text-foreground">{edge.relationship}</p>
                            <Badge className={valueClass(edge.health)}>{edge.health}</Badge>
                          </div>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {edge.source}
                            {" -> "}
                            {edge.target}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">No connected edges in this view.</p>
                    )}
                  </div>
                </div>
                {dialogNode.href ? (
                  <Link href={dialogNode.href} className={buttonVariants({ variant: "outline" })}>
                    Open related page
                  </Link>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GlobalMapWorkbench({ data }: { data: ObserveMapResponse }) {
  const modes = asArray(data.modes);
  const [modeKey, setModeKey] = useState(data.default_mode);
  const [selectedRegionCode, setSelectedRegionCode] = useState<string | null>(
    modes[0]?.regions[0]?.code ?? null,
  );
  const mode = modes.find((item) => item.key === modeKey) ?? modes[0];
  const secondaryMode = modes.find((item) => item.key !== mode?.key) ?? modes[1] ?? null;
  const resolvedSelectedRegionCode =
    mode?.regions.some((region) => region.code === selectedRegionCode)
      ? selectedRegionCode
      : mode?.regions[0]?.code ?? null;

  const selectedRegion =
    mode?.regions.find((region) => region.code === resolvedSelectedRegionCode) ??
    mode?.regions[0] ??
    null;
  const peerRegions = asArray(mode?.regions)
    .filter((region) => region.code !== selectedRegion?.code)
    .sort((left, right) => (right.sessions || right.traffic) - (left.sessions || left.traffic))
    .slice(0, 4);
  const providerMix = Array.from(
    new Map(
      asArray(mode?.regions).map((region) => [
        region.provider,
        {
          provider: region.provider,
          traffic: asArray(mode?.regions)
            .filter((entry) => entry.provider === region.provider)
            .reduce((sum, entry) => sum + entry.traffic, 0),
        },
      ]),
    ).values(),
  ).slice(0, 4);

  if (modes.length === 0) {
    return (
      <Panel title="Global activity map" description="Dual-mode world view for user experience and infrastructure footprint." icon={<Globe2 className="size-4" />}>
        <p className="rounded-[1rem] border border-dashed border-border/70 bg-background/50 px-4 py-10 text-sm text-muted-foreground">
          Map overlays will appear here when region-aware observe data is available.
        </p>
      </Panel>
    );
  }

  return (
    <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Panel title="Global activity map" description="Dual-mode world view for user experience and infrastructure footprint." icon={<Globe2 className="size-4" />} className="overflow-hidden border-white/6 bg-[#2b2b2b]">
        <div className="flex flex-wrap gap-2">
          {modes.map((item) => (
            <Button
              key={item.key}
              variant={item.key === modeKey ? "default" : "outline"}
              onClick={() => setModeKey(item.key)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_16rem]">
          <div className="grid gap-4">
            <div className="grid gap-3 md:grid-cols-4">
              {asArray(mode?.summary).slice(0, 4).map((item) => (
                <div key={`mode-top-${item.label}`} className="rounded-[1rem] border border-white/8 bg-black/18 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{item.label}</p>
                  <p className="mt-2 text-lg font-semibold text-foreground">{item.value}</p>
                  {item.detail ? <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p> : null}
                </div>
              ))}
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              <WorldMapTile
                title={mode?.label ?? "Primary map"}
                subtitle="Selected mode"
                regions={mode?.regions}
                mode={mode?.key === "user" ? "apdex" : "latency"}
                selectedRegionCode={resolvedSelectedRegionCode}
                onRegionSelect={(region) => setSelectedRegionCode(region.code)}
              />
              <WorldMapTile
                title={secondaryMode?.label ?? "Secondary map"}
                subtitle="Comparison mode"
                regions={secondaryMode?.regions ?? mode?.regions}
                mode={secondaryMode?.key === "user" ? "apdex" : "latency"}
                selectedRegionCode={resolvedSelectedRegionCode}
                onRegionSelect={(region) => {
                  if (secondaryMode?.key) {
                    setModeKey(secondaryMode.key);
                  }
                  setSelectedRegionCode(region.code);
                }}
              />
            </div>
            <RankedBarsTile
              title="Regional activity"
              subtitle="Traffic and session density"
              entries={asArray(mode?.regions).map((region) => ({
                label: region.label,
                value: region.sessions || region.traffic,
                secondary: `${formatMetric(region.sessions || region.traffic)}/min`,
              }))}
              tone="blue"
            />
            {providerMix.length ? (
              <div className="grid gap-3 md:grid-cols-4">
                {providerMix.map((provider) => (
                  <div key={`provider-${provider.provider}`} className="rounded-[1rem] border border-white/8 bg-black/18 px-4 py-3">
                    <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{provider.provider}</p>
                    <p className="mt-2 text-sm font-medium text-foreground">{formatMetric(provider.traffic)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">traffic in active mode</p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
          <div className="grid gap-3">
            {asArray(mode?.summary).map((item) => (
              <div key={item.label} className="rounded-[1rem] border border-border/70 bg-background/65 px-4 py-3">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{item.label}</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{item.value}</p>
                {item.detail ? <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p> : null}
              </div>
            ))}
            <div className="rounded-[1rem] border border-border/70 bg-background/65 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Legend</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {asArray(data.legend).map((item) => (
                  <Badge key={item} variant="outline">{item}</Badge>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Panel>

      <Panel title={selectedRegion?.label ?? "Region"} description="Selected region detail and drill-down links." icon={<Compass className="size-4" />} className="border-white/6 bg-[#2b2b2b]">
        {selectedRegion ? (
          <div className="grid gap-3">
            <div className="rounded-[1rem] border border-border/70 bg-background/65 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">{selectedRegion.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{selectedRegion.city} | {selectedRegion.code}</p>
                </div>
                <Badge className={valueClass(selectedRegion.tone)}>{selectedRegion.tone}</Badge>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-border/70 bg-background/65 px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Traffic</p>
                <p className="mt-1 text-sm font-medium text-foreground">{formatMetric(selectedRegion.traffic)}</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-background/65 px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Latency</p>
                <p className="mt-1 text-sm font-medium text-foreground">{formatMetric(selectedRegion.latency_ms, "ms")}</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-background/65 px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Problems</p>
                <p className="mt-1 text-sm font-medium text-foreground">{selectedRegion.problem_count}</p>
              </div>
              <div className="rounded-xl border border-border/70 bg-background/65 px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Provider</p>
                <p className="mt-1 text-sm font-medium text-foreground">{selectedRegion.provider}</p>
              </div>
            </div>
            {peerRegions.length ? (
              <div className="rounded-[1rem] border border-border/70 bg-background/65 p-3">
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Peer regions</p>
                <div className="mt-3 grid gap-2">
                  {peerRegions.map((region) => (
                    <button
                      key={`peer-region-${region.id}`}
                      type="button"
                      onClick={() => setSelectedRegionCode(region.code)}
                      className="rounded-xl border border-border/70 bg-black/20 px-3 py-3 text-left transition hover:border-primary/25"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-medium text-foreground">{region.label}</p>
                        <Badge className={valueClass(region.tone)}>{region.problem_count}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {formatMetric(region.sessions || region.traffic)} / min | {formatMetric(region.latency_ms, "ms")}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="rounded-[1rem] border border-border/70 bg-background/65 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Mode summary</p>
              <div className="mt-3 grid gap-2">
                {asArray(mode?.summary).map((item) => (
                  <div key={`mode-summary-${item.label}`} className="rounded-xl border border-border/70 bg-black/20 px-3 py-2">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs text-foreground">{item.label}</p>
                      <span className="text-xs font-medium text-foreground">{item.value}</span>
                    </div>
                    {item.detail ? <p className="mt-1 text-[11px] text-muted-foreground">{item.detail}</p> : null}
                  </div>
                ))}
              </div>
            </div>
            {selectedRegion.href ? (
              <Link href={selectedRegion.href} className={buttonVariants({ variant: "outline" })}>
                Open regional drill-down
              </Link>
            ) : null}
          </div>
        ) : null}
      </Panel>
    </div>
  );
}

function InfraGroupsPanel({ groups }: { groups?: ObserveInfraGroup[] | null }) {
  const resolvedGroups = asArray(groups);

  if (resolvedGroups.length === 0) {
    return (
      <Panel title="Infrastructure groups" description="Host, cluster, and workload summaries." icon={<Boxes className="size-4" />}>
        <p className="rounded-[1rem] border border-dashed border-border/70 bg-background/50 px-4 py-10 text-sm text-muted-foreground">
          Infrastructure groups will appear here when the active backend provides grouped infra entities.
        </p>
      </Panel>
    );
  }

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      {resolvedGroups.map((group) => (
        <Panel key={group.key} title={group.title} description="Health, capacity, and zone posture." icon={<Boxes className="size-4" />}>
          <div className="grid gap-3">
            {group.items.map((item) => (
              <div key={item.id} className="rounded-[1rem] border border-border/70 bg-background/65 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-foreground">{item.label}</p>
                  <Badge className={valueClass(item.health)}>{item.health}</Badge>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                  <span>{item.kind}</span>
                  <span>{item.cpu}% cpu</span>
                  <span>{item.memory}% mem</span>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      ))}
    </div>
  );
}

function LogsWorkbench({ data }: { data: ObserveLogsResponse }) {
  const [selectedId, setSelectedId] = useState<string | null>(data.records[0]?.id ?? null);
  const selectedRecord = data.records.find((record) => record.id === selectedId) ?? data.records[0];

  return (
    <div className="grid gap-4 2xl:grid-cols-[16rem_minmax(0,1fr)_18rem]">
      <Panel title="Facets" description={data.query_hint ?? "Scoped log facets and saved filters."} icon={<Search className="size-4" />}>
        <div className="grid gap-3">
          {data.saved_filters.length ? (
            <div className="rounded-[1rem] border border-border/70 bg-background/65 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Saved filters</p>
              <div className="mt-3 grid gap-2">
                {data.saved_filters.map((filter) => (
                  <div key={filter.label} className="rounded-xl border border-border/70 bg-black/20 px-3 py-2">
                    <p className="text-xs font-medium text-foreground">{filter.label}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{filter.query}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {Object.entries(data.facets).map(([facet, values]) => (
            <div key={facet} className="rounded-[1rem] border border-border/70 bg-background/65 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{facet}</p>
              <div className="mt-3 grid gap-2">
                {values.map((value) => (
                  <div key={`${facet}-${value.label}`} className="flex items-center justify-between rounded-xl border border-border/70 bg-black/20 px-3 py-2">
                    <span className="text-xs text-foreground">{value.label}</span>
                    <Badge className={valueClass(value.tone)}>{value.value}</Badge>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Log records" description="Query results, severity, route, and correlated traces." icon={<DatabaseZap className="size-4" />}>
        <ScrollArea className="h-[30rem]">
          <div className="grid gap-3 pr-4">
            {data.records.map((record) => (
              <button
                key={record.id}
                type="button"
                onClick={() => setSelectedId(record.id)}
                className={cn(
                  "rounded-[1rem] border px-4 py-3 text-left transition",
                  record.id === selectedRecord?.id
                    ? "border-primary/35 bg-primary/10"
                    : "border-border/70 bg-background/65 hover:border-primary/25",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{record.message}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{record.route} | {record.service}</p>
                  </div>
                  <Badge className={valueClass(record.level)}>{record.level}</Badge>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">{record.timestamp}</p>
              </button>
            ))}
          </div>
        </ScrollArea>
      </Panel>

      <Panel title="Inspector" description="Structured metadata for the selected log record." icon={<Layers3 className="size-4" />}>
        {selectedRecord ? (
          <div className="grid gap-3">
            <div className="rounded-[1rem] border border-border/70 bg-background/65 p-4">
              <p className="text-sm font-medium text-foreground">{selectedRecord.message}</p>
              <p className="mt-1 text-xs text-muted-foreground">{selectedRecord.timestamp}</p>
            </div>
            <div className="grid gap-2">
              {Object.entries(selectedRecord.attributes).map(([key, value]) => (
                <div key={key} className="rounded-xl border border-border/70 bg-background/65 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{key}</p>
                  <p className="mt-1 text-sm text-foreground">{String(value)}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Panel>
    </div>
  );
}

export function ObserveHomeView({ data }: { data: ObserveHomeResponse }) {
  return (
    <div className="space-y-4">
      <DenseHomeBoard data={data} />
      <div className="grid gap-4 2xl:grid-cols-[1.15fr_1fr_0.85fr]">
        <ProblemTable problems={data.problems.slice(0, 6)} />
        <ServiceTable services={data.services.slice(0, 8)} />
        <ActivityFeed items={data.activity.slice(0, 6)} title="Investigation timeline" />
      </div>
    </div>
  );
}

export function ObserveProblemsView({ data }: { data: ObserveProblemsResponse }) {
  return (
    <div className="space-y-3">
      <CloneRouteHeader eyebrow="Observe / Problems" title={data.title} summary={data.summary} />
      <ProblemsOpsStrip data={data} />
      <DenseProblemsBoard data={data} />
      <div className="grid gap-3 2xl:grid-cols-[1.18fr_0.82fr]">
        <ProblemTable problems={data.problems} />
        <div className="space-y-3">
          <RegionBoard regions={data.regions} title="Regional distribution" />
          <ActivityFeed items={data.activity} title="Remediation activity" />
        </div>
      </div>
    </div>
  );
}

export function ObserveProblemDetailView({ data }: { data: ObserveProblemDetailResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader
        eyebrow="Observe / Problem"
        title={data.problem.title}
        summary={data.summary}
        actions={<Link href="/app/problems" className={buttonVariants({ variant: "outline" })}>Back to problems</Link>}
      />
      <div className="grid gap-4 2xl:grid-cols-[1fr_0.9fr_0.8fr]">
        <ProblemTable problems={[data.problem]} />
        <Panel title="Troubleshooting guide" description="Suggested operator sequence." icon={<Compass className="size-4" />}>
          <div className="grid gap-3">
            {data.guides.map((guide, index) => (
              <div key={`${guide}-${index}`} className="rounded-[1rem] border border-border/70 bg-background/65 p-4 text-sm text-muted-foreground">
                {guide}
              </div>
            ))}
          </div>
        </Panel>
        <RegionBoard regions={data.regions} title="Regional impact" />
      </div>
      <div className="grid gap-4 2xl:grid-cols-[1fr_1fr_0.9fr]">
        <ServiceTable services={data.related_services} />
        <TraceTable traces={data.related_traces} />
        <ActivityFeed items={data.timeline} title="Problem timeline" />
      </div>
    </div>
  );
}

export function ObserveServicesView({ data }: { data: ObserveServicesResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader eyebrow="Observe / Services" title={data.title} summary={data.summary} />
      <DenseServicesBoard data={data} />
      <ServiceTable services={data.services} />
    </div>
  );
}

export function ObserveServiceDetailView({ data }: { data: ObserveServiceDetailResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader
        eyebrow="Observe / Service"
        title={data.service.title}
        summary={data.summary}
        actions={
          <>
            <Link href="/app/services" className={buttonVariants({ variant: "outline" })}>Back</Link>
            {data.topology_href ? <Link href={data.topology_href} className={buttonVariants({ variant: "outline" })}>Topology</Link> : null}
          </>
        }
      />
      <div className="grid gap-4 2xl:grid-cols-[1.15fr_0.85fr]">
        <Panel title={data.charts[0].title} description={data.charts[0].description ?? undefined} icon={<Sparkles className="size-4" />}>
          <CompactChart chart={data.charts[0]} />
        </Panel>
        <Panel title="Dependencies" description="Downstream services and data-plane links." icon={<Network className="size-4" />}>
          <div className="grid gap-3">
            {data.dependencies.map((dependency) => (
              <Link key={dependency.id} href={dependency.href} className="rounded-[1rem] border border-border/70 bg-background/65 p-3 transition hover:border-primary/35">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-foreground">{dependency.label}</p>
                  <Badge variant="outline">{dependency.relationship}</Badge>
                </div>
              </Link>
            ))}
          </div>
        </Panel>
      </div>
      <div className="grid gap-4 2xl:grid-cols-[1fr_1fr_0.9fr]">
        <TraceTable traces={data.traces} />
        <ProblemTable problems={data.related_problems} />
        <ActivityFeed items={data.deployments} title="Deployment markers" />
      </div>
    </div>
  );
}

export function ObserveTracesView({ data }: { data: ObserveTracesResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader eyebrow="Observe / Traces" title={data.title} summary={data.summary} />
      <DenseTracesBoard data={data} />
      <TraceTable traces={data.traces} />
    </div>
  );
}

export function ObserveTraceDetailView({ data }: { data: ObserveTraceDetailResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader
        eyebrow="Observe / Trace"
        title={data.trace.title}
        summary={data.summary}
        actions={
          <>
            <Link href="/app/traces" className={buttonVariants({ variant: "outline" })}>Back</Link>
            {data.process_graph_href ? <Link href={data.process_graph_href} className={buttonVariants({ variant: "outline" })}>Processes</Link> : null}
          </>
        }
      />
      <div className="grid gap-4 2xl:grid-cols-[1fr_0.9fr]">
        <Panel title="Waterfall" description="Execution spans ordered by duration and start offset." icon={<GitBranch className="size-4" />}>
          <div className="grid gap-3">
            {data.waterfall.map((span) => (
              <div key={span.id} className="rounded-[1rem] border border-border/70 bg-background/65 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{span.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{span.service}</p>
                  </div>
                  <Badge className={valueClass(span.status)}>{span.status}</Badge>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/30">
                  <div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${Math.min(100, Math.max(8, span.duration_ms / 12))}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Related logs" description="Correlated log lines and execution evidence." icon={<DatabaseZap className="size-4" />}>
          <div className="grid gap-3">
            {data.related_logs.map((record) => (
              <div key={record.id} className="rounded-[1rem] border border-border/70 bg-background/65 p-4">
                <div className="flex items-center justify-between gap-3">
                  <Badge className={valueClass(record.level)}>{record.level}</Badge>
                  <p className="text-xs text-muted-foreground">{record.timestamp}</p>
                </div>
                <p className="mt-3 text-sm text-foreground">{record.message}</p>
                <p className="mt-1 text-xs text-muted-foreground">{record.route}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

export function ObserveTopologyView({ data }: { data: ObserveTopologyResponse }) {
  return (
    <div className="space-y-4">
      <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] px-4 py-3 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#d3d8de]">
            <Badge variant="outline">Smartscape topology</Badge>
            <Badge variant="secondary">Processes</Badge>
            <Badge variant="secondary">{data.title}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {data.summary.map((metric) => (
              <span key={metric.label} className="rounded-full border border-white/8 bg-black/20 px-3 py-1.5">
                {metric.label}: <span className="text-foreground">{metric.value}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
      <GraphWorkbench graph={data.graph} title="Topology workbench" taxonomy={data.taxonomy} />
    </div>
  );
}

export function ObserveProcessesView({ data }: { data: ObserveProcessesResponse }) {
  return (
    <div className="space-y-4">
      <ProcessConnectionsBoard data={data} />
      <div className="grid gap-4 2xl:grid-cols-[1.15fr_0.85fr]">
        <Panel title={data.charts[0]?.title ?? "Transfer and latency"} description={data.charts[0]?.description ?? "Transfer volume and latency over the active process set."} icon={<GitBranch className="size-4" />}>
          <CompactChart chart={data.charts[0] ?? { key: "empty-process-chart", title: "Transfer", variant: "line", points: [] }} />
        </Panel>
        <GraphWorkbench graph={data.graph} title="Process graph" />
      </div>
    </div>
  );
}

export function ObserveInfraView({ data }: { data: ObserveInfraResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader eyebrow="Observe / Infrastructure" title="Infrastructure" summary={data.summary} />
      <InfraCloneBoard data={data} />
      <div className="grid gap-4 2xl:grid-cols-[1.05fr_0.95fr]">
        <Panel title={data.charts[0]?.title ?? "CPU and memory hotspots"} description={data.charts[0]?.description ?? undefined} icon={<Boxes className="size-4" />}>
          <CompactChart chart={data.charts[0] ?? { key: "empty-infra-chart", title: "Infra hotspots", variant: "bar", points: [] }} />
        </Panel>
        <InfraGroupsPanel groups={data.groups} />
      </div>
    </div>
  );
}

export function ObserveInfraKubernetesView({ data }: { data: ObserveInfraKubernetesResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader eyebrow="Observe / Kubernetes" title={data.title} summary={data.summary} />
      <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
        <div className="grid gap-4 xl:grid-cols-[0.92fr_0.92fr_1.16fr]">
          <CloneWideTile
            title="Cluster summary"
            subtitle={data.summary[0]?.detail ?? "Observed Kubernetes estate"}
            stats={asArray(data.summary).slice(0, 3).map((metric) => ({
              value: metric.value,
              label: metric.label,
            }))}
          />
          <div className="grid gap-3">
            {asArray(data.charts).slice(0, 2).map((chart) => (
              <Panel key={chart.key} title={chart.title} description={chart.description ?? undefined} icon={<Boxes className="size-4" />}>
                <CompactChart chart={chart} height={180} />
              </Panel>
            ))}
          </div>
          <Panel title="Top workloads" description="Cluster pressure and restarts." icon={<Server className="size-4" />}>
            <div className="grid gap-3">
              {asArray(data.workloads).map((workload) => (
                <div key={String(workload.id)} className="rounded-[0.85rem] border border-border/70 bg-background/65 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-foreground">{String(workload.label)}</p>
                    <Badge className={valueClass(String(workload.health))}>{String(workload.health)}</Badge>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                    <span>{String(workload.namespace)}</span>
                    <span>{String(workload.pod_count)} pods</span>
                    <span>{String(workload.restarts)} restarts</span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
      <Panel title="Quota table" description="Namespace quota posture for CPU and memory." icon={<DatabaseZap className="size-4" />}>
        <Table>
          <TableHeader>
            <TableRow className="border-border/60">
              <TableHead>Namespace</TableHead>
              <TableHead>Resource</TableHead>
              <TableHead>Used</TableHead>
              <TableHead>Limit</TableHead>
              <TableHead>Utilization</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {asArray(data.quotas).map((row) => (
              <TableRow key={`${row.namespace}-${row.resource}`} className="border-border/60">
                <TableCell>{row.namespace}</TableCell>
                <TableCell>{row.resource}</TableCell>
                <TableCell>{row.used} {row.unit}</TableCell>
                <TableCell>{row.limit} {row.unit}</TableCell>
                <TableCell>{Math.round(row.utilization * 100)}%</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </div>
  );
}

export function ObserveInfraCloudView({ data }: { data: ObserveInfraCloudResponse }) {
  const providers = Array.from(new Set(asArray(data.accounts).map((account) => account.provider)));
  const [selectedProvider, setSelectedProvider] = useState<string>("all");
  const visibleAccounts =
    selectedProvider === "all"
      ? asArray(data.accounts)
      : asArray(data.accounts).filter((account) => account.provider === selectedProvider);
  const providerCards = providers.map((provider) => {
    const accounts = asArray(data.accounts).filter((account) => account.provider === provider);
    return {
      provider,
      accounts,
      instances: accounts.reduce((sum, account) => sum + account.instances, 0),
      spend: accounts.reduce((sum, account) => sum + account.cost_window_usd, 0),
      errors: accounts.reduce((sum, account) => sum + account.error_count, 0),
    };
  });

  return (
    <div className="space-y-4">
      <CloneRouteHeader eyebrow="Observe / Cloud service providers" title={data.title} summary={data.summary} />
      <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
        <div className="mb-4 flex flex-wrap gap-2">
          <Button variant={selectedProvider === "all" ? "default" : "outline"} onClick={() => setSelectedProvider("all")}>
            All providers
          </Button>
          {providers.map((provider) => (
            <Button
              key={`provider-filter-${provider}`}
              variant={selectedProvider === provider ? "default" : "outline"}
              onClick={() => setSelectedProvider(provider)}
            >
              {provider.toUpperCase()}
            </Button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {providerCards.map((card) => (
            <button
              key={`provider-card-${card.provider}`}
              type="button"
              onClick={() => setSelectedProvider(card.provider)}
              className={cn(
                "rounded-[0.45rem] border border-white/8 bg-black/18 px-3 py-3 text-left transition hover:border-[#88c9ff]/35",
                selectedProvider === card.provider && "border-[#88c9ff]/50 bg-[#12324a]",
              )}
            >
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{card.provider}</p>
              <p className="mt-2 text-lg font-semibold text-foreground">{card.instances}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                instances | {formatMetric(card.spend, "USD")} | {card.errors} issues
              </p>
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-[0.95fr_0.95fr_1.1fr]">
          <CloneWideTile
            title="Provider overview"
            subtitle="Accounts, regions, and service footprint"
            stats={asArray(data.summary).slice(0, 3).map((metric) => ({
              value: metric.value,
              label: metric.label,
            }))}
          />
          <div className="grid gap-3">
            {asArray(data.charts).slice(0, 2).map((chart) => (
              <Panel key={chart.key} title={chart.title} description={chart.description ?? undefined} icon={<Globe2 className="size-4" />}>
                <CompactChart chart={chart} height={180} />
              </Panel>
            ))}
          </div>
          <RegionBoard regions={data.regions} title="Regional cloud posture" />
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_0.82fr]">
      <Panel title="Cloud accounts" description="Account, region, instance count, and spend posture." icon={<Globe2 className="size-4" />}>
        <Table>
          <TableHeader>
            <TableRow className="border-border/60">
              <TableHead>Account</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Region</TableHead>
              <TableHead>Instances</TableHead>
              <TableHead>Spend</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleAccounts.map((account) => (
              <TableRow key={account.id} className="border-border/60">
                <TableCell className="font-medium text-foreground">{account.label}</TableCell>
                <TableCell><Badge variant="outline">{account.provider}</Badge></TableCell>
                <TableCell>{account.region}</TableCell>
                <TableCell>{account.instances}</TableCell>
                <TableCell>{formatMetric(account.cost_window_usd, "USD")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
      <Panel title="Provider fit advisor" description="Service recommendations for workload placement." icon={<Sparkles className="size-4" />}>
        <div className="grid gap-3">
          {providerCards.slice(0, 4).map((card) => (
            <div key={`provider-fit-${card.provider}`} className="rounded-[0.75rem] border border-white/8 bg-black/20 px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-foreground">{card.provider.toUpperCase()}</p>
                <Badge variant="outline">{card.errors ? "watch" : "fit"}</Badge>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {card.instances} instances, {formatMetric(card.spend, "USD")} window spend. Use for {card.errors ? "non-critical batch or reviewed migrations" : "latency-sensitive services and clean rollout targets"}.
              </p>
            </div>
          ))}
        </div>
      </Panel>
      </div>
    </div>
  );
}

export function ObserveLogsView({ data }: { data: ObserveLogsResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader eyebrow="Observe / Logs" title={data.title} summary={data.summary} />
      <DenseLogsBoard data={data} />
      <LogsWorkbench data={data} />
    </div>
  );
}

export function ObserveMapView({ data }: { data: ObserveMapResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader eyebrow="Observe / Global map" title={data.title} summary={data.summary} />
      <GlobalMapWorkbench data={data} />
    </div>
  );
}

function DashboardsLandingClone({ data }: { data: ObserveDashboardsResponse }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedWidgetKeys, setSelectedWidgetKeys] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const selectedWidgets = asArray(data.widget_library).filter((item) => selectedWidgetKeys.includes(item.key));

  function toggleWidget(key: string) {
    setSelectedWidgetKeys((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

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
      return;
    }

    const payload = (await response.json()) as ObserveDashboardDetailResponse;
    for (const widget of selectedWidgets) {
      await csrfFetch(`/api/app/observe/dashboards/${payload.dashboard.id}/pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: widget.title,
          source_app: widget.source_app,
          source_ref: widget.source_ref,
          visualization: widget.visualization,
        }),
      });
    }
    setTitle("");
    setDescription("");
    setSelectedWidgetKeys([]);
    startTransition(() => {
      router.push(`/app/dashboards/${payload.dashboard.id}`);
    });
  }

  return (
    <div className="space-y-4">
      <CloneRouteHeader
        eyebrow="Observe / Dashboards"
        title={data.title}
        summary={data.summary}
        actions={<Link href="/app/notebooks" className={buttonVariants({ variant: "outline" })}>Open notebooks</Link>}
      />
      <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
        <div className="grid gap-4 xl:grid-cols-[0.78fr_1.22fr_0.72fr]">
          <Panel
            title="Create dashboard"
            description="Build a custom board shell and pre-pin widgets from the shared observability library."
            icon={<LayoutGrid className="size-4" />}
          >
            <form className="grid gap-3" onSubmit={handleCreate}>
              <label className="grid gap-1.5 text-[12px] text-[#c8cdd3]">
                <span>Title</span>
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="rounded-[0.35rem] border-white/8 bg-black/20"
                />
              </label>
              <label className="grid gap-1.5 text-[12px] text-[#c8cdd3]">
                <span>Description</span>
                <Textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="min-h-24 rounded-[0.35rem] border-white/8 bg-black/20"
                />
              </label>
              <Button type="submit" disabled={pending || !title.trim()} className="rounded-[0.35rem]">
                <Plus className="size-4" />
                Create dashboard
                <span className="text-xs opacity-75">({selectedWidgets.length} widgets)</span>
              </Button>
              {pending ? <PortalInlinePending label="Creating dashboard." /> : null}
            </form>
          </Panel>

          <Panel
            title="Saved dashboards"
            description="Pinned operator boards, investigation boards, and comparison boards."
            icon={<Layers3 className="size-4" />}
          >
            <div className="grid gap-3 md:grid-cols-2">
              {asArray(data.dashboards).map((dashboard) => (
                <div
                  key={dashboard.id}
                  className="rounded-[0.45rem] border border-white/8 bg-black/20 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#eef1f3]">{dashboard.title}</p>
                      {dashboard.description ? (
                        <p className="mt-1 text-xs leading-5 text-[#c7ccd2]">{dashboard.description}</p>
                      ) : null}
                    </div>
                    {dashboard.is_default ? <Badge variant="secondary">default</Badge> : null}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {asArray(dashboard.tags).slice(0, 3).map((tag) => (
                      <Badge key={`${dashboard.id}-${tag}`} variant="outline">{tag}</Badge>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{dashboard.widget_count} widgets</span>
                    <span>{dashboard.updated_at}</span>
                  </div>
                  <Link
                    href={dashboard.href}
                    className={cn(buttonVariants({ variant: "outline" }), "mt-4 w-full")}
                  >
                    Open dashboard
                  </Link>
                </div>
              ))}
            </div>
          </Panel>

          <Panel
            title="Widget library"
            description="Drag or click widgets to add them to the playground before creating."
            icon={<CopyPlus className="size-4" />}
          >
            <div className="grid gap-2">
              {asArray(data.widget_library).slice(0, 8).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData("text/plain", item.key)}
                  onClick={() => toggleWidget(item.key)}
                  className={cn(
                    "rounded-[0.4rem] border border-white/8 bg-black/20 px-3 py-2.5 text-left transition hover:border-[#88c9ff]/35",
                    selectedWidgetKeys.includes(item.key) && "border-[#88c9ff]/50 bg-[#12324a]",
                  )}
                >
                  <p className="text-sm text-[#eef1f3]">{item.title}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {item.source_app} | {item.visualization}
                  </p>
                </button>
              ))}
            </div>
          </Panel>
        </div>
        <div
          className="mt-4 rounded-[0.45rem] border border-dashed border-[#88c9ff]/35 bg-black/18 p-4"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const key = event.dataTransfer.getData("text/plain");
            if (key) toggleWidget(key);
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#eef1f3]">Custom dashboard playground</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Selected widgets are saved into the new dashboard when you create it.
              </p>
            </div>
            <Badge variant="secondary">{selectedWidgets.length} selected</Badge>
          </div>
          <div className="mt-4 grid min-h-28 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {selectedWidgets.length ? (
              selectedWidgets.map((widget) => (
                <button
                  key={`playground-${widget.key}`}
                  type="button"
                  onClick={() => toggleWidget(widget.key)}
                  className="rounded-[0.45rem] border border-white/8 bg-[#0f1f2d] px-3 py-3 text-left transition hover:border-rose-300/40"
                >
                  <p className="text-sm font-medium text-[#eef1f3]">{widget.title}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{widget.visualization} from {widget.source_app}</p>
                </button>
              ))
            ) : (
              <div className="rounded-[0.45rem] border border-white/8 bg-black/20 px-4 py-6 text-sm text-muted-foreground md:col-span-2 xl:col-span-4">
                Drop widgets here or click items in the library.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function NotebookSectionClone({ section }: { section: Record<string, unknown> }) {
  const title = typeof section.title === "string" ? section.title : "Notebook section";
  const type = typeof section.type === "string" ? section.type : "text";
  const body = typeof section.body === "string" ? section.body : null;
  const items = Array.isArray(section.items) ? section.items : [];
  const query = section.query;

  return (
    <Panel title={title} description={type} icon={<BookOpenText className="size-4" />}>
      {body ? <p className="text-sm leading-7 text-[#c7ccd2]">{body}</p> : null}
      {items.length ? (
        <div className="grid gap-2">
          {items.map((item, index) => (
            <div key={`${title}-${index}`} className="rounded-[0.4rem] border border-white/8 bg-black/20 px-3 py-2.5 text-sm text-[#d9dde2]">
              {String(item)}
            </div>
          ))}
        </div>
      ) : null}
      {query ? (
        <pre className="overflow-x-auto rounded-[0.4rem] border border-white/8 bg-black/20 p-3 text-xs text-[#d9dde2]">
          {JSON.stringify(query, null, 2)}
        </pre>
      ) : null}
    </Panel>
  );
}

export function ObserveDashboardsView({ data }: { data: ObserveDashboardsResponse }) {
  return <DashboardsLandingClone data={data} />;
}

export function ObserveDashboardDetailView({ data }: { data: ObserveDashboardDetailResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader
        eyebrow="Observe / Dashboards"
        title={data.dashboard.title}
        summary={[
          { label: "Widgets", value: String(data.widgets.length), detail: "Current canvas inventory" },
          { label: "Library", value: String(data.widget_library.length), detail: "Pin targets available" },
          { label: "Variables", value: String(Object.keys(data.variables).length), detail: "Saved variable keys" },
          { label: "Filters", value: String(Object.keys(data.saved_filters).length), detail: "Persisted filters" },
        ]}
      />
      <div className="[&>div>div:first-child]:hidden">
        <LegacyObserveDashboardDetailView data={data} />
      </div>
    </div>
  );
}

export function ObserveNotebooksView({ data }: { data: ObserveNotebooksResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader eyebrow="Observe / Notebooks" title={data.title} summary={data.summary} />
      <div className="rounded-[0.45rem] border border-white/6 bg-[#2b2b2b] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {asArray(data.notebooks).map((notebook) => (
            <div key={notebook.id} className="rounded-[0.45rem] border border-white/8 bg-black/20 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#eef1f3]">{notebook.title}</p>
                  {notebook.summary ? (
                    <p className="mt-1 text-xs leading-5 text-[#c7ccd2]">{notebook.summary}</p>
                  ) : null}
                </div>
                <Badge variant="outline">read only</Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {asArray(notebook.tags).map((tag) => (
                  <Badge key={`${notebook.id}-${tag}`} variant="outline">{tag}</Badge>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{notebook.updated_at}</span>
                <Link href={notebook.href} className="text-[#cfe0f5] hover:text-white">
                  Open
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ObserveNotebookDetailView({ data }: { data: ObserveNotebookDetailResponse }) {
  return (
    <div className="space-y-4">
      <CloneRouteHeader
        eyebrow="Observe / Notebook detail"
        title={data.notebook.title}
        summary={[
          { label: "Sections", value: String(asArray(data.notebook.sections).length), detail: "Rendered blocks" },
          { label: "Tags", value: String(asArray(data.notebook.tags).length), detail: "Notebook classification" },
          { label: "Updated", value: data.notebook.updated_at, detail: "Latest snapshot" },
          { label: "Mode", value: "Read only", detail: "Editing deferred" },
        ]}
        actions={<Link href="/app/notebooks" className={buttonVariants({ variant: "outline" })}>Back to notebooks</Link>}
      />
      {data.notebook.summary ? (
        <Panel title="Summary" description="Notebook briefing" icon={<BookOpenText className="size-4" />}>
          <p className="text-sm leading-7 text-[#c7ccd2]">{data.notebook.summary}</p>
        </Panel>
      ) : null}
      <div className="grid gap-4">
        {asArray(data.notebook.sections).map((section, index) => (
          <NotebookSectionClone key={`${data.notebook.id}-${index}`} section={section} />
        ))}
      </div>
    </div>
  );
}
