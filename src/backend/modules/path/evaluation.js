// Offline evaluation of the recommender on simulated learners (pure, deterministic).
//
// Why simulation: the platform has no real usage logs yet. The spec (5.2) asks to compare the
// proposed method against a baseline with a suitable metric; simulated data is explicitly allowed
// for evaluation in the spec as long as it is disclosed.
//
// Independence from the model: the simulator has its OWN hidden learner state (true goal,
// continuous ability, per-skill strength, personal interest noise) and its OWN affinity table
// (TRUE_AFFINITY below, written separately from GOAL_CATEGORY_WEIGHTS). The recommender only sees
// noisy observations of that state: a stated goal (wrong 15% of the time), a CEFR band from a
// noisy placement test, sampled per-skill quiz answers and the course history. Ground truth =
// the 3 courses with the highest hidden utility for that learner.

import {
  CATEGORIES,
  GOALS,
  LEVEL_RANK,
  WEIGHTS,
  buildContext,
  isPrerequisiteExempt,
  recommend,
  recommendMostPopular,
  recommendRuleBased,
} from './recommender.core.js';

// ---------- deterministic RNG ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gaussian(rand) {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}
const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];

// ---------- simulator ground truth (separate from the model's prior) ----------
const CORE = 1.0;
const RELATED = 0.5;
const OTHER = 0.1;
const TRUE_AFFINITY_SPEC = {
  'Củng cố nền tảng': { core: ['Ngữ pháp'], related: ['Từ vựng', 'Viết'] },
  'Mở rộng vốn từ và đọc hiểu': { core: ['Từ vựng', 'Đọc hiểu'], related: ['Luyện thi'] },
  'Học tập và công việc': { core: ['Viết'], related: ['Đọc hiểu', 'Ngữ pháp'] },
  'Chuẩn bị thi cử': { core: ['Luyện thi'], related: ['Đọc hiểu', 'Viết'] },
};
function trueAffinity(goal, category) {
  const spec = TRUE_AFFINITY_SPEC[goal];
  if (spec.core.includes(category)) return CORE;
  if (spec.related.includes(category)) return RELATED;
  return OTHER;
}

function cefrFromAbility(theta) {
  if (theta < 1.25) return 'A1';
  if (theta < 1.75) return 'A2';
  if (theta < 2.4) return 'B1';
  return 'B2';
}
const sigmoid = (x) => 1 / (1 + Math.exp(-x));

function simulateLearner(rand, courses, byId) {
  const trueGoal = pick(rand, GOALS);
  const statedGoal = rand() < 0.85 ? trueGoal : pick(rand, GOALS);
  const ability = 0.6 + rand() * 2.6; // on the course-level scale 1..3
  const strength = Object.fromEntries(CATEGORIES.map((c) => [c, ability + 0.5 * gaussian(rand)]));
  const interest = Object.fromEntries(
    CATEGORIES.map((c) => [c, trueAffinity(trueGoal, c) + 0.2 * gaussian(rand)]),
  );

  // Hidden utility of taking a course next.
  const utility = (course, completed) => {
    const lr = LEVEL_RANK[course.level] ?? 2;
    const fit = Math.exp(-((lr - (ability + 0.3)) ** 2) / (2 * 0.5 * 0.5));
    const weakness = Math.max(0, ability - strength[course.category]);
    let u = interest[course.category] + 0.8 * fit + 0.5 * weakness;
    if (course.prerequisiteId && !completed.has(course.prerequisiteId)) {
      const pre = byId.get(course.prerequisiteId);
      const able = ability >= (LEVEL_RANK[pre?.level] ?? 1) + 0.8;
      if (!able) u -= 1; // realistically cannot take it yet
    }
    return u;
  };

  // History: 0–2 completed courses chosen by the learner's own hidden utility (+ noise).
  const completed = new Set();
  const historyLength = Math.floor(rand() * 3);
  for (let i = 0; i < historyLength; i++) {
    const options = courses
      .filter((c) => !completed.has(c.id) && (LEVEL_RANK[c.level] ?? 2) <= ability + 0.2)
      .map((c) => ({ c, u: utility(c, completed) + 0.3 * gaussian(rand) }))
      .sort((a, b) => b.u - a.u);
    if (!options.length) break;
    completed.add(options[0].c.id);
  }

  // Observations available to recommenders.
  const level = cefrFromAbility(ability + 0.35 * gaussian(rand));
  const skillAccuracy = new Map();
  for (const category of CATEGORIES) {
    if (rand() < 0.4) continue; // not every skill has been measured
    const n = 3 + Math.floor(rand() * 6);
    const p = sigmoid(2 * (strength[category] - 1.5));
    let correct = 0;
    for (let i = 0; i < n; i++) if (rand() < p) correct++;
    skillAccuracy.set(category, { accuracy: (correct + 1) / (n + 2), evidence: n });
  }

  const candidates = courses.filter((c) => !completed.has(c.id));
  const truth = candidates
    .map((c) => ({ id: c.id, u: utility(c, completed) }))
    .sort((a, b) => b.u - a.u);

  return {
    trueGoal,
    statedGoal,
    level,
    completed,
    skillAccuracy,
    truth,
  };
}

// ---------- metrics ----------
function ndcgAtK(recommendedIds, gains, k) {
  let dcg = 0;
  recommendedIds.slice(0, k).forEach((id, i) => {
    dcg += (gains.get(id) || 0) / Math.log2(i + 2);
  });
  const ideal = [...gains.values()].sort((a, b) => b - a).slice(0, k);
  const idcg = ideal.reduce((s, g, i) => s + g / Math.log2(i + 2), 0);
  return idcg ? dcg / idcg : 0;
}

