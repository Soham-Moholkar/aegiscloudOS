"use client";

import { useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";

import { auditRows, savingsSeries, trafficSeries } from "@/content/observability";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getResponsiveChartSizing } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function ObservabilityConsole() {
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
      <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
        <CardHeader className="space-y-3">
          <p className="text-xs uppercase tracking-[0.24em] text-primary">Performance and traffic</p>
          <CardTitle className="text-2xl text-foreground">Service demand, latency, and release context in one view</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Requests</p>
              <p className="mt-3 text-2xl font-medium text-foreground">10.4M</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">p95 latency</p>
              <p className="mt-3 text-2xl font-medium text-foreground">182 ms</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Release state</p>
              <p className="mt-3 text-2xl font-medium text-foreground">Staged</p>
            </div>
          </div>
          <div className="h-72 w-full rounded-[1.5rem] border border-border/60 bg-surface-muted/65 p-4">
            {mounted ? (
              <ResponsiveContainer {...getResponsiveChartSizing(288, { fillParent: true })}>
                <AreaChart data={trafficSeries}>
                  <defs>
                    <linearGradient id="requestsGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8faac4" stopOpacity={0.55} />
                      <stop offset="95%" stopColor="#8faac4" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(143,170,196,0.12)" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#9caab8", fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9caab8", fontSize: 12 }} />
                  <Area type="monotone" dataKey="requests" stroke="#8faac4" fill="url(#requestsGradient)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full grid-cols-6 items-end gap-3">
                {trafficSeries.map((point) => (
                  <div key={point.day} className="space-y-3">
                    <div className="w-full rounded-full bg-surface" style={{ height: `${point.requests * 22}px` }} />
                    <div className="text-center text-xs text-muted-foreground">{point.day}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
        <CardHeader className="space-y-3">
          <p className="text-xs uppercase tracking-[0.24em] text-primary">Savings by area</p>
          <CardTitle className="text-2xl text-foreground">Optimization remains visible by workload class</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="h-72 w-full rounded-[1.5rem] border border-border/60 bg-surface-muted/65 p-4">
            {mounted ? (
              <ResponsiveContainer {...getResponsiveChartSizing(288, { fillParent: true })}>
                <BarChart data={savingsSeries}>
                  <CartesianGrid stroke="rgba(143,170,196,0.12)" vertical={false} />
                  <XAxis dataKey="area" axisLine={false} tickLine={false} tick={{ fill: "#9caab8", fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9caab8", fontSize: 12 }} />
                  <Bar dataKey="value" fill="#77c1b3" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full grid-cols-4 items-end gap-4">
                {savingsSeries.map((point) => (
                  <div key={point.area} className="space-y-3">
                    <div className="w-full rounded-t-xl bg-accent/80" style={{ height: `${point.value * 26}px` }} />
                    <div className="text-center text-xs text-muted-foreground">{point.area}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-[1.5rem] border border-border/60 bg-surface-muted/65 p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Recent audit events</p>
            <Table className="mt-4 min-w-full">
              <TableHeader>
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="text-muted-foreground">Time</TableHead>
                  <TableHead className="text-muted-foreground">Action</TableHead>
                  <TableHead className="text-muted-foreground">Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditRows.map((row) => (
                  <TableRow key={row.time} className="border-border/60">
                    <TableCell className="font-medium text-foreground">{row.time}</TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">{row.action}</TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">{row.result}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
