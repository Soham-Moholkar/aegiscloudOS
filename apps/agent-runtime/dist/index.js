/*
 * Annotated runtime bundle (compiled JS). This file contains a small
 * orchestration helper that runs a planner -> executor -> verifier
 * lifecycle and emits lightweight checkpoints for tracing progress.
 */

// Create a timestamped checkpoint object used to record progress during the
// runtime cycle. Kept as a small helper to ensure consistent shape and
// timestamp formatting.
function checkpoint(actionPlanId, state, summary) {
    return {
        actionPlanId,
        state,
        summary,
        updatedAt: new Date().toISOString(),
    };
}

// Runs the full planner->executor->verifier cycle. The planner, executor and
// verifier are passed as pluggable objects so the runtime is agnostic to the
// concrete implementations (synchronous or asynchronous implementations are
// both supported because we await their results).
export async function runAgentRuntimeCycle(planner, executor, verifier, input) {
    // Record that planning has begun for the provided action plan id.
    const checkpoints = [
        checkpoint(input.actionPlanId, "planning", "Planner received the action plan."),
    ];

    // Ask the planner to produce an execution plan; await covers both sync
    // and async implementations.
    const execution = await planner.plan(input);

    // If the plan requires approval, transition to awaiting-approval
    // otherwise proceed directly to execution.
    checkpoints.push(checkpoint(input.actionPlanId, input.approvalRequired ? "awaiting-approval" : "executing", input.approvalRequired
        ? "Plan staged for approval before execution."
        : "Plan moved directly into execution."));

    // Execute the plan and record the summary returned by the executor.
    const executionResult = await executor.execute(execution);
    checkpoints.push(checkpoint(input.actionPlanId, "verifying", executionResult.summary));

    // Run verification and emit a final checkpoint indicating pass/fail.
    const verification = await verifier.verify(input);
    checkpoints.push(checkpoint(input.actionPlanId, verification.passed ? "completed" : "failed", verification.summary));

    // Return the timeline of checkpoints plus the produced execution plan
    // and the verification result so callers can inspect and display them.
    return {
        checkpoints,
        execution,
        verification,
    };
}
//# sourceMappingURL=index.js.map