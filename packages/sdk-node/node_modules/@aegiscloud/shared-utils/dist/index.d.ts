export declare function createCorrelationId(prefix?: string): string;
export declare function sleep(ms: number): Promise<void>;
export declare function chunkArray<T>(items: T[], size: number): T[][];
export declare function withRetry<T>(task: () => Promise<T>, retries: number, delayMs: number): Promise<T>;
export declare function toIsoTimestamp(input?: Date | string): string;
export declare function normalizeBaseUrl(baseUrl?: string): string;
export declare function buildApiUrl(baseUrl: string | undefined, path: string): string;
export declare function mergeProperties<T extends Record<string, unknown>>(base: T, extra?: Record<string, unknown>): T & Record<string, unknown>;
export declare class HttpError extends Error {
    readonly status: number;
    readonly body: string;
    constructor(status: number, body: string);
}
interface PostJsonOptions {
    body: unknown;
    headers?: Record<string, string>;
    fetcher?: typeof fetch;
    retry?: {
        retries?: number;
        delayMs?: number;
    };
}
export declare function postJson<T>(url: string, options: PostJsonOptions): Promise<T>;
export {};
//# sourceMappingURL=index.d.ts.map