# SDK Modules

The SDK family is one of the most important parts of the repo because it explains how AegisCloud collects signal from browsers, servers, Python services, AI workloads, recommendation systems, and billing workflows.

## Package Stack

The package stack is intentionally layered:

1. shared foundations define contracts, types, and utilities
2. transport clients send batches to the control plane
3. domain helpers sit on top of transport clients and emit specialized events

In practice:

`contracts` + `shared-types` + `shared-utils`

-> `sdk-web`, `sdk-node`, `sdk-python`

-> `sdk-ai-core`, `sdk-recsys`, `sdk-billing-metering`

## Package Inventory

| Directory | Import / package name | Role | Important exports / behavior |
| --- | --- | --- | --- |
| `packages/contracts` | `@aegiscloud/contracts` | Zod-backed wire contracts | telemetry schemas, AI event schema, recsys schema, billing schemas, action plan schema |
| `packages/shared-types` | `@aegiscloud/shared-types` | portable TS types | client config, retry policy, request context, telemetry payloads, AI/recsys/billing input types |
| `packages/shared-utils` | `@aegiscloud/shared-utils` | transport and runtime helpers | retry logic, POST JSON helper, timeout handling, batch splitting, correlation IDs, timestamp normalization |
| `packages/sdk-web` | `@aegiscloud/sdk-web` | browser telemetry client | `initAegisWeb`, `AegisWebClient`, route tracker, browser error and funnel helpers, persisted queue option |
| `packages/sdk-node` | `@aegiscloud/sdk-node` | server telemetry client | `createAegisNodeClient`, request-context propagation, API latency tracking, service health, deployment annotations, usage metering |
| `packages/sdk-python` | `aegiscloud-sdk` | Python telemetry client | `AegisClient`, typed event and metric submission, retry-aware chunking, injectable transport |
| `packages/sdk-ai-core` | `@aegiscloud/sdk-ai-core` | AI instrumentation helper | `createAegisAICore`, `createModelEvent`, token usage, cache metadata, fallback and tool-call tracking |
| `packages/sdk-recsys` | `@aegiscloud/sdk-recsys` | recommendation instrumentation helper | impression, click, conversion, freshness, and experiment outcome helpers |
| `packages/sdk-billing-metering` | `@aegiscloud/sdk-billing-metering` | billing and metering helper | usage, meter records, budget alerts, forecast markers |

## Shared Foundations In Detail

### `contracts`

Why it exists:

- keeps payload structure explicit
- centralizes validation rules
- lets higher-level SDKs parse and validate before transport

Important schema families:

- telemetry events and batches
- web route performance, browser errors, session summary, funnel steps
- service health, deployment annotations, incident markers
- AI core events
- recsys events and conversions
- billing usage, meter, budget, and forecast events
- action plan summary shape

### `shared-types`

Why it exists:

- creates a stable portable type layer across packages
- avoids duplicating config and event-shape interfaces

Important type families:

- `ClientScope`
- `RetryPolicy`
- `WebClientConfig`
- `NodeClientConfig`
- `RequestContext`
- `TelemetryEventPayload`
- AI, recsys, billing, and runtime helper input types

### `shared-utils`

Why it exists:

- centralizes transport concerns
- keeps retry, timeout, and correlation logic consistent

Important helpers:

- `postJson()`
- `withRetry()`
- `normalizeRetryPolicy()`
- `createCorrelationId()`
- `estimateJsonByteLength()`
- `toIsoTimestamp()`
- `buildApiUrl()`

## Transport Clients

### `sdk-web`

Primary job:

- send browser-safe telemetry with a publishable key

Notable behaviors from `packages/sdk-web/src/index.ts`:

- queueing and timed flushing
- flush on page hide / visibility change
- `Do Not Track` support
- optional persisted queue recovery via `localStorage`
- overflow strategies
- browser error and session-summary helpers
- funnel-step and route-performance helpers

### `sdk-node`

Primary job:

- send server-side telemetry with a secret key

Notable behaviors from `packages/sdk-node/src/index.ts`:

- `AsyncLocalStorage` request context propagation
- byte-aware batch splitting
- service health, deployment, incident, metric, and usage helpers
- optional process lifecycle flush
- deduplicated flush-in-flight handling

### `sdk-python`

Primary job:

- give Python services a typed path into the same backend

Notable behaviors from `packages/sdk-python/src/aegiscloud_sdk/client.py`:

- event and metric submission
- batch chunking
- retryable error taxonomy
- injectable transport layer for tests

## Domain Helper Packages

These packages do not replace the transport clients. They sit on top of a telemetry sink.

### `sdk-ai-core`

Adds model-oriented event preparation:

- provider and model identity
- latency
- prompt version tagging
- token usage
- cost estimate
- quality score
- fallback reason
- cache metadata
- provider comparison tags
- tool-call metadata

### `sdk-recsys`

Adds recommendation/experimentation events:

- impression
- click
- conversion
- freshness
- experiment outcome

Rich metadata:

- ranking version
- cohort
- segment
- feature freshness
- embedding freshness
- uplift percentage

### `sdk-billing-metering`

Adds business and finance event helpers:

- usage events
- meter record events
- budget alert events
- forecast markers

## Starter Bundles And Public Delivery

Starter bundles are assembled in:

- `src/lib/sdk-bundles.ts`

That helper:

- validates bundle slugs
- reads real files from package directories
- assembles ZIP archives with JSZip
- injects `.env.example`, `START_HERE.md`, and `bundle-info.txt`

Public delivery routes:

- `/sdk`
- `/sdk/packages`
- `/sdk/packages/[slug]`
- `/api/sdk-bundles/[slug]`

Operational portal delivery:

- `/app/integrations`
- `/api/app/api-keys`

## Tests And Examples

Each main package keeps its own examples and tests close to the source:

- `packages/sdk-web/examples/basic.ts`
- `packages/sdk-web/tests/index.test.ts`
- `packages/sdk-node/examples/basic.ts`
- `packages/sdk-node/tests/index.test.ts`
- `packages/sdk-ai-core/examples/basic.ts`
- `packages/sdk-ai-core/tests/index.test.ts`
- `packages/sdk-recsys/examples/basic.ts`
- `packages/sdk-recsys/tests/index.test.ts`
- `packages/sdk-billing-metering/examples/basic.ts`
- `packages/sdk-billing-metering/tests/index.test.ts`
- `packages/sdk-python/examples/basic.py`
- `packages/sdk-python/tests/test_client.py`

## Key Boundary Rule

One of the most important package-level ideas in the repo is key separation:

- `sdk-web` is publishable-key oriented
- `sdk-node`, `sdk-python`, and backend-facing helpers are secret-key oriented

That same distinction shows up in:

- public SDK docs
- authenticated integrations UI
- FastAPI key validation
- route-handler proxy flows

The SDK layer is therefore tightly coupled to the platform security model, not just to telemetry transport.
