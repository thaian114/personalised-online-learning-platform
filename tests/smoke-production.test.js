// Unit tests for the read-only production smoke check. A fake fetch stands in for the
// deployment, so these tests never touch the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runSmoke, formatResults } from '../scripts/smoke-production.mjs';

const BASE = 'https://luma.example.test';
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const html = (body, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'text/html' } });

const TOKENS = { student: 'tok-student', instructor: 'tok-instructor', admin: 'tok-admin' };

// A healthy deployment. `overrides` replaces a route ("METHOD /path") with a handler.
function fakeDeployment(overrides = {}) {
  const calls = [];
  const routes = {
    'GET /api/health': () => json({ status: 'ok', database: 'ok' }),
    'GET /': () => html('<!doctype html><div id="root"></div>'),
    'GET /api/courses': () => json({ success: true, data: [{ id: 'foundations' }] }),
    'POST /api/auth/demo': (init) => {
      const { role } = JSON.parse(init.body);
      return json({ success: true, token: TOKENS[role] });
    },
    'GET /api/me/enrollments': () => json({ success: true, data: [] }),
    // Real shape (checked against the deployment): data.recommendations.
    'GET /api/recommendations': () =>
      json({ success: true, data: { recommendations: [{ id: 'foundations' }], meta: {} } }),
    'GET /api/instructor/analytics': () => json({ success: true, data: [] }),
    'GET /api/admin/stats': (init) =>
      init.headers?.Authorization === `Bearer ${TOKENS.admin}`
        ? json({ success: true, data: {} })
        : json({ success: false }, 403),
    'GET /api/metrics': (init) =>
      init.headers?.['x-metrics-token']
        ? json({ requests: { total: 42 }, latencyMs: { p95: 12.5 } })
        : json({ success: false }, 401),
    ...overrides,
  };
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(url);
    const method = init.method || 'GET';
    calls.push({ method, url: u.href });
    const handler = routes[`${method} ${u.pathname}`];
    if (!handler) return json({ success: false }, 404);
    return handler(init, u);
  };
  return { fetchImpl, calls };
}

const fast = { sleep: async () => {}, wakeTimeoutMs: 50, pollMs: 5 };
const NAMES = [
  'health',
  'frontend',
  'courses',
  'login:student',
  'login:instructor',
  'login:admin',
  'student:enrollments',
  'student:recommendations',
  'instructor:analytics',
  'admin:stats',
  'access-control',
  'metrics',
];

test('all checks pass against a healthy deployment', async () => {
  const { fetchImpl } = fakeDeployment();
  const { ok, results } = await runSmoke(BASE, { fetchImpl, ...fast });
  assert.deepEqual(
    results.map((r) => r.name),
    NAMES,
  );
  assert.ok(
    results.every((r) => r.ok),
    formatResults(results),
  );
  assert.equal(ok, true);
});

test('database down fails health and skips the rest', async () => {
  const { fetchImpl } = fakeDeployment({
    'GET /api/health': () => json({ status: 'degraded', database: 'unavailable' }, 503),
  });
  const { ok, results } = await runSmoke(BASE, { fetchImpl, ...fast });
  assert.equal(ok, false);
  assert.equal(results.length, 1);
  assert.equal(results[0].name, 'health');
  assert.equal(results[0].ok, false);
  assert.match(results[0].detail, /database unavailable/);
});

test('cold start: retries 503 html until healthy', async () => {
  let n = 0;
  const { fetchImpl } = fakeDeployment({
    'GET /api/health': () =>
      ++n <= 2 ? html('<h1>Service waking up</h1>', 503) : json({ status: 'ok', database: 'ok' }),
  });
  const { ok, results } = await runSmoke(BASE, { fetchImpl, ...fast, wakeTimeoutMs: 10_000 });
  assert.equal(ok, true);
  assert.equal(n, 3);
  assert.match(results[0].detail, /woke after 3 attempts/);
});

test('gives up after wake timeout', async () => {
  const { fetchImpl } = fakeDeployment({
    'GET /api/health': () => html('<h1>Bad gateway</h1>', 502),
  });
  let now = 0;
  const { ok, results } = await runSmoke(BASE, {
    fetchImpl,
    wakeTimeoutMs: 10,
    pollMs: 5,
    sleep: async (ms) => {
      now += ms;
    },
    now: () => now,
  });
  assert.equal(ok, false);
  assert.equal(results.length, 1);
  assert.equal(results[0].status, 502);
});

test('missing 403 fails access-control', async () => {
  const { fetchImpl } = fakeDeployment({
    'GET /api/admin/stats': () => json({ success: true, data: {} }),
  });
  const { ok, results } = await runSmoke(BASE, { fetchImpl, ...fast });
  assert.equal(ok, false);
  const failed = results.filter((r) => !r.ok).map((r) => r.name);
  assert.deepEqual(failed, ['access-control']);
});

