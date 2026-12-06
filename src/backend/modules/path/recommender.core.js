// Recommendation core — pure functions, no database access.
// Shared by the API (recommendation.service.js), the learning path and the offline evaluation
// script (scripts/evaluate-recommender.mjs), so the algorithm that is evaluated is exactly the
// algorithm that runs in the product.

export const ALGORITHM_VERSION = 'multi-factor-v2';

// The platform teaches written English only: grammar, vocabulary, reading, writing and the
// reading/writing parts of exams (no listening or speaking).
export const GOALS = [
  'Củng cố nền tảng',
  'Mở rộng vốn từ và đọc hiểu',
  'Học tập và công việc',
  'Chuẩn bị thi cử',
];

export const CATEGORIES = ['Ngữ pháp', 'Từ vựng', 'Đọc hiểu', 'Viết', 'Luyện thi'];

// English labels for UI / report (data keys stay Vietnamese for backward compatibility).
export const CATEGORY_EN = {
  'Ngữ pháp': 'Grammar',
  'Từ vựng': 'Vocabulary',
  'Đọc hiểu': 'Reading',
  Viết: 'Writing',
  'Luyện thi': 'Exam preparation',
};

export const LEVEL_RANK = { 'Cơ bản': 1, 'Trung cấp': 2, 'Nâng cao': 3 };

// Course level the learner should ideally take next, per CEFR band (slight "stretch").
const CEFR_TARGET = { A1: 1, A2: 1.4, B1: 2, B2: 2.8 };

// Content-expert prior: how well each course category serves each learning goal.
export const GOAL_CATEGORY_WEIGHTS = {
  'Củng cố nền tảng': {
    'Ngữ pháp': 1.0,
    'Từ vựng': 0.9,
    Viết: 0.6,
    'Đọc hiểu': 0.55,
    default: 0.3,
  },
  'Mở rộng vốn từ và đọc hiểu': {
    'Từ vựng': 1.0,
    'Đọc hiểu': 1.0,
    'Ngữ pháp': 0.5,
    default: 0.35,
  },
  'Học tập và công việc': {
    Viết: 1.0,
    'Đọc hiểu': 0.85,
    'Từ vựng': 0.6,
    'Ngữ pháp': 0.55,
    default: 0.35,
  },
  'Chuẩn bị thi cử': {
    'Luyện thi': 1.0,
    'Đọc hiểu': 0.8,
    Viết: 0.8,
    'Ngữ pháp': 0.6,
    'Từ vựng': 0.6,
    default: 0.3,
  },
};

// Weights of the linear scoring model (sum = 1).
export const WEIGHTS = {
  goal: 0.35,
  level: 0.25,
  readiness: 0.15,
  need: 0.15,
  continuity: 0.05,
  popularity: 0.05,
};

const round = (x) => Math.round(x * 100) / 100;

export function normalizeLevel(level) {
  const v = String(level || 'A1').toUpperCase();
  return CEFR_TARGET[v] ? v : 'A1';
}

/** B2 skips every prerequisite; B1 skips foundational ("Cơ bản") prerequisites. Same rule as enrollment. */
export function isPrerequisiteExempt(level, prerequisiteCourse) {
  const l = normalizeLevel(level);
  if (l === 'B2') return true;
  return l === 'B1' && (!prerequisiteCourse?.level || prerequisiteCourse.level === 'Cơ bản');
}

export function prerequisiteStatus(course, ctx, courseById) {
  if (!course.prerequisiteId) return 'none';
  if (ctx.completedCourseIds.has(course.prerequisiteId)) return 'met';
  if (isPrerequisiteExempt(ctx.level, courseById.get(course.prerequisiteId))) return 'exempt';
  return 'unmet';
}

/**
 * Per-skill accuracy from placement answers and lesson quiz history.
 * Returns Map<category, { accuracy: 0..1, evidence: number of answered items }>.
 */
