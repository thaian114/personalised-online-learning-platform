// Discussions, content reports, audit log and instructor analytics (spec 4.5, 4.6).
import { Router } from 'express';
import prisma from '../../db/prisma.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { notifyUsers, writeAudit } from '../../lib/audit.js';

const router = Router();

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function cleanText(value, max, label) {
  const text = String(value ?? '').trim();
  if (!text) throw httpError(400, `${label} không được để trống`);
  if (text.length > max) throw httpError(400, `${label} tối đa ${max} ký tự`);
  return text;
}

async function ownedCourseIds(user) {
  if (user.role === 'admin') return null; // null = all courses
  const courses = await prisma.course.findMany({
    where: { OR: [{ teacherId: user.id }, { teacherId: null }] },
    select: { id: true },
  });
  return courses.map((c) => c.id);
}

function discussionDto(d) {
  return {
    id: d.id,
    courseId: d.courseId,
    lessonId: d.lessonId,
    userId: d.userId,
    name: d.user?.name || 'Học viên',
    text: d.text,
    reply: d.reply || '',
    replyBy: d.replyBy || '',
    createdAt: d.createdAt,
    repliedAt: d.repliedAt,
    hidden: d.hidden,
  };
}

// ==================== DISCUSSIONS ====================

router.get('/courses/:id/lessons/:lessonId/discussions', requireAuth, async (req, res, next) => {
  try {
    const items = await prisma.discussion.findMany({
      where: { courseId: req.params.id, lessonId: parseInt(req.params.lessonId, 10), hidden: false },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ success: true, data: items.map(discussionDto) });
  } catch (error) {
    next(error);
  }
});

router.post('/courses/:id/lessons/:lessonId/discussions', requireAuth, async (req, res, next) => {
  try {
    const lessonId = parseInt(req.params.lessonId, 10);
    const lesson = await prisma.lesson.findUnique({
      where: { courseId_id: { courseId: req.params.id, id: lessonId } },
      include: { course: { select: { teacherId: true, title: true } } },
    });
    if (!lesson) throw httpError(404, 'Không tìm thấy bài học');
    const text = cleanText(req.body?.text, 1000, 'Câu hỏi');
    const created = await prisma.discussion.create({
      data: { courseId: req.params.id, lessonId, userId: req.user.id, text },
      include: { user: { select: { name: true } } },
    });
    await notifyUsers([lesson.course.teacherId], {
      title: 'Câu hỏi mới trong bài học',
      body: `${created.user.name}: ${text.slice(0, 100)}`,
      to: '/instructor/discussions',
    });
    res.status(201).json({ success: true, data: discussionDto(created) });
  } catch (error) {
    next(error);
  }
});

