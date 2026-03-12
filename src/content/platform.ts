export const platformIntroStats = [
  {
    label: "Architecture layers",
    value: "6",
    detail: "Control, policy, orchestration, provider, execution, and audit surfaces now map to real FastAPI control-plane APIs.",
  },
  {
    label: "Credential posture",
    value: "Short-lived",
    detail: "Delegated access is designed around least privilege and limited credential duration.",
  },
  {
    label: "Rollback model",
    value: "Verified",
    detail: "Action execution is paired with verification and a clear rollback or containment path.",
  },
];

export const architectureLayers = [
  {
    label: "Layer 1",
    title: "Control plane",
    detail: "Owns policy, operator workflow, approval thresholds, runtime graph state, and cross-surface coordination.",
  },
  {
    label: "Layer 2",
    title: "Policy and verification",
    detail: "Evaluates risk, applies approval rules, and checks whether the platform has enough confidence to execute a change safely.",
  },
  {
    label: "Layer 3",
    title: "MCP orchestration network",
    detail: "Routes work to specialist agents and managed adapters without hiding what each step is doing.",
  },
  {
    label: "Layer 4",
    title: "Provider adapters",
    detail: "Translate AegisCloud intents into cloud, deployment, model, billing, and observability provider actions.",
  },
  {
    label: "Layer 5",
    title: "Execution layer",
    detail: "Runs approved actions, checks results, and either confirms success or follows a rollback path.",
  },
  {
    label: "Layer 6",
    title: "Audit and attribution ledger",
    detail: "Stores who or what initiated a change, why it was allowed, what happened, and what commercial outcome followed.",
  },
];

export const credentialLifecycle = [
  {
    title: "Delegated access",
    detail: "Mode B keeps the client cloud account in place while AegisCloud operates through approved integration paths.",
  },
  {
    title: "Short-lived credentials",
    detail: "Credentials are rotated and scoped so the operating envelope stays least-privilege by design.",
  },
  {
    title: "Policy thresholds",
    detail: "Not every action receives the same autonomy level. Higher-impact operations move through explicit approval paths.",
  },
  {
    title: "Immutable change history",
    detail: "Execution, approval, and outcome logs remain reviewable for platform operators and client stakeholders.",
  },
];

export const rollbackSteps = [
  {
    title: "Pre-execution verification",
    detail: "The system checks dependency state, policy fit, and rollback readiness before action begins.",
  },
  {
    title: "Guarded execution",
    detail: "Provider actions are executed through controlled adapters, not ad hoc scripts or unmanaged credentials.",
  },
  {
    title: "Post-action validation",
    detail: "Service, spend, and model signals are checked immediately so drift or regressions are caught early.",
  },
  {
    title: "Rollback or containment",
    detail: "If expected state is not reached, the system can revert, isolate, or escalate based on the action class.",
  },
];

export const platformEntities = [
  "Cloud resources and policy scopes",
  "Services, jobs, and releases",
  "Models, prompts, and recommendation pipelines",
  "Spend, savings, and operator approvals",
];
