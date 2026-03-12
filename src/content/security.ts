export const securityIntroStats = [
  {
    label: "Credential posture",
    value: "Short-lived",
    detail: "Delegated access is scoped tightly and treated as an architectural concern rather than a setup detail.",
  },
  {
    label: "Audit posture",
    value: "Immutable",
    detail: "Approvals, actions, and outcomes remain visible to operators and client stakeholders.",
  },
  {
    label: "Approval model",
    value: "Threshold-based",
    detail: "Autonomy is bounded by policy and risk, not left to a generic trust claim.",
  },
];

export const trustPillars = [
  {
    title: "Tenant isolation",
    detail: "Operational data and control paths are structured to keep tenant boundaries explicit and reviewable.",
  },
  {
    title: "Least privilege",
    detail: "The system uses delegated access, scope boundaries, and short-lived credentials instead of long-lived broad permissions.",
  },
  {
    title: "Policy controls",
    detail: "Actions move through approval thresholds and policy classes so high-impact changes remain operator-governed.",
  },
  {
    title: "Operator accountability",
    detail: "The platform records why an action ran, what allowed it, and what happened next.",
  },
];

export const lifecycleCards = [
  {
    title: "Credential issuance",
    detail: "Access is provisioned around the action classes and providers actually required for the operating mode in use.",
  },
  {
    title: "Execution boundaries",
    detail: "Provider actions are routed through adapters that understand what the control plane is allowed to execute.",
  },
  {
    title: "Approval thresholds",
    detail: "Higher-risk actions create reviewable approval requests instead of skipping directly to execution.",
  },
  {
    title: "Persistent audit history",
    detail: "Execution, approval, and attribution records remain available for internal and client-side review.",
  },
];

export const complianceNotes = [
  {
    title: "Compliance-minded design",
    detail: "The platform is structured to support enterprise diligence without making unsupported certification claims.",
  },
  {
    title: "Operator reviewability",
    detail: "Security posture is strengthened when operators can see what the platform is doing, not just trust a vendor statement.",
  },
  {
    title: "Change accountability",
    detail: "Commercial outcomes, incident actions, and infrastructure changes stay tied to a clear audit trail.",
  },
];

export const accountabilityRows = [
  "Approval requests include affected systems, expected impact, and why the action crossed a threshold.",
  "Rollback or containment paths are part of execution design, not an afterthought.",
  "Security posture is communicated through mechanisms such as scope, policy, and auditability rather than vague trust language.",
];
