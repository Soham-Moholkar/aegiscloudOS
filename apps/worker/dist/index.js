/*
 * Annotated worker runtime bundle.
 *
 * This file provides a tiny in-memory queue and a pluggable handler
 * surface for running background jobs during tests and local runs. It is
 * intentionally small and synchronous-friendly to make it easy to reason
 * about in unit tests.
 */

// Default time provider; overridable via handler context for deterministic tests.
const defaultNow = () => new Date();

// Create a simple FIFO in-memory worker queue. This is useful for local
// testing and examples; production systems should use a durable queue.
export function createInMemoryWorkerQueue(initialJobs = []) {
    const queue = [...initialJobs];
    return {
        enqueue(job) {
            queue.push(job);
        },
        dequeue() {
            return queue.shift();
        },
        size() {
            return queue.length;
        },
        snapshot() {
            return [...queue];
        },
    };
}

// Default handler used when no custom handlers are provided. It returns
// meaningful, deterministic results appropriate for testing and local
// development. Real systems should register real handlers for each job kind.
function defaultWorkerHandler(job, context) {
    const now = context.now ?? defaultNow;
    switch (job.kind) {
        case "telemetry-flush":
            return {
                jobId: job.id,
                status: "completed",
                summary: "Telemetry batches flushed into durable storage.",
            };
        case "billing-rollup":
            return {
                jobId: job.id,
                status: "completed",
                summary: "Billing rollup completed for the current aggregation window.",
            };
        case "notification-fanout":
            return {
                jobId: job.id,
                status: "completed",
                summary: "Unread counters and notification payloads were refreshed.",
            };
        case "action-retry":
            return {
                jobId: job.id,
                status: "retrying",
                summary: "Action retry requeued for the next worker attempt.",
                // Example retry scheduling: 60 seconds from now.
                retryAt: new Date(now().getTime() + 60_000).toISOString(),
            };
        case "action-dispatch":
            return {
                jobId: job.id,
                status: "completed",
                summary: "Action dispatch handed execution to the agent runtime boundary.",
            };
        default:
            return {
                jobId: job.id,
                status: "failed",
                summary: `Unsupported worker job kind: ${String(job.kind)}`,
            };
    }
}

// Run a single worker job resolving the handler from `options.handlers`
// with a fallback to `defaultWorkerHandler`.
export async function runWorkerJob(job, options = {}) {
    const handler = options.handlers?.[job.kind] ?? defaultWorkerHandler;
    return handler(job, options.context ?? {});
}

// Drain the provided queue until empty, running each job in sequence.
export async function drainWorkerQueue(queue, options = {}) {
    const results = [];
    while (queue.size()) {
        const job = queue.dequeue();
        if (!job) {
            break;
        }
        results.push(await runWorkerJob(job, options));
    }
    return results;
}
//# sourceMappingURL=index.js.map