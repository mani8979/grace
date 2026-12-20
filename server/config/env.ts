import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

const envLocalPath = path.resolve(process.cwd(), '.env.local');
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath, quiet: true });
}
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath, quiet: true });
}

function parseCloudinaryUrl(urlStr: string): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} | null {
  const trimmed = urlStr.trim();
  if (!trimmed.startsWith('cloudinary://')) return null;
  try {
    const parsed = new URL(trimmed);
    const cloudName = parsed.hostname || '';
    const apiKey = decodeURIComponent(parsed.username || '');
    const apiSecret = decodeURIComponent(parsed.password || '');
    if (cloudName && apiKey && apiSecret) {
      return { cloudName, apiKey, apiSecret };
    }
  } catch {
    // Invalid CLOUDINARY_URL format
  }
  return null;
}

const isVercel = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
const nodeEnv = process.env.NODE_ENV || (isVercel ? 'production' : 'development');
const isProd = nodeEnv === 'production' || process.env.VERCEL_ENV === 'production';

const rawCloudinaryFromUrl = parseCloudinaryUrl(process.env.CLOUDINARY_URL || '');
const cloudinaryCloudName =
  process.env.CLOUDINARY_CLOUD_NAME?.trim() || rawCloudinaryFromUrl?.cloudName || '';
const cloudinaryApiKey =
  process.env.CLOUDINARY_API_KEY?.trim() || rawCloudinaryFromUrl?.apiKey || '';
const cloudinaryApiSecret =
  process.env.CLOUDINARY_API_SECRET?.trim() || rawCloudinaryFromUrl?.apiSecret || '';

const cloudinaryConfigured = Boolean(
  cloudinaryCloudName && cloudinaryApiKey && cloudinaryApiSecret
);

const originCandidates = [
  process.env.CLIENT_URL || '',
  process.env.CORS_ORIGIN || '',
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
  process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : '',
  process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : '',
  ...(!isProd ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : []),
];

const corsOrigins = Array.from(
  new Set(
    originCandidates
      .flatMap((item) => item.split(','))
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  )
);

const explicitProvider = (process.env.MEDIA_STORAGE_PROVIDER || '').trim().toLowerCase();
const mediaProvider: 'local' | 'cloudinary' =
  explicitProvider === 'local' && !isVercel
    ? 'local'
    : isVercel || isProd || explicitProvider === 'cloudinary' || cloudinaryConfigured
      ? 'cloudinary'
      : 'local';

const rawUploadMaxMb = Number(process.env.UPLOAD_MAX_MB || (isVercel ? 4 : 8));
const uploadMaxMb = isVercel ? Math.min(4, Math.max(1, rawUploadMaxMb)) : Math.max(1, rawUploadMaxMb);

const rawJwtSecret = (process.env.JWT_SECRET || '').trim();
const jwtPlaceholder =
  !rawJwtSecret ||
  rawJwtSecret.includes('replace-with-') ||
  rawJwtSecret.includes('dev-fallback-secret');

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv,
  isProd,
  isVercel,
  mongoUri:
    (process.env.MONGODB_URI || '').trim() ||
    (!isProd && !isVercel ? 'mongodb://127.0.0.1:27017/grace_srk_db' : ''),
  jwtSecret:
    !jwtPlaceholder
      ? rawJwtSecret
      : !isProd && !isVercel
        ? 'grace-local-dev-jwt-secret-set-JWT_SECRET-for-prod'
        : '',
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN || '30d').trim(),
  cookieSecure:
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : isProd || isVercel,
  corsOrigins,
  mediaProvider,
  uploadMaxMb,
  cloudinary: {
    cloudName: cloudinaryCloudName,
    apiKey: cloudinaryApiKey,
    apiSecret: cloudinaryApiSecret,
    configured: cloudinaryConfigured,
  },
  seed: {
    name: (process.env.ADMIN_SEED_NAME || 'Grace SRK Super Admin').trim(),
    email: (
      process.env.ADMIN_EMAIL ||
      process.env.ADMIN_SEED_EMAIL ||
      ''
    )
      .trim()
      .toLowerCase(),
    password: (
      process.env.INITIAL_ADMIN_PASSWORD ||
      process.env.ADMIN_SEED_PASSWORD ||
      ''
    ).trim(),
  },
};

export function assertProductionRuntimeConfig(): void {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI environment variable is required.');
  }
  if ((env.isProd || env.isVercel) && !env.jwtSecret) {
    throw new Error(
      'JWT_SECRET must be set to a strong non-placeholder value in production.'
    );
  }
}
