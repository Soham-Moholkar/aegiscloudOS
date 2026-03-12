export type AgentRuntimeState = "idle" | "planning" | "awaiting-approval" | "executing" | "verifying";
export interface AgentRuntimeCheckpoint {
    actionPlanId: string;
    state: AgentRuntimeState;
    updatedAt: string;
}
//# sourceMappingURL=index.d.ts.map