test('metrics without token expects 401', async () => {
  const { fetchImpl } = fakeDeployment();
  const { results } = await runSmoke(BASE, { fetchImpl, ...fast });
  const metrics = results.find((r) => r.name === 'metrics');
  assert.equal(metrics.ok, true);
  assert.equal(metrics.status, 401);
  assert.match(metrics.detail, /protected/);
});

test('metrics with token reads totals', async () => {
  const { fetchImpl } = fakeDeployment();
  const { results } = await runSmoke(BASE, { fetchImpl, ...fast, metricsToken: 'abc' });
  const metrics = results.find((r) => r.name === 'metrics');
  assert.equal(metrics.ok, true);
  assert.equal(metrics.status, 200);
  assert.match(metrics.detail, /42 requests/);
});

test('network error on one check does not abort the run', async () => {
  const { fetchImpl } = fakeDeployment({
    'GET /api/admin/stats': (init) => {
      if (init.headers?.Authorization === `Bearer ${TOKENS.admin}`)
        throw new Error('socket hang up');
      return json({ success: false }, 403);
    },
  });
  const { ok, results } = await runSmoke(BASE, { fetchImpl, ...fast });
  assert.equal(ok, false);
  const stats = results.find((r) => r.name === 'admin:stats');
  assert.equal(stats.ok, false);
  assert.match(stats.detail, /socket hang up/);
  assert.deepEqual(
    results.map((r) => r.name),
    NAMES,
  );
});

test('non-JSON reply fails the check instead of crashing', async () => {
  const { fetchImpl } = fakeDeployment({
    'GET /api/courses': () => html('<h1>oops</h1>'),
  });
  const { results } = await runSmoke(BASE, { fetchImpl, ...fast });
  const courses = results.find((r) => r.name === 'courses');
  assert.equal(courses.ok, false);
  assert.match(courses.detail, /non-JSON/);
});

test('trailing slash in base url', async () => {
  const a = fakeDeployment();
  const b = fakeDeployment();
  await runSmoke(BASE, { fetchImpl: a.fetchImpl, ...fast });
  await runSmoke(BASE + '/', { fetchImpl: b.fetchImpl, ...fast });
  assert.deepEqual(
    b.calls.map((c) => c.url),
    a.calls.map((c) => c.url),
  );
});

test('accepts token at data.token', async () => {
  const { fetchImpl } = fakeDeployment({
    'POST /api/auth/demo': (init) =>
      json({ success: true, data: { token: TOKENS[JSON.parse(init.body).role] } }),
  });
  const { ok, results } = await runSmoke(BASE, { fetchImpl, ...fast });
  assert.equal(ok, true, formatResults(results));
});

test('formatResults never contains the metrics token', async () => {
  const { fetchImpl } = fakeDeployment();
  const { results } = await runSmoke(BASE, { fetchImpl, ...fast, metricsToken: 's3cret-xyz' });
  const out = formatResults(results);
  assert.doesNotMatch(out, /s3cret-xyz/);
  assert.match(out, /✓ health/);
});

test('makes no write requests other than demo login', async () => {
  const { fetchImpl, calls } = fakeDeployment();
  await runSmoke(BASE, { fetchImpl, ...fast, metricsToken: 'abc' });
  for (const c of calls) {
    const path = new URL(c.url).pathname;
    assert.ok(c.method === 'GET' || (c.method === 'POST' && path === '/api/auth/demo'), c.url);
    assert.doesNotMatch(c.url, /log=1/);
  }
});

test('workflow is manual-only and passes inputs safely', async () => {
  const { readFileSync } = await import('node:fs');
  const yml = readFileSync(
    new URL('../.github/workflows/smoke-production.yml', import.meta.url),
    'utf8',
  );
  assert.match(yml, /workflow_dispatch:/);
  assert.match(yml, /base_url:/);
  assert.match(yml, /default: 'https:\/\/luma-english\.onrender\.com'/);
  assert.match(yml, /SMOKE_BASE_URL: \$\{\{ inputs\.base_url \}\}/);
  assert.match(yml, /METRICS_TOKEN: \$\{\{ secrets\.METRICS_TOKEN \}\}/);
  assert.match(yml, /permissions:\s*\n\s*contents: read/);
  assert.doesNotMatch(yml, /schedule:/);
  // Inputs reach the script through env only, never interpolated into a shell line.
  for (const line of yml.split('\n').filter((l) => /^\s*(-\s*)?run:/.test(l))) {
    assert.doesNotMatch(line, /\$\{\{/, line);
  }
});

test('a failed check does not print its success message', async () => {
  const { fetchImpl } = fakeDeployment({
    'GET /api/recommendations': () => json({ success: true, data: { recommendations: [] } }),
  });
  const { results } = await runSmoke(BASE, { fetchImpl, ...fast });
  const recs = results.find((r) => r.name === 'student:recommendations');
  assert.equal(recs.ok, false);
  assert.match(recs.detail, /unexpected response/);
});
