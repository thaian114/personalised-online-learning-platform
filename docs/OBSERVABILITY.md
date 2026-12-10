# Observability

Contributor: Kieu Gia Bao (2410236). Scope: backend logging, error tracking, health/readiness and operational metrics for the trial deployment.

## Components

| Need (assignment §7) | Implementation | Where |
| --- | --- | --- |
| Logging | Pino structured JSON logs, one line per request via `pino-http` | `src/backend/observability/logger.js` |
| Error tracking | Sentry (`@sentry/node` backend, `@sentry/react` frontend), off unless a DSN is configured | `src/backend/observability/sentry.js`, `src/monitoring.js` |
| Basic operational metrics | In-process counters and latency percentiles at `GET /api/metrics` | `src/backend/observability/metrics.js` |
| Liveness / readiness | `GET /api/health` returns 200 only when the database answers `SELECT 1` (503 otherwise) | `src/backend/app.js` |

## Logging

- Every response gets an `X-Request-Id` header. A caller-supplied `X-Request-Id` (up to 128 characters, e.g. from Render's proxy) is reused so one request can be followed end to end.
- Only `/api/*` requests are logged: static files of the built frontend, served by the same process, are skipped.
- Level by outcome: `info` for 2xx/3xx, `warn` for 4xx, `error` for 5xx. Only 5xx lines include the stack trace; validation errors stay short.
- `Authorization`, `Cookie` and `x-metrics-token` headers are redacted. Request bodies are never logged, so passwords do not reach the logs.
- Health probes (`/api/health`, every 30 s in Compose and Render) are not logged to keep the stream readable.
- `LOG_LEVEL` controls verbosity (default `info`; `silent` under `NODE_ENV=test`). In Compose read logs with `docker compose logs app`, on Render in the service's Logs tab; for a readable local view pipe through `npx pino-pretty`.

Example line:

```json
{"level":40,"time":"2026-11-27T16:19:20.617Z","service":"luma-api","req":{"id":"8bb36fc3-…","method":"GET","url":"/api/courses/xyz"},"res":{"statusCode":404},"responseTime":12,"msg":"request completed"}
```

## Error tracking (Sentry)

Disabled by default: with no DSN nothing is initialised and no data leaves the server or browser. To enable:

- Backend: set `SENTRY_DSN` (and optionally `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`, `SENTRY_TRACES_SAMPLE_RATE`). Unhandled 5xx errors, unhandled promise rejections and uncaught exceptions are reported with the request id, route and user role as tags. 4xx client errors are not reported.
- Frontend: set `VITE_SENTRY_DSN` **at build time**. The SDK is loaded as a separate lazy chunk only in that case, so default builds ship no tracking code. Render errors caught by the app's `ErrorBoundary` are reported with the React component stack.
- `sendDefaultPii` is `false` on both sides: no IP addresses, cookies or request bodies are sent. The DSN must belong to a team-owned Sentry project, not a personal account the lecturer cannot access.

### Enable Sentry on Render (team checklist)

1. Create a **team-owned** Sentry organisation and one project (platform: Node.js; a React project is
   optional). Invite every team member so nobody depends on one personal account.
2. Copy the project's DSN. In the Render dashboard → service `luma-english` → **Environment**, set
   `SENTRY_DSN` to it (`SENTRY_ENVIRONMENT` is already `render` from `render.yaml`). Saving triggers a redeploy.
3. Confirm: `GET /api/metrics` with the `x-metrics-token` header now reports `"errorTracking": "sentry"`,
   and the Render log shows `Sentry error tracking enabled` at startup.
4. Evidence for the report without touching production data: run the API locally with the same DSN and
   a broken database path, then request the catalogue:
   ```powershell
   $env:SENTRY_DSN='<dsn>'; $env:SENTRY_ENVIRONMENT='local-test'; $env:DATABASE_URL='file:./missing/dir/x.db'
   npm run server
   # second terminal: Invoke-WebRequest http://localhost:5000/api/courses   → HTTP 500
   ```
   Screenshot the Sentry issue (tags `request_id`, route) next to the matching JSON log line with the same
   request id.
5. Frontend errors need `VITE_SENTRY_DSN` **at build time**. The Dockerfile does not forward it as a build
   argument yet, so on Render only backend errors are reported unless an `ARG VITE_SENTRY_DSN` line is added
   before `npm run build`.

## Metrics

`GET /api/metrics` returns JSON:

- `uptimeSeconds`, `process.rssMb`, `process.heapUsedMb`
- `requests.total`, `requests.byStatusClass` (2xx/3xx/4xx/5xx), `requests.errorRate` (5xx share)
- `latencyMs.p50/p95/p99` over the last 1,000 requests
- `routes`: count, 5xx errors, average and maximum latency per **route pattern** (`GET /api/courses/:id`), so ids in URLs cannot create unbounded keys
- `errorTracking`: `sentry` or `disabled`

Set `METRICS_TOKEN` to require the header `x-metrics-token: <token>`; do this on any internet-facing deployment.

Limits: values are kept in memory and reset on restart, and each instance reports only itself. This fits the single-container trial; a multi-instance production deployment would export to Prometheus or a hosted APM instead.

## Deployment wiring

- `compose.yaml` passes `LOG_LEVEL`, `SENTRY_DSN`, `SENTRY_ENVIRONMENT` and `METRICS_TOKEN` through from the shell or `.env`.
- `render.yaml` generates a random `METRICS_TOKEN` (read it in the Render dashboard) and leaves `SENTRY_DSN` to be pasted in the dashboard, so no secret is committed.
- Only `/api/*` traffic is counted in metrics; the SPA fallback and static assets are excluded.

## Shutdown

- On `SIGTERM`/`SIGINT` the server stops accepting connections, disconnects Prisma and flushes pending Sentry events before exiting.

## Verification

- `tests/observability.test.js` (6 tests): percentile/error-rate maths, request-id generation and propagation, non-API requests excluded, route-pattern grouping (including unmatched routes), metrics token protection, Sentry disabled without a DSN.
- Full isolated suite (`npm run test:integration`, 13 files) passed locally on 7 December 2026 on top of the `develop` integration branch.
