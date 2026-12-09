# Production Smoke Check Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A read-only smoke check for the live Render deployment, runnable locally and from a manual GitHub Actions workflow, plus handover docs.

**Architecture:** One ES module `scripts/smoke-production.mjs` exports a pure `runSmoke()` that takes an injectable `fetch`/`sleep`, so unit tests need no network; a CLI wrapper prints results and sets the exit code. A `workflow_dispatch`-only workflow runs it. Docs point the lecturer and team at it.

**Tech Stack:** Node 22 (global `fetch`, `AbortSignal.timeout`, `node:test`), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-09-production-smoke-design.md`

## Global Constraints

- Read-only: only `GET` requests plus `POST /api/auth/demo`. Never call `/api/recommendations` with `log=1`, never enrol/submit/report.
- No password or secret in code, workflow or output; `METRICS_TOKEN` is never printed.
- Default base URL: `https://luma-english.onrender.com`.
- Wake timeout default 90 000 ms, poll interval 5 000 ms, per-request timeout 15 000 ms.
- No `schedule:` trigger in the workflow.
- Commit messages carry no AI attribution trailer.

## Review Focus

- Render's cold-start proxy answers with an HTML 502/503 page, not JSON → treated as "still waking", and after the timeout reported as a failed health check with the status, not a crash. (Task 1 test `cold start: retries 503 html until healthy` and `gives up after wake timeout`.)
- A request that hangs or a DNS/network error → that check fails with the error message; the run continues and no unhandled rejection escapes. (Task 1 test `network error on one check does not abort the run`.)
- Base URL given with a trailing slash → same URLs as without. (Task 1 test `trailing slash in base url`.)
- Demo login response shape: token may be at `token` or `data.token` → both accepted. (Task 1 test `accepts token at data.token`.)
- `METRICS_TOKEN` must not appear in printed output. (Task 1 test `formatResults never contains the metrics token`.)

---

### Task 1: Smoke check module, CLI and unit tests

**Files:**
- Create: `scripts/smoke-production.mjs`
- Create: `tests/smoke-production.test.js`
- Modify: `package.json` (script `"smoke:prod": "node scripts/smoke-production.mjs"`)

**Interfaces:**
- Produces:
  - `runSmoke(baseUrl: string, options?: { fetchImpl?, sleep?: (ms) => Promise<void>, metricsToken?: string, wakeTimeoutMs?: number, pollMs?: number, requestTimeoutMs?: number }) => Promise<{ ok: boolean, results: Array<{ name: string, ok: boolean, status?: number, ms: number, detail?: string }> }>`
  - `formatResults(results) => string` (one line per check: `✓|✗ name  HTTP status  N ms  detail`)
  - CLI: reads `SMOKE_BASE_URL` (default above) and `METRICS_TOKEN`; exit code 0 iff `ok`.

Checks, in order and with these exact `name`s:
1. `health` — poll `/api/health` until a 200 JSON reply or the wake timeout; pass iff `status === 'ok'` and `database === 'ok'`. If it fails, skip the rest (`ok: false`, results contain only `health`).
2. `frontend` — `/` returns HTML containing `id="root"`.
3. `courses` — `/api/courses?limit=5` → `data` is a non-empty array.
4. `login:student`, `login:instructor`, `login:admin` — `POST /api/auth/demo` with JSON `{ role }` → token.
5. `student:enrollments` → `GET /api/me/enrollments` 200; `student:recommendations` → `GET /api/recommendations?limit=3` 200 with non-empty `data`.
6. `instructor:analytics` → `GET /api/instructor/analytics` 200.
7. `admin:stats` → `GET /api/admin/stats` 200.
8. `access-control` → student token on `GET /api/admin/stats` returns 403.
9. `metrics` — with token: header `x-metrics-token`, expect 200 and numeric `requests.total` (detail `N requests, p95 X ms`); without token: expect 401 (detail `protected`).

- [ ] **Step 1: Write the failing tests** in `tests/smoke-production.test.js` using a fake `fetchImpl(url, init)` keyed by `METHOD pathname` that returns `new Response(body, { status, headers })`, and `sleep: async () => {}`:
  - `all checks pass against a healthy deployment` → `ok === true`, result names equal the list above, every `ok`.
  - `database down fails health and skips the rest` → health `{ status: 'degraded', database: 'unavailable' }` 503 for longer than timeout → `ok === false`, `results.length === 1`.
  - `cold start: retries 503 html until healthy` → first two health calls 503 `text/html`, then healthy → `ok === true`, health detail mentions waking.
  - `gives up after wake timeout` → health always 502 html, `wakeTimeoutMs: 10, pollMs: 5` → health fails with `status 502`.
  - `missing 403 fails access-control` → admin stats returns 200 for student token → only `access-control` fails, `ok === false`.
  - `metrics without token expects 401` / `metrics with token reads totals` → detail contains `protected` / `requests`.
  - `network error on one check does not abort the run` → fetch throws for `/api/admin/stats` → `admin:stats` fails with the error message, later checks still present.
  - `trailing slash in base url` → requested URLs identical to no-slash run.
  - `accepts token at data.token`.
  - `formatResults never contains the metrics token` → token `'s3cret-xyz'` absent from output.
  - `makes no write requests other than demo login` → every recorded call is `GET` or `POST /api/auth/demo`; no URL contains `log=1`.

