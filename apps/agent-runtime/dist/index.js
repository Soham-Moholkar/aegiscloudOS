// Helper to produce a timestamped `AgentRuntimeCheckpoint`. Keeps the
// checkpoint creation logic in one place to ensure consistent timestamps
// and field ordering.
function checkpoint(actionPlanId, state, summary) {
    return {
        actionPlanId,
        state,
        summary,
        // Record the checkpoint time in ISO-8601 (UTC) for portability.
        updatedAt: new Date().toISOString(),
    };
}
export async function runAgentRuntimeCycle(planner, executor, verifier, input) {
    // Begin the cycle: record that planning has started.
    const checkpoints = [
        checkpoint(input.actionPlanId, "planning", "Planner received the action plan."),
    ];
    // Run the planner to produce an execution plan. The planner may be
    // synchronous or asynchronous; await covers both cases.
    const execution = await planner.plan(input);
    // If approval is required, mark the checkpoint as awaiting approval
    // otherwise transition into execution immediately.
    checkpoints.push(checkpoint(input.actionPlanId, input.approvalRequired ? "awaiting-approval" : "executing", input.approvalRequired
        ? "Plan staged for approval before execution."
        : "Plan moved directly into execution."));
    // Execute the generated plan. The executor returns a small summary that
    // is recorded and later used to inform verification.
    const executionResult = await executor.execute(execution);
    checkpoints.push(checkpoint(input.actionPlanId, "verifying", executionResult.summary));
    // Run verification using the original input's expected outcome and
    // collect pass/fail state and summary.
    const verification = await verifier.verify(input);
    checkpoints.push(checkpoint(input.actionPlanId, verification.passed ? "completed" : "failed", verification.summary));
    // Return the collected checkpoints, the execution plan, and verification
    // result so callers can display progress and final outcome.
    return {
        checkpoints,
        execution,
        verification,
    };
}
//# sourceMappingURL=index.js.map