import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { env } from '../config/env.js';

let configuredSignature = '';

function ensureCloudinaryConfigured(): void {
  if (!env.cloudinary.configured) {
    throw new Error(
      'Cloudinary credentials are missing. Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }
  const sig = `${env.cloudinary.cloudName}:${env.cloudinary.apiKey}`;
  if (configuredSignature !== sig) {
    cloudinary.config({
      cloud_name: env.cloudinary.cloudName,
      api_key: env.cloudinary.apiKey,
      api_secret: env.cloudinary.apiSecret,
      secure: true,
    });
    configuredSignature = sig;
  }
}

export interface ResponsiveImageUrls {
  thumbnail: string;
  card: string;
  hero: string;
}

export function buildCloudinaryResponsiveUrls(publicId: string): ResponsiveImageUrls {
  ensureCloudinaryConfigured();
  return {
    thumbnail: cloudinary.url(publicId, {
      secure: true,
      transformation: [{ width: 400, crop: 'limit', fetch_format: 'auto', quality: 'auto:good' }],
    }),
    card: cloudinary.url(publicId, {
      secure: true,
      transformation: [{ width: 800, crop: 'limit', fetch_format: 'auto', quality: 'auto:good' }],
    }),
    hero: cloudinary.url(publicId, {
      secure: true,
      transformation: [{ width: 1600, crop: 'limit', fetch_format: 'auto', quality: 'auto:good' }],
    }),
  };
}

export async function ensureCloudinaryAssetFromBuffer(
  buffer: Buffer,
  options: { category?: string; publicIdStem: string; deterministic?: boolean }
): Promise<{
  publicId: string;
  secureUrl: string;
  bytes: number;
  width: number | null;
  height: number | null;
  responsiveUrls: ResponsiveImageUrls;
  reused: boolean;
}> {
  ensureCloudinaryConfigured();

  const safeCategory =
    (options.category || 'general')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || 'general';
  const folder = `grace-srk/${safeCategory}`;
  const fullPublicId = `${folder}/${options.publicIdStem}`;

  if (options.deterministic) {
    try {
      const existing = await cloudinary.api.resource(fullPublicId, {
        resource_type: 'image',
      });
      if (existing?.secure_url && existing?.public_id) {
        return {
          publicId: existing.public_id,
          secureUrl: existing.secure_url,
          bytes: Number(existing.bytes || buffer.length),
          width: typeof existing.width === 'number' ? existing.width : null,
          height: typeof existing.height === 'number' ? existing.height : null,
          responsiveUrls: buildCloudinaryResponsiveUrls(existing.public_id),
          reused: true,
        };
      }
    } catch {
      // Resource does not exist yet — proceed with initial upload
    }
  }

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: options.publicIdStem,
        resource_type: 'image',
        format: 'webp',
        overwrite: false,
        unique_filename: !options.deterministic,
      },
      (error, res) => {
        if (error) {
          reject(error);
          return;
        }
        if (!res || !res.secure_url || !res.public_id) {
          reject(new Error('Cloudinary returned an incomplete upload response.'));
          return;
        }
        resolve(res);
      }
    );
    stream.end(buffer);
  });

  return {
    publicId: result.public_id,
    secureUrl: result.secure_url,
    bytes: result.bytes || buffer.length,
    width: typeof result.width === 'number' ? result.width : null,
    height: typeof result.height === 'number' ? result.height : null,
    responsiveUrls: buildCloudinaryResponsiveUrls(result.public_id),
    reused: false,
  };
}

export async function uploadWebpBufferToCloudinary(
  buffer: Buffer,
  options: { category?: string; publicIdStem: string }
): Promise<{
  publicId: string;
  secureUrl: string;
  bytes: number;
  width: number | null;
  height: number | null;
  responsiveUrls: ResponsiveImageUrls;
}> {
  const uploaded = await ensureCloudinaryAssetFromBuffer(buffer, {
    ...options,
    deterministic: false,
  });
  return {
    publicId: uploaded.publicId,
    secureUrl: uploaded.secureUrl,
    bytes: uploaded.bytes,
    width: uploaded.width,
    height: uploaded.height,
    responsiveUrls: uploaded.responsiveUrls,
  };
}

export async function uploadRawPdfToCloudinary(
  buffer: Buffer,
  options: { publicIdStem: string }
): Promise<{
  publicId: string;
  secureUrl: string;
  bytes: number;
}> {
  ensureCloudinaryConfigured();
  const folder = 'grace-srk/brochures';
  // Omit ".pdf" extension on raw public_id so Cloudinary CDN delivers raw bytes
  // cleanly (200 OK) even when account-level PDF delivery restriction is enabled.
  const publicId = options.publicIdStem.replace(/\.pdf$/i, '');

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: 'raw',
        overwrite: false,
        unique_filename: false,
      },
      (error, res) => {
        if (error) {
          reject(error);
          return;
        }
        if (!res || !res.secure_url || !res.public_id) {
          reject(new Error('Cloudinary returned an incomplete PDF upload response.'));
          return;
        }
        resolve(res);
      }
    );
    stream.end(buffer);
  });

  return {
    publicId: result.public_id,
    secureUrl: result.secure_url,
    bytes: result.bytes || buffer.length,
  };
}

export async function destroyCloudinaryAsset(
  publicId: string | null | undefined,
  resourceType: 'image' | 'raw' = 'image'
): Promise<void> {
  if (!publicId || !env.cloudinary.configured) return;
  try {
    ensureCloudinaryConfigured();
    const res = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      invalidate: true,
    });
    if (res?.result && res.result !== 'ok' && res.result !== 'not found') {
      console.warn(`[Cloudinary] Unexpected destroy status for "${publicId}":`, res.result);
    }
  } catch (err) {
    console.warn(
      `[Cloudinary] Failed to destroy asset "${publicId}":`,
      err instanceof Error ? err.message : err
    );
  }
}
