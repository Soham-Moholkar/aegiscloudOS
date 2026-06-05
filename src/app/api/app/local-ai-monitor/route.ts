import { readFile } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { getAppSessionToken } from "@/lib/app-session";

export const runtime = "nodejs";

interface LocalAiMonitorManifest {
  name?: string;
  pid?: number;
  model?: string;
  intervalSeconds?: number;
  startedAt?: string;
  report?: string;
  reportJson?: string;
  log?: string;
  errorLog?: string;
  safetyMode?: string;
}

interface LocalAiMonitorReport {
  generatedAt?: string;
  changes?: Array<{ path: string; type: string }>;
  ai?: {
    ok?: boolean;
    model?: string;
    response?: string;
  };
  safety?: {
    mode?: string;
    appliesChanges?: boolean;
    requiresHumanApprovalFor?: string[];
  };
}

function repoPath(...segments: string[]) {
  return path.join(process.cwd(), ...segments);
}

function isProcessRunning(pid: number | undefined) {
  if (!pid) {
    return false;
  }

  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function readJsonFile<T>(filePath: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

export async function GET() {
  const sessionToken = await getAppSessionToken();
  if (!sessionToken) {
    return NextResponse.json({ detail: "Missing portal session." }, { status: 401 });
  }

  const manifest = await readJsonFile<LocalAiMonitorManifest>(
    repoPath(".runtime", "schema-ai-monitor.json"),
  );
  const report = await readJsonFile<LocalAiMonitorReport>(
    repoPath(".runtime", "schema-ai-monitor", "latest-report.json"),
  );

  const running = isProcessRunning(manifest?.pid);
  const changedFiles = report?.changes ?? [];

  return NextResponse.json({
    available: Boolean(manifest),
    running,
    name: manifest?.name ?? "AegisX Schema AI Monitor",
    pid: manifest?.pid ?? null,
    model: manifest?.model ?? report?.ai?.model ?? "qwen2.5-coder:7b",
    intervalSeconds: manifest?.intervalSeconds ?? null,
    startedAt: manifest?.startedAt ?? null,
    lastReviewAt: report?.generatedAt ?? null,
    aiAvailable: report?.ai?.ok ?? null,
    safetyMode: manifest?.safetyMode ?? report?.safety?.mode ?? "review-only",
    appliesChanges: report?.safety?.appliesChanges ?? false,
    changedFiles: changedFiles.slice(0, 8),
    changedFileCount: changedFiles.length,
    approvalRequiredFor: report?.safety?.requiresHumanApprovalFor ?? [
      "database migrations",
      "schema compatibility changes",
      "SDK contract edits",
      "dashboard client rewrites",
      "model training/deployment changes",
    ],
    review: report?.ai?.response?.slice(0, 1200) ?? null,
    reportPath: manifest?.report ?? ".runtime/schema-ai-monitor/latest-report.md",
  });
}
