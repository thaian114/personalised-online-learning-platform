// Error tracking. Sentry is optional: without SENTRY_DSN every call here is a no-op,
// so local runs, tests and CI never send data to a third party.
import * as Sentry from '@sentry/node';
import { logger } from './logger.js';

let enabled = false;

export function initSentry() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || enabled) return enabled;
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development',
    release: process.env.SENTRY_RELEASE,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE || 0),
    sendDefaultPii: false,
  });
  enabled = true;
  logger.info({ environment: process.env.SENTRY_ENVIRONMENT }, 'Sentry error tracking enabled');
  return enabled;
}

export function captureError(err, req) {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    if (req) {
      scope.setTag('request_id', String(req.id || ''));
      scope.setContext('request', {
        method: req.method,
        route: req.route?.path,
        url: req.originalUrl,
      });
      if (req.user?.role) scope.setTag('user_role', req.user.role);
    }
    Sentry.captureException(err);
  });
}

export async function flushSentry(timeoutMs = 2000) {
  if (enabled) await Sentry.flush(timeoutMs);
}

export const isSentryEnabled = () => enabled;
