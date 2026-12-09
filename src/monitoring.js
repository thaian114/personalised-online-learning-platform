// Frontend error tracking. The Sentry SDK is only downloaded when VITE_SENTRY_DSN is set
// at build time, so default builds ship no third-party tracking code to learners.
let sentry = null;
const pending = [];

export function initMonitoring() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;
  import('@sentry/react')
    .then((Sentry) => {
      Sentry.init({
        dsn,
        environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
        release: import.meta.env.VITE_SENTRY_RELEASE,
        sendDefaultPii: false,
      });
      sentry = Sentry;
      // Errors caught before the SDK finished loading.
      for (const [error, context] of pending.splice(0)) Sentry.captureException(error, context);
    })
    .catch(() => {
      // Monitoring must never break the app (offline, blocked by an ad blocker, ...).
    });
}

export function reportError(error, componentStack) {
  const context = componentStack ? { contexts: { react: { componentStack } } } : undefined;
  if (sentry) sentry.captureException(error, context);
  else if (import.meta.env.VITE_SENTRY_DSN && pending.length < 20) pending.push([error, context]);
}
