// Assessments & Quizzes Service (Business Logic Layer)
// Handles quiz evaluation, placement test grading, and assignment submissions

import prisma from '../../db/prisma.js';
import { placementQuestions, placementLevel } from '../../../data.js';
import { notifyEnrolledStudents } from '../../lib/audit.js';

/**
 * Get quiz questions for a lesson
 * ⚠️ SECURITY REQUIREMENT: Strips 'answer' and 'explanation' before sending to client
 */
export async function getLessonQuiz(courseId, lessonId) {
  const numLessonId = parseInt(lessonId, 10);

  // Verify course & lesson exist
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) {
    const error = new Error('Không tìm thấy khóa học');
    error.status = 404;
    throw error;
  }

  const lesson = await prisma.lesson.findUnique({
    where: { courseId_id: { courseId, id: numLessonId } },
  });
  if (!lesson) {
    const error = new Error('Không tìm thấy bài học');
    error.status = 404;
    throw error;
  }

  // Only the questions the instructor wrote for this lesson (a new lesson has none yet).
  const questions = await loadLessonQuestions(courseId, numLessonId);

  // Strip answer and explanation to prevent cheat
  const sanitized = questions.map((q) => {
    const options = typeof q.options === 'string' ? JSON.parse(q.options) : q.options;
    return {
      id: q.id,
      prompt: q.prompt,
      options,
    };
  });

  return {
    courseId,
    lessonId: numLessonId,
    totalQuestions: sanitized.length,
    questions: sanitized,
  };
}

/**
 * The quiz questions written for one lesson. There is no shared fallback bank any more: a lesson
 * an instructor has just created has no quiz until they add questions, and the editor starts empty.
 */
export async function loadLessonQuestions(courseId, lessonId) {
  return prisma.question.findMany({
    where: { type: 'lesson_quiz', courseId, lessonId },
    orderBy: { orderIndex: 'asc' },
  });
}

async function assertCourseOwner(courseId, user) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) {
    const error = new Error('Không tìm thấy khóa học');
    error.status = 404;
    throw error;
  }
  if (user.role !== 'admin' && course.teacherId && course.teacherId !== user.id) {
    const error = new Error('Bạn không phụ trách khóa học này');
    error.status = 403;
    throw error;
  }
  return course;
}

/** Instructor view: questions WITH answers for editing. */
export async function getLessonQuestionsForEditing(courseId, lessonId, user) {
  await assertCourseOwner(courseId, user);
  const questions = await loadLessonQuestions(courseId, parseInt(lessonId, 10));
  return questions.map((q) => ({
    id: q.id,
    prompt: q.prompt,
    options: typeof q.options === 'string' ? JSON.parse(q.options) : q.options,
    answer: q.answer,
    explanation: q.explanation,
  }));
}

/** Replace the quiz of one lesson. questions = [{ prompt, options[4], answer(0-based), explanation }] */
export async function saveLessonQuestions(courseId, lessonId, questions, user) {
  await assertCourseOwner(courseId, user);
  const numLessonId = parseInt(lessonId, 10);
  if (!Array.isArray(questions) || questions.length === 0 || questions.length > 50) {
    const error = new Error('Cần từ 1 đến 50 câu hỏi');
    error.status = 400;
    throw error;
  }
  for (const [i, q] of questions.entries()) {
    const options = Array.isArray(q.options) ? q.options.map((o) => String(o).trim()) : [];
    if (!String(q.prompt || '').trim() || options.length < 2 || options.some((o) => !o)) {
      const error = new Error(`Câu ${i + 1}: cần nội dung và ít nhất 2 lựa chọn không rỗng`);
      error.status = 400;
      throw error;
    }
    const answer = Number(q.answer);
    if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) {
      const error = new Error(`Câu ${i + 1}: đáp án đúng không hợp lệ`);
      error.status = 400;
      throw error;
    }
  }
  await prisma.$transaction([
    prisma.question.deleteMany({ where: { type: 'lesson_quiz', courseId, lessonId: numLessonId } }),
    ...questions.map((q, i) =>
      prisma.question.create({
        data: {
          id: `${courseId}-${numLessonId}-${i + 1}`,
          type: 'lesson_quiz',
          courseId,
          lessonId: numLessonId,
          prompt: String(q.prompt).trim(),
          options: JSON.stringify(q.options.map((o) => String(o).trim())),
          answer: Number(q.answer),
          explanation: String(q.explanation || '').trim(),
          orderIndex: i + 1,
        },
      }),
    ),
  ]);
  return getLessonQuestionsForEditing(courseId, numLessonId, user);
}

