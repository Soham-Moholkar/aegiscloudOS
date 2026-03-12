export type WorkerJobKind = "telemetry-flush" | "billing-rollup" | "notification-fanout" | "action-dispatch" | "action-retry";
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
export type WorkerJobHandler<TPayload = Record<string, unknown>> = (job: WorkerJobEnvelope<TPayload>, context: WorkerHandlerContext) => Promise<WorkerJobResult> | WorkerJobResult;
export interface WorkerQueue {
    enqueue(job: WorkerJobEnvelope): void;
    dequeue(): WorkerJobEnvelope | undefined;
    size(): number;
    snapshot(): WorkerJobEnvelope[];
}
export declare function createInMemoryWorkerQueue(initialJobs?: WorkerJobEnvelope[]): WorkerQueue;
export declare function runWorkerJob(job: WorkerJobEnvelope, options?: {
    context?: WorkerHandlerContext;
    handlers?: Partial<Record<WorkerJobKind, WorkerJobHandler>>;
}): Promise<WorkerJobResult>;
export declare function drainWorkerQueue(queue: WorkerQueue, options?: {
    context?: WorkerHandlerContext;
    handlers?: Partial<Record<WorkerJobKind, WorkerJobHandler>>;
}): Promise<WorkerJobResult[]>;
//# sourceMappingURL=index.d.ts.map