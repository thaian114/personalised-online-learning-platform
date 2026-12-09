// In-process operational metrics: request counts, error rates and latency percentiles.
// Values reset when the process restarts; this is enough for a single-instance trial deployment.

const WINDOW_SIZE = 1000; // latency samples kept for percentile calculation

const startedAt = Date.now();
let total = 0;
const byStatusClass = { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 };
const routes = new Map();
const samples = [];
let sampleIndex = 0;

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

const round = (ms) => Math.round(ms * 100) / 100;

export function recordRequest(routeKey, statusCode, durationMs) {
  total += 1;
  const statusClass = `${Math.floor(statusCode / 100)}xx`;
  if (statusClass in byStatusClass) byStatusClass[statusClass] += 1;

  const route = routes.get(routeKey) || { count: 0, errors: 0, totalMs: 0, maxMs: 0 };
  route.count += 1;
  if (statusCode >= 500) route.errors += 1;
  route.totalMs += durationMs;
  route.maxMs = Math.max(route.maxMs, durationMs);
  routes.set(routeKey, route);

  if (samples.length < WINDOW_SIZE) samples.push(durationMs);
  else samples[sampleIndex] = durationMs;
  sampleIndex = (sampleIndex + 1) % WINDOW_SIZE;
}

// Express middleware. Uses the matched route pattern (/courses/:id), not the raw URL,
// so ids in paths cannot create unbounded metric keys.
export function metricsMiddleware(req, res, next) {
  // Only the API is measured; static files and the SPA fallback are not operational signals.
  if (!req.originalUrl.startsWith('/api/')) return next();
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    // Express resets req.baseUrl once a router finishes, so restore the /api mount prefix
    // from the original URL (routers are mounted under both /api and /).
    // A route may be declared with several paths (router.get(['/a', '/b'])).
    let path = req.route?.path;
    if (Array.isArray(path)) path = path.join('|');
    path = path == null ? '' : String(path);
    if (path && req.originalUrl.startsWith('/api/') && !path.startsWith('/api'))
      path = '/api' + path;
    const routeKey = path ? `${req.method} ${path}` : `${req.method} (unmatched)`;
    recordRequest(routeKey, res.statusCode, durationMs);
  });
  next();
}

export function snapshot() {
  const sorted = [...samples].sort((a, b) => a - b);
  const memory = process.memoryUsage();
  return {
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    requests: {
      total,
      byStatusClass: { ...byStatusClass },
      errorRate: total === 0 ? 0 : round(byStatusClass['5xx'] / total),
    },
    latencyMs: {
      sampleSize: sorted.length,
      p50: round(percentile(sorted, 50)),
      p95: round(percentile(sorted, 95)),
      p99: round(percentile(sorted, 99)),
    },
    routes: Object.fromEntries(
      [...routes.entries()]
        .sort((a, b) => b[1].count - a[1].count)
        .map(([key, r]) => [
          key,
          {
            count: r.count,
            errors: r.errors,
            avgMs: round(r.totalMs / r.count),
            maxMs: round(r.maxMs),
          },
        ]),
    ),
    process: {
      rssMb: Math.round(memory.rss / 1048576),
      heapUsedMb: Math.round(memory.heapUsed / 1048576),
      nodeVersion: process.version,
    },
  };
}

export function resetMetrics() {
  total = 0;
  for (const key of Object.keys(byStatusClass)) byStatusClass[key] = 0;
  routes.clear();
  samples.length = 0;
  sampleIndex = 0;
}