export async function getCourseAssignment(courseId) {
  // null when the course has no writing task (only writing courses have one by default).
  return prisma.assignment.findFirst({ where: { courseId } });
}

export async function saveCourseAssignment(courseId, data, user) {
  await assertCourseOwner(courseId, user);
  const title = String(data.title || '').trim();
  const prompt = String(data.prompt || '').trim();
  if (!title || !prompt) {
    const error = new Error('Cần tiêu đề và yêu cầu bài tập');
    error.status = 400;
    throw error;
  }
  const due = data.due ? new Date(data.due) : null;
  if (due && Number.isNaN(due.getTime())) {
    const error = new Error('Hạn nộp không hợp lệ');
    error.status = 400;
    throw error;
  }
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { title: true } });
  const existing = await prisma.assignment.findFirst({ where: { courseId } });
  const saved = existing
    ? await prisma.assignment.update({ where: { id: existing.id }, data: { title, prompt, due } })
    : await prisma.assignment.create({ data: { id: `asg-${courseId}`, courseId, title, prompt, due } });
  // Tell enrolled learners that a writing task was added or changed.
  await notifyEnrolledStudents(courseId, {
    title: existing ? `Bài tập viết đã cập nhật: ${title}` : `Bài tập viết mới: ${title}`,
    body:
      `Khóa ${course?.title || ''} ${existing ? 'vừa cập nhật' : 'vừa thêm'} bài tập viết cuối khóa` +
      (due ? `, hạn nộp ${due.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}.` : '.'),
    to: `/assignments/${courseId}`,
  });
  return saved;
}

/**
 * Submit quiz answers and calculate score
 * Saves result into QuizResult table and returns full review with explanations
 */
