"use client";

import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import {
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  Play,
  ReceiptText,
  Route,
  WalletCards,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import type { DashboardSurfaceDocument } from "@/lib/dashboard-types";
import type { PortalContextDocument } from "@/lib/portal-types";
import type {
  ActionExecutionResult,
  ActionPlanResult,
  ActionVerificationResult,
  CostRecordResult,
  FinanceMLPipelineResult,
  InvoiceResult,
  OrchestrationAIAdvisorResult,
  SavingsBaselineResult,
  SavingsRecordResult,
} from "@/lib/backend-api";
import { PortalInlinePending } from "@/components/app/portal-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { csrfFetch } from "@/lib/browser-csrf";

type ActionPanelMode = "automation" | "orchestration";
type ActionPendingState = "advisor" | "plan" | "execution" | "verification" | null;
type FinancePendingState = "cost" | "baseline" | "savings" | "invoice" | "ml" | null;

function scopePayload(context: PortalContextDocument) {
  return {
    tenant_id: context.current_context.tenant_id,
    workspace_id: context.current_context.workspace_id,
    project_id: context.current_context.project_id,
    environment_id: context.current_context.environment_id,
  };
}

function parseMoney(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function postJson<T>(url: string, body: Record<string, unknown>, fallback: string) {
  const response = await csrfFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({ detail: fallback }))) as {
      detail?: string;
    };
    throw new Error(payload.detail ?? fallback);
  }

  return (await response.json()) as T;
}

