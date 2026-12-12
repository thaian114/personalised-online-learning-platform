# Backend API

Express 5 REST API with Prisma ORM and SQLite. All endpoints are served under `/api`.

## Conventions

- **Authentication:** `Authorization: Bearer <token>`. Tokens are HMAC-SHA256 signed, expire after 7 days
  (`JWT_TTL_SECONDS`) and are checked against the database on every request, so locked accounts lose access
  immediately.
- **Roles:** `student`, `instructor`, `admin`. Instructors can only change courses they own.
- **Success response:** `{ "success": true, "data": ..., "message"?: ..., "pagination"?: ... }`
- **Error response:** `{ "success": false, "message": "..." }` with status 400 (validation), 401
  (not signed in), 403 (wrong role or owner), 404 (not found) or 409 (conflict).
- **Passwords** are hashed with scrypt. Quiz answers are never sent to students before they submit.

## Endpoints

Access: **Public** — no token; **Auth** — any signed-in user; **Instructor**, **Admin** — that role
(instructor endpoints also accept admins).

### System

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | API and database status |
| GET | `/metrics` | Token | Request counts, latency and error rate (`x-metrics-token` header when `METRICS_TOKEN` is set) |

### Accounts and profile

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Create a student account |
| POST | `/auth/login` | Public | Log in with email and password |
| POST | `/auth/demo` | Public | Log in as the demo account of a role |
| POST | `/auth/forgot-password` | Public | Ask the administrators for a password reset; the reply is the same whether or not the email exists |
| POST | `/auth/reset-password` | Public | Set a new password with a one-time code (expires after 15 minutes or 5 wrong attempts) |
| POST | `/auth/logout` | Public | Log out (the client discards the token) |
| GET | `/auth/me` | Auth | Current user |
| GET, PUT | `/me/profile` | Auth | View or update name, email and daily study time |
| PUT | `/me/goal` | Auth | Set the learning goal |
| GET | `/me/notifications` | Auth | List notifications, newest first |
| PUT | `/me/notifications/:id/read` | Auth | Mark one notification as read |
| PUT | `/me/notifications/read-all` | Auth | Mark all notifications as read |

### Courses and lessons

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/courses` | Public | Published courses; `search`, `level`, `category`, `page`, `limit` |
| GET | `/courses/:id` | Public | Course details with lessons and prerequisite |
| GET | `/instructor/courses` | Instructor | Courses the instructor manages, any status |
| POST | `/instructor/courses` | Instructor | Create a course (draft) |
| PUT | `/instructor/courses/:id` | Instructor | Update a course, publish or hide it (`status`) |
| DELETE | `/instructor/courses/:id` | Instructor | Delete a course; 409 if learners are enrolled (hide it instead) |
| POST | `/instructor/courses/:id/lessons` | Instructor | Add a lesson; enrolled learners are notified |
| PUT | `/instructor/courses/:id/lessons/:lessonId` | Instructor | Update a lesson: title, content, video, materials |
| DELETE | `/instructor/courses/:id/lessons/:lessonId` | Instructor | Delete a lesson |

### Enrolment and progress

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/courses/:id/enroll` | Auth | Enrol; prerequisites must be completed (placement-based exemption for B1/B2) |
| DELETE | `/courses/:id/unenroll` | Auth | Leave a course; progress is kept |
| GET | `/me/enrollments` | Auth | Enrolled courses |
| POST | `/courses/:id/lessons/:lessonId/complete` | Auth | Mark a lesson as completed |
| GET | `/me/progress` | Auth | Progress across all courses |