router.get('/instructor/discussions', requireRole('instructor', 'admin'), async (req, res, next) => {
  try {
    const ids = await ownedCourseIds(req.user);
    const items = await prisma.discussion.findMany({
      where: { ...(ids ? { courseId: { in: ids } } : {}), hidden: false },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({ success: true, data: items.map(discussionDto) });
  } catch (error) {
    next(error);
  }
});

router.put('/instructor/discussions/:id/reply', requireRole('instructor', 'admin'), async (req, res, next) => {
  try {
    const post = await prisma.discussion.findUnique({ where: { id: req.params.id } });
    if (!post) throw httpError(404, 'Không tìm thấy câu hỏi');
    const ids = await ownedCourseIds(req.user);
    if (ids && !ids.includes(post.courseId)) throw httpError(403, 'Bạn không phụ trách khóa học này');
    const reply = cleanText(req.body?.reply, 2000, 'Phản hồi');
    const updated = await prisma.discussion.update({
      where: { id: post.id },
      data: { reply, replyBy: req.user.name || 'Giảng viên', repliedAt: new Date() },
      include: { user: { select: { name: true } } },
    });
    await notifyUsers([post.userId], {
      title: 'Giảng viên đã trả lời câu hỏi của bạn',
      body: reply.slice(0, 120),
      to: `/learn/${post.courseId}/${post.lessonId}`,
    });
    res.json({ success: true, data: discussionDto(updated) });
  } catch (error) {
    next(error);
  }
});

// ==================== CONTENT REPORTS ====================

function reportDto(r) {
  return {
    id: r.id,
    title: r.title,
    context: r.context,
    content: r.content,
    postId: r.postId,
    reporter: r.reporter?.name || '',
    reporterId: r.reporterId,
    status: r.status,
    note: r.note,
    createdAt: r.createdAt,
  };
}

router.post('/reports', requireAuth, async (req, res, next) => {
  try {
    const title = cleanText(req.body?.title, 120, 'Lý do báo cáo');
    const content = String(req.body?.content || '').trim().slice(0, 1000);
    const context = String(req.body?.context || '').trim().slice(0, 200);
    const postId = req.body?.postId ? String(req.body.postId) : null;
    if (postId && !(await prisma.discussion.findUnique({ where: { id: postId } }))) {
      throw httpError(404, 'Không tìm thấy nội dung được báo cáo');
    }
    const created = await prisma.report.create({
      data: { title, content, context, postId, reporterId: req.user.id },
      include: { reporter: { select: { name: true } } },
    });
    res.status(201).json({ success: true, data: reportDto(created) });
  } catch (error) {
    next(error);
  }
});

router.get('/admin/reports', requireRole('admin'), async (req, res, next) => {
  try {
    const status = req.query.status;
    const items = await prisma.report.findMany({
      where: status && status !== 'all' ? { status } : {},
      include: { reporter: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: items.map(reportDto) });
  } catch (error) {
    next(error);
  }
});

router.patch('/admin/reports/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const { status, note = '', hidePost = false } = req.body || {};
    if (!['resolved', 'dismissed', 'pending'].includes(status)) {
      throw httpError(400, 'Trạng thái báo cáo không hợp lệ');
    }
    const report = await prisma.report.findUnique({ where: { id: req.params.id } });
    if (!report) throw httpError(404, 'Không tìm thấy báo cáo');
    const ops = [
      prisma.report.update({
        where: { id: report.id },
        data: { status, note: String(note).slice(0, 500) },
        include: { reporter: { select: { name: true } } },
      }),
    ];
    if (hidePost && report.postId) {
      ops.push(prisma.discussion.update({ where: { id: report.postId }, data: { hidden: true } }));
    }
    const [updated] = await prisma.$transaction(ops);
    const action =
      status === 'resolved'
        ? hidePost && report.postId
          ? 'Xử lý báo cáo và ẩn nội dung'
          : 'Xử lý báo cáo'
        : status === 'dismissed'
          ? 'Bỏ qua báo cáo'
          : 'Mở lại báo cáo';
    await writeAudit(req.user, action, report.title);
    res.json({ success: true, data: reportDto(updated) });
  } catch (error) {
    next(error);
  }
});

// ==================== AUDIT LOG ====================

router.get('/admin/logs', requireRole('admin'), async (req, res, next) => {
  try {
    const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 200));
    const items = await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: limit });
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
});

// ==================== INSTRUCTOR ANALYTICS ====================

// GET /api/instructor/analytics?courseId= — per-student progress and quiz performance
router.get('/instructor/analytics', requireRole('instructor', 'admin'), async (req, res, next) => {
  try {
    const ids = await ownedCourseIds(req.user);
    const courses = await prisma.course.findMany({
      where: ids ? { id: { in: ids } } : {},
      select: { id: true, title: true, _count: { select: { lessons: true } } },
      orderBy: { title: 'asc' },
    });
    const courseId = req.query.courseId || courses[0]?.id;
    if (!courseId) return res.json({ success: true, data: { courses: [], courseId: null, students: [] } });
    if (ids && !ids.includes(courseId)) throw httpError(403, 'Bạn không phụ trách khóa học này');

    const course = courses.find((c) => c.id === courseId);
    const total = course?._count.lessons || 0;
    const [enrollments, progress, quizzes] = await Promise.all([
      prisma.enrollment.findMany({
        where: { courseId },
        include: { user: { select: { id: true, name: true, email: true, level: true } } },
      }),
      prisma.lessonProgress.findMany({ where: { courseId } }),
      prisma.quizResult.findMany({ where: { courseId } }),
    ]);
    const students = enrollments.map((e) => {
      const mine = progress.filter((p) => p.userId === e.userId);
      const myQuiz = quizzes.filter((q) => q.userId === e.userId);
      const last = [...mine.map((p) => p.completedAt), ...myQuiz.map((q) => q.updatedAt)].sort(
        (a, b) => b - a,
      )[0];
      return {
        userId: e.userId,
        name: e.user.name,
        email: e.user.email,
        level: e.user.level,
        completedLessons: mine.length,
        totalLessons: total,
        progress: total ? Math.min(100, Math.round((mine.length / total) * 100)) : 0,
        quizAverage: myQuiz.length
          ? Math.round((myQuiz.reduce((s, q) => s + q.score, 0) / myQuiz.length) * 10) / 10
          : null,
        enrolledAt: e.createdAt,
        lastActivity: last || e.createdAt,
      };
    });
    res.json({
      success: true,
      data: {
        courses: courses.map((c) => ({ id: c.id, title: c.title, lessons: c._count.lessons })),
        courseId,
        students,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