function ActionLifecyclePanel({
  context,
  mode,
  surface,
}: {
  context: PortalContextDocument;
  mode: ActionPanelMode;
  surface: DashboardSurfaceDocument;
}) {
  const router = useRouter();
  const isAutomation = mode === "automation";
  const [actionType, setActionType] = useState(
    isAutomation ? "cloud.rightsize.queue-workers" : "runtime.rollout.safe-change",
  );
  const [targetRef, setTargetRef] = useState(
    isAutomation ? "prod/search-workers" : "runtime/checkout-search",
  );
  const [rationale, setRationale] = useState(
    isAutomation
      ? "Queue workers are above the target cost envelope and have rollback coverage."
      : "Rollout needs an approval-gated execution record before the runtime graph changes.",
  );
  const [desiredOutcome, setDesiredOutcome] = useState(
    isAutomation
      ? "Lower spend while preserving p95 latency and queue depth limits."
      : "Complete a traceable action with execution and verification evidence.",
  );
  const [providerHint, setProviderHint] = useState(context.current_context.provider || "aws");
  const [riskLevel, setRiskLevel] = useState("medium");
  const [approvalState, setApprovalState] = useState("pending");
  const [actionPlanId, setActionPlanId] = useState("");
  const [executorKind, setExecutorKind] = useState(isAutomation ? "managed-ops-worker" : "agent-runtime");
  const [executionStatus, setExecutionStatus] = useState("succeeded");
  const [runReference, setRunReference] = useState(
    isAutomation ? "dry-run/rightsize-workers" : "agent-run/runtime-rollout",
  );
  const [executionId, setExecutionId] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("passed");
  const [verificationSummary, setVerificationSummary] = useState(
    isAutomation
      ? "Post-action signals stayed inside latency and error budget limits."
      : "Execution result has evidence and remains linked to the action plan.",
  );
  const [advisorPrompt, setAdvisorPrompt] = useState(
    "Check risk, approval needs, rollback coverage, and the next safest step.",
  );
  const [advisorResult, setAdvisorResult] = useState<OrchestrationAIAdvisorResult | null>(null);
  const [autoAdvisorLoaded, setAutoAdvisorLoaded] = useState(false);
  const [pending, setPending] = useState<ActionPendingState>(null);
  const [error, setError] = useState<string | null>(null);

  async function requestAdvisor(showToast: boolean) {
    setPending("advisor");
    setError(null);
    setAdvisorResult(null);

    try {
      const result = await postJson<OrchestrationAIAdvisorResult>(
        "/api/app/orchestration/ai-advisor",
        {
          ...scopePayload(context),
          action_type: actionType,
          target_ref: targetRef,
          rationale,
          desired_outcome: desiredOutcome || null,
          risk_level: riskLevel,
          approval_state: approvalState,
          provider_hint: providerHint || null,
          operator_prompt: advisorPrompt || null,
        },
        "Local orchestration advisor failed.",
      );
      setAdvisorResult(result);
      if (showToast) {
        toast.success(result.available ? "Local advisor responded." : "Local advisor is not available.");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Local advisor failed.");
    } finally {
      setPending(null);
    }
  }

  useEffect(() => {
    if (autoAdvisorLoaded) {
      return;
    }
    setAutoAdvisorLoaded(true);
    void requestAdvisor(false);
    // The initial advisor pass should reflect the default action template when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAdvisorLoaded]);

  async function handleAskAdvisor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await requestAdvisor(true);
  }

  async function handleCreatePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("plan");
    setError(null);

    try {
      const result = await postJson<ActionPlanResult>(
        "/api/app/orchestration/action-plans",
        {
          ...scopePayload(context),
          action_type: actionType,
          target_ref: targetRef,
          rationale,
          desired_outcome: desiredOutcome || null,
          risk_level: riskLevel,
          approval_state: approvalState,
          provider_hint: providerHint || null,
          requested_by_subject: context.user.email,
          plan_metadata: {
            source: `${mode}-action-panel`,
            surface: surface.section,
          },
        },
        "Action plan creation failed.",
      );
      setActionPlanId(result.action_plan_id);
      toast.success("Action plan created.");
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Action plan creation failed.");
    } finally {
      setPending(null);
    }
  }

  async function handleCreateExecution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("execution");
    setError(null);

    const completed =
      executionStatus === "succeeded" ||
      executionStatus === "failed" ||
      executionStatus === "cancelled";

    try {
      const result = await postJson<ActionExecutionResult>(
        "/api/app/orchestration/action-executions",
        {
          action_plan_id: actionPlanId,
          status: executionStatus,
          executor_kind: executorKind,
          run_reference: runReference || null,
          started_at: new Date().toISOString(),
          completed_at: completed ? new Date().toISOString() : null,
          execution_metadata: {
            source: `${mode}-action-panel`,
            dry_run_supported: true,
          },
        },
        "Action execution failed.",
      );
      setExecutionId(result.action_execution_id);
      toast.success("Action execution recorded.");
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Action execution failed.");
    } finally {
      setPending(null);
    }
  }

  async function handleCreateVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("verification");
    setError(null);

    try {
      await postJson<ActionVerificationResult>(
        "/api/app/orchestration/action-verifications",
        {
          action_execution_id: executionId,
          verification_status: verificationStatus,
          verifier_type: isAutomation ? "managed-ops-verifier" : "operator-review",
          summary: verificationSummary || null,
          evidence: {
            source: `${mode}-action-panel`,
            dashboard_section: surface.section,
          },
          verified_at: new Date().toISOString(),
        },
        "Action verification failed.",
      );
      toast.success("Action verification recorded.");
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Action verification failed.");
    } finally {
      setPending(null);
    }
  }

  return (
    <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-2xl text-foreground">
            {isAutomation ? "Automation action workflow" : "Orchestration action workflow"}
          </CardTitle>
          <Badge variant="secondary">Backend-backed</Badge>
        </div>
        <CardDescription className="text-sm leading-7 text-muted-foreground">
          {isAutomation
            ? "Create an automation plan, record execution, and attach verification evidence through the control plane."
            : "Create an orchestration plan, record execution state, and preserve verification history for audit review."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 xl:grid-cols-3">
        <form
          className="grid gap-3 rounded-[1.5rem] border border-sky-400/30 bg-sky-500/10 p-4 xl:col-span-3"
          onSubmit={handleAskAdvisor}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <BrainCircuit className="size-4 text-sky-200" />
                <p className="text-sm font-medium text-foreground">Local Ollama advisor</p>
              </div>
              <p className="max-w-3xl text-xs leading-6 text-muted-foreground">
                Uses the local orchestration model to review this action before you create a plan.
              </p>
            </div>
            <Badge variant={advisorResult?.available === false ? "outline" : "secondary"}>
              {advisorResult?.model ?? "aegis-orchestrator-local"}
            </Badge>
          </div>
          <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
            <Input
              value={advisorPrompt}
              onChange={(event) => setAdvisorPrompt(event.target.value)}
              aria-label="Advisor prompt"
            />
            <Button type="submit" disabled={pending === "advisor"}>
              <BrainCircuit className="size-4" />
              {pending === "advisor" ? "Asking..." : "Ask local AI"}
            </Button>
          </div>
          <div className="grid gap-2 md:grid-cols-4">
            {[
              ["Planner", "Drafts reversible action steps"],
              ["Policy", "Checks risk and approval state"],
              ["Executor", "Keeps mutating work gated"],
              ["Verifier", "Requires evidence before closeout"],
            ].map(([label, detail]) => (
              <div key={label} className="rounded-xl border border-sky-300/20 bg-black/20 px-3 py-2">
                <p className="text-xs font-medium text-sky-100">{label}</p>
                <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{detail}</p>
              </div>
            ))}
          </div>
          {advisorResult ? (
            <div className="grid gap-3 rounded-2xl border border-border/60 bg-background/45 p-3">
              <p className="text-sm text-foreground">{advisorResult.summary}</p>
              {advisorResult.recommendations.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {advisorResult.recommendations.slice(0, 4).map((item) => (
                    <div
                      key={item}
                      className="rounded-xl border border-border/60 bg-background/45 px-3 py-2 text-xs leading-5 text-muted-foreground"
                    >
                      {item}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </form>

        <form className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-background/55 p-4" onSubmit={handleCreatePlan}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground">Create plan</p>
            <Route className="size-4 text-muted-foreground" />
          </div>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Action type</span>
            <Input value={actionType} onChange={(event) => setActionType(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Target</span>
            <Input value={targetRef} onChange={(event) => setTargetRef(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Rationale</span>
            <Textarea value={rationale} onChange={(event) => setRationale(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Desired outcome</span>
            <Textarea value={desiredOutcome} onChange={(event) => setDesiredOutcome(event.target.value)} />
          </label>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="grid gap-2 text-sm text-muted-foreground">
              <span>Risk</span>
              <select
                aria-label="Risk level"
                className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
                value={riskLevel}
                onChange={(event) => setRiskLevel(event.target.value)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </label>
            <label className="grid gap-2 text-sm text-muted-foreground">
              <span>Approval</span>
              <select
                aria-label="Approval state"
                className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
                value={approvalState}
                onChange={(event) => setApprovalState(event.target.value)}
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="not-required">Not required</option>
                <option value="rejected">Rejected</option>
              </select>
            </label>
            <label className="grid gap-2 text-sm text-muted-foreground">
              <span>Provider</span>
              <Input value={providerHint} onChange={(event) => setProviderHint(event.target.value)} />
            </label>
          </div>
          <Button type="submit" disabled={pending === "plan"}>
            <ClipboardCheck className="size-4" />
            {pending === "plan" ? "Creating..." : "Create action plan"}
          </Button>
        </form>

        <form className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-background/55 p-4" onSubmit={handleCreateExecution}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground">Record execution</p>
            <Play className="size-4 text-muted-foreground" />
          </div>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Action plan ID</span>
            <Input value={actionPlanId} onChange={(event) => setActionPlanId(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Executor</span>
            <Input value={executorKind} onChange={(event) => setExecutorKind(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Run reference</span>
            <Input value={runReference} onChange={(event) => setRunReference(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Status</span>
            <select
              aria-label="Execution status"
              className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
              value={executionStatus}
              onChange={(event) => setExecutionStatus(event.target.value)}
            >
              <option value="pending">Pending</option>
              <option value="running">Running</option>
              <option value="succeeded">Succeeded</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          <Button type="submit" disabled={pending === "execution" || !actionPlanId}>
            <Play className="size-4" />
            {pending === "execution" ? "Recording..." : "Record execution"}
          </Button>
        </form>

        <form className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-background/55 p-4" onSubmit={handleCreateVerification}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground">Record verification</p>
            <CheckCircle2 className="size-4 text-muted-foreground" />
          </div>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Execution ID</span>
            <Input value={executionId} onChange={(event) => setExecutionId(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Verification</span>
            <select
              aria-label="Verification status"
              className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
              value={verificationStatus}
              onChange={(event) => setVerificationStatus(event.target.value)}
            >
              <option value="pending">Pending</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
            </select>
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Summary</span>
            <Textarea
              value={verificationSummary}
              onChange={(event) => setVerificationSummary(event.target.value)}
            />
          </label>
          <Button type="submit" disabled={pending === "verification" || !executionId}>
            <CheckCircle2 className="size-4" />
            {pending === "verification" ? "Recording..." : "Record verification"}
          </Button>
        </form>

        {error ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 xl:col-span-3">
            {error}
          </div>
        ) : null}
        {pending ? (
          <div className="xl:col-span-3">
            <PortalInlinePending label="Submitting action workflow mutation to the control plane." />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function AutomationActionPanel({
  context,
  surface,
}: {
  context: PortalContextDocument;
  surface: DashboardSurfaceDocument;
}) {
  return <ActionLifecyclePanel context={context} mode="automation" surface={surface} />;
}

export function OrchestrationActionPanel({
  context,
  surface,
}: {
  context: PortalContextDocument;
  surface: DashboardSurfaceDocument;
}) {
  return <ActionLifecyclePanel context={context} mode="orchestration" surface={surface} />;
}

export function FinanceActionPanel({
  context,
}: {
  context: PortalContextDocument;
}) {
  const router = useRouter();
  const [costCategory, setCostCategory] = useState("compute");
  const [costProvider, setCostProvider] = useState(context.current_context.provider || "aws");
  const [usageQuantity, setUsageQuantity] = useState("128");
  const [grossCost, setGrossCost] = useState("1840");
  const [netCost, setNetCost] = useState("1610");
  const [baselineKind, setBaselineKind] = useState("historical_average");
  const [baselineKey, setBaselineKey] = useState("rightsizing-baseline");
  const [referenceWindowDays, setReferenceWindowDays] = useState("30");
  const [baselineId, setBaselineId] = useState("");
  const [savingsCategory, setSavingsCategory] = useState("compute");
  const [optimizedCost, setOptimizedCost] = useState("1425");
  const [invoiceStart, setInvoiceStart] = useState("2026-04-01");
  const [invoiceEnd, setInvoiceEnd] = useState("2026-04-30");
  const [invoiceAmount, setInvoiceAmount] = useState("1610");
  const [mlResult, setMlResult] = useState<FinanceMLPipelineResult | null>(null);
  const [pending, setPending] = useState<FinancePendingState>(null);
  const [error, setError] = useState<string | null>(null);

  const ownershipMode = context.current_context.ownership_mode;

  async function runFinanceMl(kind: "train" | "predict") {
    setPending("ml");
    setError(null);

    try {
      const result = await postJson<FinanceMLPipelineResult>(
        `/api/app/billing/ml-pipeline/${kind}`,
        {
          ...scopePayload(context),
          persist_artifact: kind === "train",
        },
        kind === "train" ? "Finance ML training failed." : "Finance ML prediction failed.",
      );
      setMlResult(result);
      toast.success(kind === "train" ? "Finance ML model trained." : "Finance ML prediction refreshed.");
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Finance ML pipeline failed.");
    } finally {
      setPending(null);
    }
  }

  async function submitFinanceMutation<T>(
    event: FormEvent<HTMLFormElement>,
    pendingState: FinancePendingState,
    url: string,
    body: Record<string, unknown>,
    successMessage: string,
    onSuccess?: (result: T) => void,
    refresh = true,
  ) {
    event.preventDefault();
    setPending(pendingState);
    setError(null);

    try {
      const result = await postJson<T>(url, body, successMessage);
      onSuccess?.(result);
      toast.success(successMessage);
      if (refresh) {
        router.refresh();
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : successMessage);
    } finally {
      setPending(null);
    }
  }

  return (
    <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-2xl text-foreground">Finance intake workflow</CardTitle>
          <Badge variant="secondary">Backend-backed</Badge>
        </div>
        <CardDescription className="text-sm leading-7 text-muted-foreground">
          Submit cost rows, savings baselines, savings records, invoice drafts, and finance ML training runs through the billing control plane.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 xl:grid-cols-5">
        <form
          className="grid gap-4 rounded-[1.5rem] border border-emerald-400/30 bg-emerald-500/10 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void runFinanceMl("predict");
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground">Finance ML prediction</p>
            <BrainCircuit className="size-4 text-muted-foreground" />
          </div>
          <p className="text-xs leading-6 text-muted-foreground">
            Train a local finance model artifact, then run forecast, anomaly, and optimization inference for this project.
          </p>
          <div className="grid gap-2 rounded-xl border border-emerald-300/20 bg-black/15 p-3 text-xs text-muted-foreground">
            <p>Status: {mlResult?.status ?? "ready"}</p>
            <p>Samples: {mlResult?.sample_count ?? "pending"}</p>
            <p>Confidence: {mlResult ? `${Math.round(mlResult.confidence * 100)}%` : "pending"}</p>
            <p>Forecast: {mlResult ? `$${mlResult.forecast_next_cycle_usd.toLocaleString()}` : "pending"}</p>
            <p>Optimization: {mlResult ? `$${mlResult.optimization_potential_usd.toLocaleString()}` : "pending"}</p>
            <p>Anomalies: {mlResult?.anomaly_count ?? "pending"}</p>
            {mlResult?.artifact_path ? <p className="truncate">Artifact: {mlResult.artifact_path}</p> : null}
          </div>
          <div className="grid gap-2">
            <Button type="button" disabled={pending === "ml"} onClick={() => void runFinanceMl("train")}>
              <BrainCircuit className="size-4" />
              {pending === "ml" ? "Working..." : "Train finance model"}
            </Button>
            <Button type="submit" variant="secondary" disabled={pending === "ml"}>
              <BrainCircuit className="size-4" />
              {pending === "ml" ? "Working..." : "Run ML prediction"}
            </Button>
          </div>
          {mlResult?.model_cards?.length ? (
            <div className="grid gap-2">
              {mlResult.model_cards.map((model) => (
                <div key={model.key} className="rounded-xl border border-emerald-300/15 bg-black/15 p-3">
                  <p className="text-xs font-medium text-foreground">{model.key}</p>
                  <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{model.algorithm}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Quality {Math.round(model.quality_score * 100)}% · drift {model.drift_score}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
          {mlResult?.recommendations?.length ? (
            <div className="grid gap-2">
              {mlResult.recommendations.slice(0, 3).map((recommendation) => (
                <p key={recommendation} className="rounded-xl border border-emerald-300/15 bg-black/15 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
                  {recommendation}
                </p>
              ))}
            </div>
          ) : null}
        </form>

        <form
          className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-background/55 p-4"
          onSubmit={(event) =>
            submitFinanceMutation<CostRecordResult>(
              event,
              "cost",
              "/api/app/billing/cost-records",
              {
                ...scopePayload(context),
                ownership_mode: ownershipMode,
                cost_source: "cloud_provider",
                provider: costProvider,
                category: costCategory,
                usage_quantity: parseMoney(usageQuantity),
                usage_unit: "hours",
                gross_cost_usd: parseMoney(grossCost),
                net_cost_usd: parseMoney(netCost),
                currency: "USD",
                resource_ref: `project/${context.current_context.project_slug}/${costCategory}`,
                description: "Console-submitted cost intake row.",
                attributes: { source: "finance-action-panel" },
              },
              "Cost record created.",
            )
          }
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground">Cost record</p>
            <WalletCards className="size-4 text-muted-foreground" />
          </div>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Provider</span>
            <Input value={costProvider} onChange={(event) => setCostProvider(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Category</span>
            <Input value={costCategory} onChange={(event) => setCostCategory(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Usage quantity</span>
            <Input value={usageQuantity} onChange={(event) => setUsageQuantity(event.target.value)} />
          </label>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <label className="grid gap-2 text-sm text-muted-foreground">
              <span>Gross USD</span>
              <Input value={grossCost} onChange={(event) => setGrossCost(event.target.value)} />
            </label>
            <label className="grid gap-2 text-sm text-muted-foreground">
              <span>Net USD</span>
              <Input value={netCost} onChange={(event) => setNetCost(event.target.value)} />
            </label>
          </div>
          <Button type="submit" disabled={pending === "cost"}>
            <WalletCards className="size-4" />
            {pending === "cost" ? "Creating..." : "Create cost record"}
          </Button>
        </form>

        <form
          className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-background/55 p-4"
          onSubmit={(event) =>
            submitFinanceMutation<SavingsBaselineResult>(
              event,
              "baseline",
              "/api/app/billing/savings-baselines",
              {
                ...scopePayload(context),
                ownership_mode: ownershipMode,
                baseline_kind: baselineKind,
                model_key: baselineKey,
                reference_window_days: parseMoney(referenceWindowDays),
                parameters: { source: "finance-action-panel" },
                notes: "Console-submitted baseline model.",
              },
              "Savings baseline created.",
              (result) => setBaselineId(result.baseline_model_id),
            )
          }
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground">Savings baseline</p>
            <Route className="size-4 text-muted-foreground" />
          </div>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Baseline kind</span>
            <select
              aria-label="Baseline kind"
              className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
              value={baselineKind}
              onChange={(event) => setBaselineKind(event.target.value)}
            >
              <option value="historical_average">Historical average</option>
              <option value="projected_without_optimization">Projected without optimization</option>
              <option value="manual_override">Manual override</option>
            </select>
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Model key</span>
            <Input value={baselineKey} onChange={(event) => setBaselineKey(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Window days</span>
            <Input value={referenceWindowDays} onChange={(event) => setReferenceWindowDays(event.target.value)} />
          </label>
          <Button type="submit" disabled={pending === "baseline"}>
            <Route className="size-4" />
            {pending === "baseline" ? "Creating..." : "Create baseline"}
          </Button>
        </form>

        <form
          className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-background/55 p-4"
          onSubmit={(event) =>
            submitFinanceMutation<SavingsRecordResult>(
              event,
              "savings",
              "/api/app/billing/savings-records",
              {
                ...scopePayload(context),
                baseline_model_id: baselineId || null,
                ownership_mode: ownershipMode,
                category: savingsCategory,
                gross_cost_usd: parseMoney(grossCost),
                optimized_cost_usd: parseMoney(optimizedCost),
                savings_usd: Math.max(parseMoney(grossCost) - parseMoney(optimizedCost), 0),
                attributes: { source: "finance-action-panel" },
              },
              "Savings record created.",
            )
          }
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground">Savings record</p>
            <CheckCircle2 className="size-4 text-muted-foreground" />
          </div>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Baseline ID</span>
            <Input value={baselineId} onChange={(event) => setBaselineId(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Category</span>
            <Input value={savingsCategory} onChange={(event) => setSavingsCategory(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Optimized USD</span>
            <Input value={optimizedCost} onChange={(event) => setOptimizedCost(event.target.value)} />
          </label>
          <Button type="submit" disabled={pending === "savings"}>
            <CheckCircle2 className="size-4" />
            {pending === "savings" ? "Creating..." : "Create savings record"}
          </Button>
        </form>

        <form
          className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-background/55 p-4"
          onSubmit={(event) =>
            submitFinanceMutation<InvoiceResult>(
              event,
              "invoice",
              "/api/app/billing/invoices",
              {
                ...scopePayload(context),
                ownership_mode: ownershipMode,
                period_start: invoiceStart,
                period_end: invoiceEnd,
                status: "draft",
                currency: "USD",
                notes: "Console-created invoice draft.",
                line_items: [
                  {
                    line_item_type: "usage",
                    description: `${costCategory} usage`,
                    quantity: 1,
                    unit: "cycle",
                    unit_price_usd: parseMoney(invoiceAmount),
                    amount_usd: parseMoney(invoiceAmount),
                    attributes: { source: "finance-action-panel" },
                  },
                ],
              },
              "Invoice draft created.",
            )
          }
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground">Invoice draft</p>
            <ReceiptText className="size-4 text-muted-foreground" />
          </div>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Period start</span>
            <Input value={invoiceStart} onChange={(event) => setInvoiceStart(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Period end</span>
            <Input value={invoiceEnd} onChange={(event) => setInvoiceEnd(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-muted-foreground">
            <span>Amount USD</span>
            <Input value={invoiceAmount} onChange={(event) => setInvoiceAmount(event.target.value)} />
          </label>
          <Button type="submit" disabled={pending === "invoice"}>
            <ReceiptText className="size-4" />
            {pending === "invoice" ? "Creating..." : "Create invoice draft"}
          </Button>
        </form>

        {error ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 xl:col-span-5">
            {error}
          </div>
        ) : null}
        {pending ? (
          <div className="xl:col-span-5">
            <PortalInlinePending label="Submitting billing mutation to the control plane." />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
