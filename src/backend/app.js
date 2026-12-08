// Express Application Configuration
// One process serves the JSON API under /api and, when dist/ exists, the built React app.

import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { authenticate } from './middleware/auth.js';
import usersRouter from './modules/users/users.controller.js';
import coursesRouter from './modules/courses/courses.controller.js';
import enrollmentRouter from './modules/enrollment/enrollment.controller.js';
import assessmentsRouter from './modules/assessments/assessments.controller.js';
import adminRouter from './modules/admin/admin.controller.js';
import pathRouter from './modules/path/path.controller.js';
import interactionRouter from './modules/interaction/interaction.controller.js';
import filesRouter from './modules/files/files.controller.js';
import prisma from './db/prisma.js';
import { requestLogger } from './observability/logger.js';
import { metricsMiddleware, snapshot } from './observability/metrics.js';
import { captureError, isSentryEnabled } from './observability/sentry.js';

const app = express();
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

app.disable('x-powered-by');

// Observability first, so every API request (including rejected ones) is logged and measured.
app.use(requestLogger);
app.use(metricsMiddleware);

// CORS is only needed when the frontend is served from another origin.
// Set CORS_ORIGIN=https://your-frontend.example (comma-separated for several).
if (process.env.CORS_ORIGIN) {
  const allowed = process.env.CORS_ORIGIN.split(',').map((s) => s.trim());
  app.use(cors({ origin: allowed, credentials: false }));
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Health: process liveness + database readiness
app.get(['/api/health', '/health'], async (req, res) => {
  let database = 'ok';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = 'unavailable';
  }
  res.status(database === 'ok' ? 200 : 503).json({
    status: database === 'ok' ? 'ok' : 'degraded',
    database,
    timestamp: new Date().toISOString(),
    service: 'Luma English Platform Backend API',
  });
});

// Operational metrics. Set METRICS_TOKEN to require the x-metrics-token header.
app.get('/api/metrics', (req, res) => {
  const token = process.env.METRICS_TOKEN;
  if (token && req.get('x-metrics-token') !== token) {
    return res.status(401).json({ success: false, message: 'Metrics token required' });
  }
  res.json({ ...snapshot(), errorTracking: isSentryEnabled() ? 'sentry' : 'disabled' });
});

const api = express.Router();
api.use(authenticate);
api.use(usersRouter);
api.use(coursesRouter);
api.use(enrollmentRouter);
api.use(assessmentsRouter);
api.use(pathRouter);
api.use(interactionRouter);
api.use(filesRouter);
api.use(adminRouter);
api.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API route ${req.method} ${req.originalUrl} không tồn tại`,
  });
});
app.use('/api', api);

// Serve the built frontend (npm run build) with SPA fallback for client-side routes.
const dist = join(root, 'dist');
if (existsSync(join(dist, 'index.html'))) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(join(dist, 'index.html')));
}

app.use((req, res) => {
  res
    .status(404)
    .json({ success: false, message: `Route ${req.method} ${req.originalUrl} không tồn tại` });
});

// Global Error Handler
app.use((err, req, res, next) => {
  const status = err.status || 500;
  const message =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Lỗi hệ thống'
      : err.message || 'Lỗi hệ thống';

  // Server faults: full stack on the request log line (pino-http reads res.err) and Sentry.
  // Client errors (validation, 404) are already logged at warn level without a stack.
  if (status >= 500) {
    res.err = err;
    captureError(err, req);
  }

  res.status(status).json({
    success: false,
    message,
    ...(err.details ? { details: err.details } : {}),
  });
});

export default app;
