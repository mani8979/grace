import { Request, Response, NextFunction, RequestHandler, CookieOptions } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit, type Store, type ClientRateLimitInfo, type Options } from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AdminUser, AdminRole } from '../models/AdminUser.js';
import { RevokedToken } from '../models/RevokedToken.js';

export const ADMIN_COOKIE_NAME = 'grace_admin_token';

export interface AuthAdminPayload {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
}

export interface AuthenticatedRequest extends Request {
  admin?: AuthAdminPayload;
}

export function getAuthCookieOptions(req?: Request): CookieOptions {
  const forwardedProto = req?.headers['x-forwarded-proto'];
  const isHttpsReq =
    Boolean(req?.secure) ||
    (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim() === 'https');
  const secure = env.isVercel || env.cookieSecure || isHttpsReq;
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
  };
}

export function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req as AuthenticatedRequest, res, next)).catch(next);
  };
}

function createOptionalUpstashStore(prefix: string): Store | undefined {
  const restUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const restToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!restUrl || !restToken) return undefined;

  let windowMs = 15 * 60 * 1000;
  const fallbackHits = new Map<string, { totalHits: number; expiresAt: number }>();

  const pipeline = async (commands: Array<Array<string | number>>) => {
    const res = await fetch(`${restUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${restToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands),
    });
    if (!res.ok) {
      throw new Error(`Upstash REST status ${res.status}`);
    }
    return (await res.json()) as Array<{ result?: unknown; error?: string }>;
  };

  return {
    localKeys: false,
    prefix,
    init(options: Options) {
      windowMs = options.windowMs;
    },
    async increment(key: string): Promise<ClientRateLimitInfo> {
      const fullKey = `${prefix}:${key}`;
      try {
        const out = await pipeline([
          ['INCR', fullKey],
          ['PTTL', fullKey],
        ]);
        const hits = Number(out?.[0]?.result || 1);
        let pttl = Number(out?.[1]?.result ?? -1);
        if (hits === 1 || pttl < 0) {
          await pipeline([['PEXPIRE', fullKey, windowMs]]);
          pttl = windowMs;
        }
        return {
          totalHits: hits,
          resetTime: new Date(Date.now() + Math.max(1000, pttl)),
        };
      } catch {
        const now = Date.now();
        const prev = fallbackHits.get(fullKey);
        if (!prev || prev.expiresAt <= now) {
          const entry = { totalHits: 1, expiresAt: now + windowMs };
          fallbackHits.set(fullKey, entry);
          return { totalHits: 1, resetTime: new Date(entry.expiresAt) };
        }
        prev.totalHits += 1;
        return { totalHits: prev.totalHits, resetTime: new Date(prev.expiresAt) };
      }
    },
    async decrement(key: string): Promise<void> {
      const fullKey = `${prefix}:${key}`;
      try {
        await pipeline([['DECR', fullKey]]);
      } catch {
        const prev = fallbackHits.get(fullKey);
        if (prev && prev.totalHits > 0) prev.totalHits -= 1;
      }
    },
    async resetKey(key: string): Promise<void> {
      const fullKey = `${prefix}:${key}`;
      try {
        await pipeline([['DEL', fullKey]]);
      } catch {
        fallbackHits.delete(fullKey);
      }
    },
  };
}

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  store: createOptionalUpstashStore('grace-rl-login'),
  message: {
    error: 'Too many unsuccessful login attempts. Please wait 15 minutes before trying again.',
  },
});

export const publicFormRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  store: createOptionalUpstashStore('grace-rl-form'),
  message: {
    error: 'Too many enquiries submitted from this connection. Please wait a few minutes before retrying.',
  },
});

export function validateObjectId(paramName = 'id'): RequestHandler {
  return (req, res, next) => {
    const val = req.params[paramName];
    if (!val || !mongoose.Types.ObjectId.isValid(String(val))) {
      res.status(400).json({ error: `Invalid ${paramName} identifier.` });
      return;
    }
    next();
  };
}

export const requireAuth = asyncHandler(
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!env.jwtSecret) {
      res.status(500).json({ error: 'Server authentication secret is not configured.' });
      return;
    }

    const token = req.cookies?.[ADMIN_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      res.status(401).json({ error: 'Authentication required. Please log in.' });
      return;
    }

    let decoded: jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload;
    } catch {
      res.clearCookie(ADMIN_COOKIE_NAME, getAuthCookieOptions(req));
      res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
      return;
    }

    if (!decoded?.sub || !mongoose.Types.ObjectId.isValid(String(decoded.sub))) {
      res.status(401).json({ error: 'Invalid authentication session.' });
      return;
    }

    // Parallelize logout revocation check + active admin lookup (cuts Atlas auth RTT in half)
    const [revoked, admin] = await Promise.all([
      decoded.jti ? RevokedToken.exists({ jti: String(decoded.jti) }).lean() : Promise.resolve(null),
      AdminUser.findById(decoded.sub)
        .select('_id email name role isActive passwordChangedAt')
        .lean(),
    ]);

    if (revoked) {
      res.clearCookie(ADMIN_COOKIE_NAME, getAuthCookieOptions(req));
      res.status(401).json({ error: 'Session was signed out. Please log in again.' });
      return;
    }

    if (!admin || !admin.isActive) {
      res.clearCookie(ADMIN_COOKIE_NAME, getAuthCookieOptions(req));
      res.status(401).json({ error: 'Account unavailable or deactivated.' });
      return;
    }

    // Invalidate JWT tokens issued prior to a password change
    if (decoded.iat && admin.passwordChangedAt) {
      const changedAtSec = Math.floor(admin.passwordChangedAt.getTime() / 1000);
      if (decoded.iat < changedAtSec - 2) {
        res.clearCookie(ADMIN_COOKIE_NAME, getAuthCookieOptions(req));
        res.status(401).json({ error: 'Password was updated. Please sign in again.' });
        return;
      }
    }

    req.admin = {
      id: String(admin._id),
      email: admin.email,
      name: admin.name,
      role: admin.role,
    };

    next();
  }
);

export function requireRole(...roles: AdminRole[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as AuthenticatedRequest;
    if (!authReq.admin) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(authReq.admin.role)) {
      res.status(403).json({
        error: `Insufficient permissions. Required role: ${roles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}
