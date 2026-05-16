import type { JsonObject, RequestContext, RetryPolicy } from "@aegiscloud/shared-types";
export interface ResolvedRetryPolicy extends RetryPolicy {
    maxDelayMs: number;
    backoffMultiplier: number;
    jitterRatio: number;
}
interface RetryOptions extends Partial<RetryPolicy> {
    shouldRetry?: (error: unknown, attempt: number) => boolean;
}
interface PostJsonOptions {
    body: unknown;
    headers?: Record<string, string>;
    fetcher?: typeof fetch;
    keepalive?: boolean;
    signal?: AbortSignal;
    timeoutMs?: number;
    retry?: RetryOptions;
}
export declare class HttpError extends Error {
    readonly status: number;
    readonly body: string;
    readonly retryable: boolean;
    constructor(status: number, body: string, retryable?: boolean);
}
export declare class TimeoutError extends Error {
    constructor(message?: string);
}
export declare function createCorrelationId(prefix?: string): string;
export declare function sleep(ms: number): Promise<void>;
export declare function chunkArray<T>(items: T[], size: number): T[][];
export declare function normalizeRetryPolicy(policy?: Partial<RetryPolicy>): ResolvedRetryPolicy;
export declare function withRetry<T>(task: () => Promise<T>, retriesOrOptions?: number | RetryOptions, delayMs?: number): Promise<T>;
export declare function toIsoTimestamp(input?: Date | string): string;
export declare function normalizeBaseUrl(baseUrl?: string): string;
export declare function buildApiUrl(baseUrl: string | undefined, path: string): string;
export declare function mergeProperties<T extends Record<string, unknown>>(base: T, extra?: Record<string, unknown>): T & Record<string, unknown>;
export declare function pickContextProperties(context?: Partial<RequestContext>): JsonObject;
export declare function mergeContextIntoProperties(base?: JsonObject, ...contexts: Array<Partial<RequestContext> | undefined>): JsonObject;
export declare function estimateJsonByteLength(value: unknown): number;
export declare function clampInteger(value: number, minimum: number, maximum: number): number;
export declare function clampNumber(value: number, minimum: number, maximum: number): number;
export declare function toErrorMessage(error: unknown): string;
export declare function isRetryableError(error: unknown): boolean;
export declare function postJson<T>(url: string, options: PostJsonOptions): Promise<T>;
export {};
//# sourceMappingURL=index.d.ts.map