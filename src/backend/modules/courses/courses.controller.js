// Courses & Lessons HTTP Controller (Express Router)
import { Router } from 'express';
import prisma from '../../db/prisma.js';
import {
  getCoursesList,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  addLesson,
  updateLesson,
  deleteLesson,
} from './courses.service.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { notifyEnrolledStudents, writeAudit } from '../../lib/audit.js';

const router = Router();

// ==================== PUBLIC ENDPOINTS ====================

// GET /api/courses - List published courses with filters and search
router.get('/courses', async (req, res, next) => {
  try {
    const { search, level, category, status, sort, page, limit } = req.query;
    const result = await getCoursesList({
      search,
      level,
      category,
      // Only staff may list unpublished courses through the public catalogue.
      status: req.user && req.user.role !== 'student' ? status || 'published' : 'published',
      sort,
      page,
      limit,
    });
    res.json({
      success: true,
      data: result.courses,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/courses/:id - Course details and lesson outline
router.get('/courses/:id', async (req, res, next) => {
  try {
    const course = await getCourseById(req.params.id);
    const canSeeUnpublished = req.user && (req.user.role === 'admin' || req.user.role === 'instructor');
    if (course.status !== 'published' && !canSeeUnpublished) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy khóa học' });
    }
    res.json({
      success: true,
      data: course,
    });
  } catch (error) {
    next(error);
  }
});

// ==================== INSTRUCTOR / ADMIN ENDPOINTS ====================

// GET /api/instructor/courses - Get courses owned by current instructor or all if admin
router.get(
  '/instructor/courses',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (req, res, next) => {
    try {
      const { search, level, category, status, page, limit } = req.query;
      // Filter by owner BEFORE paginating so totals and pages are correct.
      const result = await getCoursesList({
        search,
        level,
        category,
        status: status || 'all',
        page: 1,
        limit: 10000,
      });
      let all = result.courses;
      if (req.user.role !== 'admin') {
        all = all.filter((c) => !c.teacherId || c.teacherId === req.user.id);
      }
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.max(1, parseInt(limit, 10) || 50);
      const courses = all.slice((pageNum - 1) * limitNum, pageNum * limitNum);

      res.json({
        success: true,
        data: courses,
        pagination: {
          total: all.length,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(all.length / limitNum) || 1,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

// POST /api/instructor/courses - Create new course
router.post(
  '/instructor/courses',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (req, res, next) => {
    try {
      const course = await createCourse(req.body, req.user);
      res.status(201).json({
        success: true,
        message: 'Tạo khóa học thành công',
        data: course,
      });
    } catch (error) {
      next(error);
    }
  },
);

// PUT /api/instructor/courses/:id - Update course
router.put(
  '/instructor/courses/:id',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (req, res, next) => {
    try {
      const before = await prisma.course.findUnique({ where: { id: req.params.id }, select: { status: true } });
      const course = await updateCourse(req.params.id, req.body, req.user);
      if (before && course?.status && before.status !== course.status) {
        await writeAudit(req.user, course.status === 'published' ? 'Xuất bản khóa học' : `Đổi trạng thái khóa học → ${course.status}`, course.title);
      }
      res.json({
        success: true,
        message: 'Cập nhật khóa học thành công',
        data: course,
      });
    } catch (error) {
      next(error);
    }
  },
);

// DELETE /api/instructor/courses/:id - Delete a course nobody has enrolled in (otherwise 409: hide it)
router.delete(
  '/instructor/courses/:id',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (req, res, next) => {
    try {
      const result = await deleteCourse(req.params.id, req.user);
      await writeAudit(req.user, 'Xóa khóa học', result.data.title);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

// POST /api/instructor/courses/:id/lessons - Add lesson to course
router.post(
  '/instructor/courses/:id/lessons',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (req, res, next) => {
    try {
      const lesson = await addLesson(req.params.id, req.body, req.user);
      const course = await prisma.course.findUnique({ where: { id: req.params.id }, select: { status: true, title: true } });
      if (course?.status === 'published') {
        await notifyEnrolledStudents(req.params.id, {
          title: `Bài học mới: ${lesson.title || ''}`.trim(),
          body: `Khóa ${course.title} vừa có bài học mới.`,
          to: `/learn/${req.params.id}/${lesson.id}`,
        });
      }
      res.status(201).json({
        success: true,
        message: 'Thêm bài học thành công',
        data: lesson,
      });
    } catch (error) {
      next(error);
    }
  },
);

// PUT /api/instructor/courses/:id/lessons/:lessonId - Update lesson
router.put(
  '/instructor/courses/:id/lessons/:lessonId',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (req, res, next) => {
    try {
      const lesson = await updateLesson(req.params.id, req.params.lessonId, req.body, req.user);
      res.json({
        success: true,
        message: 'Cập nhật bài học thành công',
        data: lesson,
      });
    } catch (error) {
      next(error);
    }
  },
);

// DELETE /api/instructor/courses/:id/lessons/:lessonId - Delete lesson
router.delete(
  '/instructor/courses/:id/lessons/:lessonId',
  requireAuth,
  requireRole('instructor', 'admin'),
  async (req, res, next) => {
    try {
      const result = await deleteLesson(req.params.id, req.params.lessonId, req.user);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

export default router;