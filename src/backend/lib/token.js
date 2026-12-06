// Signed, expiring HS256 tokens built on node:crypto (no extra dependency).
// Every request token is verified here; the payload is never trusted without a valid signature.
import crypto from 'node:crypto';

const DEV_SECRET = 'luma-dev-only-secret-change-me';
const TOKEN_TTL_SECONDS = Number(process.env.JWT_TTL_SECONDS || 60 * 60 * 24 * 7);

export function getTokenSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set when NODE_ENV=production');
  }
  return secret || DEV_SECRET;
}

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function sign(data) {
  return crypto.createHmac('sha256', getTokenSecret()).update(data).digest('base64url');
}

export function signToken(user, ttlSeconds = TOKEN_TTL_SECONDS) {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({
    id: user.id,
    role: user.role || 'student',
    name: user.name,
    email: user.email,
    iat: now,
    exp: now + ttlSeconds,
  });
  return `${header}.${payload}.${sign(`${header}.${payload}`)}`;
}

/** Returns the payload when the signature and expiry are valid, otherwise null. */
export function verifyToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expected = Buffer.from(sign(`${header}.${payload}`));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
  try {
    const head = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
    if (head.alg !== 'HS256') return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.id || !data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}
