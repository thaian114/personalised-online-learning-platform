// Server Entry Point
// Node.js handles backend APIs and business logic

import { initSentry, captureError, flushSentry } from './observability/sentry.js';
import { logger } from './observability/logger.js';
import app from './app.js';
import prisma from './db/prisma.js';

initSentry();

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  logger.info(
    { port: Number(PORT), health: '/api/health', ready: '/api/ready', metrics: '/api/metrics' },
    'Luma Backend API Server started',
  );
  // Friendly hint for local runs; on Render the public URL comes from the dashboard.
  if (process.env.NODE_ENV !== 'production') {
    console.log(`\n  ➜  Luma English: http://localhost:${PORT}\n`);
  }
});

async function shutdown(signal, exitCode = 0) {
  logger.info({ signal }, 'shutting down');
  server.close();
  await Promise.allSettled([prisma.$disconnect(), flushSentry()]);
  process.exit(exitCode);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'unhandled promise rejection');
  captureError(reason instanceof Error ? reason : new Error(String(reason)));
});

process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'uncaught exception');
  captureError(err);
  shutdown('uncaughtException', 1);
});
