// Typed-ish wrappers for every backend endpoint + mappers from API shapes to the UI model.
// The UI model is documented in docs/HANDOFF.md ("Model mà UI đang đọc").
import { api } from './client.js';
import { placementLevel, placementQuestions } from '../data.js';

export { api, ApiError, getToken, setToken, onUnauthorized, openProtectedFile, fileUrl } from './client.js';

const qs = (params) => {
  const s = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ).toString();
  return s ? `?${s}` : '';
};

// ==================== mappers ====================

export function toCourse(c) {
  const lessonList = Array.isArray(c.lessonList)
    ? [...c.lessonList].sort((a, b) => (a.orderIndex ?? a.id) - (b.orderIndex ?? b.id))
    : [];
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    level: c.level,
    category: c.category,
    hours: c.hours,
    teacher: c.teacher,
    teacherId: c.teacherId || null,
    learners: c.learners ?? 0,
    status: c.status,
    prerequisite: c.prerequisiteId || (typeof c.prerequisite === 'string' ? c.prerequisite : '') || '',
    outcomes: Array.isArray(c.outcomes) ? c.outcomes : [],
    reason: c.reason || '',
    art: c.art || 'Aa',
    color: c.color || 'indigo',
    lessons: lessonList.length || c.lessonsCount || (typeof c.lessons === 'number' ? c.lessons : 0),
    lessonList: lessonList.map((l) => ({
      id: l.id,
      title: l.title,
      minutes: l.minutes ?? 10,
      body: l.body,
      videoUrl: l.videoUrl,
      materials: Array.isArray(l.materials) ? l.materials : [],
      summary: l.summary,
    })),
  };
}

export function toSubmission(s) {
  return {
    id: s.id,
    userId: s.userId,
    name: s.studentName || 'Học viên',
    title: s.title,
    courseId: s.courseId,
    filename: s.filename || '',
    fileUrl: s.fileUrl || '',
    text: s.text || '',
    createdAt: s.submittedAt || s.createdAt,
    status: s.status === 'graded' ? 'graded' : 'pending',
    hasDraft: s.status === 'draft',
    score: s.score ?? '',
    feedback: s.feedback || '',
    draftScore: s.draftScore ?? undefined,
    draftFeedback: s.draftFeedback ?? undefined,
    late: Boolean(s.late),
  };
}

export function toQuizResult(q, title) {
  return {
    id: q.id,
    courseId: q.courseId,
    lessonId: String(q.lessonId),
    title: title || q.lesson?.title || 'Quiz',
    score: q.correctCount,
    total: q.totalQuestions,
    percentage: q.percentage,
    score10: q.score,
    passed: q.passed,
    createdAt: q.updatedAt || q.createdAt || new Date().toISOString(),
    details: q.details || null,
  };
}

export function toPlacement(p, details = null) {
  if (!p) return null;
  let bands = p.bands || null;
  let skills = null;
  let answers = null;
  try {
    answers = typeof p.answers === 'string' ? JSON.parse(p.answers) : p.answers || null;
  } catch {
    answers = null;
  }
  if (!bands && answers) bands = placementLevel(answers).bands;
  if (answers) {
    skills = {};
    for (const q of placementQuestions) {
      const s = (skills[q.skill] ||= { correct: 0, total: 0 });
      s.total += 1;
      if (answers[q.id] !== undefined && Number(answers[q.id]) === q.answer) s.correct += 1;
    }
  }
  return {
    bands,
    skills,
    score: p.correctCount,
    total: p.totalQuestions || 20,
    percentage: p.percentage,
    score10: p.score,
    level: p.level,
    createdAt: p.updatedAt || p.createdAt,
    details,
  };
}

// ==================== auth & profile ====================

// Auth endpoints return { token, session, profile, data } — keep the whole payload (no unwrap).
const full = (path, options = {}) => api.raw(path, { ...options, raw: true }).then((r) => r.json());