function feasible(course, learner, byId) {
  if (!course.prerequisiteId) return true;
  if (learner.completed.has(course.prerequisiteId)) return true;
  return isPrerequisiteExempt(learner.level, byId.get(course.prerequisiteId));
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
function ci95(xs) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
  return 1.96 * (sd / Math.sqrt(xs.length));
}

/**
 * Run the comparison. Returns plain JSON (used by GET /api/recommendations/benchmark and the
 * report script).
 */
export function runOfflineEvaluation(courses, { learners = 500, seed = 2026, k = 3 } = {}) {
  const published = courses.filter((c) => !c.status || c.status === 'published');
  const byId = new Map(published.map((c) => [c.id, c]));
  const rand = mulberry32(seed);

  const noGoal = { ...WEIGHTS, goal: 0 };
  const noNeed = { ...WEIGHTS, need: 0 };
  const methods = {
    proposed: { name: 'Proposed: multi-factor personalised scoring', run: (ctx) => recommend(published, ctx, { limit: k }) },
    mostPopular: { name: 'Baseline 1: Most Popular', run: (ctx) => recommendMostPopular(published, ctx, { limit: k }) },
    ruleBased: { name: 'Baseline 2: Level + goal rule', run: (ctx) => recommendRuleBased(published, ctx, { limit: k }) },
    ablationNoGoal: { name: 'Ablation: proposed without goal factor', run: (ctx) => recommend(published, ctx, { limit: k, weights: noGoal }) },
    ablationNoNeed: { name: 'Ablation: proposed without skill-need factor', run: (ctx) => recommend(published, ctx, { limit: k, weights: noNeed }) },
  };
  const acc = Object.fromEntries(
    Object.keys(methods).map((m) => [m, { precision: [], ndcg: [], hit1: [], feasible: [], items: new Set() }]),
  );

  let evaluated = 0;
  for (let i = 0; i < learners; i++) {
    const learner = simulateLearner(rand, published, byId);
    if (learner.truth.length < k) continue;
    evaluated++;
    const relevant = learner.truth.slice(0, k);
    const gains = new Map(relevant.map((r, idx) => [r.id, k - idx])); // graded: 3,2,1
    const relevantSet = new Set(relevant.map((r) => r.id));

    const ctx = buildContext(published, {
      goal: learner.statedGoal,
      level: learner.level,
      completedCourseIds: learner.completed,
      skillAccuracy: learner.skillAccuracy,
    });

    for (const [key, method] of Object.entries(methods)) {
      const ids = method.run(ctx).map((r) => r.course.id);
      const a = acc[key];
      a.precision.push(ids.filter((id) => relevantSet.has(id)).length / k);
      a.ndcg.push(ndcgAtK(ids, gains, k));
      a.hit1.push(ids[0] === relevant[0].id ? 1 : 0);
      a.feasible.push(ids.filter((id) => feasible(byId.get(id), learner, byId)).length / k);
      ids.forEach((id) => a.items.add(id));
    }
  }

  const pct = (x) => Math.round(x * 1000) / 10;
  const results = Object.entries(methods).map(([key, m]) => {
    const a = acc[key];
    return {
      key,
      name: m.name,
      precisionAtK: pct(mean(a.precision)),
      precisionCi95: pct(ci95(a.precision)),
      ndcgAtK: pct(mean(a.ndcg)),
      ndcgCi95: pct(ci95(a.ndcg)),
      hitRateAt1: pct(mean(a.hit1)),
      feasibilityRate: pct(mean(a.feasible)),
      catalogCoverage: pct(a.items.size / Math.max(1, published.length)),
    };
  });

  const proposed = results.find((r) => r.key === 'proposed');
  const best = [...results.filter((r) => r.key === 'mostPopular' || r.key === 'ruleBased')].sort(
    (a, b) => b.ndcgAtK - a.ndcgAtK,
  )[0];

  return {
    setup: {
      simulatedLearners: evaluated,
      seed,
      k,
      catalogSize: published.length,
      algorithm: 'multi-factor-v2',
      weights: WEIGHTS,
    },
    results,
    summary: {
      bestBaseline: best.name,
      ndcgGainOverBestBaseline: Math.round((proposed.ndcgAtK - best.ndcgAtK) * 10) / 10,
      precisionGainOverBestBaseline: Math.round((proposed.precisionAtK - best.precisionAtK) * 10) / 10,
    },
    methodology: {
      groundTruth:
        'For each simulated learner, the 3 not-yet-completed courses with the highest hidden utility (interest from the true goal + personal noise, difficulty fit to true ability, weakness in that skill, feasibility). Graded relevance 3/2/1 for NDCG.',
      observations:
        'Recommenders see only: stated goal (15% different from true goal), CEFR band from a noisy placement, sampled per-skill accuracies (about 60% of skills measured), completed courses.',
      metrics:
        'Precision@k (= Recall@k here), NDCG@k, HitRate@1, feasibility (share of recommendations the learner can enrol in under the platform prerequisite rules), catalogue coverage. In the API response, *Ci95 fields are 95% confidence half-widths over learners.',
      limitations:
        'Simulated, not real learners: the simulator is authored by the team, so results show that the model uses the signals sensibly, not that real learners will prefer it. Online metrics (click and enrolment from recommendations) are logged in RecommendationEvent for live validation.',
    },
  };
}
