// Structured JSON logging (Pino). Tests stay quiet unless LOG_LEVEL is set.
import { randomUUID } from 'node:crypto';
import pino from 'pino';
import pinoHttp from 'pino-http';

const defaultLevel = process.env.NODE_ENV === 'test' ? 'silent' : 'info';

export const logger = pino({
  level: process.env.LOG_LEVEL || defaultLevel,
  base: { service: 'luma-api' },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-metrics-token"]'],
    censor: '[redacted]',
  },
});

export const requestLogger = pinoHttp({
  logger,
  // Reuse a caller-supplied id (e.g. from Nginx) so one request can be traced across services.
  genReqId(req, res) {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && incoming.length <= 128 ? incoming : randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  customLogLevel(req, res, err) {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  // Log API calls only: static assets of the built frontend would drown the stream, and
  // health probes run every 30 s in Compose/Render.
  autoLogging: {
    ignore: (req) => !req.url.startsWith('/api/') || req.url.startsWith('/api/health'),
  },
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
});
