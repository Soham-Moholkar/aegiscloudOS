"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { CheckCircle2, ClipboardCheck, Play, ReceiptText, Route, WalletCards } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import type { DashboardSurfaceDocument } from "@/lib/dashboard-types";
import type { PortalContextDocument } from "@/lib/portal-types";
import type {
  ActionExecutionResult,
  ActionPlanResult,
  ActionVerificationResult,
  CostRecordResult,
  InvoiceResult,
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
type ActionPendingState = "plan" | "execution" | "verification" | null;
type FinancePendingState = "cost" | "baseline" | "savings" | "invoice" | null;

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
  const [pending, setPending] = useState<ActionPendingState>(null);
  const [error, setError] = useState<string | null>(null);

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
  const [pending, setPending] = useState<FinancePendingState>(null);
  const [error, setError] = useState<string | null>(null);

  const ownershipMode = context.current_context.ownership_mode;

  async function submitFinanceMutation<T>(
    event: FormEvent<HTMLFormElement>,
    pendingState: FinancePendingState,
    url: string,
    body: Record<string, unknown>,
    successMessage: string,
    onSuccess?: (result: T) => void,
  ) {
    event.preventDefault();
    setPending(pendingState);
    setError(null);

    try {
      const result = await postJson<T>(url, body, successMessage);
      onSuccess?.(result);
      toast.success(successMessage);
      router.refresh();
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
          Submit cost rows, savings baselines, savings records, and invoice drafts through the billing control plane.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 xl:grid-cols-4">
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
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 xl:col-span-4">
            {error}
          </div>
        ) : null}
        {pending ? (
          <div className="xl:col-span-4">
            <PortalInlinePending label="Submitting billing mutation to the control plane." />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
