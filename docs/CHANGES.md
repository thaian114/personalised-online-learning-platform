# Integration pass — what was fixed (Dec 2026)

Before this pass the frontend never called the backend: every page read and wrote `localStorage`
demo data, the API clients in `src/api/` were not imported anywhere, and the recommender existed
only on the server. This document lists every change, grouped as in the review checklist.

## A. Frontend ↔ backend (P0)

| Before | After |
| --- | --- |
| 6 unused API client files with different base URLs (`/api` vs hard-coded `http://localhost:5000/api`) and auth styles | One client `src/api/client.js` (Bearer token, same-origin `/api` or `VITE_API_URL`, uniform `ApiError`) + `src/api/index.js` (all endpoints + API→UI mappers) |
| Login checked `Demo@123` in the browser; registration did not save passwords | `POST /api/auth/login|register|demo`; signed token stored; session restored on reload via `/api/auth/me`; 401 → logged out |
| `store.jsx` kept the whole app state in `localStorage` | Store loads each role's data from the API (`refresh(...)`); only quiz drafts stay in the browser |
| Pages mutated local arrays | Every write calls the API, then refreshes the affected slices (enrol, unenrol, complete lesson, quiz, placement, assignment upload/submit, grading, discussions, reports, admin users/courses, profile, goal, notifications, authoring) |
| Quiz graded in the browser with answers shipped to the client | Questions come without answers; server grades and returns the review |
| Files kept as in-memory blob URLs | `POST /api/files` (PDF/DOCX ≤10 MB, MP4/WebM ≤100 MB, signature check) → stored on disk/volume; `GET /api/files/:id` with permission checks and HTTP Range for video |
| Hooks called after early returns in `Lesson` / `QuizResult` (React error when navigating) | Fixed |

## B. Advanced component on the UI (P0)

- Dashboard "Dành riêng cho bạn" = `GET /api/recommendations` with per-course reasons and a
  "Why?" dialog showing each factor's contribution.
- Learning path = `GET /api/path/me`: prerequisite DAG in topological order, status
  (completed/unlocked/locked/exempt), personal score per node, highlighted next step.
- Catalog default sort "Phù hợp nhất với bạn" uses the recommender ranking.
- Course detail shows the personal reason and score; enrolment from a recommendation is logged.
- New page `/evaluation` (admin nav, linked from the dashboard dialog).

## C. Deployment (P0)

- Express serves `dist/` with SPA fallback; API only under `/api` (the old duplicate root mounts
  would have shadowed SPA routes such as `/courses` on reload).
- `npm start` / Docker: `db push` → seed if empty → serve. `compose.yaml`, `render.yaml`, CI smoke test
  that logs in through the container.

## D. Security (P0)

| Issue | Fix |
| --- | --- |
| Bearer payload decoded **without verifying the signature** (anyone could send `role: admin`) | `lib/token.js`: HS256 signature + `exp` verified with `timingSafeEqual`; user re-read from DB on every request (locked accounts and role changes apply immediately; role in token ignored) |
| `x-user-id` / `x-user-role` headers trusted in every environment | Accepted only when `NODE_ENV=test` |
| `path.controller` read `x-user-id` directly | Uses `req.user` + `requireAuth` |
| Hard-coded default `JWT_SECRET`; plaintext / default `Demo@123` passwords accepted | Secret required in production; only scrypt hashes accepted; schema default removed; seed re-hashes demo accounts |
| Any instructor could grade any submission | Ownership check (403) and instructor submission list filtered to owned courses |
| Anonymous `GET /api/courses?status=all` listed drafts; draft detail public | Students/guests only see published courses |
| `cors({ origin: true, credentials: true })` | CORS off by default (same origin); `CORS_ORIGIN` allow-list when needed |

## E. Recommender & evaluation (P1)

- Pure core `recommender.core.js` shared by the API, the learning path and the evaluation script, so the
  evaluated algorithm is exactly the deployed one.
- Factors: goal fit, CEFR level fit, prerequisite readiness (same exemption rule as enrolment),
  **relative skill weakness** from placement answers (per-question skill tags) and quiz history,
  continuity (course in progress), popularity prior.
