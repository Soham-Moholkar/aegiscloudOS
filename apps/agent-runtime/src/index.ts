export type AgentRuntimeState =
  | "idle"
  | "planning"
  | "awaiting-approval"
  | "executing"
  | "verifying"
  | "completed"
  | "failed";

export interface AgentRuntimeCheckpoint {
  actionPlanId: string;
  state: AgentRuntimeState;
  updatedAt: string;
  summary?: string;
}

export interface PlannerInput {
  actionPlanId: string;
  objective: string;
  approvalRequired: boolean;
}

export interface ExecutionInput {
  actionPlanId: string;
  steps: string[];
}

export interface VerificationInput {
  actionPlanId: string;
  expectedOutcome: string;
}

export interface AgentPlanner {
  plan(input: PlannerInput): Promise<ExecutionInput> | ExecutionInput;
}

export interface AgentExecutor {
  execute(input: ExecutionInput): Promise<{ summary: string }> | { summary: string };
}

export interface AgentVerifier {
  verify(input: VerificationInput): Promise<{ passed: boolean; summary: string }> | {
    passed: boolean;
    summary: string;
  };
}

function checkpoint(
  actionPlanId: string,
  state: AgentRuntimeState,
  summary?: string,
): AgentRuntimeCheckpoint {
  return {
    actionPlanId,
    state,
    summary,
    updatedAt: new Date().toISOString(),
  };
}

export async function runAgentRuntimeCycle(
  planner: AgentPlanner,
  executor: AgentExecutor,
  verifier: AgentVerifier,
  input: PlannerInput & VerificationInput,
): Promise<{
  checkpoints: AgentRuntimeCheckpoint[];
  execution: ExecutionInput;
  verification: { passed: boolean; summary: string };
}> {
  const checkpoints: AgentRuntimeCheckpoint[] = [
    checkpoint(input.actionPlanId, "planning", "Planner received the action plan."),
  ];

  const execution = await planner.plan(input);
  checkpoints.push(
    checkpoint(
      input.actionPlanId,
      input.approvalRequired ? "awaiting-approval" : "executing",
      input.approvalRequired
        ? "Plan staged for approval before execution."
        : "Plan moved directly into execution.",
    ),
  );

  const executionResult = await executor.execute(execution);
  checkpoints.push(checkpoint(input.actionPlanId, "verifying", executionResult.summary));

  const verification = await verifier.verify(input);
  checkpoints.push(
    checkpoint(
      input.actionPlanId,
      verification.passed ? "completed" : "failed",
      verification.summary,
    ),
  );

  return {
    checkpoints,
    execution,
    verification,
  };
}
