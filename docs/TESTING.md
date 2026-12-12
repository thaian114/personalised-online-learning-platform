# Test strategy and evidence

## Reproduction

```sh
npm ci
npm test                  # pure unit tests (no DB): domain rules, content, recommender + evaluation
npm run test:integration  # every tests/*.test.js on its own fresh, seeded SQLite DB
npm run test:e2e          # Playwright on the full stack (builds, seeds a temp DB, serves on :5180)
npm run evaluate          # regenerates docs/evaluation/recommender-evaluation.{md,json}
npm run build
```

`test:integration` never touches your `DATABASE_URL`. Browser tests start `scripts/e2e-server.mjs`
(fresh DB → `db push` → seed → Express serving `dist/` and `/api`). Locally, set `PW_CHANNEL=msedge`
to use the installed Edge instead of Playwright's Chromium.

## Traceability

| Requirement | Evidence | Type |
| --- | --- | --- |
| Accounts, validation, profiles, notifications | `tests/users.test.js` | API |
| Password recovery: one-time code, expiry, attempt limit, admin-only, old sessions end, no account disclosure | `tests/password-reset.test.js`, `tests/e2e/password-reset.spec.js` | API, browser |
| Token signature/expiry, forged & tampered tokens, role from DB, draft visibility | `tests/security.test.js` | API |
| Course search, publishing, lesson management | `tests/courses.test.js` | API |
| Prerequisites, enrolment, progress | `tests/domain.test.js`, `tests/enrollment.test.js` | Domain/API |
| Quiz grading, answer stripping, lesson-specific quizzes, placement, grading ownership | `tests/assessments.test.js` | API |
| Admin roles, visibility, statistics | `tests/admin.test.js` | API |
| Learning path DAG, recommendations, event logging, benchmark vs baselines | `tests/path.test.js` | API |
| Recommender factors, explanations, exemption rule, determinism, beats baselines | `tests/recommender.test.js` | Unit |
| Content package and seed idempotency | `tests/content.test.js`, `tests/seed-content.test.js` | Content/DB |
| Register → goal → placement → personalised path; per-profile recommendations; server-graded quiz; enrolment; grading → notification; moderation → audit log; evaluation page; responsive routes | `tests/e2e/app.spec.js` | Browser, full stack |
| Feedback sounds, mute, reduced motion | `tests/e2e/feedback.spec.js` | Browser |

## Limits

- Recommendation quality is measured on simulated learners (see `docs/evaluation/`); live CTR and
  recommendation→enrolment conversion are logged but need real users.
- Placement CEFR thresholds are not validated against an external test.
- No load test or usability study.
- Password recovery has no email delivery: an admin verifies the person and hands over the code.
  The public demo lets anyone sign in as the demo admin, so on that deployment anyone can issue codes.