export async function submitLessonQuiz(userId, courseId, lessonId, answers = {}) {
  const numLessonId = parseInt(lessonId, 10);

  // Verify course & lesson
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) {
    const error = new Error('Không tìm thấy khóa học');
    error.status = 404;
    throw error;
  }

  const lesson = await prisma.lesson.findUnique({
    where: { courseId_id: { courseId, id: numLessonId } },
  });
  if (!lesson) {
    const error = new Error('Không tìm thấy bài học');
    error.status = 404;
    throw error;
  }

  // Load ground-truth questions with correct answers
  const questions = await loadLessonQuestions(courseId, numLessonId);
  if (questions.length === 0) {
    const error = new Error('Bài học này chưa có câu hỏi kiểm tra');
    error.status = 400;
    throw error;
  }

  // Score answers
  let correctCount = 0;
  const details = questions.map((q) => {
    const userChoice = answers[q.id];
    const isCorrect = userChoice !== undefined && Number(userChoice) === q.answer;
    if (isCorrect) correctCount++;

    const options = typeof q.options === 'string' ? JSON.parse(q.options) : q.options;
    return {
      questionId: q.id,
      prompt: q.prompt,
      options,
      yourAnswer: userChoice !== undefined ? Number(userChoice) : null,
      correctAnswer: q.answer,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const totalQuestions = questions.length;
  const score = Math.round((correctCount / totalQuestions) * 10 * 10) / 10;
  const percentage = Math.round((correctCount / totalQuestions) * 100);
  const passed = percentage >= 70; // 70% passing threshold

  // Save result in QuizResult table
  await prisma.quizResult.upsert({
    where: {
      userId_courseId_lessonId: {
        userId,
        courseId,
        lessonId: numLessonId,
      },
    },
    update: {
      score,
      percentage,
      correctCount,
      totalQuestions,
      passed,
      answers: JSON.stringify(answers || {}),
    },
    create: {
      userId,
      courseId,
      lessonId: numLessonId,
      score,
      percentage,
      correctCount,
      totalQuestions,
      passed,
      answers: JSON.stringify(answers || {}),
    },
  });

  // Automatically mark lesson as completed if passed (>= 70%)
  if (passed) {
    await prisma.lessonProgress.upsert({
      where: {
        userId_courseId_lessonId: {
          userId,
          courseId,
          lessonId: numLessonId,
        },
      },
      update: { completedAt: new Date() },
      create: {
        userId,
        courseId,
        lessonId: numLessonId,
        completedAt: new Date(),
      },
    });
  }

  return {
    courseId,
    lessonId: numLessonId,
    score,
    percentage,
    passed,
    correctCount,
    totalQuestions,
    details,
  };
}

/**
 * Get 20-question Placement Test
 * ⚠️ SECURITY REQUIREMENT: Strips 'answer' and 'explanation'
 */
export async function getPlacementTest() {
  let questions = await prisma.question.findMany({
    where: { type: 'placement' },
    orderBy: { orderIndex: 'asc' },
  });

  if (questions.length === 0) {
    questions = placementQuestions;
  }

  const sanitized = questions.map((q) => {
    const options = typeof q.options === 'string' ? JSON.parse(q.options) : q.options;
    const meta = placementQuestions.find((item) => item.id === q.id);
    return {
      id: q.id,
      prompt: q.prompt,
      options,
      band: meta?.band, // shown to the learner; not secret
    };
  });

  return {
    totalQuestions: sanitized.length,
    questions: sanitized,
  };
}

/**
 * Submit 20-question Placement Test
 * Evaluates score, determines CEFR level (A1, A2, B1, B2) and updates user profile
 */
export async function submitPlacementTest(userId, answers = {}) {
  let questions = await prisma.question.findMany({
    where: { type: 'placement' },
    orderBy: { orderIndex: 'asc' },
  });

  if (questions.length === 0) {
    questions = placementQuestions;
  }

  let correctCount = 0;
  const details = questions.map((q) => {
    const userChoice = answers[q.id];
    const isCorrect = userChoice !== undefined && Number(userChoice) === q.answer;
    if (isCorrect) correctCount++;

    const options = typeof q.options === 'string' ? JSON.parse(q.options) : q.options;
    const meta = placementQuestions.find((item) => item.id === q.id);
    return {
      questionId: q.id,
      prompt: q.prompt,
      options,
      yourAnswer: userChoice !== undefined ? Number(userChoice) : null,
      correctAnswer: q.answer,
      isCorrect,
      explanation: q.explanation,
      band: meta?.band,
      skill: meta?.skill,
    };
  });

  const totalQuestions = questions.length || 20;
  const percentage = Math.round((correctCount / totalQuestions) * 100);
  const score = Math.round((correctCount / totalQuestions) * 10 * 10) / 10;

  // CEFR level by band: a band (5 questions) is passed with ≥3 correct; the level is the highest
  // band reached with every lower band passed. A high total alone is not enough.
  const { level, bands } = placementLevel(answers);

  // Save in PlacementResult table
  await prisma.placementResult.upsert({
    where: { userId },
    update: {
      score,
      percentage,
      correctCount,
      totalQuestions,
      level,
      answers: JSON.stringify(answers || {}),
    },
    create: {
      userId,
      score,
      percentage,
      correctCount,
      totalQuestions,
      level,
      answers: JSON.stringify(answers || {}),
    },
  });

  // Update User profile with assessed level
  await prisma.user.update({
    where: { id: userId },
    data: { level },
  });

  return {
    score,
    percentage,
    correctCount,
    totalQuestions,
    level,
    bands,
    details,
  };
}

/**
 * Submit assignment text or file
 * Validates due date and marks late if submitted after deadline
 */
export async function submitAssignment(userId, user, courseId, assignmentId, data = {}) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) {
    const error = new Error('Không tìm thấy khóa học');
    error.status = 404;
    throw error;
  }

  // Check assignment: the id from the client, otherwise the course's own task.
  let assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
  if (!assignment || assignment.courseId !== courseId) {
    assignment = await prisma.assignment.findFirst({ where: { courseId } });
  }
  if (!assignment) {
    const error = new Error('Khóa học này chưa có bài tập viết');
    error.status = 404;
    throw error;
  }

  // Check deadline
  const now = new Date();
  const isLate = assignment.due ? now > new Date(assignment.due) : false;

  const submission = await prisma.submission.create({
    data: {
      userId,
      courseId,
      assignmentId: assignment.id,
      studentName: user?.name || 'Học viên',
      title: data.title?.trim() || assignment.title,
      filename: data.filename || null,
      fileUrl: data.fileUrl || null,
      text: data.text || '',
      status: 'pending',
      late: isLate,
      submittedAt: now,
    },
  });

  return {
    success: true,
    message: isLate ? 'Đã nộp bài (Nộp muộn sau deadline)' : 'Đã nộp bài thành công',
    data: submission,
  };
}

