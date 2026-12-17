import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import { Media } from '../models/Media.js';
import { Property } from '../models/Property.js';
import { Plot } from '../models/Plot.js';
import { WebsiteSettings } from '../models/WebsiteSettings.js';
import { Testimonial } from '../models/Testimonial.js';
import { ensureCloudinaryAssetFromBuffer } from '../utils/cloudinary.js';

interface MediaBackupEntry {
  _id: string;
  url: string;
  storageProvider: 'local' | 'cloudinary';
  publicId: string | null;
  responsiveUrls: {
    thumbnail?: string | null;
    card?: string | null;
    hero?: string | null;
  } | null;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
}

interface PropertyBackupEntry {
  _id: string;
  heroImage: string;
  layoutPlanImageUrl: string | null;
  galleryUrls: { index: number; url: string }[];
}

interface SettingsBackupEntry {
  _id: string;
  homeHeroBgImage: string;
  aboutHeroImage: string;
  homeHeroGallery: { index: number; url: string }[];
}

interface PlotBackupEntry {
  _id: string;
  imageUrl: string | null;
}

interface TestimonialBackupEntry {
  _id: string;
  imageUrl: string | null;
}

interface MigrationBackupManifest {
  createdAt: string;
  media: MediaBackupEntry[];
  properties: PropertyBackupEntry[];
  settings: SettingsBackupEntry | null;
  plots: PlotBackupEntry[];
  testimonials: TestimonialBackupEntry[];
  urlMappings: Record<string, { cloudinaryUrl: string; publicId: string; width: number | null; height: number | null; sizeBytes: number }>;
}

