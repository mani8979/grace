import { Request, Response, NextFunction, RequestHandler, CookieOptions } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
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

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many unsuccessful login attempts. Please wait 15 minutes before trying again.',
  },
});

export const publicFormRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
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

    // Check server-side logout revocation across serverless instances
    if (decoded.jti) {
      const revoked = await RevokedToken.exists({ jti: String(decoded.jti) });
      if (revoked) {
        res.clearCookie(ADMIN_COOKIE_NAME, getAuthCookieOptions(req));
        res.status(401).json({ error: 'Session was signed out. Please log in again.' });
        return;
      }
    }

    const admin = await AdminUser.findById(decoded.sub);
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
