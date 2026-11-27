// Observability: request ids, readiness, metrics and Sentry no-op behaviour.
import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/backend/app.js';
import prisma from '../src/backend/db/prisma.js';
import { recordRequest, resetMetrics, snapshot } from '../src/backend/observability/metrics.js';
import { initSentry, isSentryEnabled } from '../src/backend/observability/sentry.js';

let server;
let baseUrl;

test.before(
  () =>
    new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    }),
);

test.after(async () => {
  server?.close();
  await prisma.$disconnect();
});

test.beforeEach(() => {
  resetMetrics();
  delete process.env.METRICS_TOKEN;
});

test('percentiles and error rate are computed from recorded requests', () => {
  for (let ms = 1; ms <= 100; ms += 1) recordRequest('GET /api/x', 200, ms);
  recordRequest('GET /api/x', 500, 1);
  const m = snapshot();
  assert.equal(m.requests.total, 101);
  assert.equal(m.requests.byStatusClass['5xx'], 1);
  assert.equal(m.requests.errorRate, 0.01);
  assert.equal(m.latencyMs.p50, 50);
  assert.equal(m.latencyMs.p95, 95);
  assert.equal(m.latencyMs.p99, 99);
  assert.equal(m.routes['GET /api/x'].errors, 1);
});

test('every response carries a request id, and a caller-supplied id is reused', async () => {
  const generated = await fetch(`${baseUrl}/api/health`);
  assert.match(generated.headers.get('x-request-id'), /^[0-9a-f-]{36}$/);

  const traced = await fetch(`${baseUrl}/api/health`, { headers: { 'x-request-id': 'trace-123' } });
  assert.equal(traced.headers.get('x-request-id'), 'trace-123');
});

test('non-API requests are not counted in metrics', async () => {
  await fetch(`${baseUrl}/some-spa-route`);
  await fetch(`${baseUrl}/api/courses`);
  const m = await (await fetch(`${baseUrl}/api/metrics`)).json();
  // /api/courses, plus the metrics request itself once it finishes (not yet counted here).
  assert.equal(m.requests.total, 1);
});

test('metrics group requests by route pattern instead of raw URL', async () => {
  await fetch(`${baseUrl}/api/courses`);
  await fetch(`${baseUrl}/api/courses/does-not-exist-1`);
  await fetch(`${baseUrl}/api/courses/does-not-exist-2`);
  await fetch(`${baseUrl}/api/no-such-route`);

  const res = await fetch(`${baseUrl}/api/metrics`);
  const m = await res.json();
  assert.equal(res.status, 200);
  assert.ok(m.routes['GET /api/courses'].count >= 1);
  assert.equal(m.routes['GET /api/courses/:id'].count, 2);
  assert.equal(m.routes['GET (unmatched)'].count, 1);
  assert.ok(!Object.keys(m.routes).some((key) => key.includes('does-not-exist')));
  assert.equal(m.requests.byStatusClass['4xx'] >= 3, true);
  assert.equal(m.errorTracking, 'disabled');
  assert.ok(m.uptimeSeconds >= 0);
  assert.ok(m.process.rssMb > 0);
});

test('metrics can be protected with METRICS_TOKEN', async () => {
  process.env.METRICS_TOKEN = 'secret-token';
  const denied = await fetch(`${baseUrl}/api/metrics`);
  assert.equal(denied.status, 401);
  const allowed = await fetch(`${baseUrl}/api/metrics`, {
    headers: { 'x-metrics-token': 'secret-token' },
  });
  assert.equal(allowed.status, 200);
});

test('Sentry stays disabled without SENTRY_DSN', () => {
  delete process.env.SENTRY_DSN;
  assert.equal(initSentry(), false);
  assert.equal(isSentryEnabled(), false);
});
