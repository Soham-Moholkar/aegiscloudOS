import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const runtimeDir = path.join(repoRoot, ".runtime", "schema-ai-monitor");
const snapshotPath = path.join(runtimeDir, "snapshot.json");
const reportJsonPath = path.join(runtimeDir, "latest-report.json");
const reportMdPath = path.join(runtimeDir, "latest-report.md");

const pollSeconds = Number(process.env.AEGISX_SCHEMA_MONITOR_INTERVAL_SECONDS || 20);
const model = process.env.AEGISX_SCHEMA_MONITOR_MODEL || "qwen2.5-coder:7b";
const useOllama = process.env.AEGISX_SCHEMA_MONITOR_USE_OLLAMA !== "0";

const watchTargets = [
  "apps/api/app/api/schemas.py",
  "apps/api/app/api/observe_schemas.py",
  "apps/api/app/api/routers",
  "apps/api/alembic/versions",
  "services",
  "packages/contracts/src",
  "packages/shared-types/src",
  "packages/sdk-ai-core/src",
  "packages/sdk-billing-metering/src",
  "packages/sdk-node/src",
  "packages/sdk-python/src",
  "packages/sdk-recsys/src",
  "packages/sdk-web/src",
  "src/lib/backend-api.ts",
  "src/lib",
  "src/components/app",
];

const allowedExtensions = new Set([
  ".js",
  ".mjs",
  ".ts",
  ".tsx",
  ".py",
  ".json",
  ".sql",
]);

const ignoredParts = new Set([
  ".git",
  ".next",
  ".runtime",
  "__pycache__",
  "dist",
  "node_modules",
  ".venv",
]);

function ensureRuntimeDir() {
  fs.mkdirSync(runtimeDir, { recursive: true });
}

function toRepoPath(filePath) {
  return path.relative(repoRoot, filePath).replaceAll(path.sep, "/");
}

function shouldIgnore(filePath) {
  return toRepoPath(filePath)
    .split("/")
    .some((part) => ignoredParts.has(part));
}

function collectFiles(targetPath, files = []) {
  if (!fs.existsSync(targetPath) || shouldIgnore(targetPath)) {
    return files;
  }

  const stat = fs.statSync(targetPath);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(targetPath)) {
      collectFiles(path.join(targetPath, entry), files);
    }
    return files;
  }

  if (stat.isFile() && allowedExtensions.has(path.extname(targetPath))) {
    files.push(targetPath);
  }
  return files;
}

function hashFile(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function createSnapshot() {
  const entries = {};
  const files = new Set();
  for (const target of watchTargets) {
    const absoluteTarget = path.join(repoRoot, target);
    for (const filePath of collectFiles(absoluteTarget)) {
      files.add(filePath);
    }
  }

  for (const filePath of [...files].sort()) {
    const stat = fs.statSync(filePath);
    entries[toRepoPath(filePath)] = {
      hash: hashFile(filePath),
      size: stat.size,
      mtimeMs: stat.mtimeMs,
    };
  }
  return entries;
}

function readPreviousSnapshot() {
  if (!fs.existsSync(snapshotPath)) {
    return {};
  }
  return JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
}

function diffSnapshots(before, after) {
  const changed = [];
  const allPaths = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const repoPath of [...allPaths].sort()) {
    if (!before[repoPath]) {
      changed.push({ path: repoPath, type: "added", after: after[repoPath] });
    } else if (!after[repoPath]) {
      changed.push({ path: repoPath, type: "deleted", before: before[repoPath] });
    } else if (before[repoPath].hash !== after[repoPath].hash) {
      changed.push({ path: repoPath, type: "modified", before: before[repoPath], after: after[repoPath] });
    }
  }
  return changed;
}

function classifyPath(repoPath) {
  if (repoPath.includes("/alembic/versions/")) return "database migration";
  if (repoPath.endsWith("models.py")) return "database model";
  if (repoPath.includes("/api/") || repoPath.includes("backend-api.ts")) return "API contract";
  if (repoPath.includes("/sdk-") || repoPath.includes("/contracts/") || repoPath.includes("/shared-types/")) return "SDK/client contract";
  if (repoPath.includes("/components/app/")) return "dashboard UI";
  return "application code";
}

