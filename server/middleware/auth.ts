import { Request, Response, NextFunction, RequestHandler, CookieOptions } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { Ratelimit, type Duration } from '@upstash/ratelimit';
import mongoose from 'mongoose';
import { getRedisClient } from '../../lib/redis.js';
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

interface RateLimiterConfig {
  prefix: string;
  max: number;
  windowMs: number;
  windowDuration: Duration;
  errorMessage: string;
  skipSuccessfulRequests?: boolean;
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function createRateLimiter({
  prefix,
  max,
  windowMs,
  windowDuration,
  errorMessage,
  skipSuccessfulRequests = false,
}: RateLimiterConfig): RequestHandler {
  const memoryFallback = rateLimit({
    windowMs,
    max,
    skipSuccessfulRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: errorMessage },
  });

  const ephemeralCache = new Map<string, number>();
  let upstashLimiter: Ratelimit | null = null;

  const getUpstashLimiter = (): Ratelimit | null => {
    const redis = getRedisClient();
    if (!redis) return null;
    if (!upstashLimiter) {
      upstashLimiter = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(max, windowDuration),
        prefix,
        ephemeralCache,
        timeout: 2000,
        analytics: false,
      });
    }
    return upstashLimiter;
  };

  return (req, res, next) => {
    const limiter = getUpstashLimiter();
    if (!limiter) {
      memoryFallback(req, res, next);
      return;
    }

    const identifier = getClientIp(req);
    void limiter
      .limit(identifier)
      .then((result) => {
        void result.pending.catch(() => {});

        const resetSeconds = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
        res.setHeader('RateLimit-Limit', String(result.limit));
        res.setHeader('RateLimit-Remaining', String(Math.max(0, result.remaining)));
        res.setHeader('RateLimit-Reset', String(resetSeconds));

        if (!result.success) {
          res.setHeader('Retry-After', String(resetSeconds));
          res.status(429).json({ error: errorMessage });
          return;
        }

        if (skipSuccessfulRequests) {
          res.on('finish', () => {
            if (res.statusCode < 400) {
              void limiter.resetUsedTokens(identifier).catch(() => {});
            }
          });
        }

        next();
      })
      .catch(() => {
        memoryFallback(req, res, next);
      });
  };
}

export const loginRateLimiter = createRateLimiter({
  prefix: 'grace:rl:login',
  max: 12,
  windowMs: 15 * 60 * 1000,
  windowDuration: '15 m',
  skipSuccessfulRequests: true,
  errorMessage: 'Too many unsuccessful login attempts. Please wait 15 minutes before trying again.',
});

export const publicFormRateLimiter = createRateLimiter({
  prefix: 'grace:rl:form',
  max: 25,
  windowMs: 15 * 60 * 1000,
  windowDuration: '15 m',
  errorMessage: 'Too many enquiries submitted from this connection. Please wait a few minutes before retrying.',
});

export const publicProxyRateLimiter = createRateLimiter({
  prefix: 'grace:rl:proxy',
  max: 60,
  windowMs: 15 * 60 * 1000,
  windowDuration: '15 m',
  errorMessage: 'Too many document requests from this connection. Please wait a few minutes before retrying.',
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
      decoded = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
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
