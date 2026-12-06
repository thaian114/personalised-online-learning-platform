// Frontend API client contract tests (no browser, no server): a fake fetch returns payloads shaped
// exactly like the Express controllers, and we check auth headers, unwrapping and mapping.
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const calls = [];
let handler = () => ({ status: 404, body: { success: false, message: 'not mocked' } });
globalThis.fetch = async (url, init = {}) => {
  calls.push({ url, init });
  const { status = 200, body } = handler(url, init);
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
};

const api = await import('../src/api/index.js');

test('login returns the full auth payload and the token is sent afterwards', async () => {
  handler = () => ({
    body: {
      success: true,
      token: 'abc.def.ghi',
      session: { userId: 'u1', role: 'student', name: 'A', email: 'a@x' },
      profile: { name: 'A', goal: 'Củng cố nền tảng', level: 'A2' },
      data: { placement: null },
    },
  });
  const payload = await api.auth.login('a@x', 'pw');
  assert.equal(payload.token, 'abc.def.ghi');
  assert.equal(payload.session.role, 'student');
  api.setToken(payload.token);

  handler = () => ({ body: { success: true, data: [] } });
  await api.coursesApi.published();
  assert.equal(calls.at(-1).init.headers.Authorization, 'Bearer abc.def.ghi');
  assert.match(calls.at(-1).url, /^\/api\/courses\?limit=500$/);
});

test('server error messages reach the UI for both JSON and raw requests', async () => {
  handler = () => ({ status: 401, body: { success: false, message: 'Email hoặc mật khẩu không đúng.' } });
  await assert.rejects(api.auth.login('a@x', 'bad'), /Email hoặc mật khẩu không đúng/);
  handler = () => ({ status: 403, body: { success: false, message: 'Bạn không phụ trách khóa học này' } });
  await assert.rejects(api.assessmentsApi.grade('s1', { score: 5 }), (e) => e.status === 403);
});

test('course mapper turns the API course into the UI model', async () => {
  handler = () => ({
    body: {
      success: true,
      data: [
        {
          id: 'reading', title: 'Reading', description: 'd', level: 'Trung cấp', category: 'Đọc hiểu',
          hours: 4, teacher: 'T', learners: 3, status: 'published', prerequisiteId: 'foundations',
          prerequisite: 'foundations', outcomes: ['x'], lessons: 2,
          lessonList: [{ id: 2, title: 'B', minutes: 9, orderIndex: 2 }, { id: 1, title: 'A', minutes: 8, orderIndex: 1 }],
        },
      ],
    },
  });
  const [course] = await api.coursesApi.published();
  assert.equal(course.prerequisite, 'foundations');
  assert.equal(course.lessons, 2);
  assert.deepEqual(course.lessonList.map((l) => l.id), [1, 2]);
});

test('quiz submit sends { answers } and unwraps the graded result', async () => {
  handler = (url, init) => {
    assert.deepEqual(JSON.parse(init.body), { answers: { q1: 1 } });
    return { body: { success: true, data: { correctCount: 1, totalQuestions: 1, percentage: 100, score: 10, passed: true, details: [] } } };
  };
  const result = await api.assessmentsApi.submitLessonQuiz('foundations', 1, { q1: 1 });
  const mapped = api.toQuizResult({ ...result, id: 'k', courseId: 'foundations', lessonId: 1 }, 'L1');
  assert.equal(mapped.score, 1);
  assert.equal(mapped.total, 1);
  assert.equal(mapped.passed, true);
});

test('upload posts the raw file with its content type and returns the stored file', async () => {
  handler = (url, init) => {
    assert.match(url, /\/api\/files\?purpose=submission&filename=essay.pdf/);
    assert.equal(init.headers['Content-Type'], 'application/pdf');
    assert.ok(init.body instanceof Blob);
    return { status: 201, body: { success: true, data: { id: 'f1', url: '/api/files/f1', filename: 'essay.pdf' } } };
  };
  const file = new File(['%PDF-1.4'], 'essay.pdf', { type: 'application/pdf' });
  const stored = await api.uploadFile(file, 'submission');
  assert.equal(stored.url, '/api/files/f1');
});

test('submission mapper keeps grading state and file link', () => {
  const s = api.toSubmission({ id: 's', userId: 'u', studentName: 'N', title: 'T', courseId: 'c', status: 'draft', draftScore: 7, fileUrl: '/api/files/f', submittedAt: '2026-12-01T00:00:00Z' });
  assert.equal(s.status, 'pending');
  assert.equal(s.hasDraft, true);
  assert.equal(s.draftScore, 7);
  assert.equal(s.fileUrl, '/api/files/f');
});
