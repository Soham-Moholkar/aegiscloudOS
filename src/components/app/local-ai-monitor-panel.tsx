"use client";

import { useEffect, useState } from "react";
import { Bot, Clock3, Code2, FileText, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface LocalAiMonitorStatus {
  available: boolean;
  running: boolean;
  name: string;
  pid: number | null;
  model: string;
  intervalSeconds: number | null;
  lastReviewAt: string | null;
  aiAvailable: boolean | null;
  safetyMode: string;
  appliesChanges: boolean;
  changedFiles: Array<{ path: string; type: string }>;
  changedFileCount: number;
  approvalRequiredFor: string[];
  review: string | null;
  reportPath: string;
}

export function LocalAiMonitorPanel() {
  const [status, setStatus] = useState<LocalAiMonitorStatus | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadStatus() {
      try {
        const response = await fetch("/api/app/local-ai-monitor", { cache: "no-store" });
        if (!response.ok) return;
        const payload = (await response.json()) as LocalAiMonitorStatus;
        if (!cancelled) setStatus(payload);
      } catch {
        // The dashboard can render without the host-side monitor.
      }
    }

    void loadStatus();
    const timer = window.setInterval(() => void loadStatus(), 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <Card className="border border-white/8 bg-[#2b2b2b] text-foreground shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Bot className="size-5 text-[#88c9ff]" />
              Local agentic AI runtime
            </CardTitle>
            <CardDescription className="mt-2 text-sm text-muted-foreground">
              Thinking model for planning plus coding model for schema, SDK, and dashboard review.
            </CardDescription>
          </div>
          <Badge className={status?.running ? "bg-emerald-500/18 text-emerald-200" : "bg-amber-500/18 text-amber-200"}>
            {status?.running ? "running" : "watching"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-3">
        <div className="rounded-[0.45rem] border border-white/8 bg-[#111]/70 p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Code2 className="size-4 text-[#88c9ff]" />
            Coding model
          </p>
          <p className="mt-2 text-2xl text-foreground">{status?.model ?? "qwen2.5-coder:7b"}</p>
          <p className="mt-2 text-xs text-muted-foreground">Reviews schema, SDK, and client-code drift.</p>
        </div>
        <div className="rounded-[0.45rem] border border-white/8 bg-[#111]/70 p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Bot className="size-4 text-[#88c9ff]" />
            Thinking model
          </p>
          <p className="mt-2 text-2xl text-foreground">planner-local</p>
          <p className="mt-2 text-xs text-muted-foreground">Plans risk, rollout, provider choice, and verification steps.</p>
        </div>
        <div className="rounded-[0.45rem] border border-white/8 bg-[#111]/70 p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <ShieldCheck className="size-4 text-[#88c9ff]" />
            Approval mode
          </p>
          <p className="mt-2 text-2xl text-foreground">{status?.safetyMode ?? "review-only"}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {status?.appliesChanges ? "Can apply approved changes." : "Suggestions stay human-gated."}
          </p>
        </div>
        <div className="rounded-[0.45rem] border border-white/8 bg-[#111]/70 p-4 md:col-span-3">
          <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
            <div className="space-y-3">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Clock3 className="size-4 text-[#88c9ff]" />
                Last product review
              </p>
              <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                <span>Reviewed: {status?.lastReviewAt ? new Date(status.lastReviewAt).toLocaleString() : "pending"}</span>
                <span>Changed files: {status?.changedFileCount ?? 0}</span>
                <span>AI available: {status?.aiAvailable === null ? "unknown" : status?.aiAvailable ? "yes" : "no"}</span>
              </div>
              <p className="rounded-[0.45rem] border border-white/8 bg-black/35 p-3 text-xs leading-6 text-muted-foreground">
                {status?.review ?? "No local AI review has been written yet. Start the schema monitor to review code, schema, SDK, dashboard, and ML drift continuously."}
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-[0.45rem] border border-white/8 bg-black/35 p-3">
                <p className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <FileText className="size-4 text-[#88c9ff]" />
                  Files under review
                </p>
                <div className="mt-3 grid gap-2">
                  {(status?.changedFiles ?? []).slice(0, 5).map((file) => (
                    <div key={`${file.type}-${file.path}`} className="min-w-0 rounded border border-white/8 bg-white/[0.03] px-2 py-1.5">
                      <p className="truncate text-xs text-foreground">{file.path}</p>
                      <p className="text-[11px] text-muted-foreground">{file.type}</p>
                    </div>
                  ))}
                  {status?.changedFiles?.length ? null : (
                    <p className="text-xs text-muted-foreground">No changed files reported.</p>
                  )}
                </div>
              </div>
              <div className="rounded-[0.45rem] border border-white/8 bg-black/35 p-3">
                <p className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <ShieldCheck className="size-4 text-[#88c9ff]" />
                  Human approval gates
                </p>
                <div className="mt-3 grid gap-2">
                  {(status?.approvalRequiredFor ?? []).slice(0, 5).map((item) => (
                    <span key={item} className="rounded border border-white/8 bg-white/[0.03] px-2 py-1.5 text-xs text-muted-foreground">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
