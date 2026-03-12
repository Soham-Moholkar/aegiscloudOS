"use client";

import dynamic from "next/dynamic";

import { Card, CardHeader } from "@/components/ui/card";

const DashboardPreview = dynamic(
  () => import("@/components/sections/dashboard-preview").then((module) => module.DashboardPreview),
  {
    ssr: false,
    loading: () => <DashboardPreviewFallback />,
  },
);

export function LazyDashboardPreview() {
  return <DashboardPreview />;
}

function DashboardPreviewFallback() {
  return (
    <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
      {Array.from({ length: 2 }).map((_, index) => (
        <Card key={index} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
          <CardHeader className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((__, statIndex) => (
                <div key={statIndex} className="rounded-2xl border border-border/60 bg-surface-muted/80 p-4">
                  <div className="h-3 w-24 rounded-full bg-surface" />
                  <div className="mt-4 h-8 w-20 rounded-full bg-surface" />
                  <div className="mt-3 h-3 w-full rounded-full bg-surface" />
                </div>
              ))}
            </div>
            <div className="h-72 rounded-[1.5rem] border border-border/60 bg-surface-muted/65" />
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
