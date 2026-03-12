export type WorkerJobKind = "telemetry-flush" | "billing-rollup" | "action-dispatch";
export interface WorkerJobEnvelope<TPayload = Record<string, unknown>> {
    id: string;
    kind: WorkerJobKind;
    payload: TPayload;
    queuedAt: string;
}
//# sourceMappingURL=index.d.ts.map