// Recommendation service: loads the learner's data, then delegates to the pure core.
import prisma from '../../db/prisma.js';
import { placementQuestions } from '../../../data.js';
import {
  ALGORITHM_VERSION,
  WEIGHTS,
  buildContext,
  estimateSkillAccuracy,
  recommend,
  recommendMostPopular,
} from './recommender.core.js';
import { runOfflineEvaluation } from './evaluation.js';

const PLACEMENT_ITEMS = placementQuestions.map((q) => ({ id: q.id, answer: q.answer, skill: q.skill }));

function parseJson(value, fallback) {
  try {
    return typeof value === 'string' ? JSON.parse(value) : value ?? fallback;
  } catch {
    return fallback;
  }
}

export async function loadPublishedCourses() {
  const courses = await prisma.course.findMany({
    where: { status: 'published' },
    include: { lessons: { select: { id: true } } },
    orderBy: { learners: 'desc' },
  });
  return courses.map((c) => ({ ...c, lessonsTotal: c.lessons.length }));
}

/** Everything the scoring model needs to know about one learner. */
export async function loadLearnerContext(userId, courses) {
  const user = userId
    ? await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, level: true, goal: true, placementResult: true },
      })
    : null;

  const completedCourseIds = new Set();
  const progressByCourse = new Map();
  const enrolledCourseIds = new Set();
  let quizHistory = [];

  if (user) {
    const [progress, enrollments, quizzes] = await Promise.all([
      prisma.lessonProgress.findMany({ where: { userId }, select: { courseId: true, lessonId: true } }),
      prisma.enrollment.findMany({ where: { userId }, select: { courseId: true } }),
      prisma.quizResult.findMany({
        where: { userId },
        select: {
          correctCount: true,
          totalQuestions: true,
          lesson: { select: { course: { select: { category: true } } } },
        },
      }),
    ]);
    const done = new Map();
    for (const p of progress) {
      if (!done.has(p.courseId)) done.set(p.courseId, new Set());
      done.get(p.courseId).add(p.lessonId);
    }
    for (const c of courses) {
      const n = done.get(c.id)?.size || 0;
      const total = c.lessonsTotal || c.lessonsCount || 0;
      if (total > 0) {
        const pct = Math.min(100, Math.round((n / total) * 100));
        progressByCourse.set(c.id, pct);
        if (pct >= 100) completedCourseIds.add(c.id);
      }
    }
    enrollments.forEach((e) => enrolledCourseIds.add(e.courseId));
    quizHistory = quizzes.map((q) => ({
      category: q.lesson?.course?.category || '',
      correctCount: q.correctCount,
      totalQuestions: q.totalQuestions,
    }));
  }

  const skillAccuracy = estimateSkillAccuracy({
    placementAnswers: user?.placementResult ? parseJson(user.placementResult.answers, null) : null,
    placementItems: PLACEMENT_ITEMS,
    quizHistory,
  });

  return {
    user,
    ctx: buildContext(courses, {
      goal: user?.goal,
      level: user?.level,
      completedCourseIds,
      enrolledCourseIds,
      progressByCourse,
      skillAccuracy,
    }),
  };
}

function toDto(item, rank) {
  const c = item.course;
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    level: c.level,
    category: c.category,
    hours: c.hours,
    lessonsCount: c.lessonsTotal ?? c.lessonsCount,
    learners: c.learners,
    prerequisiteId: c.prerequisiteId,
    teacher: c.teacher,
    art: c.art,
    color: c.color,
    rank,
    score: item.score,
    components: { ...item.components, prereqStatus: item.prereqStatus },
    contributions: item.contributions,
    progress: item.progress,
    reasons: item.reasons,
    reasonsEn: item.reasonsEn,
  };
}

export async function getPersonalizedRecommendations(userId, { limit = 4, log = false } = {}) {
  const courses = await loadPublishedCourses();
  const { user, ctx } = await loadLearnerContext(userId, courses);
  const items = recommend(courses, ctx, { limit });
  const recommendations = items.map((item, i) => toDto(item, i + 1));
  const baseline = recommendMostPopular(courses, ctx, { limit }).map((r) => ({
    id: r.course.id,
    title: r.course.title,
    learners: r.course.learners,
  }));

  if (log && user) {
    await prisma.recommendationEvent.createMany({
      data: recommendations.map((r) => ({
        userId: user.id,
        courseId: r.id,
        event: 'impression',
        rank: r.rank,
        score: r.score,
        algorithm: ALGORITHM_VERSION,
      })),
    });
  }

  return {
    user: {
      id: user?.id || null,
      name: user?.name || 'Học viên',
      level: ctx.level,
      goal: ctx.goal,
    },
    skills: [...ctx.skillAccuracy.entries()].map(([category, s]) => ({
      category,
      accuracy: Math.round(s.accuracy * 100),
      evidence: s.evidence,
    })),
    recommendations,
    baseline,
    meta: {
      totalCandidates: courses.length - ctx.completedCourseIds.size,
      returnedCount: recommendations.length,
      algorithm: ALGORITHM_VERSION,
      weights: WEIGHTS,
    },
  };
}

const ALLOWED_EVENTS = new Set(['impression', 'click', 'enroll']);

export async function logRecommendationEvent(userId, { courseId, event, rank, score }) {
  if (!ALLOWED_EVENTS.has(event) || typeof courseId !== 'string') {
    const error = new Error('Sự kiện gợi ý không hợp lệ');
    error.status = 400;
    throw error;
  }
  return prisma.recommendationEvent.create({
    data: {
      userId,
      courseId,
      event,
      rank: Number.isInteger(rank) ? rank : null,
      score: typeof score === 'number' ? score : null,
      algorithm: ALGORITHM_VERSION,
    },
  });
}

/** Online metrics from logged events: CTR and recommendation→enrolment conversion. */
export async function getOnlineMetrics() {
  const grouped = await prisma.recommendationEvent.groupBy({ by: ['event'], _count: { _all: true } });
  const count = Object.fromEntries(grouped.map((g) => [g.event, g._count._all]));
  const impressions = count.impression || 0;
  const rate = (n) => (impressions ? Math.round((n / impressions) * 1000) / 10 : 0);
  return {
    impressions,
    clicks: count.click || 0,
    enrolments: count.enroll || 0,
    clickThroughRate: rate(count.click || 0),
    enrolmentRate: rate(count.enroll || 0),
  };
}

let cachedBenchmark = null;
let cachedKey = '';

/** Offline evaluation on simulated learners using the live published catalogue. */
export async function runRecommendationBenchmark({ learners = 500, seed = 2026 } = {}) {
  const courses = await loadPublishedCourses();
  const key = `${learners}:${seed}:` + courses.map((c) => `${c.id}/${c.updatedAt?.getTime?.()}`).join(',');
  if (key !== cachedKey) {
    cachedBenchmark = runOfflineEvaluation(courses, { learners, seed, k: 3 });
    cachedKey = key;
  }
  return { ...cachedBenchmark, online: await getOnlineMetrics() };
}
