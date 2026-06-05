export type AgentRuntimeState = "idle" | "planning" | "awaiting-approval" | "executing" | "verifying" | "completed" | "failed";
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
    execute(input: ExecutionInput): Promise<{
        summary: string;
    }> | {
        summary: string;
    };
}
export interface AgentVerifier {
    verify(input: VerificationInput): Promise<{
        passed: boolean;
        summary: string;
    }> | {
        passed: boolean;
        summary: string;
    };
}
export declare function runAgentRuntimeCycle(planner: AgentPlanner, executor: AgentExecutor, verifier: AgentVerifier, input: PlannerInput & VerificationInput): Promise<{
    checkpoints: AgentRuntimeCheckpoint[];
    execution: ExecutionInput;
    verification: {
        passed: boolean;
        summary: string;
    };
}>;
//# sourceMappingURL=index.d.ts.map