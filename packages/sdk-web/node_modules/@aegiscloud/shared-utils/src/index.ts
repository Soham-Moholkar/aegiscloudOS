import type { JsonObject, RequestContext, RetryPolicy } from "@aegiscloud/shared-types";

const RETRYABLE_HTTP_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);
const REQUEST_CONTEXT_PROPERTY_KEYS = [
  "region",
  "countryCode",
  "city",
  "latitude",
  "longitude",
  "providerRegion",
  "entityType",
  "entityId",
  "parentEntityId",
  "serviceName",
  "processName",
  "hostName",
  "clusterName",
  "route",
  "topologyTags",
] as const;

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

export class HttpError extends Error {
  readonly status: number;
  readonly body: string;
  readonly retryable: boolean;

  constructor(status: number, body: string, retryable = RETRYABLE_HTTP_STATUSES.has(status)) {
    super(`HTTP request failed with status ${status}`);
    this.name = "HttpError";
    this.status = status;
    this.body = body;
    this.retryable = retryable;
  }
}

export class TimeoutError extends Error {
  constructor(message = "HTTP request timed out.") {
    super(message);
    this.name = "TimeoutError";
  }
}

export function createCorrelationId(prefix = "corr"): string {
  const suffix =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID().replace(/-/g, "")
      : `${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  return `${prefix}_${suffix}`;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function chunkArray<T>(items: T[], size: number): T[][] {
  if (size <= 0) {
    throw new Error("chunk size must be greater than zero");
  }

  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

export function normalizeRetryPolicy(policy: Partial<RetryPolicy> = {}): ResolvedRetryPolicy {
  const retries = clampInteger(policy.retries ?? 2, 0, 10);
  const delayMs = clampInteger(policy.delayMs ?? 250, 0, 60_000);
  const maxDelayMs = clampInteger(policy.maxDelayMs ?? Math.max(delayMs, 5_000), 0, 60_000);
  const backoffMultiplier = Math.max(1, policy.backoffMultiplier ?? 2);
  const jitterRatio = clampNumber(policy.jitterRatio ?? 0, 0, 1);

  return {
    retries,
    delayMs,
    maxDelayMs,
    backoffMultiplier,
    jitterRatio,
  };
}

function computeRetryDelay(policy: ResolvedRetryPolicy, attempt: number): number {
  const exponentialDelay = policy.delayMs * policy.backoffMultiplier ** attempt;
  const cappedDelay = Math.min(exponentialDelay, policy.maxDelayMs);
  const jitter = cappedDelay * policy.jitterRatio * Math.random();
  return Math.round(cappedDelay + jitter);
}

export async function withRetry<T>(
  task: () => Promise<T>,
  retriesOrOptions: number | RetryOptions = 2,
  delayMs = 250,
): Promise<T> {
  const retryOptions =
    typeof retriesOrOptions === "number"
      ? ({ retries: retriesOrOptions, delayMs } satisfies RetryOptions)
      : retriesOrOptions;
  const policy = normalizeRetryPolicy(retryOptions);
  const shouldRetry = retryOptions.shouldRetry ?? isRetryableError;
  let lastError: unknown;

  for (let attempt = 0; attempt <= policy.retries; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
      if (attempt === policy.retries || !shouldRetry(error, attempt)) {
        break;
      }
      await sleep(computeRetryDelay(policy, attempt));
    }
  }

  throw lastError instanceof Error ? lastError : new Error("retry task failed");
}

export function toIsoTimestamp(input?: Date | string): string {
  if (!input) {
    return new Date().toISOString();
  }

  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      throw new Error("Invalid Date provided for timestamp serialization.");
    }
    return input.toISOString();
  }

  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid timestamp string: ${input}`);
  }
  return parsed.toISOString();
}

export function normalizeBaseUrl(baseUrl?: string): string {
  if (!baseUrl) {
    return "";
  }

  const trimmed = baseUrl.trim();
  if (!trimmed) {
    return "";
  }

  return trimmed.endsWith("/") ? trimmed.slice(0, -1) : trimmed;
}