### Quizzes, placement and assignments

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/courses/:id/lessons/:lessonId/quiz` | Public | Lesson quiz without answers |
| POST | `/courses/:id/lessons/:lessonId/quiz/submit` | Auth | Grade a quiz; 70% or more completes the lesson |
| GET | `/me/quiz-results` | Auth | Latest result per lesson quiz |
| GET | `/placement/test` | Public | 20-question placement test without answers |
| POST | `/placement/submit` | Auth | Grade the placement test and set the CEFR level (A1–B2) |
| GET | `/courses/:id/assignment` | Public | Writing assignment of a course, or `null` |
| POST | `/courses/:id/assignments/:assignmentId/submit` | Auth | Submit an assignment; late submissions are flagged |
| GET | `/me/submissions` | Auth | Own submissions with grades and feedback |
| GET, PUT | `/instructor/courses/:id/lessons/:lessonId/quiz` | Instructor | View or replace a lesson quiz (with answers) |
| PUT | `/instructor/courses/:id/assignment` | Instructor | Add or update the writing assignment; enrolled learners are notified |
| GET | `/instructor/submissions` | Instructor | Submissions to grade |
| PUT | `/instructor/submissions/:id/grade` | Instructor | Save a draft grade or publish score and feedback |

### Personalisation (advanced component)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/recommendations` | Auth | Ranked courses with score and reasons; `limit`, `log=1` records impressions |
| POST | `/recommendations/events` | Auth | Record a click or enrolment from a recommendation |
| GET | `/path/me` | Auth | Learning path: courses in prerequisite order with completed, unlocked or locked status |
| GET | `/recommendations/benchmark` | Auth | Offline evaluation against the baselines; `learners`, `seed` |
| GET | `/admin/recommendations/online` | Admin | Click-through and enrolment rates from recommendations |

### Interaction and moderation

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET, POST | `/courses/:id/lessons/:lessonId/discussions` | Auth | List or post lesson questions; the instructor is notified |
| GET | `/instructor/discussions` | Instructor | Questions in the instructor's courses |
| PUT | `/instructor/discussions/:id/reply` | Instructor | Reply to a question; the learner is notified |
| POST | `/reports` | Auth | Report inappropriate content |
| GET | `/admin/reports` | Admin | Reported content |
| PATCH | `/admin/reports/:id` | Admin | Resolve or dismiss a report |
| GET | `/instructor/analytics` | Instructor | Enrolments, completion and results per course |

### Files

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/files?purpose=…&filename=…` | Auth | Upload a file as the raw request body (see below) |
| GET | `/files/:id` | Depends | Download a file |

| Purpose | Who can upload | Types | Max size | Download |
| --- | --- | --- | --- | --- |
| `submission` | Any signed-in user | PDF, DOCX | 10 MB | Owner, instructors, admins |
| `lesson-video` | Instructor, admin | MP4, WebM | 100 MB | Anyone with the file id |
| `lesson-material` | Instructor, admin | TXT, PDF, DOC, DOCX, PPT, PPTX | 30 MB | Anyone with the file id |

The server checks each file's signature, so a file renamed to a different extension is rejected.

### Administration

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/admin/users` | Admin | Users; `search`, `role`, `status`, `page`, `limit` |
| GET, PUT | `/admin/users/:id` | Admin | View a user, change role or lock/unlock (admins cannot lock or demote themselves or the last admin) |
| POST | `/admin/users/:id/reset-code` | Admin | Issue a one-time password reset code (shown once, recorded in the audit log) |
| GET | `/admin/courses` | Admin | All courses |
| PUT | `/admin/courses/:id/status` | Admin | Publish, hide or unpublish a course |
| GET | `/admin/stats` | Admin | Platform statistics: enrolments, completion rate, quiz and assignment results |
| GET | `/admin/logs` | Admin | Audit log of important administrative actions |

## Data model

Defined in [`prisma/schema.prisma`](prisma/schema.prisma):

- **User**, **Notification**
- **Course** (self-referencing prerequisite), **Lesson** (video and materials), **Enrollment**, **LessonProgress**
- **Question** (lesson quizzes and placement test), **QuizResult**, **PlacementResult**
- **Assignment**, **Submission**
- **Discussion**, **Report**, **AuditLog**
- **RecommendationEvent** (impressions, clicks and enrolments from recommendations)
- **StoredFile** (uploaded files)

## Source layout

```text
app.js              Express app: middleware, /api routes, built frontend
server.js           entry point
lib/                token signing, audit log and notifications
middleware/auth.js  authentication and role checks
modules/            one folder per domain: controller (routes) and service (logic)
observability/      logging, metrics and Sentry
prisma/             database schema
seed.js             sample data
```