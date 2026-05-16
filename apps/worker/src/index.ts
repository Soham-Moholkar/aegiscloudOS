// Enumerates the supported worker job kinds. Handlers and the queue use this
// to determine how to process a job envelope.
export type WorkerJobKind =
  // Persist in-memory telemetry batches into durable storage.
  | "telemetry-flush"
  // Perform billing aggregation/rollup for a time window.
  | "billing-rollup"
  // Fan out notifications to subscribers / update unread counters.
  | "notification-fanout"
  // Dispatch a high-level action to the agent runtime for execution.
  | "action-dispatch"
  // Re-enqueue or trigger a retry for a previously failed action.
  | "action-retry";

// Envelope wrapper for a queued worker job. The generic `TPayload` allows
// payloads to carry typed data specific to each job kind.
export interface WorkerJobEnvelope<TPayload = Record<string, unknown>> {
  // Unique job identifier (UUID or similar).
  id: string;
  // Job kind used to choose the handler.
  kind: WorkerJobKind;
  // Implementation-specific payload consumed by the handler.
  payload: TPayload;
  // ISO-8601 timestamp when the job was queued.
  queuedAt: string;
  // Optional number of attempts already performed (for retries/backoff).
  attempts?: number;
}

// Result returned by a worker handler describing the job outcome.
export interface WorkerJobResult {
  // The originating job id this result relates to.
  jobId: string;
  // Short status enum: completed, retrying (schedule again), or failed.
  status: "completed" | "retrying" | "failed";
  // Human-friendly summary describing what happened.
  summary: string;
  // When `status` is `retrying`, `retryAt` may contain the ISO timestamp
  // when the job should be re-attempted.
  retryAt?: string;
}

// Execution context passed to handlers. Allows injecting a `now` function
// (useful for deterministic tests) or other cross-cutting utilities.
export interface WorkerHandlerContext {
  now?: () => Date;
}

// Signature for job handlers. Receives the job envelope and a context,
// may return either sync or async results.
export type WorkerJobHandler<TPayload = Record<string, unknown>> = (
  job: WorkerJobEnvelope<TPayload>,
  context: WorkerHandlerContext,
) => Promise<WorkerJobResult> | WorkerJobResult;

// Minimal in-memory queue interface used by the worker utilities and tests.
export interface WorkerQueue {
  enqueue(job: WorkerJobEnvelope): void;
  dequeue(): WorkerJobEnvelope | undefined;
  size(): number;
  snapshot(): WorkerJobEnvelope[];
}

// Default time provider used by handlers when an injected `now` isn't
// supplied. Using a factory allows tests to override time deterministically.
const defaultNow = () => new Date();

// Simple FIFO in-memory queue implementation. Intended for local testing
// and lightweight scenarios; production systems would replace this with a
// durable queue (Redis, SQS, etc.). The implementation preserves the
// `WorkerQueue` interface so swapping implementations is straightforward.
export function createInMemoryWorkerQueue(initialJobs: WorkerJobEnvelope[] = []): WorkerQueue {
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
function defaultWorkerHandler(
  job: WorkerJobEnvelope,
  context: WorkerHandlerContext,
): WorkerJobResult {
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

export async function runWorkerJob(
  job: WorkerJobEnvelope,
  options: {
    context?: WorkerHandlerContext;
    handlers?: Partial<Record<WorkerJobKind, WorkerJobHandler>>;
  } = {},
): Promise<WorkerJobResult> {
  // Resolve the handler for this job kind, falling back to the built-in
  // `defaultWorkerHandler` when a custom handler is not supplied.
  const handler = options.handlers?.[job.kind] ?? defaultWorkerHandler;
  return handler(job, options.context ?? {});
}

export async function drainWorkerQueue(
  queue: WorkerQueue,
  options: {
    context?: WorkerHandlerContext;
    handlers?: Partial<Record<WorkerJobKind, WorkerJobHandler>>;
  } = {},
): Promise<WorkerJobResult[]> {
  // Drain the queue until empty, executing each job with `runWorkerJob`.
  const results: WorkerJobResult[] = [];
  while (queue.size()) {
    const job = queue.dequeue();
    if (!job) {
      break;
    }
    results.push(await runWorkerJob(job, options));
  }
  return results;
}
