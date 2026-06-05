// Default time provider used by handlers when an injected `now` isn't
// supplied. Using a factory allows tests to override time deterministically.
const defaultNow = () => new Date();
// Simple FIFO in-memory queue implementation. Intended for local testing
// and lightweight scenarios; production systems would replace this with a
// durable queue (Redis, SQS, etc.). The implementation preserves the
// `WorkerQueue` interface so swapping implementations is straightforward.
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
// Default handler providing a no-op but meaningful result for each
// supported job kind. This is useful for tests and for environments where
// a real handler is not configured. Handlers should return a `WorkerJobResult`.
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
                // Example retry scheduling: 60 seconds from now. Concrete systems
                // should implement a backoff algorithm and persist retry scheduling.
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
export async function runWorkerJob(job, options = {}) {
    // Resolve the handler for this job kind, falling back to the built-in
    // `defaultWorkerHandler` when a custom handler is not supplied.
    const handler = options.handlers?.[job.kind] ?? defaultWorkerHandler;
    return handler(job, options.context ?? {});
}
export async function drainWorkerQueue(queue, options = {}) {
    // Drain the queue until empty, executing each job with `runWorkerJob`.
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