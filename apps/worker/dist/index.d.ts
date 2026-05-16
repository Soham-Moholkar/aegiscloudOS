// Worker job kinds supported by the in-repo worker utilities. Handlers and
// callers switch on this string union to determine processing behavior.
export type WorkerJobKind = "telemetry-flush" | "billing-rollup" | "notification-fanout" | "action-dispatch" | "action-retry";

// Envelope wrapping a queued job. `TPayload` is generic so callers can
// provide typed payloads for specific job kinds.
export interface WorkerJobEnvelope<TPayload = Record<string, unknown>> {
    id: string;
    kind: WorkerJobKind;
    payload: TPayload;
    queuedAt: string;
    attempts?: number;
}

// Result returned by handlers, describing job outcome and optional retry scheduling.
export interface WorkerJobResult {
    jobId: string;
    status: "completed" | "retrying" | "failed";
    summary: string;
    retryAt?: string;
}

// Execution context injected into handlers (test hooks, time provider, etc.).
export interface WorkerHandlerContext {
    now?: () => Date;
}

// Handler signature: receives a job envelope and an execution context.
export type WorkerJobHandler<TPayload = Record<string, unknown>> = (job: WorkerJobEnvelope<TPayload>, context: WorkerHandlerContext) => Promise<WorkerJobResult> | WorkerJobResult;

// Minimal queue abstraction used by the utilities in this package.
export interface WorkerQueue {
    enqueue(job: WorkerJobEnvelope): void;
    dequeue(): WorkerJobEnvelope | undefined;
    size(): number;
    snapshot(): WorkerJobEnvelope[];
}

// Create a simple in-memory FIFO queue (useful for tests and local runs).
export declare function createInMemoryWorkerQueue(initialJobs?: WorkerJobEnvelope[]): WorkerQueue;

// Run a single worker job by resolving the appropriate handler and
// invoking it. Supports custom handlers via the `options` parameter.
export declare function runWorkerJob(job: WorkerJobEnvelope, options?: {
    context?: WorkerHandlerContext;
    handlers?: Partial<Record<WorkerJobKind, WorkerJobHandler>>;
}): Promise<WorkerJobResult>;

// Drain a queue by repeatedly dequeueing and running jobs until empty.
export declare function drainWorkerQueue(queue: WorkerQueue, options?: {
    context?: WorkerHandlerContext;
    handlers?: Partial<Record<WorkerJobKind, WorkerJobHandler>>;
}): Promise<WorkerJobResult[]>;
//# sourceMappingURL=index.d.ts.map