function summarizeFile(repoPath) {
  const absolutePath = path.join(repoRoot, repoPath);
  if (!fs.existsSync(absolutePath)) {
    return { path: repoPath, exists: false };
  }

  const content = fs.readFileSync(absolutePath, "utf8");
  const lines = content.split(/\r?\n/);
  const exported = [];
  const routeMatches = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const symbolMatch = trimmed.match(/^(export\s+)?(class|function|interface|type|const)\s+([A-Za-z0-9_]+)/);
    if (symbolMatch) exported.push(symbolMatch[3]);
    const routeMatch = trimmed.match(/@(router|app)\.(get|post|put|patch|delete)\(["']([^"']+)/);
    if (routeMatch) routeMatches.push(`${routeMatch[2].toUpperCase()} ${routeMatch[3]}`);
  }

  return {
    path: repoPath,
    exists: true,
    category: classifyPath(repoPath),
    lines: lines.length,
    size: Buffer.byteLength(content),
    symbols: [...new Set(exported)].slice(0, 20),
    routes: [...new Set(routeMatches)].slice(0, 20),
  };
}

function buildPrompt(changes, summaries) {
  return [
    "You are the local AegisX code and schema review assistant.",
    "Review these changes and identify required follow-up work across database schemas, API schemas, SDK modules, dashboard client code, tests, and migration safety.",
    "Do not claim to have applied changes. Recommend human-reviewable actions only.",
    "",
    `Repository: ${repoRoot}`,
    `Changed files: ${changes.length}`,
    "",
    JSON.stringify({ changes, summaries }, null, 2),
    "",
    "Return concise sections: Risk level, What changed, Required updates, Tests to run, Human approval needed.",
  ].join("\n");
}

function ollamaGenerate(prompt) {
  return new Promise((resolve) => {
    const body = JSON.stringify({
      model,
      prompt,
      stream: false,
      options: { temperature: 0.1 },
    });

    const request = http.request(
      {
        host: "127.0.0.1",
        port: 11434,
        path: "/api/generate",
        method: "POST",
        timeout: 120000,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (response) => {
        let data = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          data += chunk;
        });
        response.on("end", () => {
          try {
            const parsed = JSON.parse(data);
            resolve({ ok: response.statusCode === 200, model, response: parsed.response || data });
          } catch {
            resolve({ ok: false, model, response: data || `Ollama returned HTTP ${response.statusCode}` });
          }
        });
      },
    );

    request.on("timeout", () => {
      request.destroy();
      resolve({ ok: false, model, response: "Ollama timed out while reviewing changes." });
    });
    request.on("error", (error) => {
      resolve({ ok: false, model, response: error.message });
    });
    request.write(body);
    request.end();
  });
}

function buildFallbackReview(changes, summaries) {
  const categories = [...new Set(summaries.map((summary) => summary.category).filter(Boolean))];
  return [
    "Risk level: Review required before applying code or database changes.",
    `What changed: ${changes.length} watched file(s) changed across ${categories.join(", ") || "tracked project areas"}.`,
    "Required updates: Check matching API schemas, SDK exports, dashboard clients, migrations, and tests for compatibility.",
    "Tests to run: pnpm sdk:test, pnpm typecheck, and the backend tests that cover the changed API/database area.",
    "Human approval needed: Required for generated migrations, destructive schema edits, SDK contract changes, and any automatic patch.",
  ].join("\n");
}

function writeReports(report) {
  fs.writeFileSync(reportJsonPath, `${JSON.stringify(report, null, 2)}\n`);
  const lines = [
    "# AegisX Schema AI Monitor",
    "",
    `- Time: ${report.generatedAt}`,
    `- Host: ${report.host}`,
    `- Model: ${report.ai.model}`,
    `- AI available: ${report.ai.ok ? "yes" : "no"}`,
    `- Changed files: ${report.changes.length}`,
    "",
    "## Changes",
    "",
    ...report.changes.map((change) => `- ${change.type}: ${change.path} (${classifyPath(change.path)})`),
    "",
    "## AI Review",
    "",
    report.ai.response,
    "",
  ];
  fs.writeFileSync(reportMdPath, lines.join("\n"));
}

async function scanOnce({ baselineOnly = false, skipEmpty = false } = {}) {
  ensureRuntimeDir();
  const before = readPreviousSnapshot();
  const after = createSnapshot();
  const changes = diffSnapshots(before, after);
  fs.writeFileSync(snapshotPath, `${JSON.stringify(after, null, 2)}\n`);

  if (baselineOnly || (skipEmpty && changes.length === 0)) {
    return null;
  }

  const summaries = changes.map((change) => summarizeFile(change.path));
  let ai = { ok: false, model, response: buildFallbackReview(changes, summaries) };

  if (useOllama && changes.length > 0) {
    ai = await ollamaGenerate(buildPrompt(changes, summaries));
    if (!ai.ok || !ai.response.trim()) {
      ai.response = buildFallbackReview(changes, summaries);
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    host: os.hostname(),
    repoRoot,
    watchTargets,
    changes,
    summaries,
    ai,
    safety: {
      mode: "review-only",
      appliesChanges: false,
      requiresHumanApprovalFor: [
        "database migrations",
        "schema compatibility changes",
        "SDK contract edits",
        "dashboard client rewrites",
        "model training/deployment changes",
      ],
    },
  };
  writeReports(report);
  return report;
}

async function main() {
  const watch = process.argv.includes("--watch");
  const baseline = process.argv.includes("--baseline");

  const firstReport = await scanOnce({ baselineOnly: baseline });
  if (firstReport) {
    console.log(`AegisX schema monitor report written: ${reportMdPath}`);
  } else {
    console.log(`AegisX schema monitor baseline written: ${snapshotPath}`);
  }

  if (!watch) return;

  console.log(`AegisX schema monitor running every ${pollSeconds}s with model ${model}.`);
  setInterval(async () => {
    try {
      const report = await scanOnce({ skipEmpty: true });
      if (report && report.changes.length > 0) {
        console.log(`[${report.generatedAt}] reviewed ${report.changes.length} changed file(s).`);
      }
    } catch (error) {
      console.error(`Schema monitor scan failed: ${error.stack || error.message}`);
    }
  }, pollSeconds * 1000);
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exit(1);
});