- [ ] **Step 2: Run to verify failure**

Run: `node --test tests/smoke-production.test.js`
Expected: FAIL — cannot find module `../scripts/smoke-production.mjs`.

- [ ] **Step 3: Implement `runSmoke` and `formatResults`** in `scripts/smoke-production.mjs`; build URLs with `new URL(path, baseUrl)`; wrap each request in try/catch with `AbortSignal.timeout(requestTimeoutMs)`; parse JSON defensively (non-JSON → check fails with `non-JSON response`). CLI guarded by `import.meta.url === pathToFileURL(process.argv[1]).href`.

- [ ] **Step 4: Run tests**

Run: `node --test tests/smoke-production.test.js` → all pass; then `npm run test:integration` → `ℹ fail 0` for every file.

- [ ] **Step 5: Commit** `test(deploy): add read-only production smoke check`

### Task 2: Manual GitHub Actions workflow

**Files:**
- Create: `.github/workflows/smoke-production.yml`
- Modify: `tests/smoke-production.test.js` (add workflow assertions)

**Interfaces:**
- Consumes: `npm run smoke:prod`, env `SMOKE_BASE_URL`, `METRICS_TOKEN` (Task 1).

- [ ] **Step 1: Failing test** `workflow is manual-only and passes inputs safely`: reads the YAML as text; asserts it contains `workflow_dispatch:`, `base_url`, default `https://luma-english.onrender.com`, `SMOKE_BASE_URL: ${{ inputs.base_url }}`, `METRICS_TOKEN: ${{ secrets.METRICS_TOKEN }}`, `permissions:` with `contents: read`; asserts it does **not** contain `schedule:` and does not interpolate `${{ inputs.base_url }}` inside a `run:` line.
- [ ] **Step 2: Run** `node --test tests/smoke-production.test.js` → FAIL (file missing).
- [ ] **Step 3: Write the workflow**: one job, `ubuntu-latest`, `timeout-minutes: 5`, checkout, setup-node 22.14.0, `node scripts/smoke-production.mjs` (no `npm ci` needed — the script has no dependencies).
- [ ] **Step 4: Run** the test → PASS.
- [ ] **Step 5: Commit** `ci(deploy): add manual production smoke workflow`

### Task 3: Handover documentation

**Files:**
- Modify: `README.md` (new section "Bản triển khai / Deployment" after the quick-start section)
- Modify: `docs/DEPLOYMENT.md` (new section "Verify a deployment")
- Modify: `docs/OBSERVABILITY.md` (new section "Enable Sentry on Render" with evidence checklist)

- [ ] **Step 1: README** — URL `https://luma-english.onrender.com`; pointer to the existing demo-account table; how to verify (`npm run smoke:prod` or Actions → "Production smoke" → Run workflow); free-plan limits (data re-seeded on every deploy/restart; sleeps after ~15 min idle, first request 30–60 s); "run the smoke workflow 5 minutes before the demo".
- [ ] **Step 2: DEPLOYMENT.md** — what each check proves, how to read output, how to pass `METRICS_TOKEN` locally (PowerShell `$env:METRICS_TOKEN='...'`) and as a GitHub secret; never commit it.
- [ ] **Step 3: OBSERVABILITY.md** — steps: create team Sentry project (Node + React), set `SENTRY_DSN` on Render and redeploy, confirm `/api/metrics` shows `errorTracking: "sentry"`, trigger a harmless error, screenshot the Sentry issue and a Render log line with its `X-Request-Id` for the report; note `VITE_SENTRY_DSN` is build-time.
- [ ] **Step 4: Verify** links resolve: `git grep -n "smoke-production\|smoke:prod" README.md docs/` shows each new reference.
- [ ] **Step 5: Commit** `docs(deploy): document live deployment, smoke check and Sentry setup`

### Task 4: Live verification and PR

- [ ] **Step 1:** `npm run smoke:prod` against the live URL → every line `✓`, exit code 0 (cold start allowed).
- [ ] **Step 2:** `npm run test:integration` → all files `fail 0`.
- [ ] **Step 3:** Push `feat/production-smoke`; open PR into `develop` with the smoke output pasted as evidence; GitHub only offers the "Run workflow" button once the file is on the default branch (`main`), so the button appears after develop is merged into main.
