// Pure unit tests for the recommendation core and offline evaluation (no database needed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { initialCourses, placementQuestions } from '../src/data.js';
import {
  buildContext,
  estimateSkillAccuracy,
  isPrerequisiteExempt,
  recommend,
  recommendMostPopular,
  WEIGHTS,
} from '../src/backend/modules/path/recommender.core.js';
import { runOfflineEvaluation } from '../src/backend/modules/path/evaluation.js';

const courses = initialCourses
  .filter((c) => c.status === 'published')
  .map((c) => ({ ...c, prerequisiteId: c.prerequisite || null }));

test('weights sum to 1', () => {
  const sum = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});

test('different learner profiles receive different top recommendations', () => {
  const a = recommend(courses, buildContext(courses, { goal: 'Củng cố nền tảng', level: 'A1' }), { limit: 3 });
  const b = recommend(courses, buildContext(courses, { goal: 'Chuẩn bị thi cử', level: 'B2' }), { limit: 3 });
  assert.notDeepEqual(a.map((r) => r.course.id), b.map((r) => r.course.id));
  assert.ok(b.some((r) => r.course.category === 'Luyện thi'));
  assert.ok(a.every((r) => r.reasons.length > 0 && r.reasonsEn.length > 0));
});

test('completed courses are never recommended; unmet prerequisites are explained', () => {
  const ctx = buildContext(courses, { goal: 'Chuẩn bị thi cử', level: 'A1', completedCourseIds: new Set(['exam']) });
  const recs = recommend(courses, ctx, { limit: courses.length });
  assert.ok(!recs.some((r) => r.course.id === 'exam'));
  const locked = recs.find((r) => r.prereqStatus === 'unmet');
  assert.ok(locked.reasons.some((x) => x.includes('trước khi đăng ký')));
});

test('exemption rule: B2 skips all, B1 skips only foundational prerequisites', () => {
  assert.equal(isPrerequisiteExempt('B2', { level: 'Trung cấp' }), true);
  assert.equal(isPrerequisiteExempt('B1', { level: 'Cơ bản' }), true);
  assert.equal(isPrerequisiteExempt('B1', { level: 'Trung cấp' }), false);
  assert.equal(isPrerequisiteExempt('A2', { level: 'Cơ bản' }), false);
});

test('skill accuracy is estimated from placement answers with smoothing', () => {
  const answers = Object.fromEntries(
    placementQuestions.map((q) => [q.id, q.skill === 'Đọc hiểu' ? (q.answer + 1) % 4 : q.answer]),
  ); // every reading question wrong
  const skills = estimateSkillAccuracy({ placementAnswers: answers, placementItems: placementQuestions });
  assert.ok(skills.get('Đọc hiểu').accuracy < skills.get('Ngữ pháp').accuracy);
  assert.equal(skills.get('Đọc hiểu').evidence, 4);
});

test('relative weakness raises the need component', () => {
  const skillAccuracy = new Map([
    ['Đọc hiểu', { accuracy: 0.3, evidence: 6 }],
    ['Ngữ pháp', { accuracy: 0.9, evidence: 6 }],
  ]);
  const ctx = buildContext(courses, { goal: 'Mở rộng vốn từ và đọc hiểu', level: 'B1', skillAccuracy });
  const all = recommend(courses, ctx, { limit: courses.length });
  const reading = all.find((r) => r.course.id === 'reading');
  const grammar = all.find((r) => r.course.id === 'foundations');
  assert.ok(reading.components.need > grammar.components.need);
});

test('most popular baseline ignores the learner', () => {
  const a = recommendMostPopular(courses, buildContext(courses, { goal: 'Củng cố nền tảng' }), { limit: 3 });
  const b = recommendMostPopular(courses, buildContext(courses, { goal: 'Chuẩn bị thi cử', level: 'B2' }), { limit: 3 });
  assert.deepEqual(a.map((r) => r.course.id), b.map((r) => r.course.id));
});

test('offline evaluation is deterministic and the proposed model beats both baselines', () => {
  const r1 = runOfflineEvaluation(courses, { learners: 400, seed: 11 });
  const r2 = runOfflineEvaluation(courses, { learners: 400, seed: 11 });
  assert.deepEqual(r1.results, r2.results);
  const by = Object.fromEntries(r1.results.map((r) => [r.key, r]));
  assert.ok(by.proposed.ndcgAtK > by.mostPopular.ndcgAtK + 10);
  assert.ok(by.proposed.ndcgAtK > by.ruleBased.ndcgAtK + 5);
  assert.ok(by.proposed.feasibilityRate >= 95);
});

test('placement level requires passing every lower band, not just a high total', async () => {
  const { placementLevel } = await import('../src/data.js');
  const all = Object.fromEntries(placementQuestions.map((q) => [q.id, q.answer]));
  assert.equal(placementLevel(all).level, 'B2');
  assert.equal(placementLevel({}).level, 'A1');
  // Only the B1 and B2 questions right (10/20 = 50%) but A1/A2 failed → still A1.
  const topOnly = Object.fromEntries(
    placementQuestions.filter((q) => q.band === 'B1' || q.band === 'B2').map((q) => [q.id, q.answer]),
  );
  assert.equal(placementLevel(topOnly).level, 'A1');
  // A1 + A2 passed, B1 only 2/5 → A2.
  const a2 = Object.fromEntries(
    placementQuestions
      .filter((q) => q.band === 'A1' || q.band === 'A2' || ['b1-1', 'b1-2'].includes(q.id))
      .map((q) => [q.id, q.answer]),
  );
  assert.equal(placementLevel(a2).level, 'A2');
  // 3/5 in every band (60% overall) → B2 under the band rule.
  const three = Object.fromEntries(
    ['A1', 'A2', 'B1', 'B2'].flatMap((band) =>
      placementQuestions.filter((q) => q.band === band).slice(0, 3).map((q) => [q.id, q.answer]),
    ),
  );
  assert.equal(placementLevel(three).level, 'B2');
});