export const auth = {
  login: (email, password) => full('/auth/login', { method: 'POST', body: { email, password } }),
  register: (data) => full('/auth/register', { method: 'POST', body: data }),
  demo: (role) => full('/auth/demo', { method: 'POST', body: { role } }),
  forgotPassword: (email) => full('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (data) => full('/auth/reset-password', { method: 'POST', body: data }),
  me: () => full('/auth/me'),
  logout: () => api.post('/auth/logout').catch(() => null),
};

export const profileApi = {
  update: (data) => api.patch('/me/profile', data),
  setGoal: (goal) => api.patch('/me/goal', { goal }),
};

export const notificationsApi = {
  list: () => api.get('/me/notifications'),
  read: (id) => api.patch(`/me/notifications/${id}/read`),
  readAll: () => api.patch('/me/notifications/read-all'),
};

// ==================== courses, lessons, enrolment ====================

export const coursesApi = {
  published: () => api.get('/courses' + qs({ limit: 500 })).then((list) => list.map(toCourse)),
  detail: (id) => api.get(`/courses/${encodeURIComponent(id)}`).then(toCourse),
  manageable: () => api.get('/instructor/courses' + qs({ limit: 500 })).then((list) => list.map(toCourse)),
  create: (data) => api.post('/instructor/courses', data).then(toCourse),
  update: (id, data) => api.put(`/instructor/courses/${encodeURIComponent(id)}`, data).then(toCourse),
  remove: (id) => api.delete(`/instructor/courses/${encodeURIComponent(id)}`),
  addLesson: (id, data) => api.post(`/instructor/courses/${encodeURIComponent(id)}/lessons`, data),
  updateLesson: (id, lessonId, data) =>
    api.put(`/instructor/courses/${encodeURIComponent(id)}/lessons/${lessonId}`, data),
};

export const learningApi = {
  progress: () => api.get('/me/progress'),
  enroll: (courseId) => api.post(`/courses/${encodeURIComponent(courseId)}/enroll`),
  unenroll: (courseId) => api.delete(`/courses/${encodeURIComponent(courseId)}/unenroll`),
  complete: (courseId, lessonId) =>
    api.post(`/courses/${encodeURIComponent(courseId)}/lessons/${lessonId}/complete`),
  discussions: (courseId, lessonId) =>
    api.get(`/courses/${encodeURIComponent(courseId)}/lessons/${lessonId}/discussions`),
  ask: (courseId, lessonId, text) =>
    api.post(`/courses/${encodeURIComponent(courseId)}/lessons/${lessonId}/discussions`, { text }),
  report: (data) => api.post('/reports', data),
};

// ==================== assessments ====================

export const assessmentsApi = {
  lessonQuiz: (courseId, lessonId) =>
    api.get(`/courses/${encodeURIComponent(courseId)}/lessons/${lessonId}/quiz`),
  submitLessonQuiz: (courseId, lessonId, answers) =>
    postAnswers(`/courses/${encodeURIComponent(courseId)}/lessons/${lessonId}/quiz/submit`, answers),
  placement: () => api.get('/placement/test'),
  submitPlacement: (answers) => postAnswers('/placement/submit', answers),
  myQuizResults: () => api.get('/me/quiz-results'),
  mySubmissions: () => api.get('/me/submissions').then((list) => list.map(toSubmission)),
  assignment: (courseId) => api.get(`/courses/${encodeURIComponent(courseId)}/assignment`),
  saveAssignment: (courseId, data) =>
    api.put(`/instructor/courses/${encodeURIComponent(courseId)}/assignment`, data),
  submitAssignment: (courseId, assignmentId, data) =>
    api.post(`/courses/${encodeURIComponent(courseId)}/assignments/${encodeURIComponent(assignmentId)}/submit`, data),
  instructorSubmissions: () =>
    api.get('/instructor/submissions' + qs({ status: 'all', limit: 500 })).then((list) => list.map(toSubmission)),
  grade: (id, data) => api.put(`/instructor/submissions/${id}/grade`, data),
  questionsForEditing: (courseId, lessonId) =>
    api.get(`/instructor/courses/${encodeURIComponent(courseId)}/lessons/${lessonId}/quiz`),
  saveQuestions: (courseId, lessonId, questions) =>
    api.put(`/instructor/courses/${encodeURIComponent(courseId)}/lessons/${lessonId}/quiz`, { questions }),
};

// submit endpoints answer either { data } or the object itself
function postAnswers(path, answers) {
  return api.post(path, { answers });
}

// ==================== uploads ====================

export async function uploadFile(file, purpose) {
  const payload = await full('/files' + qs({ purpose, filename: file.name }), {
    method: 'POST',
    body: file,
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
  });
  return payload.data;
}

// ==================== personalisation (advanced component) ====================

export const personalApi = {
  recommendations: (limit = 4, log = false) =>
    api.get('/recommendations' + qs({ limit, log: log ? 1 : undefined })),
  path: () => api.get('/path/me'),
  event: (courseId, event, rank, score) =>
    api.post('/recommendations/events', { courseId, event, rank, score }).catch(() => null),
  benchmark: (learners = 500) => api.get('/recommendations/benchmark' + qs({ learners })),
};

// ==================== instructor & admin ====================

export const staffApi = {
  discussions: () => api.get('/instructor/discussions'),
  reply: (id, reply) => api.put(`/instructor/discussions/${id}/reply`, { reply }),
  analytics: (courseId) => api.get('/instructor/analytics' + qs({ courseId })),
  users: () => api.get('/admin/users' + qs({ limit: 1000 })),
  updateUser: (id, data) => api.patch(`/admin/users/${encodeURIComponent(id)}`, data),
  issueResetCode: (id) => api.post(`/admin/users/${encodeURIComponent(id)}/reset-code`),
  setCourseStatus: (id, status) => api.put(`/admin/courses/${encodeURIComponent(id)}/status`, { status }),
  stats: () => api.get('/admin/stats'),
  reports: () => api.get('/admin/reports' + qs({ status: 'all' })),
  resolveReport: (id, data) => api.patch(`/admin/reports/${id}`, data),
  logs: () => api.get('/admin/logs'),
};