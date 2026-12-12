// Authentication & Role Authorization Middleware
// Bearer tokens are verified (signature + expiry) and the user is re-read from the database,
// so locked accounts and role changes take effect immediately.
import prisma from '../db/prisma.js';
import { verifyToken } from '../lib/token.js';

// x-user-id / x-user-role headers are ONLY accepted by automated tests.
// They are ignored in development and production because any client could forge them.
const ALLOW_TEST_HEADERS =
  process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_IDENTITY_HEADERS === 'true';

export async function authenticate(req, res, next) {
  req.user = null;
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const payload = verifyToken(authHeader.slice(7).trim());
      if (payload) {
        const user = await prisma.user.findUnique({
          where: { id: payload.id },
          select: { id: true, role: true, name: true, email: true, active: true, passwordChangedAt: true },
        });
        // Sessions opened before a password reset end there.
        const changedAt = user?.passwordChangedAt
          ? Math.floor(user.passwordChangedAt.getTime() / 1000)
          : 0;
        if (user && user.active && payload.iat >= changedAt) {
          req.user = { id: user.id, role: user.role, name: user.name, email: user.email };
        }
      }
      return next();
    }

    if (ALLOW_TEST_HEADERS && req.headers['x-user-id']) {
      req.user = {
        id: String(req.headers['x-user-id']),
        role: String(req.headers['x-user-role'] || 'student'),
        name: String(req.headers['x-user-name'] || ''),
        email: '',
      };
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAuth(req, res, next) {
  if (!req.user || !req.user.id) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: Authentication required',
    });
  }
  next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Authentication required',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Requires one of [${allowedRoles.join(', ')}] role`,
      });
    }

    next();
  };
}
