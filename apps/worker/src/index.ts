export type WorkerJobKind =
  | "telemetry-flush"
  | "billing-rollup"
  | "notification-fanout"
  | "action-dispatch"
  | "action-retry";

export interface WorkerJobEnvelope<TPayload = Record<string, unknown>> {
  id: string;
  kind: WorkerJobKind;
  payload: TPayload;
  queuedAt: string;
  attempts?: number;
}

export interface WorkerJobResult {
  jobId: string;
  status: "completed" | "retrying" | "failed";
  summary: string;
  retryAt?: string;
}

export interface WorkerHandlerContext {
  now?: () => Date;
}

export type WorkerJobHandler<TPayload = Record<string, unknown>> = (
  job: WorkerJobEnvelope<TPayload>,
  context: WorkerHandlerContext,
) => Promise<WorkerJobResult> | WorkerJobResult;

export interface WorkerQueue {
  enqueue(job: WorkerJobEnvelope): void;
  dequeue(): WorkerJobEnvelope | undefined;
  size(): number;
  snapshot(): WorkerJobEnvelope[];
}

const defaultNow = () => new Date();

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
