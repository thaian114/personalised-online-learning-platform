# Production smoke check and deployment handover — design

Date: 2026-12-09 · Owner: Kieu Gia Bao (Testing & Deployment) · Status: approved

## Intent

Make the Render deployment (`https://luma-english.onrender.com`) a complete, verifiable deliverable: the lecturer finds the URL and demo accounts in the README, the team can check the live system before the demo, and the final report has evidence that logging, metrics and error tracking run in production — not only in code.

## Goals

- A read-only smoke check against any deployed URL, runnable locally (`npm run smoke:prod`) and from GitHub Actions with a manual button.
- README "Deployment" section: URL, demo accounts, how to verify, free-plan limits, waking the service before a demo.
- Step-by-step instructions to enable Sentry on Render and capture evidence.

## Non-goals

Password reset, English UI, fixing inconsistent demo figures (separate team work).

## Anti-goals

- The smoke check must never write demo data (no enrolment, submission, report) — the graded demo uses that data.
- No password or secret in the repository or workflow; demo logins use `POST /api/auth/demo`.
- No scheduled keep-alive pinging (wastes CI minutes, works against the free plan's intent).

## Approaches considered

| Approach | Trade-off | Decision |
| --- | --- | --- |
| A. Local script only | Simple; only people with a checkout can run it | Part of B |
| **B. Script + manual GitHub Actions workflow** | Anyone in the team can run it from GitHub; runs are kept as evidence; running it before the demo also wakes the service | **Chosen** |
| C. Scheduled (cron) workflow | Keeps the service awake but burns CI minutes and is against the free plan's intent | Rejected |

## Design

1. `scripts/smoke-production.mjs` exporting `runSmoke(baseUrl, { fetchImpl, metricsToken, wakeTimeoutMs })` and a CLI (`SMOKE_BASE_URL`, `METRICS_TOKEN`).
   - Wake: retry `/api/health` until it answers (default up to 90 s), then require `status: ok`, `database: ok`.
   - Frontend `/` returns the React root; `/api/courses` returns at least one published course.
   - For student, instructor, admin: `POST /api/auth/demo` → token → one main read endpoint per role returns 200.
   - Access control: the student token gets 403 on an admin endpoint.
   - Optional: with `METRICS_TOKEN`, `/api/metrics` returns request totals; without it, expect 401 (metrics are protected).
   - Prints one line per check with HTTP status and latency; exits non-zero on the first failure, after printing all results.
2. `tests/smoke-production.test.js`: unit tests with a fake `fetch` (pass, DB down, cold start then ready, missing 403, metrics token present/absent). Runs in the isolated integration suite; no network.
3. `.github/workflows/smoke-production.yml`: `workflow_dispatch` with a `base_url` input (default the Render URL); uses repository secret `METRICS_TOKEN` if present.
4. Docs: README deployment section; `docs/DEPLOYMENT.md` "Verify a deployment"; `docs/OBSERVABILITY.md` "Enable Sentry on Render" with an evidence checklist.

## Left to people, not code

Creating the team Sentry project (Bao) and setting `SENTRY_DSN` / reading `METRICS_TOKEN` in the Render dashboard (repository/service owner). Adding the `METRICS_TOKEN` repository secret on GitHub (repository owner).
