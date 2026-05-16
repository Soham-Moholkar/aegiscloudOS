// High-level states the agent runtime can be in during a full lifecycle.
// These string literals are used throughout the runtime to record and
// communicate progress (planning, execution, verification, etc.).
export type AgentRuntimeState =
  // No current work in progress.
  | "idle"
  // Planner is actively producing an execution plan from an action plan.
  | "planning"
  // Plan was created but requires manual or external approval before executing.
  | "awaiting-approval"
  // The executor is running the steps of the plan.
  | "executing"
  // Post-execution verification is running to assert expected outcomes.
  | "verifying"
  // The run completed and the verification passed.
  | "completed"
  // Either execution or verification failed.
  | "failed";

// A small audit/checkpoint record emitted at notable moments in the
// runtime cycle. Useful for diagnostics, UI progress display, and
// storing a concise timeline of what the runtime did for a particular plan.
export interface AgentRuntimeCheckpoint {
  // The id of the action plan this checkpoint relates to (traceability).
  actionPlanId: string;
  // The runtime state at the time of the checkpoint.
  state: AgentRuntimeState;
  // ISO-8601 formatted UTC timestamp when this checkpoint was recorded.
  updatedAt: string;
  // Optional short human-readable summary describing the checkpoint.
  summary?: string;
}

// Input provided to a planner implementation. The planner's responsibility
// is to convert high-level objectives into an ordered `ExecutionInput`.
export interface PlannerInput {
  // Identifier of the action plan being planned against.
  actionPlanId: string;
  // High-level objective or goal that should drive plan generation.
  objective: string;
  // When true, the produced plan should be staged for approval and not
  // executed automatically until approval is granted.
  approvalRequired: boolean;
}

// ExecutionInput represents the concrete execution plan produced by the
// planner. It contains an ordered list of steps for the executor to run.
export interface ExecutionInput {
  // Repeat of the action plan id for easy correlation in downstream logs.
  actionPlanId: string;
  // Ordered executable steps (textual descriptors) that the executor
  // will interpret and perform. Implementation-specific semantics.
  steps: string[];
}

// VerificationInput is passed to the verifier which asserts whether the
// execution produced the expected effects described by `expectedOutcome`.
export interface VerificationInput {
  // Action plan id so verification can be attributed to the correct plan.
  actionPlanId: string;
  // Human-friendly description of what should be true after execution.
  expectedOutcome: string;
}

// Planner interface: components implementing this convert a PlannerInput
// into an ExecutionInput. The implementation may be synchronous or
// asynchronous (hence the union return type).
export interface AgentPlanner {
  plan(input: PlannerInput): Promise<ExecutionInput> | ExecutionInput;
}

// Executor interface: given an ExecutionInput, executes the ordered steps
// and returns a small summary describing the high-level execution result.
export interface AgentExecutor {
  execute(input: ExecutionInput): Promise<{ summary: string }> | { summary: string };
}

// Verifier interface: checks whether the expected outcome described in
// VerificationInput holds. Returns a boolean `passed` and a human-friendly
// `summary` explaining the result.
export interface AgentVerifier {
  verify(input: VerificationInput): Promise<{ passed: boolean; summary: string }> | {
    passed: boolean;
    summary: string;
  };
}

// Helper to produce a timestamped `AgentRuntimeCheckpoint`. Keeps the
// checkpoint creation logic in one place to ensure consistent timestamps
// and field ordering.
function checkpoint(
  actionPlanId: string,
  state: AgentRuntimeState,
  summary?: string,
): AgentRuntimeCheckpoint {
  return {
    actionPlanId,
    state,
    summary,
    // Record the checkpoint time in ISO-8601 (UTC) for portability.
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
  // Begin the cycle: record that planning has started.
  const checkpoints: AgentRuntimeCheckpoint[] = [
    checkpoint(input.actionPlanId, "planning", "Planner received the action plan."),
  ];

  // Run the planner to produce an execution plan. The planner may be
  // synchronous or asynchronous; await covers both cases.
  const execution = await planner.plan(input);

  // If approval is required, mark the checkpoint as awaiting approval
  // otherwise transition into execution immediately.
  checkpoints.push(
    checkpoint(
      input.actionPlanId,
      input.approvalRequired ? "awaiting-approval" : "executing",
      input.approvalRequired
        ? "Plan staged for approval before execution."
        : "Plan moved directly into execution.",
    ),
  );

  // Execute the generated plan. The executor returns a small summary that
  // is recorded and later used to inform verification.
  const executionResult = await executor.execute(execution);
  checkpoints.push(checkpoint(input.actionPlanId, "verifying", executionResult.summary));

  // Run verification using the original input's expected outcome and
  // collect pass/fail state and summary.
  const verification = await verifier.verify(input);
  checkpoints.push(
    checkpoint(
      input.actionPlanId,
      verification.passed ? "completed" : "failed",
      verification.summary,
    ),
  );

  // Return the collected checkpoints, the execution plan, and verification
  // result so callers can display progress and final outcome.
  return {
    checkpoints,
    execution,
    verification,
  };
}
