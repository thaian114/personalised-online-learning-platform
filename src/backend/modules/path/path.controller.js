// Learning Path & Recommendation Controller (Advanced component — Direction 2)
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { getPersonalizedLearningPath } from './path.service.js';
import {
  getOnlineMetrics,
  getPersonalizedRecommendations,
  logRecommendationEvent,
  runRecommendationBenchmark,
} from './recommendation.service.js';

const router = Router();

// GET /api/path/me — prerequisite DAG in topological order, node status and personal ranking
router.get('/path/me', requireAuth, async (req, res, next) => {
  try {
    res.json({ success: true, data: await getPersonalizedLearningPath(req.user.id) });
  } catch (error) {
    next(error);
  }
});

// GET /api/recommendations?limit=4&log=1 — Top-K courses with score breakdown and reasons
router.get('/recommendations', requireAuth, async (req, res, next) => {
  try {
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 4));
    const log = req.query.log === '1' && req.user.role === 'student';
    res.json({
      success: true,
      data: await getPersonalizedRecommendations(req.user.id, { limit, log }),
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/recommendations/events { courseId, event: click|enroll, rank, score }
router.post('/recommendations/events', requireAuth, async (req, res, next) => {
  try {
    const event = await logRecommendationEvent(req.user.id, req.body || {});
    res.status(201).json({ success: true, data: { id: event.id } });
  } catch (error) {
    next(error);
  }
});

// GET /api/recommendations/benchmark — offline evaluation vs baselines + online metrics
router.get('/recommendations/benchmark', requireAuth, async (req, res, next) => {
  try {
    const learners = Math.min(2000, Math.max(50, parseInt(req.query.learners, 10) || 500));
    const seed = parseInt(req.query.seed, 10) || 2026;
    res.json({ success: true, data: await runRecommendationBenchmark({ learners, seed }) });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/recommendations/online — CTR / conversion from logged events
router.get('/admin/recommendations/online', requireRole('admin'), async (req, res, next) => {
  try {
    res.json({ success: true, data: await getOnlineMetrics() });
  } catch (error) {
    next(error);
  }
});

export default router;
