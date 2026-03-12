export function createCorrelationId(prefix = "corr") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
export function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
export function chunkArray(items, size) {
    if (size <= 0) {
        throw new Error("chunk size must be greater than zero");
    }
    const chunks = [];
    for (let index = 0; index < items.length; index += size) {
        chunks.push(items.slice(index, index + size));
    }
    return chunks;
}
export async function withRetry(task, retries, delayMs) {
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
        try {
            return await task();
        }
        catch (error) {
            lastError = error;
            if (attempt === retries) {
                break;
            }
            await sleep(delayMs * (attempt + 1));
        }
    }
    throw lastError instanceof Error ? lastError : new Error("retry task failed");
}
export function toIsoTimestamp(input) {
    if (!input) {
        return new Date().toISOString();
    }
    if (input instanceof Date) {
        return input.toISOString();
    }
    return new Date(input).toISOString();
}
export function normalizeBaseUrl(baseUrl) {
    if (!baseUrl) {
        return "";
    }
    return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}
export function buildApiUrl(baseUrl, path) {
    const normalizedBaseUrl = normalizeBaseUrl(baseUrl);
    if (!normalizedBaseUrl) {
        return path;
    }
    return `${normalizedBaseUrl}${path}`;
}
export function mergeProperties(base, extra) {
    return {
        ...base,
        ...(extra ?? {}),
    };
}
export class HttpError extends Error {
    status;
    body;
    constructor(status, body) {
        super(`HTTP request failed with status ${status}`);
        this.name = "HttpError";
        this.status = status;
        this.body = body;
    }
}
export async function postJson(url, options) {
    const fetcher = options.fetcher ?? globalThis.fetch;
    if (!fetcher) {
        throw new Error("No fetch implementation is available.");
    }
    const retries = options.retry?.retries ?? 2;
    const delayMs = options.retry?.delayMs ?? 250;
    return withRetry(async () => {
        const response = await fetcher(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(options.headers ?? {}),
            },
            body: JSON.stringify(options.body),
        });
        if (!response.ok) {
            throw new HttpError(response.status, await response.text());
        }
        return (await response.json());
    }, retries, delayMs);
}
//# sourceMappingURL=index.js.map