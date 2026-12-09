// Read-only smoke check for a deployed Luma instance (default: the Render deployment).
//
//   npm run smoke:prod                                   # checks https://luma-english.onrender.com
//   $env:SMOKE_BASE_URL='http://localhost:5000'; npm run smoke:prod
//   $env:METRICS_TOKEN='...'; npm run smoke:prod         # also reads /api/metrics
//
// It only sends GET requests plus POST /api/auth/demo (demo login by role, no password),
// so it never changes the demo data used in the graded presentation.
import { pathToFileURL } from 'node:url';

export const DEFAULT_BASE_URL = 'https://luma-english.onrender.com';

const ROLES = ['student', 'instructor', 'admin'];

export async function runSmoke(baseUrl, options = {}) {
  const {
    fetchImpl = fetch,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now = Date.now,
    metricsToken,
    wakeTimeoutMs = 90_000,
    pollMs = 5_000,
    requestTimeoutMs = 15_000,
  } = options;
  const results = [];

  // One HTTP call. Never throws: network errors and non-JSON bodies become data.
  async function call(path, { method = 'GET', token, headers = {}, body, expectJson = true } = {}) {
    const started = now();
    const init = { method, headers: { ...headers }, signal: AbortSignal.timeout(requestTimeoutMs) };
    if (token) init.headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) {
      init.headers['content-type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    try {
      const res = await fetchImpl(new URL(path, baseUrl).href, init);
      const text = await res.text();
      let data;
      let parseError;
      if (expectJson) {
        try {
          data = JSON.parse(text);
        } catch {
          parseError = 'non-JSON response';
        }
      }
      return { status: res.status, data, text, parseError, ms: now() - started };
    } catch (err) {
      return { error: err.message || String(err), ms: now() - started };
    }
  }

  function record(name, reply, ok, detail, failDetail = 'unexpected response') {
    results.push({
      name,
      ok,
      status: reply.status,
      ms: Math.round(reply.ms),
      // A failed check never shows the message meant for success.
      detail: reply.error || (ok ? detail : reply.parseError || failDetail),
    });
    return ok;
  }

  // 1. Health, waiting for a sleeping free-plan service. Only a JSON reply means the app
  // itself answered; HTML (Render's proxy page) or a network error means it is still waking.
  const deadline = now() + wakeTimeoutMs;
  let attempts = 0;
  let health;
  for (;;) {
    attempts += 1;
    health = await call('/api/health');
    if (health.data || now() >= deadline) break;
    await sleep(pollMs);
  }
  const healthy = health.data?.status === 'ok' && health.data?.database === 'ok';
  const healthDetail = healthy
    ? attempts > 1
      ? `woke after ${attempts} attempts`
      : 'database ok'
    : health.data
      ? `status ${health.data.status}, database ${health.data.database}`
      : `no healthy reply within ${Math.round(wakeTimeoutMs / 1000)} s`;
  if (!record('health', health, healthy, healthDetail, healthDetail)) return { ok: false, results };

  // 2. Frontend and public catalogue.
  const home = await call('/', { expectJson: false });
  record(
    'frontend',
    home,
    home.status === 200 && /id=["']root["']/.test(home.text || ''),
    'React app served',
  );

  const courses = await call('/api/courses?limit=5');
  const courseCount = Array.isArray(courses.data?.data) ? courses.data.data.length : 0;
  record('courses', courses, courses.status === 200 && courseCount > 0, `${courseCount} courses`);

  // 3. Demo login for every role.
  const tokens = {};
  for (const role of ROLES) {
    const reply = await call('/api/auth/demo', { method: 'POST', body: { role } });
    tokens[role] = reply.data?.token || reply.data?.data?.token;
    record(`login:${role}`, reply, reply.status === 200 && Boolean(tokens[role]), 'token issued');
  }

  // 4. One main read per role. log is never set on recommendations: that would count an
  // impression in the online CTR shown on /evaluation.
  const read = async (name, path, token, check = () => true, detail) => {
    const reply = await call(path, { token });
    return record(
      name,
      reply,
      reply.status === 200 && Boolean(reply.data) && check(reply.data),
      detail,
    );
  };
  await read('student:enrollments', '/api/me/enrollments', tokens.student);
  await read(
    'student:recommendations',
    '/api/recommendations?limit=3',
    tokens.student,
    (d) => Array.isArray(d.data?.recommendations) && d.data.recommendations.length > 0,
    'personalised list returned',
  );
  await read('instructor:analytics', '/api/instructor/analytics', tokens.instructor);
  await read('admin:stats', '/api/admin/stats', tokens.admin);

  // 5. Access control: a learner must not reach admin data.
  const denied = await call('/api/admin/stats', { token: tokens.student });
  record('access-control', denied, denied.status === 403, 'student blocked from admin API');

  // 6. Metrics: readable with the token, otherwise it must be protected.
  if (metricsToken) {
    const m = await call('/api/metrics', { headers: { 'x-metrics-token': metricsToken } });
    const total = m.data?.requests?.total;
    record(
      'metrics',
      m,
      m.status === 200 && typeof total === 'number',
      `${total} requests, p95 ${m.data?.latencyMs?.p95} ms`,
    );
  } else {
    const m = await call('/api/metrics');
    record('metrics', m, m.status === 401, 'protected (set METRICS_TOKEN to read)');
  }

  return { ok: results.every((r) => r.ok), results };
}

export function formatResults(results) {
  return results
    .map((r) => {
      const status = r.status === undefined ? 'no reply' : `HTTP ${r.status}`;
      return `${r.ok ? '✓' : '✗'} ${r.name.padEnd(24)} ${status.padEnd(9)} ${String(r.ms).padStart(6)} ms  ${r.detail || ''}`.trimEnd();
    })
    .join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const baseUrl = process.env.SMOKE_BASE_URL || DEFAULT_BASE_URL;
  console.log(`Smoke check: ${baseUrl}`);
  const { ok, results } = await runSmoke(baseUrl, {
    metricsToken: process.env.METRICS_TOKEN || undefined,
  });
  console.log(formatResults(results));
  const failed = results.filter((r) => !r.ok).length;
  console.log(
    ok
      ? `\nAll ${results.length} checks passed.`
      : `\n${failed} of ${results.length} checks failed.`,
  );
  process.exitCode = ok ? 0 : 1;
}