export function buildApiUrl(baseUrl: string | undefined, path: string): string {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl);
  if (!normalizedBaseUrl) {
    return path;
  }

  return `${normalizedBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export function mergeProperties<T extends Record<string, unknown>>(
  base: T,
  extra?: Record<string, unknown>,
): T & Record<string, unknown> {
  return {
    ...base,
    ...(extra ?? {}),
  };
}

export function pickContextProperties(context?: Partial<RequestContext>): JsonObject {
  const properties: JsonObject = {};
  if (!context) {
    return properties;
  }

  for (const key of REQUEST_CONTEXT_PROPERTY_KEYS) {
    const value = context[key];
    if (value !== undefined) {
      properties[key] = value;
    }
  }

  return properties;
}

export function mergeContextIntoProperties(
  base: JsonObject = {},
  ...contexts: Array<Partial<RequestContext> | undefined>
): JsonObject {
  const mergedContext: JsonObject = {};
  for (const context of contexts) {
    Object.assign(mergedContext, pickContextProperties(context));
  }

  return {
    ...mergedContext,
    ...base,
  };
}

export function estimateJsonByteLength(value: unknown): number {
  const serialized = JSON.stringify(value);
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(serialized).length;
  }
  if (typeof Blob !== "undefined") {
    return new Blob([serialized]).size;
  }
  return serialized.length;
}

export function clampInteger(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, Math.trunc(value)));
}

export function clampNumber(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return String(error);
}

export function isRetryableError(error: unknown): boolean {
  if (error instanceof HttpError) {
    return error.retryable;
  }
  if (error instanceof TimeoutError) {
    return true;
  }
  if (error instanceof Error) {
    return true;
  }
  return false;
}

function createRequestSignal(
  timeoutMs?: number,
  externalSignal?: AbortSignal,
): {
  signal?: AbortSignal;
  cleanup: () => void;
} {
  const canAbort = typeof AbortController !== "undefined";
  if (!canAbort && !externalSignal) {
    return {
      cleanup: () => undefined,
    };
  }

  const controller = canAbort ? new AbortController() : undefined;
  const signal = controller?.signal ?? externalSignal;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const abortWithReason = (reason?: unknown) => {
    if (controller && !controller.signal.aborted) {
      controller.abort(reason);
    }
  };

  const onAbort = () => {
    abortWithReason(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      abortWithReason(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onAbort, { once: true });
    }
  }

  if (controller && timeoutMs && timeoutMs > 0) {
    timeoutId = setTimeout(() => {
      abortWithReason(new TimeoutError());
    }, timeoutMs);
  }

  return {
    signal,
    cleanup: () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (externalSignal) {
        externalSignal.removeEventListener("abort", onAbort);
      }
    },
  };
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

export async function postJson<T>(url: string, options: PostJsonOptions): Promise<T> {
  const fetcher = options.fetcher ?? globalThis.fetch;
  if (!fetcher) {
    throw new Error("No fetch implementation is available.");
  }

  return withRetry(
    async () => {
      const { signal, cleanup } = createRequestSignal(options.timeoutMs, options.signal);
      try {
        const response = await fetcher(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(options.headers ?? {}),
          },
          body: JSON.stringify(options.body),
          keepalive: options.keepalive,
          signal,
        });

        const rawText = await response.text();
        if (!response.ok) {
          throw new HttpError(response.status, rawText);
        }
        if (!rawText) {
          throw new Error("Expected a JSON response body but received an empty response.");
        }

        try {
          return JSON.parse(rawText) as T;
        } catch (error) {
          throw new Error(
            `Failed to parse JSON response: ${toErrorMessage(error)}`,
          );
        }
      } catch (error) {
        if (isAbortError(error)) {
          throw new TimeoutError();
        }
        throw error;
      } finally {
        cleanup();
      }
    },
    options.retry ?? {},
  );
}
