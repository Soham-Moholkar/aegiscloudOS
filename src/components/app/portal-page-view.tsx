"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";

import type { PortalPageDocument, PortalSection } from "@/lib/portal-types";
import { CopyButton } from "@/components/app/copy-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getResponsiveChartSizing } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border/70 bg-background/50 px-4 py-8 text-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}

function ChartSection({ section }: { section: PortalSection }) {
  if (!section.series.length) {
    return <EmptyState message="No chart data has arrived yet for this view." />;
  }

  return (
    <div className="h-72 rounded-3xl border border-border/60 bg-background/50 p-3">
      <ResponsiveContainer {...getResponsiveChartSizing(288, { fillParent: true })}>
        <AreaChart data={section.series}>
          <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "rgba(203, 213, 225, 0.72)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "rgba(203, 213, 225, 0.72)", fontSize: 12 }} axisLine={false} tickLine={false} width={46} />
          <Tooltip
            contentStyle={{
              borderRadius: 16,
              border: "1px solid rgba(148, 163, 184, 0.2)",
              background: "rgba(2, 6, 23, 0.94)",
            }}
          />
          <Area type="monotone" dataKey="compare_value" stroke="#58c3f0" fill="#58c3f0" fillOpacity={0.12} strokeWidth={1.5} />
          <Area type="monotone" dataKey="value" stroke="#7dd3fc" fill="#7dd3fc" fillOpacity={0.28} strokeWidth={2.5} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function renderTableCell(section: PortalSection, rowIndex: number, columnIndex: number) {
  const item = section.items[rowIndex];
  if (columnIndex === 0) {
    return item.title;
  }
  if (section.columns.length === 3) {
    return columnIndex === 1 ? item.detail ?? item.subtitle ?? "-" : item.status ?? "-";
  }
  if (columnIndex === 1) {
    return item.subtitle ?? "-";
  }
  if (columnIndex === 2) {
    return item.detail ?? "-";
  }
  return item.status ?? "-";
}

function SectionRenderer({ section }: { section: PortalSection }) {
  if (section.view === "table") {
    if (!section.items.length) {
      return <EmptyState message="No rows available for this table yet." />;
    }

    return (
      <Table>
        <TableHeader>
          <TableRow className="border-border/60">
            {section.columns.map((column) => (
              <TableHead key={column}>{column}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {section.items.map((item, rowIndex) => (
            <TableRow key={item.id} className="border-border/60">
              {section.columns.map((column, columnIndex) => (
                <TableCell key={`${item.id}-${column}`} className={columnIndex === 0 ? "font-medium text-foreground" : "text-muted-foreground"}>
                  {renderTableCell(section, rowIndex, columnIndex)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  if (section.view === "chart") {
    return <ChartSection section={section} />;
  }

  if (section.view === "runtime_graph") {
    const edges =
      (section.metadata.edges as Array<{ id: string; source: string; target: string; relationship: string }> | undefined) ??
      [];

    return (
      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="grid gap-3 md:grid-cols-2">
          {section.items.map((item) => (
            <div key={item.id} className="rounded-2xl border border-border/70 bg-background/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-foreground">{item.title}</p>
                <Badge variant="outline">{item.status ?? "unknown"}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{item.detail}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {item.tags.map((tag) => (
                  <Badge key={tag} variant="secondary">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
          <p className="text-sm font-medium text-foreground">Edges</p>
          <div className="mt-4 grid gap-3">
            {edges.map((edge) => (
              <div key={edge.id} className="rounded-xl border border-border/60 bg-surface px-3 py-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">{edge.relationship}</p>
                <p className="mt-1">Source: {edge.source}</p>
                <p>Target: {edge.target}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section.view === "messages") {
    return (
      <div className="grid gap-3">
        {section.items.map((item) => (
          <div key={item.id} className="rounded-2xl border border-border/70 bg-background/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-foreground">{item.title}</p>
              <Badge variant="outline">{item.subtitle ?? "message"}</Badge>
            </div>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">{item.detail}</p>
            <p className="mt-2 text-xs text-muted-foreground">{item.status}</p>
          </div>
        ))}
      </div>
    );
  }

  if (section.view === "packages") {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {section.items.map((item) => (
          <div key={item.id} className="rounded-2xl border border-border/70 bg-background/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-foreground">{item.title}</p>
              <Badge variant="outline">{item.status ?? "package"}</Badge>
            </div>
            <p className="mt-3 rounded-xl border border-border/60 bg-surface px-3 py-3 font-mono text-xs text-muted-foreground">
              {item.detail}
            </p>
            <div className="mt-4 flex justify-end">
              <CopyButton value={item.detail ?? ""} label="Copy command" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (section.view === "breakdown") {
    return (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {section.items.map((item) => (
          <div key={item.id} className="rounded-2xl border border-border/70 bg-background/60 p-4">
            <p className="text-sm font-medium text-foreground">{item.title}</p>
            {item.detail ? <p className="mt-2 text-xs leading-6 text-muted-foreground">{item.detail}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(item.metrics).map(([key, value]) => (
                <Badge key={key} variant="secondary">
                  {key}: {String(value)}
                </Badge>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!section.items.length) {
    return <EmptyState message="No items are available for this section yet." />;
  }

  return (
    <div className="grid gap-3">
      {section.items.map((item) => (
        <div key={item.id} className="rounded-2xl border border-border/70 bg-background/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">{item.title}</p>
              {item.subtitle ? <p className="mt-1 text-xs text-muted-foreground">{item.subtitle}</p> : null}
            </div>
            {item.status ? <Badge variant="outline">{item.status}</Badge> : null}
          </div>
          {item.detail ? <p className="mt-3 text-sm leading-7 text-muted-foreground">{item.detail}</p> : null}
          {item.tags.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {item.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  {tag}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function PortalPageView({
  page,
  exportHref,
}: {
  page: PortalPageDocument;
  exportHref?: string;
}) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">Client application</p>
          <h1 className="mt-3 text-4xl font-semibold text-foreground">{page.title}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
            Session-backed product dashboard powered by the AegisCloud control plane and live telemetry ingest APIs.
          </p>
        </div>
        {exportHref ? (
          <a href={exportHref} className={cn(buttonVariants({ variant: "outline" }), "inline-flex")}>
            <Download className="size-4" />
            Export
          </a>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {page.summary.map((metric) => (
          <Card key={metric.label} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
            <CardHeader className="space-y-2">
              <CardDescription className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                {metric.label}
              </CardDescription>
              <CardTitle className="text-3xl text-foreground">{metric.value}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {metric.detail ? <p className="text-sm text-muted-foreground">{metric.detail}</p> : null}
              {metric.delta ? <Badge variant="secondary">{metric.delta}</Badge> : null}
            </CardContent>
          </Card>
        ))}
      </div>

      {page.alerts.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {page.alerts.map((alert) => (
            <div key={alert.id} className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
              <p className="text-sm font-medium text-foreground">{alert.title}</p>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">{alert.detail}</p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid gap-6">
        {page.sections.map((section) => (
          <Card key={section.key} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
            <CardHeader className="space-y-3">
              <CardTitle className="text-2xl text-foreground">{section.title}</CardTitle>
              {section.description ? (
                <CardDescription className="text-sm leading-7 text-muted-foreground">
                  {section.description}
                </CardDescription>
              ) : null}
            </CardHeader>
            <CardContent>
              <SectionRenderer section={section} />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
