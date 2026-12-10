# Deployment and reproduction

## Architecture

One Node process (Express 5) serves:

- `/api/*` — JSON API (Prisma + SQLite)
- `/*` — the built React app from `dist/` with SPA fallback
- uploaded files from `UPLOAD_DIR` through `/api/files/:id`

`scripts/start.mjs` (used by `npm start` and Docker) applies the schema with `prisma db push`,
seeds demo data **only if the database has no users**, then starts the server.

## Environment variables

| Name | Required | Default | Notes |
| --- | --- | --- | --- |
| `JWT_SECRET` | **yes in production** | dev-only value | Long random string; server refuses to start in production without it |
| `DATABASE_URL` | yes | `file:./dev.db` | Docker: `file:/data/luma.db` |
| `UPLOAD_DIR` | no | `./uploads` | Docker: `/data/uploads` (on the volume) |
| `PORT` | no | `5000` | |
| `JWT_TTL_SECONDS` | no | 7 days | |
| `CORS_ORIGIN` | no | off | Only for a frontend on another origin |
| `FORCE_SEED` | no | `false` | `true` re-runs the seed on start (resets demo content) |
| `LOG_LEVEL` | no | `info` | Pino log level; see `docs/OBSERVABILITY.md` |
| `SENTRY_DSN` | no | off | Backend error tracking; empty disables Sentry |
| `METRICS_TOKEN` | no | off | When set, `GET /api/metrics` requires `x-metrics-token` |
| `VITE_SENTRY_DSN` | no | off | Build-time; frontend error tracking |

## Option 1 — Render (recommended for the demo)

1. Push the repository to GitHub.
2. Render → **New → Blueprint** → select the repo. `render.yaml` creates a Docker web service with a
   generated `JWT_SECRET` and health check `/api/health`.
3. Open the URL → log in with the demo accounts (see README).

The free plan has no persistent disk: data is re-seeded after each deploy/restart. For the graded
demo either keep it that way (always clean demo data) or attach a disk at `/data` on a paid plan.

## Option 2 — any Docker host (Railway, Fly.io, VPS)

```sh
docker build -t luma-english .
docker run -d -p 5000:5000 -e JWT_SECRET=$(openssl rand -hex 32) -v luma-data:/data luma-english
```

Or locally: `JWT_SECRET=$(openssl rand -hex 32) docker compose up --build` → http://localhost:5000.

## Local development

```sh
npm install
cp .env.example .env
npm run setup        # db push + seed
npm run server:dev   # :5000
npm run dev          # :5173, proxies /api to :5000
```

## Verify a deployment

`scripts/smoke-production.mjs` checks a live deployment without changing its data: it only sends
`GET` requests plus `POST /api/auth/demo` (demo login by role, no password).

```powershell
npm run smoke:prod                                          # https://luma-english.onrender.com
$env:SMOKE_BASE_URL='http://localhost:5000'; npm run smoke:prod
$env:METRICS_TOKEN='<token from the Render dashboard>'; npm run smoke:prod
```

On GitHub: **Actions → Production smoke → Run workflow** (optionally change the URL). GitHub shows
the button once the workflow file is on the default branch. To let it read metrics, add the token as
repository secret `METRICS_TOKEN` (Settings → Secrets and variables → Actions). Never commit the token.

| Check | What it proves |
| --- | --- |
| `health` | API and database answer; waits up to 90 s for a sleeping free-plan service |
| `frontend` | The built React app is served at `/` |
| `courses` | The seeded catalogue is reachable |
| `login:student/instructor/admin` | Token signing works for every role |
| `student:enrollments`, `student:recommendations` | Learner data and the personalised recommender respond (called without `log=1`, so no impression is counted in the online CTR) |
| `instructor:analytics`, `admin:stats` | Role-specific APIs respond |
| `access-control` | A learner token gets 403 on an admin API |
| `metrics` | `/api/metrics` is protected (401 without token) or readable with `METRICS_TOKEN` |

Each line prints the HTTP status and latency; the exit code is non-zero if any check fails. The first
request after idle includes Render's cold start, so a slow `health` line is expected.

## Before the demo

- Run the **Production smoke** workflow about 5 minutes before presenting: it wakes the service and
  confirms every role works.
- Log in as each role; check `/evaluation` loads.
- Record the deployed commit and URL in the weekly Google Doc and the final report.

## Rollback

Redeploy the previous commit. Database changes are additive (`db push`); restore the `/data` volume
backup if needed.
