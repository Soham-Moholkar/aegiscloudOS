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

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getResponsiveChartSizing } from "@/components/ui/chart";

const performanceData = [
  { week: "W1", latency: 214, deploys: 7 },
  { week: "W2", latency: 198, deploys: 9 },
  { week: "W3", latency: 205, deploys: 11 },
  { week: "W4", latency: 184, deploys: 12 },
  { week: "W5", latency: 177, deploys: 14 },
  { week: "W6", latency: 169, deploys: 15 },
];

const savingsData = [
  { month: "Jan", retained: 6.2, attributed: 12.8 },
  { month: "Feb", retained: 7.1, attributed: 14.3 },
  { month: "Mar", retained: 8.4, attributed: 16.7 },
  { month: "Apr", retained: 9.1, attributed: 17.9 },
];

const summaryStats = [
  { label: "p95 latency", value: "169 ms", detail: "after controlled rollout gating" },
  { label: "cloud spend delta", value: "-14.2%", detail: "versus prior baseline window" },
  { label: "model drift alerts", value: "2", detail: "escalated before user-facing impact" },
  { label: "approval queue", value: "3", detail: "high-impact actions waiting on operator signoff" },
];

export function DashboardPreview() {
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
      <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
        <CardHeader className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {summaryStats.map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{stat.label}</p>
                <p className="mt-3 text-2xl font-medium text-foreground">{stat.value}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{stat.detail}</p>
              </div>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-[1.5rem] border border-border/60 bg-surface-muted/65 p-4">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-primary">Deployment health</p>
                <h3 className="mt-2 text-xl font-medium text-foreground">Latency moved down while release frequency rose</h3>
              </div>
              <div className="rounded-full border border-border/60 bg-surface px-3 py-1 text-xs text-muted-foreground">
                Shared runtime graph
              </div>
            </div>
            <div className="h-72 w-full">
              {mounted ? (
                <ResponsiveContainer {...getResponsiveChartSizing(288, { fillParent: true })}>
                  <AreaChart data={performanceData}>
                    <defs>
                      <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8faac4" stopOpacity={0.6} />
                        <stop offset="95%" stopColor="#8faac4" stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(143,170,196,0.12)" vertical={false} />
                    <XAxis dataKey="week" axisLine={false} tickLine={false} tick={{ fill: "#9caab8", fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9caab8", fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="latency"
                      stroke="#8faac4"
                      fill="url(#latencyGradient)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full grid-cols-6 items-end gap-3">
                  {performanceData.map((point) => (
                    <div key={point.week} className="space-y-3">
                      <div className="w-full rounded-full bg-surface" style={{ height: `${point.latency - 120}px` }} />
                      <div className="text-center text-xs text-muted-foreground">{point.week}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
        <CardHeader className="space-y-3">
          <p className="text-xs uppercase tracking-[0.24em] text-primary">Savings attribution</p>
          <CardTitle className="text-2xl text-foreground">Commercial visibility stays attached to actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-[1.5rem] border border-border/60 bg-surface-muted/65 p-4">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Monthly view</p>
                <h3 className="mt-1 text-xl font-medium text-foreground">Attributed vs retained savings</h3>
              </div>
              <div className="rounded-full border border-border/60 bg-surface px-3 py-1 text-xs text-muted-foreground">
                USD thousands
              </div>
            </div>
            <div className="h-64 w-full">
              {mounted ? (
                <ResponsiveContainer {...getResponsiveChartSizing(256, { fillParent: true })}>
                  <BarChart data={savingsData} barGap={10}>
                    <CartesianGrid stroke="rgba(143,170,196,0.12)" vertical={false} />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#9caab8", fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9caab8", fontSize: 12 }} />
                    <Bar dataKey="attributed" fill="#8faac4" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="retained" fill="#77c1b3" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full grid-cols-4 items-end gap-4">
                  {savingsData.map((point) => (
                    <div key={point.month} className="grid h-full grid-cols-2 items-end gap-2">
                      <div className="rounded-t-xl bg-primary/70" style={{ height: `${point.attributed * 10}px` }} />
                      <div className="rounded-t-xl bg-accent/80" style={{ height: `${point.retained * 10}px` }} />
                      <div className="col-span-2 pt-3 text-center text-xs text-muted-foreground">{point.month}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Incident center</p>
              <p className="mt-3 text-lg font-medium text-foreground">Approval-aware actions keep high-risk changes reviewable.</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Audit trail</p>
              <p className="mt-3 text-lg font-medium text-foreground">Every adjustment stays attributable to a signal, actor, and outcome.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
