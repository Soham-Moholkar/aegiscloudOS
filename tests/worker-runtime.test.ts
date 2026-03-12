import { describe, expect, it } from "vitest";

import {
  createInMemoryWorkerQueue,
  drainWorkerQueue,
  runWorkerJob,
} from "../apps/worker/src/index";
import { runAgentRuntimeCycle } from "../apps/agent-runtime/src/index";

describe("worker boundary", () => {
  it("drains queued jobs through typed handlers", async () => {
    const queue = createInMemoryWorkerQueue([
      {
        id: "job_telemetry",
        kind: "telemetry-flush",
        payload: { window: "5m" },
        queuedAt: "2026-03-12T00:00:00.000Z",
      },
      {
        id: "job_retry",
        kind: "action-retry",
        payload: { actionPlanId: "plan_123" },
        queuedAt: "2026-03-12T00:01:00.000Z",
      },
    ]);

    const results = await drainWorkerQueue(queue, {
      context: {
        now: () => new Date("2026-03-12T00:00:00.000Z"),
      },
    });

    expect(queue.size()).toBe(0);
    expect(results).toEqual([
      expect.objectContaining({
        jobId: "job_telemetry",
        status: "completed",
      }),
      expect.objectContaining({
        jobId: "job_retry",
        status: "retrying",
        retryAt: "2026-03-12T00:01:00.000Z",
      }),
    ]);
  });

  it("supports handler overrides for richer queue behavior", async () => {
    const result = await runWorkerJob(
      {
        id: "job_custom",
        kind: "notification-fanout",
        payload: { unread: 4 },
        queuedAt: "2026-03-12T00:00:00.000Z",
      },
      {
        handlers: {
          "notification-fanout": (job) => ({
            jobId: job.id,
            status: "completed",
            summary: "Notification fan-out executed through the override path.",
          }),
        },
      },
    );

    expect(result.summary).toContain("override");
  });
});

describe("agent runtime boundary", () => {
  it("walks the plan, execute, and verify cycle into checkpoints", async () => {
    const result = await runAgentRuntimeCycle(
      {
        plan: (input) => ({
          actionPlanId: input.actionPlanId,
          steps: ["validate blast radius", "execute remediation"],
        }),
      },
      {
        execute: () => ({ summary: "Execution finished without retry." }),
      },
      {
        verify: () => ({ passed: true, summary: "Verification passed." }),
      },
      {
        actionPlanId: "plan_runtime_123",
        objective: "Reduce API latency on checkout search.",
        approvalRequired: false,
        expectedOutcome: "p95 latency returns below 240ms.",
      },
    );

    expect(result.execution.steps).toHaveLength(2);
    expect(result.verification.passed).toBe(true);
    expect(result.checkpoints.map((checkpoint) => checkpoint.state)).toEqual([
      "planning",
      "executing",
      "verifying",
      "completed",
    ]);
  });
});
