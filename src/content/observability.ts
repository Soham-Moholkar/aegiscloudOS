export const observabilityIntroStats = [
  {
    label: "Primary views",
    value: "11",
    detail: "Performance, traffic, spend, billing, model health, recommendation quality, deployments, incidents, agents, audit, and savings.",
  },
  {
    label: "Operator posture",
    value: "Unified",
    detail: "The dashboard is meant to explain what happened, what the system proposes, and what it is allowed to do next.",
  },
  {
    label: "Change history",
    value: "Immutable",
    detail: "Audit and execution history sit next to product and infrastructure telemetry instead of in a separate workflow.",
  },
];

export const visibilityCards = [
  {
    title: "Performance and traffic",
    detail: "See service health, release-aware latency shifts, routing changes, and incident timing in one view.",
  },
  {
    title: "Savings and billing",
    detail: "Connect cost deltas to the actions that produced them and the fee logic attached to those outcomes.",
  },
  {
    title: "Model and recommendation health",
    detail: "Track prompt-path quality, drift, ranking outcomes, and rollout state alongside infrastructure behavior.",
  },
  {
    title: "Agent orchestration console",
    detail: "Review what the platform proposed, what it executed, what required approval, and how outcomes were logged.",
  },
];

export const trafficSeries = [
  { day: "Mon", requests: 8.1, latency: 214 },
  { day: "Tue", requests: 8.7, latency: 205 },
  { day: "Wed", requests: 9.4, latency: 198 },
  { day: "Thu", requests: 9.9, latency: 190 },
  { day: "Fri", requests: 10.4, latency: 182 },
  { day: "Sat", requests: 9.7, latency: 188 },
];

export const savingsSeries = [
  { area: "Compute", value: 8.2 },
  { area: "Storage", value: 2.4 },
  { area: "Network", value: 1.6 },
  { area: "Idle AI", value: 4.1 },
];

export const auditRows = [
  {
    time: "09:12 UTC",
    action: "Checkout rollout paused and rolled back",
    source: "Latency regression threshold exceeded",
    result: "Contained automatically",
  },
  {
    time: "09:28 UTC",
    action: "GPU recommendation batch scale-down queued",
    source: "Idle spend pattern matched optimization policy",
    result: "Awaiting approval",
  },
  {
    time: "10:04 UTC",
    action: "Ranking model drift review escalated",
    source: "Output quality variance moved above policy band",
    result: "Assigned to AI operations",
  },
];

export const commandCenterCards = [
  {
    title: "Incident command center",
    detail: "Join service health, release context, operator decisions, and rollback state in one response surface.",
  },
  {
    title: "Deployment health",
    detail: "Make release safety visible through performance, dependency, and model behavior changes rather than deploy status alone.",
  },
  {
    title: "Audit and change history",
    detail: "Give operators and clients a persistent record of what happened, why it was allowed, and what it changed.",
  },
];
