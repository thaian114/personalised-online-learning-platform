# Luma English — Personalised Online Learning Platform

Course project for CO3103 (Programming Integration Project), semester 261, Group 1.

Luma English is a web platform for learning written English (grammar, vocabulary, reading, writing and exam
preparation). It recommends courses and builds a learning path for each learner from their goal, placement
level, study history and quiz results.

**Advanced component:** Direction 2 — personalised learning paths and course recommendations.

**Live deployment:** https://luma-english.onrender.com

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, React Router |
| Backend | Node.js, Express 5 |
| Database | SQLite via Prisma ORM |
| Testing | `node:test` (unit and API), Playwright (end-to-end) |
| Infrastructure | Docker, GitHub Actions CI, Render |
| Observability | Pino logs, `/api/metrics`, Sentry (optional) |

In production a single Node process serves the REST API under `/api` and the built frontend at `/`.

## Demo accounts

All accounts use the password `Demo@123`.

| Role | Email |
| --- | --- |
| Student | minhanh@example.com |
| Student | hoangnam@example.com |
| Student | lanpham@example.com |
| Instructor | linhtran@example.com |
| Administrator | admin@example.com |

The three student accounts have different goals, levels and progress, so they receive different
recommendations and learning paths.

## Getting started

Requirements: Node.js 22.12 or later.

```sh
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run setup               # create the SQLite database and seed sample data
```

Run the app in production mode on one port:

```sh
npm run build
npm start                   # http://localhost:5000
```

Or run the frontend and backend separately for development:

```sh
npm run server:dev          # API on http://localhost:5000
npm run dev                 # UI on http://127.0.0.1:5173 (proxies /api to port 5000)
```

With Docker:

```sh
JWT_SECRET=$(openssl rand -hex 32) docker compose up --build    # http://localhost:5000
```

## Features

**Students:** register and log in, choose a learning goal, take a placement test (CEFR A1–B2), receive
personalised recommendations with explanations, follow a learning path, enrol in and leave courses, study
lessons (video and downloadable materials), take lesson quizzes, submit writing assignments, discuss
lessons and report inappropriate content.

**Instructors:** create, edit, publish, hide and delete courses; manage lessons, videos and materials;
write lesson quizzes and writing assignments; grade submissions with feedback; answer learner questions;
view learner progress.

**Administrators:** manage users and courses, review reported content, view platform statistics and the
audit log.

## Advanced component

The recommender (`src/backend/modules/path/recommender.core.js`) ranks published courses with a weighted
score of six factors: goal fit, level fit, prerequisite readiness, skill need, continuity and popularity.
Each recommendation includes the reasons behind it. The learning path orders courses by their
prerequisites (topological sort) and marks each course as completed, unlocked or locked.

The model is evaluated offline on simulated learners against two baselines (Most Popular and a
level-and-goal rule) using Precision@3, NDCG@3 and HitRate@1. Current NDCG@3: **67.6%** for the proposed
model, 54.4% for the rule-based baseline and 35.3% for Most Popular. Full results:
[docs/evaluation/recommender-evaluation.md](docs/evaluation/recommender-evaluation.md).

## Testing

```sh
npm test                    # unit tests (no database needed)
npm run test:integration    # API tests, each file on its own seeded database
npm run test:e2e            # Playwright tests against the full stack
npm run evaluate            # regenerate the recommender evaluation report
npm run smoke:prod          # read-only check of the live deployment
```

## Project structure

```text
src/
  api/          HTTP client and API endpoints used by the frontend
  pages/        React pages for students, instructors and administrators
  backend/
    modules/    users, courses, enrollment, assessments, path (recommender), interaction, files, admin
    prisma/     database schema
    seed.js     sample data
scripts/        production start, evaluation, test and smoke-check scripts
tests/          unit and API tests; e2e/ contains Playwright tests
docs/           deployment, testing, observability and evaluation documents
```

## Documentation

- [Deployment](docs/DEPLOYMENT.md)
- [Testing](docs/TESTING.md)
- [Observability](docs/OBSERVABILITY.md)
- [Backend API](src/backend/README.md)
- [Recommender evaluation](docs/evaluation/recommender-evaluation.md)

## Known limitations

- The free Render plan has no persistent disk: the database is re-seeded and uploaded files are removed
  after each redeploy or restart, and the service sleeps after 15 minutes without traffic.
- The database is SQLite rather than PostgreSQL.
- The recommender is evaluated on simulated learners; online metrics require real usage.