export function estimateSkillAccuracy({ placementAnswers = null, placementItems = [], quizHistory = [] }) {
  const stats = new Map();
  const add = (category, correct, total) => {
    if (!category || !total) return;
    const s = stats.get(category) || { correct: 0, total: 0 };
    s.correct += correct;
    s.total += total;
    stats.set(category, s);
  };
  // placementItems: [{ id, answer, skill }] — every placement question is tagged with one skill.
  if (placementAnswers) {
    for (const item of placementItems) {
      if (placementAnswers[item.id] === undefined || placementAnswers[item.id] === null) continue;
      add(item.skill, Number(placementAnswers[item.id]) === item.answer ? 1 : 0, 1);
    }
  }
  for (const q of quizHistory) add(q.category, q.correctCount ?? 0, q.totalQuestions ?? 0);
  const out = new Map();
  for (const [category, s] of stats) {
    // Laplace smoothing so one item does not swing the estimate to 0% or 100%.
    out.set(category, { accuracy: (s.correct + 1) / (s.total + 2), evidence: s.total });
  }
  return out;
}

/**
 * Score one course for one learner.
 * ctx = { goal, level, completedCourseIds:Set, progressByCourse:Map<id,0..100>,
 *         enrolledCourseIds:Set, skillAccuracy:Map, maxLearners }
 */
export function scoreCourse(course, ctx, courseById, weights = WEIGHTS) {
  const goalTable = GOAL_CATEGORY_WEIGHTS[ctx.goal] || GOAL_CATEGORY_WEIGHTS[GOALS[0]];
  const goal = goalTable[course.category] ?? goalTable.default;

  const target = CEFR_TARGET[normalizeLevel(ctx.level)];
  const d = (LEVEL_RANK[course.level] ?? 2) - target;
  const level = Math.exp(-(d * d) / (2 * 0.6 * 0.6));

  const prereqStatus = prerequisiteStatus(course, ctx, courseById);
  const readiness = { none: 1, met: 1, exempt: 0.9, unmet: 0.1 }[prereqStatus];

  const skill = ctx.skillAccuracy?.get(course.category);
  // Relative weakness: this skill's accuracy vs the learner's own average across measured skills.
  // (Absolute accuracy mostly reflects overall level, which the level factor already covers.)
  // No evidence → neutral 0.5.
  const need =
    skill && skill.evidence >= 2
      ? Math.min(1, Math.max(0, 0.5 + 1.5 * ((ctx.meanSkillAccuracy ?? skill.accuracy) - skill.accuracy)))
      : 0.5;

  const progress = ctx.progressByCourse?.get(course.id) ?? 0;
  let continuity = 0;
  if (ctx.enrolledCourseIds?.has(course.id) && progress > 0 && progress < 100) continuity = 1;
  else if (prereqStatus === 'met') continuity = 0.7;

  const popularity = ctx.maxLearners ? Math.min(1, (course.learners || 0) / ctx.maxLearners) : 0;

  const components = { goal, level, readiness, need, continuity, popularity };
  let score = 0;
  const contributions = {};
  for (const [key, value] of Object.entries(components)) {
    contributions[key] = round(weights[key] * value);
    score += weights[key] * value;
  }
  return {
    score: round(score),
    components: Object.fromEntries(Object.entries(components).map(([k, v]) => [k, round(v)])),
    contributions,
    prereqStatus,
    skill: skill ? { accuracy: round(skill.accuracy), evidence: skill.evidence } : null,
    progress,
  };
}

