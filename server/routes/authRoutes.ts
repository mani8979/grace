import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AdminUser } from '../models/AdminUser.js';
import { RevokedToken } from '../models/RevokedToken.js';
import {
  ADMIN_COOKIE_NAME,
  AuthenticatedRequest,
  asyncHandler,
  getAuthCookieOptions,
  loginRateLimiter,
  requireAuth,
} from '../middleware/auth.js';
import { recordActivity } from '../utils/activityLogger.js';

const router = Router();

const MIN_PERSISTENT_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

function parseDurationMs(expr: string): number {
  const match = /^(\d+)([smhd])$/.exec(expr.trim());
  if (!match) return MIN_PERSISTENT_SESSION_MS;
  const num = Number(match[1]);
  const unit = match[2];
  if (unit === 's') return num * 1000;
  if (unit === 'm') return num * 60 * 1000;
  if (unit === 'h') return num * 60 * 60 * 1000;
  return num * 24 * 60 * 60 * 1000;
}

function issueAuthCookie(req: Request, res: Response, adminId: string) {
  if (!env.jwtSecret) {
    throw new Error('Server authentication secret is not configured.');
  }
  const ttlMs = Math.max(parseDurationMs(env.jwtExpiresIn), MIN_PERSISTENT_SESSION_MS);
  const jti = crypto.randomUUID();
  const token = jwt.sign({ jti }, env.jwtSecret, {
    subject: adminId,
    expiresIn: Math.floor(ttlMs / 1000),
  });

  res.cookie(ADMIN_COOKIE_NAME, token, {
    ...getAuthCookieOptions(req),
    maxAge: ttlMs,
    expires: new Date(Date.now() + ttlMs),
  });
}

// POST /api/admin/auth/login
router.post(
  '/login',
  loginRateLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email address and password are required.' });
      return;
    }

    const admin = await AdminUser.findOne({ email }).select('+passwordHash');
    if (!admin) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!admin.isActive) {
      res.status(403).json({ error: 'This administrator account is currently deactivated.' });
      return;
    }

    const matches = await bcrypt.compare(password, admin.passwordHash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    issueAuthCookie(req, res, String(admin._id));

    await recordActivity({
      admin: { id: admin._id, email: admin.email, name: admin.name, role: admin.role },
      action: 'LOGIN',
      collectionName: 'AdminUsers',
      recordId: admin._id,
      recordLabel: admin.email,
      summary: `${admin.name} logged into the Admin Dashboard`,
    });

    res.json({
      user: {
        id: String(admin._id),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastLoginAt: admin.lastLoginAt,
      },
    });
  })
);

// POST /api/admin/auth/logout — clears cookie AND revokes session token in MongoDB
router.post(
  '/logout',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const token = req.cookies?.[ADMIN_COOKIE_NAME];
    if (token && typeof token === 'string' && env.jwtSecret) {
      try {
        const decoded = jwt.verify(token, env.jwtSecret, {
          algorithms: ['HS256'],
        }) as jwt.JwtPayload;
        if (decoded?.jti && decoded?.exp) {
          await RevokedToken.updateOne(
            { jti: String(decoded.jti) },
            { $set: { jti: String(decoded.jti), expiresAt: new Date(decoded.exp * 1000) } },
            { upsert: true }
          );
        }
        if (decoded?.sub) {
          const admin = await AdminUser.findById(decoded.sub);
          if (admin) {
            await recordActivity({
              admin: { id: admin._id, email: admin.email, name: admin.name, role: admin.role },
              action: 'LOGOUT',
              collectionName: 'AdminUsers',
              recordId: admin._id,
              recordLabel: admin.email,
              summary: `${admin.name} signed out`,
            });
          }
        }
      } catch {
        // Ignore expired or invalid token during logout
      }
    }

    res.clearCookie(ADMIN_COOKIE_NAME, getAuthCookieOptions(req));
    res.json({ ok: true });
  })
);

// GET /api/admin/auth/me
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const admin = await AdminUser.findById(req.admin!.id);
    if (!admin) {
      res.status(401).json({ error: 'Admin profile not found.' });
      return;
    }

    // Renew persistent 30-day rolling cookie automatically when token is below 20 days left
    try {
      const existingToken = req.cookies?.[ADMIN_COOKIE_NAME];
      const decoded =
        typeof existingToken === 'string' && env.jwtSecret
          ? (jwt.verify(existingToken, env.jwtSecret, {
              algorithms: ['HS256'],
            }) as jwt.JwtPayload)
          : null;
      const remainingSec = decoded?.exp ? decoded.exp - Math.floor(Date.now() / 1000) : 0;
      if (remainingSec < 20 * 24 * 60 * 60) {
        issueAuthCookie(req, res, String(admin._id));
      }
    } catch {
      // Token already validated by requireAuth
    }

    res.json({
      user: {
        id: String(admin._id),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastLoginAt: admin.lastLoginAt,
      },
    });
  })
);

// POST /api/admin/auth/change-password
router.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: 'Current password and new password are required.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const admin = await AdminUser.findById(req.admin!.id).select('+passwordHash');
    if (!admin) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const ok = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!ok) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    admin.passwordHash = await bcrypt.hash(newPassword, 12);
    admin.passwordChangedAt = new Date();
    await admin.save();

    issueAuthCookie(req, res, String(admin._id));

    await recordActivity({
      admin: req.admin,
      action: 'PASSWORD_CHANGE',
      collectionName: 'AdminUsers',
      recordId: admin._id,
      recordLabel: admin.email,
      summary: `${admin.name} updated their account password`,
    });

    res.json({ ok: true, message: 'Password updated cleanly.' });
  })
);

export default router;
