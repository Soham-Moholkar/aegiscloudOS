import type { LucideIcon } from "lucide-react";
import {
  BrainCircuit,
  CircleDollarSign,
  CloudCog,
  GitBranchPlus,
  ShieldCheck,
  Workflow,
} from "lucide-react";

export const heroSignals = [
  "Hybrid operating model across Aegis-managed or client-owned cloud environments.",
  "Approval-aware actions with clear thresholds, rollback posture, and immutable audit history.",
  "Savings attribution tied to infrastructure changes, model health, and deployment decisions.",
];

export const trustHighlights = [
  {
    title: "More than observability",
    detail:
      "AegisCloud OS turns runtime signals into accountable action proposals and managed execution, not passive dashboards.",
  },
  {
    title: "Built for hybrid cloud ownership",
    detail:
      "Clients can hand over the full environment or keep cloud-account ownership while delegating operations through controlled access.",
  },
  {
    title: "Commercially legible",
    detail:
      "Savings, platform fees, managed-ops work, and optimization commissions are all framed visibly instead of buried in generic service language.",
  },
];

export const heroActivity = [
  "Latency regression on checkout rollout was caught, isolated, and rolled back automatically.",
  "Idle GPU spend from overnight recommendation batches was flagged for approval-backed scale-down.",
  "Model drift on the ranking service triggered a deployment-health correlation review before impact widened.",
];

export const operatingModes = [
  {
    mode: "Mode A",
    title: "Aegis-managed cloud",
    summary:
      "AegisCloud owns and operates the cloud environment, handles the operational surface directly, and bills the client through the platform relationship.",
    fit: "Best for teams that want a fast path to managed operations, migration help, and one accountable operating partner.",
    bullets: [
      "Cloud environment provisioned and operated by AegisCloud.",
      "Managed deployments, monitoring, optimization, and incident handling under one envelope.",
      "Useful when internal DevOps bandwidth is thin or speed matters more than cloud-account continuity.",
    ],
  },
  {
    mode: "Mode B",
    title: "Client-owned cloud, Aegis-operated",
    summary:
      "The client retains their cloud account while AegisCloud operates through delegated access, policy controls, and short-lived credentials.",
    fit: "Best for teams that must preserve cloud-account ownership for procurement, policy, or compliance reasons.",
    bullets: [
      "Same control plane, telemetry, and automation model as Mode A.",
      "Approval thresholds and least-privilege access remain explicit across actions.",
      "Useful when platform teams want managed execution without handing over account ownership.",
    ],
  },
];

export type CapabilityItem = {
  title: string;
  description: string;
  mechanism: string;
  icon: LucideIcon;
};

export const capabilities: CapabilityItem[] = [
  {
    title: "Cloud autopilot with guardrails",
    description:
      "Tune compute, capacity, routing, and remediation paths without making raw autonomous changes feel unsafe.",
    mechanism: "Policies, thresholds, approval gates, and rollback-aware execution",
    icon: CloudCog,
  },
  {
    title: "Deployment health correlation",
    description:
      "Connect releases, infra changes, latency shifts, and incident signals in one operating narrative.",
    mechanism: "Release-aware runtime graph with deployment and rollback signals",
    icon: GitBranchPlus,
  },
  {
    title: "Model and RAG observability",
    description:
      "Track model health, prompt-path regressions, RAG performance, and downstream UX impact as part of operations.",
    mechanism: "AI instrumentation tied into deployment and runtime telemetry",
    icon: BrainCircuit,
  },
  {
    title: "Recommendation intelligence",
    description:
      "Watch recommendation quality, personalization drift, and business impact alongside service reliability.",
    mechanism: "Behavioral, model, and product metrics stitched into shared monitoring loops",
    icon: Workflow,
  },
  {
    title: "Savings attribution and billing visibility",
    description:
      "Explain where savings came from, what actions produced them, and how the commercial model attaches to those outcomes.",
    mechanism: "Attribution ledger across optimization actions, managed work, and platform fees",
    icon: CircleDollarSign,
  },
  {
    title: "Audit and operator accountability",
    description:
      "Every change path remains reviewable, attributable, and compatible with serious platform governance.",
    mechanism: "Short-lived credentials, approval thresholds, and immutable change history",
    icon: ShieldCheck,
  },
];

export const automationLoop = [
  {
    step: "01",
    title: "Collect telemetry",
    detail: "Pull runtime, deployment, billing, model, and recommendation signals into one shared operating context.",
  },
  {
    step: "02",
    title: "Build the runtime graph",
    detail: "Link cloud resources, services, releases, models, and workloads so actions are evaluated against dependencies.",
  },
  {
    step: "03",
    title: "Diagnose and simulate",
    detail: "Score drift, risk, savings opportunity, or service degradation before action is proposed.",
  },
  {
    step: "04",
    title: "Route through policy",
    detail: "Decide whether the action can proceed automatically or must wait for operator approval.",
  },
  {
    step: "05",
    title: "Execute or queue approval",
    detail: "Run the change through provider adapters and execution controls, or surface a clean approval request.",
  },
  {
    step: "06",
    title: "Attribute outcome",
    detail: "Measure the result, update billing and savings visibility, and tighten future recommendations.",
  },
];

export const orchestrationNotes = [
  {
    title: "Control plane",
    detail: "Owns policy, approval thresholds, runtime graph state, and operator-facing workflows.",
  },
  {
    title: "MCP network",
    detail: "Coordinates specialist agents and provider adapters without turning the system into an opaque black box.",
  },
  {
    title: "Execution layer",
    detail: "Applies changes through controlled provider actions, rollback paths, and credential lifecycle management.",
  },
];

export const sdkFamilies = [
  {
    title: "Frontend and edge SDKs",
    summary: "Instrument UX, response paths, personalization state, and end-user experience quality.",
    examples: ["Web instrumentation", "Edge runtime hooks", "Session and personalization context"],
  },
  {
    title: "Backend and service SDKs",
    summary: "Track API, service, job, queue, and dependency behavior with deployment-aware tagging.",
    examples: ["Node and Python services", "Queue and worker tracing", "Release annotations"],
  },
  {
    title: "AI and model SDKs",
    summary: "Observe prompts, model versions, latency, quality drift, and rollout safety.",
    examples: ["Inference wrappers", "Prompt-path metrics", "Model release markers"],
  },
  {
    title: "Recommendation and personalization SDKs",
    summary: "Connect recommendation quality to infra, model, and business signals.",
    examples: ["Ranking events", "CTR and quality signals", "Drift monitoring"],
  },
  {
    title: "Deployment and cloud-connect SDKs",
    summary: "Bring provider state, release state, and execution permissions into the same managed plane.",
    examples: ["Cloud connectors", "Release adapters", "Policy-aware actions"],
  },
  {
    title: "Audit, billing, and savings SDKs",
    summary: "Expose commercial visibility and change accountability without separate reconciliation systems.",
    examples: ["Savings ledger", "Audit events", "Usage and fee attribution"],
  },
];

export const billingRows = [
  {
    lineItem: "Baseline monthly cloud spend",
    modeA: "$148,000",
    modeB: "$148,000",
  },
  {
    lineItem: "Optimization opportunity captured",
    modeA: "$18,600",
    modeB: "$15,900",
  },
  {
    lineItem: "Managed ops fee",
    modeA: "$7,400",
    modeB: "$6,500",
  },
  {
    lineItem: "Optimization commission",
    modeA: "$3,700",
    modeB: "$3,200",
  },
  {
    lineItem: "Net savings retained",
    modeA: "$7,500",
    modeB: "$6,200",
  },
];
