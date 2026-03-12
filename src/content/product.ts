export const productIntroStats = [
  {
    label: "Operating modes",
    value: "2",
    detail: "Aegis-managed cloud or client-owned cloud under Aegis operation.",
  },
  {
    label: "Automation loop",
    value: "6 steps",
    detail: "From telemetry collection to outcome attribution and policy feedback.",
  },
  {
    label: "Runtime graph",
    value: "Shared",
    detail: "Services, models, releases, infra, and spend stay in one operating context.",
  },
];

export const productCoreNarrative = [
  {
    title: "Integrate once, operate broadly",
    detail:
      "AegisCloud OS is meant to cover the space between application behavior, cloud operations, deployment health, model quality, and commercial visibility.",
  },
  {
    title: "Control plane first",
    detail:
      "The product is not a collection of dashboards. It is a control plane that decides what can run automatically, what needs approval, and how outcomes are recorded.",
  },
  {
    title: "Managed, not opaque",
    detail:
      "The platform uses automation aggressively where it is safe, but keeps operator accountability, policy, and rollback posture visible.",
  },
];

export const controlPlaneCards = [
  {
    title: "Control plane",
    detail:
      "Policy, approval logic, runtime graph, orchestration, and operator workflow live here. This is where the platform decides what is allowed, what needs review, and how actions should be executed.",
  },
  {
    title: "Data plane",
    detail:
      "The client workloads, services, cloud resources, model endpoints, recommendation jobs, and telemetry streams remain where they run today. AegisCloud OS observes and acts through managed integrations rather than relocating the product itself.",
  },
];

export const runtimeGraphEntities = [
  {
    title: "Application and release state",
    detail: "Services, rollouts, incidents, latency regressions, and change windows are tied together.",
  },
  {
    title: "Cloud resource state",
    detail: "Compute, networking, storage, scaling, idle resources, and spend signals remain visible as operational entities.",
  },
  {
    title: "Model and recommendation state",
    detail: "Prompts, models, drift, ranking quality, and output behavior are connected to deployments and customer impact.",
  },
  {
    title: "Commercial and audit state",
    detail: "Savings, fee attribution, approval logs, and operator decisions sit next to technical telemetry instead of in separate systems.",
  },
];

export const actionMatrix = [
  {
    category: "Autonomous by default",
    examples: "Low-risk capacity tuning, repeatable remediation, non-destructive deployment safeguards, telemetry-based scaling suggestions under policy",
    condition: "Runs only when risk thresholds and rollback confidence are already satisfied",
  },
  {
    category: "Approval required",
    examples: "Credential lifecycle changes, higher-impact routing moves, irreversible cost shifts, production actions above policy thresholds",
    condition: "Queued with rationale, affected systems, expected impact, and rollback framing",
  },
];
