function checkpoint(actionPlanId, state, summary) {
    return {
        actionPlanId,
        state,
        summary,
        updatedAt: new Date().toISOString(),
    };
}
export async function runAgentRuntimeCycle(planner, executor, verifier, input) {
    const checkpoints = [
        checkpoint(input.actionPlanId, "planning", "Planner received the action plan."),
    ];
    const execution = await planner.plan(input);
    checkpoints.push(checkpoint(input.actionPlanId, input.approvalRequired ? "awaiting-approval" : "executing", input.approvalRequired
        ? "Plan staged for approval before execution."
        : "Plan moved directly into execution."));
    const executionResult = await executor.execute(execution);
    checkpoints.push(checkpoint(input.actionPlanId, "verifying", executionResult.summary));
    const verification = await verifier.verify(input);
    checkpoints.push(checkpoint(input.actionPlanId, verification.passed ? "completed" : "failed", verification.summary));
    return {
        checkpoints,
        execution,
        verification,
    };
}
//# sourceMappingURL=index.js.map