/** Short human-readable reasons (Vietnamese for the current UI, English for reports). */
export function explain(course, ctx, result, courseById) {
  const vi = [];
  const en = [];
  const c = result.components;
  const catEn = CATEGORY_EN[course.category] || course.category;
  if (result.progress > 0 && result.progress < 100) {
    vi.push(`Bạn đã học ${result.progress}% khóa này — tiếp tục để giữ nhịp.`);
    en.push(`You are ${result.progress}% through this course — keep the momentum.`);
  }
  if (c.goal >= 0.8) {
    vi.push(`Phù hợp trực tiếp mục tiêu "${ctx.goal}" (chủ đề ${course.category}).`);
    en.push(`Directly serves your goal (${catEn}).`);
  } else if (c.goal >= 0.6) {
    vi.push(`Bổ trợ cho mục tiêu "${ctx.goal}".`);
    en.push(`Supports your goal.`);
  }
  if (result.skill && result.skill.evidence >= 2 && result.components.need >= 0.65) {
    const pct = Math.round(result.skill.accuracy * 100);
    vi.push(`Phần ${course.category} (~${pct}% đúng) đang yếu hơn các kỹ năng khác của bạn.`);
    en.push(`${catEn} (about ${pct}% correct) is weaker than your other skills.`);
  }
  if (c.level >= 0.75) {
    vi.push(`Độ khó "${course.level}" vừa với trình độ ${normalizeLevel(ctx.level)} của bạn.`);
    en.push(`Difficulty matches your ${normalizeLevel(ctx.level)} level.`);
  }
  if (result.prereqStatus === 'met') {
    const p = courseById.get(course.prerequisiteId);
    vi.push(`Bạn đã hoàn thành khóa tiên quyết${p ? ` "${p.title}"` : ''}, có thể học ngay.`);
    en.push(`You finished the prerequisite${p ? ` "${p.title}"` : ''}.`);
  } else if (result.prereqStatus === 'exempt') {
    vi.push(`Được miễn tiên quyết nhờ kết quả xếp lớp ${normalizeLevel(ctx.level)}.`);
    en.push(`Prerequisite waived by your ${normalizeLevel(ctx.level)} placement.`);
  } else if (result.prereqStatus === 'unmet') {
    const p = courseById.get(course.prerequisiteId);
    vi.push(`Cần hoàn thành${p ? ` "${p.title}"` : ' khóa tiên quyết'} trước khi đăng ký.`);
    en.push(`Requires${p ? ` "${p.title}"` : ' the prerequisite'} first.`);
  }
  if (!vi.length) {
    vi.push('Khóa học phổ biến, phù hợp để mở rộng kỹ năng.');
    en.push('Popular course to broaden your skills.');
  }
  return { reasons: vi.slice(0, 3), reasonsEn: en.slice(0, 3) };
}

function meanAccuracy(skillAccuracy) {
  const values = [...(skillAccuracy || new Map()).values()].filter((s) => s.evidence >= 2);
  if (!values.length) return null;
  return values.reduce((sum, s) => sum + s.accuracy, 0) / values.length;
}

export function buildContext(courses, partial) {
  return {
    goal: partial.goal || GOALS[0],
    level: normalizeLevel(partial.level),
    completedCourseIds: partial.completedCourseIds || new Set(),
    enrolledCourseIds: partial.enrolledCourseIds || new Set(),
    progressByCourse: partial.progressByCourse || new Map(),
    skillAccuracy: partial.skillAccuracy || new Map(),
    meanSkillAccuracy: meanAccuracy(partial.skillAccuracy),
    maxLearners: Math.max(1, ...courses.map((c) => c.learners || 0)),
  };
}

/** Proposed model: rank all not-yet-completed courses by multi-factor score. */
export function recommend(courses, ctx, { limit = 4, weights = WEIGHTS } = {}) {
  const byId = new Map(courses.map((c) => [c.id, c]));
  return courses
    .filter((c) => !ctx.completedCourseIds.has(c.id))
    .map((c) => {
      const r = scoreCourse(c, ctx, byId, weights);
      return { course: c, ...r, ...explain(c, ctx, r, byId) };
    })
    .sort((a, b) => b.score - a.score || (b.course.learners || 0) - (a.course.learners || 0))
    .slice(0, limit);
}

/** Baseline 1 — Most Popular: by enrolment count, ignores the learner (except completed). */
export function recommendMostPopular(courses, ctx, { limit = 4 } = {}) {
  return courses
    .filter((c) => !ctx.completedCourseIds.has(c.id))
    .sort((a, b) => (b.learners || 0) - (a.learners || 0))
    .slice(0, limit)
    .map((course) => ({ course }));
}

/**
 * Baseline 2 — Hand-written rule: courses at the learner's level band whose category is one of the
 * goal's top-2 categories first, then same level, then the rest; ties broken by popularity.
 */
export function recommendRuleBased(courses, ctx, { limit = 4 } = {}) {
  const table = GOAL_CATEGORY_WEIGHTS[ctx.goal] || GOAL_CATEGORY_WEIGHTS[GOALS[0]];
  const primary = Object.entries(table)
    .filter(([k]) => k !== 'default')
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([k]) => k);
  const band = Math.round(CEFR_TARGET[normalizeLevel(ctx.level)]);
  const tier = (c) =>
    (LEVEL_RANK[c.level] === band ? 0 : 2) + (primary.includes(c.category) ? 0 : 1);
  return courses
    .filter((c) => !ctx.completedCourseIds.has(c.id))
    .sort((a, b) => tier(a) - tier(b) || (b.learners || 0) - (a.learners || 0))
    .slice(0, limit)
    .map((course) => ({ course }));
}