function resolvePublicFilePath(localUrl: string): string | null {
  if (!localUrl.startsWith('/')) return null;
  const normalized = localUrl.replace(/^\/+/, '');
  const full = path.resolve(process.cwd(), 'public', normalized);
  const publicRoot = path.resolve(process.cwd(), 'public');
  if (!full.startsWith(publicRoot)) return null;
  return full;
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function verifyUrlDeliverable(url: string, label: string): Promise<void> {
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Verification failed (${res.status}) for ${label}: ${url}`);
  }
  const ct = res.headers.get('content-type') || '';
  if (!ct.startsWith('image/')) {
    throw new Error(`Unexpected content-type "${ct}" for ${label}: ${url}`);
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength < 100) {
    throw new Error(`Delivered payload unexpectedly empty (${buf.byteLength} bytes) for ${label}`);
  }
}

function toDeterministicStem(filename: string, _id: string): string {
  const stem = path
    .parse(filename)
    .name.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return stem || `asset-${_id.slice(-8)}`;
}

function buildAvifTransformUrl(secureUrl: string): string {
  return secureUrl.replace(
    /\/image\/upload\/(.*)$/i,
    '/image/upload/c_limit,w_800,q_auto:good,f_avif/$1'
  );
}

async function runRollback(backupFile: string) {
  const resolvedBackup = path.resolve(process.cwd(), backupFile);
  const raw = await fs.readFile(resolvedBackup, 'utf8');
  const manifest = JSON.parse(raw) as MigrationBackupManifest;
  const conn = await connectDatabase();

  try {
    for (const m of manifest.media) {
      await Media.updateOne(
        { _id: m._id },
        {
          $set: {
            url: m.url,
            storageProvider: m.storageProvider,
            publicId: m.publicId,
            responsiveUrls: m.responsiveUrls,
            mimeType: m.mimeType,
            sizeBytes: m.sizeBytes,
            width: m.width,
            height: m.height,
          },
        }
      );
    }

    for (const p of manifest.properties) {
      const propDoc = await Property.findById(p._id);
      if (!propDoc) continue;
      propDoc.heroImage = p.heroImage;
      if (propDoc.layoutPlan) {
        propDoc.layoutPlan.imageUrl = p.layoutPlanImageUrl;
      }
      for (const g of p.galleryUrls) {
        if (propDoc.gallery[g.index]) {
          propDoc.gallery[g.index].url = g.url;
        }
      }
      await propDoc.save();
    }

    if (manifest.settings) {
      const sDoc = await WebsiteSettings.findById(manifest.settings._id);
      if (sDoc) {
        if (sDoc.home) {
          sDoc.home.heroBgImage = manifest.settings.homeHeroBgImage;
          for (const g of manifest.settings.homeHeroGallery) {
            if (sDoc.home.heroGallery[g.index]) {
              sDoc.home.heroGallery[g.index].url = g.url;
            }
          }
        }
        if (sDoc.about) {
          sDoc.about.heroImage = manifest.settings.aboutHeroImage;
        }
        await sDoc.save();
      }
    }

    for (const pl of manifest.plots) {
      await Plot.updateOne({ _id: pl._id }, { $set: { imageUrl: pl.imageUrl } });
    }

    for (const t of manifest.testimonials) {
      await Testimonial.updateOne({ _id: t._id }, { $set: { imageUrl: t.imageUrl } });
    }

    console.log(
      `[Rollback Complete] Restored ${manifest.media.length} Media, ${manifest.properties.length} Properties, ${manifest.plots.length} Plots, ${manifest.testimonials.length} Testimonials from ${resolvedBackup}`
    );
  } finally {
    await conn.disconnect();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const apply = args.includes('--apply');
  const rollbackIdx = args.indexOf('--rollback');

  if (rollbackIdx !== -1) {
    const fileArg = args[rollbackIdx + 1];
    if (!fileArg) {
      console.error('Usage: tsx server/scripts/migrateMediaToCloudinary.ts --rollback <backup-file>');
      process.exit(1);
    }
    await runRollback(fileArg);
    return;
  }

  if (!dryRun && !apply) {
    console.error('Specify either --dry-run, --apply, or --rollback <backup-file>');
    process.exit(1);
  }

  if (apply && !env.cloudinary.configured) {
    throw new Error('Cloudinary credentials are not configured. Aborting migration.');
  }

  const conn = await connectDatabase();
  try {
    const localMedia = await Media.find({ storageProvider: 'local' }).sort({ createdAt: 1 });
    if (localMedia.length === 0) {
      console.log('[Migration] No local Media documents require Cloudinary migration.');
      return;
    }

    const localUrls = new Set(localMedia.map((m) => m.url));
    const [properties, settings, plots, testimonials] = await Promise.all([
      Property.find({
        $or: [
          { heroImage: { $in: Array.from(localUrls) } },
          { 'layoutPlan.imageUrl': { $in: Array.from(localUrls) } },
          { 'gallery.url': { $in: Array.from(localUrls) } },
        ],
      }),
      WebsiteSettings.findOne({ key: 'main' }),
      Plot.find({ imageUrl: { $in: Array.from(localUrls) } }),
      Testimonial.find({ imageUrl: { $in: Array.from(localUrls) } }),
    ]);

    const manifest: MigrationBackupManifest = {
      createdAt: new Date().toISOString(),
      media: localMedia.map((m) => ({
        _id: String(m._id),
        url: m.url,
        storageProvider: m.storageProvider,
        publicId: m.publicId ?? null,
        responsiveUrls: m.responsiveUrls
          ? {
              thumbnail: m.responsiveUrls.thumbnail ?? null,
              card: m.responsiveUrls.card ?? null,
              hero: m.responsiveUrls.hero ?? null,
            }
          : null,
        mimeType: m.mimeType,
        sizeBytes: m.sizeBytes,
        width: m.width ?? null,
        height: m.height ?? null,
      })),
      properties: properties.map((p) => ({
        _id: String(p._id),
        heroImage: p.heroImage,
        layoutPlanImageUrl: p.layoutPlan?.imageUrl ?? null,
        galleryUrls: (p.gallery || []).map((g, idx) => ({ index: idx, url: g.url })),
      })),
      settings: settings
        ? {
            _id: String(settings._id),
            homeHeroBgImage: settings.home?.heroBgImage || '',
            aboutHeroImage: settings.about?.heroImage || '',
            homeHeroGallery: (settings.home?.heroGallery || []).map((g, idx) => ({
              index: idx,
              url: g.url,
            })),
          }
        : null,
      plots: plots.map((pl) => ({ _id: String(pl._id), imageUrl: pl.imageUrl ?? null })),
      testimonials: testimonials.map((t) => ({ _id: String(t._id), imageUrl: t.imageUrl ?? null })),
      urlMappings: {},
    };

    const planSummary: Array<{
      id: string;
      localUrl: string;
      diskBytes: number;
      optimizedWebpBytes: number;
      width: number | null;
      height: number | null;
      targetPublicId: string;
    }> = [];

    const urlMap = new Map<
      string,
      {
        cloudinaryUrl: string;
        publicId: string;
        responsiveUrls: { thumbnail: string; card: string; hero: string };
        width: number | null;
        height: number | null;
        sizeBytes: number;
      }
    >();

    for (const item of localMedia) {
      const diskPath = resolvePublicFilePath(item.url);
      if (!diskPath || !(await fileExists(diskPath))) {
        throw new Error(`Local source asset missing on disk for Media ${item._id}: ${item.url}`);
      }
      const rawBuffer = await fs.readFile(diskPath);
      const optimizedBuffer = await sharp(rawBuffer)
        .rotate()
        .resize({ width: 2200, height: 2200, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 84 })
        .toBuffer();
      const meta = await sharp(optimizedBuffer).metadata();
      const stem = toDeterministicStem(item.filename || item.originalName, String(item._id));

      planSummary.push({
        id: String(item._id),
        localUrl: item.url,
        diskBytes: rawBuffer.length,
        optimizedWebpBytes: optimizedBuffer.length,
        width: meta.width ?? null,
        height: meta.height ?? null,
        targetPublicId: `grace-srk/${item.category}/${stem}`,
      });

      if (apply) {
        const uploaded = await ensureCloudinaryAssetFromBuffer(optimizedBuffer, {
          category: item.category,
          publicIdStem: stem,
          deterministic: true,
        });

        await Promise.all([
          verifyUrlDeliverable(uploaded.secureUrl, `${item.filename} (original WebP)`),
          verifyUrlDeliverable(uploaded.responsiveUrls.card, `${item.filename} (f_auto card)`),
          verifyUrlDeliverable(buildAvifTransformUrl(uploaded.secureUrl), `${item.filename} (f_avif card)`),
        ]);

        const mapped = {
          cloudinaryUrl: uploaded.secureUrl,
          publicId: uploaded.publicId,
          responsiveUrls: uploaded.responsiveUrls,
          width: uploaded.width ?? meta.width ?? null,
          height: uploaded.height ?? meta.height ?? null,
          sizeBytes: uploaded.bytes,
        };
        urlMap.set(item.url, mapped);
        manifest.urlMappings[item.url] = {
          cloudinaryUrl: mapped.cloudinaryUrl,
          publicId: mapped.publicId,
          width: mapped.width,
          height: mapped.height,
          sizeBytes: mapped.sizeBytes,
        };
        console.log(
          `[Verified Cloudinary] ${item.url} (${rawBuffer.length} B) -> ${uploaded.publicId} (${uploaded.bytes} B, reused=${uploaded.reused})`
        );
      }
    }

    if (dryRun) {
      console.log('=== DRY RUN SUMMARY ===');
      console.log(JSON.stringify({
        mediaCount: planSummary.length,
        affectedProperties: properties.length,
        affectedPlots: plots.length,
        affectedTestimonials: testimonials.length,
        hasSettingsUpdate: Boolean(settings),
        items: planSummary,
      }, null, 2));
      return;
    }

    // Write reversible backup BEFORE mutating MongoDB Atlas
    const backupDir = path.resolve(process.cwd(), 'server', 'backups');
    await fs.mkdir(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `cloudinary-media-backup-${stamp}.json`);
    await fs.writeFile(backupPath, JSON.stringify(manifest, null, 2), 'utf8');
    console.log(`[Backup Written] ${backupPath}`);

    // Update Media documents preserving filenames, originalName, altText, category, and _id
    for (const item of localMedia) {
      const mapped = urlMap.get(item.url);
      if (!mapped) continue;
      item.url = mapped.cloudinaryUrl;
      item.storageProvider = 'cloudinary';
      item.publicId = mapped.publicId;
      item.responsiveUrls = mapped.responsiveUrls;
      item.mimeType = 'image/webp';
      item.sizeBytes = mapped.sizeBytes;
      item.width = mapped.width;
      item.height = mapped.height;
      await item.save();
    }

    // Synchronize Property references
    for (const prop of properties) {
      let dirty = false;
      if (urlMap.has(prop.heroImage)) {
        prop.heroImage = urlMap.get(prop.heroImage)!.cloudinaryUrl;
        dirty = true;
      }
      if (prop.layoutPlan?.imageUrl && urlMap.has(prop.layoutPlan.imageUrl)) {
        prop.layoutPlan.imageUrl = urlMap.get(prop.layoutPlan.imageUrl)!.cloudinaryUrl;
        dirty = true;
      }
      for (const g of prop.gallery) {
        if (urlMap.has(g.url)) {
          g.url = urlMap.get(g.url)!.cloudinaryUrl;
          dirty = true;
        }
      }
      if (dirty) await prop.save();
    }

    // Synchronize WebsiteSettings references
    if (settings) {
      let dirty = false;
      if (settings.home?.heroBgImage && urlMap.has(settings.home.heroBgImage)) {
        settings.home.heroBgImage = urlMap.get(settings.home.heroBgImage)!.cloudinaryUrl;
        dirty = true;
      }
      if (settings.home?.heroGallery) {
        for (const g of settings.home.heroGallery) {
          if (urlMap.has(g.url)) {
            g.url = urlMap.get(g.url)!.cloudinaryUrl;
            dirty = true;
          }
        }
      }
      if (settings.about?.heroImage && urlMap.has(settings.about.heroImage)) {
        settings.about.heroImage = urlMap.get(settings.about.heroImage)!.cloudinaryUrl;
        dirty = true;
      }
      if (dirty) await settings.save();
    }

    // Synchronize Plot & Testimonial references
    for (const pl of plots) {
      if (pl.imageUrl && urlMap.has(pl.imageUrl)) {
        pl.imageUrl = urlMap.get(pl.imageUrl)!.cloudinaryUrl;
        await pl.save();
      }
    }
    for (const t of testimonials) {
      if (t.imageUrl && urlMap.has(t.imageUrl)) {
        t.imageUrl = urlMap.get(t.imageUrl)!.cloudinaryUrl;
        await t.save();
      }
    }

    console.log(
      `[Migration Complete] Updated ${localMedia.length} Media, ${properties.length} Properties, ${settings ? 1 : 0} WebsiteSettings. Local files preserved in public/.`
    );
  } finally {
    await conn.disconnect();
  }
}

main().catch((err) => {
  console.error('[Migration Failed]', err);
  process.exit(1);
});
