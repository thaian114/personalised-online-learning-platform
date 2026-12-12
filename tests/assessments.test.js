// Automated API tests for Module 3: Assessments & Quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/backend/app.js';
import prisma from '../src/backend/db/prisma.js';
import { placementQuestions, quizQuestions } from '../src/data.js';

let server;
let baseUrl;

const testStudentId = 'test-student-m3-' + Date.now();
const testInstructorId = 'test-instructor-m3-' + Date.now();

const studentHeaders = {
  'Content-Type': 'application/json',
  'x-user-id': testStudentId,
  'x-user-role': 'student',
};

const instructorHeaders = {
  'Content-Type': 'application/json',
  // linh-tran owns the seeded courses; graders must own the course of the submission.
  'x-user-id': 'linh-tran',
  'x-user-role': 'instructor',
};

test.before(async () => {
  return new Promise((resolve) => {
    server = app.listen(0, async () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}/api`;

      // Create test users
      await prisma.user.upsert({
        where: { id: testStudentId },
        update: {},
        create: {
          id: testStudentId,
          email: `${testStudentId}@example.com`,
          name: 'Học sinh kiểm thử M3',
          role: 'student',
        },
      });

      await prisma.user.upsert({
        where: { id: testInstructorId },
        update: {},
        create: {
          id: testInstructorId,
          email: `${testInstructorId}@example.com`,
          name: 'Giảng viên kiểm thử M3',
          role: 'instructor',
        },
      });

      resolve();
    });
  });
});

test.after(async () => {
  try {
    await prisma.quizResult.deleteMany({ where: { userId: testStudentId } });
    await prisma.lessonProgress.deleteMany({ where: { userId: testStudentId } });
    await prisma.placementResult.deleteMany({ where: { userId: testStudentId } });
    await prisma.submission.deleteMany({ where: { userId: testStudentId } });
    await prisma.user.deleteMany({
      where: { id: { in: [testStudentId, testInstructorId] } },
    });
  } catch (e) {
    // Ignore cleanup errors
  }

  if (server) server.close();
  await prisma.$disconnect();
});

// ==================== LESSON QUIZ TESTS ====================

test('1. 🚨 SECURITY: GET /courses/:id/lessons/:lessonId/quiz strips answer and explanation', async () => {
  const res = await fetch(`${baseUrl}/courses/foundations/lessons/1/quiz`);
  const json = await res.json();

  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  assert.ok(Array.isArray(json.data.questions));
  assert.ok(json.data.questions.length > 0);

  // CRITICAL CHECK: Neither answer nor explanation must be present in any question
  for (const q of json.data.questions) {
    assert.equal(q.answer, undefined, `Question ${q.id} leaks 'answer'!`);
    assert.equal(q.explanation, undefined, `Question ${q.id} leaks 'explanation'!`);
    assert.ok(q.prompt, 'Prompt must exist');
    assert.ok(Array.isArray(q.options), 'Options must be an array');
  }
});

test('1b. Every lesson serves its own quiz (lessons 1 and 5 differ)', async () => {
  const one = await (await fetch(`${baseUrl}/courses/foundations/lessons/1/quiz`)).json();
  const five = await (await fetch(`${baseUrl}/courses/foundations/lessons/5/quiz`)).json();
  assert.equal(one.data.questions.length, 3);
  assert.ok(one.data.questions.every((q) => q.id.startsWith('foundations-1-')));
  assert.ok(five.data.questions.every((q) => q.id.startsWith('foundations-5-')));
  assert.notDeepEqual(
    one.data.questions.map((q) => q.prompt),
    five.data.questions.map((q) => q.prompt),
  );
});

test('1c. Only the writing courses have an end-of-course writing task, each matching its course', async () => {
  const get = async (id) => (await (await fetch(`${baseUrl}/courses/${id}/assignment`)).json()).data;
  assert.equal(await get('foundations'), null);
  assert.equal(await get('reading'), null);
  const writing = await get('writing');
  const work = await get('workplace');
  const academic = await get('academic-writing');
  assert.match(writing.title, /^Writing Clearly/);
  assert.match(work.title, /^Writing for Work/);
  assert.match(academic.title, /^Academic Writing/);
  assert.equal(new Set([writing.prompt, work.prompt, academic.prompt]).size, 3);
});

test('2. A new lesson has no quiz until the instructor writes one', async () => {
  await prisma.lesson.upsert({
    where: { courseId_id: { courseId: 'foundations', id: 98 } },
    update: {},
    create: { courseId: 'foundations', id: 98, title: 'New lesson', orderIndex: 98 },
  });
  const learnerView = await (await fetch(`${baseUrl}/courses/foundations/lessons/98/quiz`)).json();
  assert.equal(learnerView.data.totalQuestions, 0);

  const editorView = await (
    await fetch(`${baseUrl}/instructor/courses/foundations/lessons/98/quiz`, { headers: instructorHeaders })
  ).json();
  assert.deepEqual(editorView.data, []);

  const submit = await fetch(`${baseUrl}/courses/foundations/lessons/98/quiz/submit`, {
    method: 'POST',
    headers: studentHeaders,
    body: JSON.stringify({ answers: {} }),
  });
  assert.equal(submit.status, 400);
  await prisma.lesson.delete({ where: { courseId_id: { courseId: 'foundations', id: 98 } } });
});

test('2b. POST /courses/:id/lessons/:lessonId/quiz/submit - Grade an authored quiz and return explanations', async () => {
  await prisma.lesson.upsert({
    where: { courseId_id: { courseId: 'foundations', id: 99 } },
    update: {},
    create: { courseId: 'foundations', id: 99, title: 'Extra practice', orderIndex: 99 },
  });
  // The instructor writes a 10-question quiz for the new lesson.
  const saveRes = await fetch(`${baseUrl}/instructor/courses/foundations/lessons/99/quiz`, {
    method: 'PUT',
    headers: instructorHeaders,
    body: JSON.stringify({ questions: quizQuestions }),
  });
  assert.equal(saveRes.status, 200);
  const saved = (await saveRes.json()).data;
  assert.equal(saved.length, 10);

  // Answer the first 8 correctly and the last 2 wrongly → 80%, passed.
  const answers = {};
  saved.forEach((q, i) => {
    answers[q.id] = i < 8 ? q.answer : (q.answer + 1) % q.options.length;
  });
  const res = await fetch(`${baseUrl}/courses/foundations/lessons/99/quiz/submit`, {
    method: 'POST',
    headers: studentHeaders,
    body: JSON.stringify({ answers }),
  });
  const json = await res.json();

  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  assert.equal(json.data.correctCount, 8);
  assert.equal(json.data.totalQuestions, 10);
  assert.equal(json.data.percentage, 80);
  assert.equal(json.data.score, 8);
  assert.equal(json.data.passed, true);

  // Details now include explanation and correct answer
  const first = json.data.details.find((d) => d.questionId === saved[0].id);
  assert.equal(first.isCorrect, true);
  assert.equal(first.correctAnswer, saved[0].answer);
  assert.ok(first.explanation.length > 0);

  // Saved in QuizResult table
  const result = await prisma.quizResult.findUnique({
    where: {
      userId_courseId_lessonId: { userId: testStudentId, courseId: 'foundations', lessonId: 99 },
    },
  });
  assert.ok(result);
  assert.equal(result.score, 8);
  await prisma.question.deleteMany({ where: { courseId: 'foundations', lessonId: 99 } });
  await prisma.lesson.delete({ where: { courseId_id: { courseId: 'foundations', id: 99 } } });
});

// ==================== PLACEMENT TEST TESTS ====================

test('3. 🚨 SECURITY: GET /placement/test strips answer and explanation from 20 questions', async () => {
  const res = await fetch(`${baseUrl}/placement/test`);
  const json = await res.json();

  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  assert.equal(json.data.totalQuestions, 20);
  assert.equal(json.data.questions.length, 20);

  for (const q of json.data.questions) {
    assert.equal(q.answer, undefined, `Placement question ${q.id} leaks answer!`);
    assert.equal(q.explanation, undefined, `Placement question ${q.id} leaks explanation!`);
  }
});

test('4. POST /placement/submit - passing every band (18/20) classifies B2 and updates User', async () => {
  // Correct everywhere except one A1 and one B2 question: every band ≥ 3/5 → B2.
  const answers = Object.fromEntries(
    placementQuestions.map((q) => [q.id, ['a1-3', 'b2-5'].includes(q.id) ? (q.answer + 1) % 4 : q.answer]),
  );
  const res = await fetch(`${baseUrl}/placement/submit`, {
    method: 'POST',
    headers: studentHeaders,
    body: JSON.stringify({ answers }),
  });
  const json = await res.json();

  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  assert.equal(json.data.percentage, 90);
  assert.equal(json.data.level, 'B2');
  assert.equal(json.data.bands.B2.correct, 4);
  assert.ok(json.data.details.every((d) => d.band && d.skill));

  const user = await prisma.user.findUnique({ where: { id: testStudentId } });
  assert.equal(user.level, 'B2');
});

test('5. POST /placement/submit - a high total without the basics does not give a high level', async () => {
  // Only the B1 and B2 questions correct (10/20) but A1 and A2 failed → A1.
  const answers = Object.fromEntries(
    placementQuestions.map((q) => [
      q.id,
      q.band === 'B1' || q.band === 'B2' ? q.answer : (q.answer + 1) % 4,
    ]),
  );
  const res = await fetch(`${baseUrl}/placement/submit`, {
    method: 'POST',
    headers: studentHeaders,
    body: JSON.stringify({ answers }),
  });
  const json = await res.json();

  assert.equal(res.status, 200);
  assert.equal(json.data.percentage, 50);
  assert.equal(json.data.level, 'A1');

  const empty = await fetch(`${baseUrl}/placement/submit`, {
    method: 'POST',
    headers: studentHeaders,
    body: JSON.stringify({ answers: {} }),
  });
  assert.equal((await empty.json()).data.level, 'A1');
});

// ==================== ASSIGNMENT & GRADING TESTS ====================

let createdSubmissionId;

test('6. POST /courses/:id/assignments/:assignmentId/submit - Student submits assignment', async () => {
  // Control the fixture deadline instead of depending on the calendar date.
  await prisma.assignment.update({
    where: { id: 'asg-writing' },
    data: { due: new Date('2000-01-01T00:00:00Z') },
  });
  const payload = {
    title: 'Writing Clearly: an opinion paragraph',
    text: 'In my opinion, phones should stay in our bags during class because they distract students.',
    filename: 'opinion-paragraph.pdf',
  };

  // A course without a writing task refuses submissions.
  const none = await fetch(`${baseUrl}/courses/foundations/assignments/asg-foundations/submit`, {
    method: 'POST',
    headers: studentHeaders,
    body: JSON.stringify(payload),
  });
  assert.equal(none.status, 404);

  const res = await fetch(`${baseUrl}/courses/writing/assignments/asg-writing/submit`, {
    method: 'POST',
    headers: studentHeaders,
    body: JSON.stringify(payload),
  });
  const json = await res.json();

  assert.equal(res.status, 201);
  assert.equal(json.success, true);
  assert.equal(json.data.status, 'pending');
  assert.equal(json.data.userId, testStudentId);
  // The explicit past deadline makes this test reproducible.
  assert.equal(json.data.late, true);

  createdSubmissionId = json.data.id;
});

test('6b. Adding a writing task to a course notifies its enrolled learners', async () => {
  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: testStudentId, courseId: 'grammar' } },
    update: {},
    create: { userId: testStudentId, courseId: 'grammar' },
  });
  const before = await (await fetch(`${baseUrl}/courses/grammar/assignment`)).json();
  assert.equal(before.data, null);

  const res = await fetch(`${baseUrl}/instructor/courses/grammar/assignment`, {
    method: 'PUT',
    headers: instructorHeaders,
    body: JSON.stringify({ title: 'Grammar in Use: a short story', prompt: 'Write 120 words using the past continuous.' }),
  });
  assert.equal(res.status, 200);
  const after = await (await fetch(`${baseUrl}/courses/grammar/assignment`)).json();
  assert.equal(after.data.title, 'Grammar in Use: a short story');

  const notes = await prisma.notification.findMany({ where: { userId: testStudentId } });
  assert.ok(notes.some((n) => n.title.includes('Grammar in Use: a short story') && n.to === '/assignments/grammar'));

  await prisma.assignment.deleteMany({ where: { courseId: 'grammar' } });
  await prisma.enrollment.deleteMany({ where: { userId: testStudentId, courseId: 'grammar' } });
});

test('7. GET /instructor/submissions - Student role forbidden, Instructor role allowed', async () => {
  // Student trying to view all submissions -> 403 Forbidden
  const studentRes = await fetch(`${baseUrl}/instructor/submissions`, {
    headers: studentHeaders,
  });
  assert.equal(studentRes.status, 403);

  // Instructor allowed -> 200 OK
  const instructorRes = await fetch(`${baseUrl}/instructor/submissions`, {
    headers: instructorHeaders,
  });
  const json = await instructorRes.json();
  assert.equal(instructorRes.status, 200);
  assert.ok(Array.isArray(json.data));
  assert.ok(json.data.some((s) => s.id === createdSubmissionId));
});

test('8. PUT /instructor/submissions/:id/grade - Instructor saves draft and publishes grade', async () => {
  // An instructor who does not own the course cannot grade it
  const otherRes = await fetch(`${baseUrl}/instructor/submissions/${createdSubmissionId}/grade`, {
    method: 'PUT',
    headers: { ...instructorHeaders, 'x-user-id': testInstructorId },
    body: JSON.stringify({ score: 5, feedback: 'not mine' }),
  });
  assert.equal(otherRes.status, 403);

  // Test invalid score (> 10) -> 400 Bad Request
  const invalidRes = await fetch(`${baseUrl}/instructor/submissions/${createdSubmissionId}/grade`, {
    method: 'PUT',
    headers: instructorHeaders,
    body: JSON.stringify({ score: 15, feedback: 'Too high' }),
  });
  assert.equal(invalidRes.status, 400);

  // Save Draft Grade (status: 'draft')
  const draftRes = await fetch(`${baseUrl}/instructor/submissions/${createdSubmissionId}/grade`, {
    method: 'PUT',
    headers: instructorHeaders,
    body: JSON.stringify({ score: 8.5, feedback: 'Bản nháp nhận xét', status: 'draft' }),
  });
  const draftJson = await draftRes.json();
  assert.equal(draftRes.status, 200);
  assert.equal(draftJson.data.status, 'draft');
  assert.equal(draftJson.data.draftScore, 8.5);

  // Publish Grade (status: 'graded')
  const gradeRes = await fetch(`${baseUrl}/instructor/submissions/${createdSubmissionId}/grade`, {
    method: 'PUT',
    headers: instructorHeaders,
    body: JSON.stringify({
      score: 9.0,
      feedback: 'Bài viết rất tốt, ngữ pháp chuẩn xác!',
      status: 'graded',
    }),
  });
  const gradeJson = await gradeRes.json();
  assert.equal(gradeRes.status, 200);
  assert.equal(gradeJson.data.status, 'graded');
  assert.equal(gradeJson.data.score, 9.0);
  assert.equal(gradeJson.data.feedback, 'Bài viết rất tốt, ngữ pháp chuẩn xác!');
});