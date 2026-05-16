/**
 * Annotated declaration file for the Agent Runtime contract.
 * Every declaration is documented on the line(s) immediately above it.
 */

// Union type enumerating the possible high-level states of an agent runtime
export type AgentRuntimeState =
  // The runtime is idle and not processing any plan.
  | "idle"
  // The planner component is actively producing an execution plan.
  | "planning"
  // The plan has been produced but requires human or external approval.
  | "awaiting-approval"
  // The executor is actively running the plan steps.
  | "executing"
  // The verifier is checking outcomes after execution.
  | "verifying"
  // Execution and verification completed successfully.
  | "completed"
  // Execution or verification failed.
  | "failed";

// A checkpoint record emitted at notable points in the runtime cycle.
export interface AgentRuntimeCheckpoint {
    // Identifier of the action plan this checkpoint is associated with.
    actionPlanId: string;
    // The runtime state at the moment the checkpoint was recorded.
    state: AgentRuntimeState;
    // ISO-8601 timestamp when this checkpoint was created/updated.
    updatedAt: string;
    // Optional short human-readable summary for this checkpoint.
    summary?: string;
}

// Input provided to a planner to produce an execution plan.
export interface PlannerInput {
    // The action plan identifier the planner should base its work on.
    actionPlanId: string;
    // High-level objective or goal the planner should achieve.
    objective: string;
    // Whether the produced plan must be staged for approval before execution.
    approvalRequired: boolean;
}

// The execution description produced by the planner that the executor runs.
export interface ExecutionInput {
    // Repeats the action plan id for traceability between planning and execution.
    actionPlanId: string;
    // Ordered, textual steps that the executor should perform.
    steps: string[];
}

// Input provided to a verifier to assert whether the execution met expectations.
export interface VerificationInput {
    // Action plan id so verification can be attributed to the correct plan.
    actionPlanId: string;
    // Human-readable description of the expected outcome to validate.
    expectedOutcome: string;
}

// Planner interface: implementers convert a PlannerInput into an ExecutionInput.
export interface AgentPlanner {
    // The planner may return synchronously or as a Promise.
    plan(input: PlannerInput): Promise<ExecutionInput> | ExecutionInput;
}

// Executor interface: implementers perform the ordered steps and return a summary.
export interface AgentExecutor {
    // Execute the provided ExecutionInput; may be sync or async.
    execute(input: ExecutionInput): Promise<{ summary: string }> | { summary: string };
}

// Verifier interface: implementers check whether the expected outcome holds.
export interface AgentVerifier {
    // Verify the expected outcome and return pass/fail plus a short summary.
    verify(input: VerificationInput): Promise<{ passed: boolean; summary: string }> | { passed: boolean; summary: string };
}

/**
 * Convenience function that runs a full planner -> executor -> verifier cycle.
 *
 * Parameters:
 * - `planner`: an object implementing `AgentPlanner`.
 * - `executor`: an object implementing `AgentExecutor`.
 * - `verifier`: an object implementing `AgentVerifier`.
 * - `input`: must include both `PlannerInput` fields (for planning) and
 *   `VerificationInput` fields (for verification).
 *
 * Returns a Promise resolving to an object containing:
 * - `checkpoints`: an ordered array of `AgentRuntimeCheckpoint` records emitted
 *   during the cycle (planning, execution, verification, completion/failure).
 * - `execution`: the `ExecutionInput` produced by the planner.
 * - `verification`: the result from `verifier.verify` (passed boolean + summary).
 */
export declare function runAgentRuntimeCycle(
    planner: AgentPlanner,
    executor: AgentExecutor,
    verifier: AgentVerifier,
    input: PlannerInput & VerificationInput,
): Promise<{
    // Checkpoints recorded throughout the runtime cycle.
    checkpoints: AgentRuntimeCheckpoint[];
    // The execution plan produced by the planner.
    execution: ExecutionInput;
    // The verification result from the verifier.
    verification: {
        passed: boolean;
        summary: string;
    };
}>;
//# sourceMappingURL=index.d.ts.map