/**
 * Get submissions for instructor grading
 */
export async function getMySubmissions(userId, courseId) {
  return prisma.submission.findMany({
    where: { userId, ...(courseId ? { courseId } : {}) },
    orderBy: { submittedAt: 'desc' },
  });
}

export async function getInstructorSubmissions(filters = {}, user = null) {
  const where = {};
  if (user && user.role === 'instructor') {
    where.course = { OR: [{ teacherId: user.id }, { teacherId: null }] };
  }
  if (filters.courseId) where.courseId = filters.courseId;
  if (filters.status && filters.status !== 'all') where.status = filters.status;

  const page = Math.max(1, parseInt(filters.page, 10) || 1);
  const limit = Math.max(1, parseInt(filters.limit, 10) || 20);

  const total = await prisma.submission.count({ where });
  const submissions = await prisma.submission.findMany({
    where,
    orderBy: { submittedAt: 'desc' },
    skip: (page - 1) * limit,
    take: limit,
  });

  return {
    submissions,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Grade a student submission
 * Supports 'draft' (saving temporary grade) and 'published'/'graded'
 */
export async function gradeSubmission(submissionId, { score, feedback, status = 'graded' }, user = null) {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: { course: { select: { teacherId: true, title: true } } },
  });
  if (!submission) {
    const error = new Error('Không tìm thấy bài nộp');
    error.status = 404;
    throw error;
  }
  if (
    user &&
    user.role !== 'admin' &&
    submission.course?.teacherId &&
    submission.course.teacherId !== user.id
  ) {
    const error = new Error('Bạn không phụ trách khóa học của bài nộp này');
    error.status = 403;
    throw error;
  }

  const numScore = parseFloat(score);
  if (isNaN(numScore) || numScore < 0 || numScore > 10) {
    const error = new Error('Điểm số phải là số từ 0 đến 10');
    error.status = 400;
    throw error;
  }

  let updated;
  if (status === 'draft') {
    updated = await prisma.submission.update({
      where: { id: submissionId },
      data: {
        draftScore: numScore,
        draftFeedback: feedback || '',
        status: 'draft',
      },
    });
  } else {
    updated = await prisma.submission.update({
      where: { id: submissionId },
      data: {
        score: numScore,
        feedback: feedback || '',
        status: 'graded',
        gradedAt: new Date(),
      },
    });
    await prisma.notification.create({
      data: {
        userId: submission.userId,
        title: 'Bài nộp đã được chấm',
        body: `${submission.title}: ${numScore}/10${feedback ? ' — ' + String(feedback).slice(0, 120) : ''}`,
        to: `/assignments/${submission.courseId}`,
      },
    });
  }

  const { course, ...rest } = updated;
  return rest;
}