- Old benchmark problems fixed: relevance judged with the **same tables** as the scorer (circular),
  feasibility ignored exemptions, persona referenced a non-existent course, "+" printed on negative gains,
  only 3 personas × top-3 of 5 courses.
- New offline evaluation (`evaluation.js`): simulator with its own hidden state and affinity table,
  noisy observations, ground truth = top-3 hidden utility; metrics Precision@3, NDCG@3, HitRate@1,
  feasibility, coverage with confidence intervals; baselines Most Popular and a hand-written rule;
  ablations without goal / without skill-need. Report: `docs/evaluation/`.
- Online evidence: `RecommendationEvent` (impression, click, enroll) → CTR and conversion on `/evaluation`.
- Catalogue grown to 11 published courses (+1 draft) covering all levels; see section H for scope.
- Three seeded learner profiles (Minh Anh, Hoàng Nam, Lan Phạm) with placement answers and progress.

## F. Missing required features (P1)

| Spec | Added |
| --- | --- |
| 4.5 Discussions | `Discussion` model; ask/list per lesson; instructor inbox + reply; notifications both ways |
| 4.5 Report inappropriate content | `Report` model; learner reports a post; admin resolves/dismisses and can hide the post |
| 4.6 Audit log | `AuditLog` written server-side for user changes, course status/publish, report decisions |
| 4.5 Notifications | Created on grading, discussion reply, new question, new lesson in a published course |
| 4.4 Authoring | Per-lesson quiz editor (answers stay server-side), course assignment editor with due date |
| 4.4 Lesson-specific quizzes | Content-package quizzes seeded per lesson (previously every lesson used the same bank) |
| Instructor analytics | `GET /api/instructor/analytics`: per-student progress, quiz average, last activity per course |

## G. Smaller fixes (P2)

- `/instructor/courses` filtered by owner **after** pagination → wrong totals/pages.
- Duplicate `PUT /me/goal` in two routers; `/api/api/...` double-prefixed routes removed.
- Health check also checks the database.
- Default assignment due date was already in the past (every submission marked late).
- `VALID_CATEGORIES` now includes Pronunciation, Vocabulary, Skills.

## H. Content scope, per-lesson quizzes and placement (second pass)

| Problem | Fix |
| --- | --- |
| Only 6 lessons had their own quiz; every other lesson showed the same 10 present-simple questions | Every lesson of every course now has its own English content and 3-question quiz (`src/course-library.js`, 68 new lessons); seeded per lesson. The shared bank is only a fallback for lessons an instructor creates without a quiz |
| Listening/speaking/pronunciation courses outside the platform scope | Catalogue limited to Grammar, Vocabulary, Reading, Writing and Exam (reading/writing): 12 courses at 3 levels. Goal "Giao tiếp hằng ngày" replaced by "Mở rộng vốn từ và đọc hiểu". Validation, recommender tables and the evaluation simulator updated |
| Placement test too easy to discriminate: 20 mostly A1 questions, level from total % | 20 new questions in 4 CEFR bands (5 each: 2 grammar, 1 vocabulary, 1 reading, 1 writing). Level = highest band with ≥3/5 correct **and** every lower band passed, so a high total from guessing harder items does not give a high level. Result page shows per-band and per-skill scores; each question is tagged with a skill used by the recommender |

Evaluation after the change (5 seeds × 1000 simulated learners): NDCG@3 67.6% (proposed) vs 54.4% (rule) vs 35.3% (most popular).

## I. Password recovery (spec 4.1)

Login page → "Quên mật khẩu?" → admins get a notification → an admin issues a one-time code from user
management → the user sets a new password. There is no email provider and the demo accounts use
`@example.com`, so the code is handed over by the admin and never shown to the person asking.
Codes are stored hashed, last 15 minutes, work once and are burned after 5 wrong guesses. A reset
ends sessions opened before it, and issuing a code is written to the audit log.

## Not done (team decision needed)

- English UI/data for the demo (spec 8.1.1) — UI text is still Vietnamese.
- PostgreSQL (proposal) vs SQLite (current).
- Course/lesson deletion from the UI, multiple assignments per course.
