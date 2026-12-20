import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import multer from 'multer';
import { expressCompression } from './middleware/compression.js';
import { assertProductionRuntimeConfig, env } from './config/env.js';
import { connectDatabase, isDbConnected } from './config/db.js';
import { invalidatePublicCache } from './utils/publicCache.js';
import authRoutes from './routes/authRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import adminDashboardRoutes from './routes/adminDashboardRoutes.js';
import adminPropertyRoutes from './routes/adminPropertyRoutes.js';
import adminPlotRoutes from './routes/adminPlotRoutes.js';
import adminEnquiryRoutes from './routes/adminEnquiryRoutes.js';
import adminSiteVisitRoutes from './routes/adminSiteVisitRoutes.js';
import adminMediaRoutes from './routes/adminMediaRoutes.js';
import adminContentRoutes from './routes/adminContentRoutes.js';

export function createExpressApp({ mountSpaFallback = false } = {}) {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          'default-src': ["'self'"],
          'base-uri': ["'self'"],
          'object-src': ["'none'"],
          'frame-ancestors': ["'self'"],
          'form-action': ["'self'"],
          'script-src': ["'self'", "'unsafe-eval'", "'wasm-unsafe-eval'", 'blob:'],
          'worker-src': ["'self'", 'blob:'],
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': [
            "'self'",
            'data:',
            'https://fonts.gstatic.com',
            'https://demotiles.maplibre.org',
            'https://api.maptiler.com',
          ],
          'img-src': [
            "'self'",
            'data:',
            'blob:',
            'https://res.cloudinary.com',
            'https://server.arcgisonline.com',
            'https://services.arcgisonline.com',
            'https://tile.openstreetmap.org',
            'https://*.tile.openstreetmap.org',
            'https://api.maptiler.com',
            'https://demotiles.maplibre.org',
            'https://*.cesium.com',
            'https://i.ytimg.com',
            'https://img.youtube.com',
          ],
          'connect-src': [
            "'self'",
            'data:',
            'blob:',
            'https://res.cloudinary.com',
            'https://server.arcgisonline.com',
            'https://services.arcgisonline.com',
            'https://tile.openstreetmap.org',
            'https://*.tile.openstreetmap.org',
            'https://api.maptiler.com',
            'https://demotiles.maplibre.org',
            'https://api.cesium.com',
            'https://*.cesium.com',
            'https://i.ytimg.com',
            'https://img.youtube.com',
          ],
          'frame-src': [
            "'self'",
            'https://www.google.com',
            'https://maps.google.com',
            'https://www.youtube.com',
            'https://www.youtube-nocookie.com',
          ],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.header('Origin')?.replace(/\/+$/, '');
      if (!origin) {
        callback(null, { origin: true, credentials: true });
        return;
      }

      const host = req.header('x-forwarded-host') || req.header('host');
      const sameHostHttps = host ? `https://${host}` : '';
      const sameHostHttp = host ? `http://${host}` : '';

      const allowed =
        !env.isProd ||
        env.corsOrigins.includes(origin) ||
        (sameHostHttps && origin === sameHostHttps) ||
        (sameHostHttp && origin === sameHostHttp);

      if (allowed) {
        callback(null, { origin: true, credentials: true });
      } else {
        const corsErr = new Error('Origin not allowed by CORS') as Error & { status?: number };
        corsErr.status = 403;
        callback(corsErr);
      }
    })
  );

  app.use(expressCompression(1024));
  app.use(express.json({ limit: '12mb' }));
  app.use(express.urlencoded({ extended: true, limit: '12mb' }));
  app.use(cookieParser());

  // Keep private/admin & mutating API endpoints uncacheable by default; public read routes set explicit cache headers
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    next();
  });

  // Serverless-safe health endpoint that tests live MongoDB connectivity gracefully
  app.get('/api/health', async (_req, res) => {
    try {
      assertProductionRuntimeConfig();
      await connectDatabase();
      res.json({
        ok: true,
        dbConnected: isDbConnected(),
        environment: env.nodeEnv,
        mediaProvider: env.mediaProvider,
        cloudinaryConfigured: env.cloudinary.configured,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Database connection unavailable.';
      console.error('[Health Check Failed]', msg);
      res.status(503).json({
        ok: false,
        dbConnected: false,
        error: msg,
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Ensure cached Atlas connection & config readiness before every API handler
  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') {
      next();
      return;
    }
    try {
      assertProductionRuntimeConfig();
      await connectDatabase();
      next();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Database service unavailable.';
      console.error('[API DB Middleware Error]', message);
      res.status(503).json({ error: 'Database service is temporarily unavailable.' });
    }
  });

  // Immediately invalidate public Redis/memory cache after any successful admin content/property/plot/media mutation
  const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
  const PUBLIC_CACHE_ADMIN_PATH_RE =
    /^\/(properties(?:\/(?!resolve-google-maps$)[^/]+.*)?|properties|plots|media|testimonials|settings|join-commission)(?:\/|$)/;

  app.use('/api/admin', (req, res, next) => {
    if (!MUTATING_METHODS.has(req.method) || !PUBLIC_CACHE_ADMIN_PATH_RE.test(req.path)) {
      next();
      return;
    }
    const origJson = res.json.bind(res);
    let invalidated = false;
    res.json = ((body?: unknown) => {
      if (!invalidated && res.statusCode < 400) {
        invalidated = true;
        void invalidatePublicCache()
          .catch(() => {})
          .finally(() => {
            origJson(body);
          });
        return res;
      }
      return origJson(body);
    }) as typeof res.json;
    next();
  });

  // Public & Authenticated REST API Routes
  app.use('/api', publicRoutes);
  app.use('/api/admin/auth', authRoutes);
  app.use('/api/admin', adminDashboardRoutes);
  app.use('/api/admin/properties', adminPropertyRoutes);
  app.use('/api/admin/plots', adminPlotRoutes);
  app.use('/api/admin/enquiries', adminEnquiryRoutes);
  app.use('/api/admin/site-visits', adminSiteVisitRoutes);
  app.use('/api/admin/media', adminMediaRoutes);
  app.use('/api/admin', adminContentRoutes);

  // Explicit JSON 404 handler for /api/*
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Requested API route does not exist.' });
  });

  if (!mountSpaFallback) {
    attachUnifiedErrorHandler(app);
  }

  return app;
}

export function attachUnifiedErrorHandler(app: express.Express) {
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: `Uploaded file exceeds maximum ${env.uploadMaxMb}MB limit.`,
          });
          return;
        }
        res.status(400).json({ error: err.message });
        return;
      }

      const e = err as Error & { code?: number; status?: number };
      if (e?.code === 11000) {
        res.status(409).json({
          error: 'Duplicate record conflict. A unique identifier already exists.',
        });
        return;
      }

      if (e?.name === 'ValidationError') {
        res.status(400).json({ error: e.message });
        return;
      }

      console.error('[API Error]', err);
      const status = e?.status || 500;
      const safeError =
        env.isProd && status >= 500
          ? 'Internal server error.'
          : e?.message || 'Internal server error.';
      res.status(status).json({
        error: safeError,
      });
    }
  );
}

const app = createExpressApp();

export default app;
