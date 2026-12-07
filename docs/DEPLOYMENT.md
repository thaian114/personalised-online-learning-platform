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

## Option 3 — frontend on Vercel, API elsewhere

Build the frontend with `VITE_API_URL=https://<api-host>/api` and set `CORS_ORIGIN=https://<frontend-host>`
on the API. `vercel.json` already provides the SPA rewrite. Option 1 is simpler (one URL, no CORS).

## Local development

```sh
npm install
cp .env.example .env
npm run setup        # db push + seed
npm run server:dev   # :5000
npm run dev          # :5173, proxies /api to :5000
```

## Before the demo

- `curl https://<host>/api/health` → `{"status":"ok","database":"ok"}`
- Log in as each role; check `/evaluation` loads.
- Record the deployed commit and URL in the weekly Google Doc.

## Rollback

Redeploy the previous commit. Database changes are additive (`db push`); restore the `/data` volume
backup if needed.
