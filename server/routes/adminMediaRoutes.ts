import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env.js';
import { Media, MediaCategory } from '../models/Media.js';
import { Property } from '../models/Property.js';
import { WebsiteSettings } from '../models/WebsiteSettings.js';
import { Testimonial } from '../models/Testimonial.js';
import {
  AuthenticatedRequest,
  asyncHandler,
  requireAuth,
  requireRole,
  validateObjectId,
} from '../middleware/auth.js';
import { recordActivity } from '../utils/activityLogger.js';
import { Plot } from '../models/Plot.js';
import {
  destroyCloudinaryAsset,
  ResponsiveImageUrls,
  uploadRawPdfToCloudinary,
  uploadWebpBufferToCloudinary,
} from '../utils/cloudinary.js';

const router = Router();
router.use(requireAuth);

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads', 'media');
const BROCHURES_DIR = path.resolve(process.cwd(), 'uploads', 'brochures');
const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);
const ALLOWED_SHARP_FORMATS = new Set(['jpeg', 'jpg', 'png', 'webp', 'avif', 'heif']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.uploadMaxMb * 1024 * 1024,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype.toLowerCase())) {
      cb(new Error('Unsupported file format. Upload JPG, PNG, WebP, or AVIF images only.'));
      return;
    }
    cb(null, true);
  },
});

const uploadPdf = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.uploadMaxMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (file.mimetype.toLowerCase() !== 'application/pdf' && ext !== '.pdf') {
      cb(new Error('Only PDF brochures (.pdf) are allowed.'));
      return;
    }
    cb(null, true);
  },
});

async function ensureUploadsDir() {
  if (env.isVercel) {
    throw new Error(
      'Local disk upload is disabled in Vercel serverless environments. Configure Cloudinary credentials.'
    );
  }
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

async function processAndSaveBuffer(
  buffer: Buffer,
  originalName: string,
  category: string
): Promise<{
  filename: string;
  url: string;
  storageProvider: 'local' | 'cloudinary';
  publicId: string | null;
  responsiveUrls: ResponsiveImageUrls | null;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
}> {
  // Verify actual image header via Sharp with explicit pixel cap to prevent decompression bombs
  let sourceMeta: { format?: string };
  try {
    sourceMeta = await sharp(buffer, { limitInputPixels: 64_000_000 }).metadata();
  } catch {
    const badImg = new Error('Invalid or corrupted image file.') as Error & { status?: number };
    badImg.status = 400;
    throw badImg;
  }
  if (!sourceMeta.format || !ALLOWED_SHARP_FORMATS.has(sourceMeta.format.toLowerCase())) {
    const unsupported = new Error(
      'Unsupported image payload. Please upload a valid JPG, PNG, WebP, or AVIF image.'
    ) as Error & { status?: number };
    unsupported.status = 400;
    throw unsupported;
  }

  const baseSafe =
    path
      .parse(originalName)
      .name.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'image';

  const uniqueToken = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const publicIdStem = `${baseSafe}-${uniqueToken}`;
  const filename = `${publicIdStem}.webp`;

  // Optimize raster image to high-quality WebP preserving sharp detail (up to 2560px)
  const optimizedBuffer = await sharp(buffer, { limitInputPixels: 64_000_000 })
    .rotate()
    .resize({ width: 2560, height: 2560, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 92 })
    .toBuffer();

  const meta = await sharp(optimizedBuffer).metadata();

  if (env.mediaProvider === 'cloudinary' || env.isVercel) {
    const uploaded = await uploadWebpBufferToCloudinary(optimizedBuffer, {
      category,
      publicIdStem,
    });
    return {
      filename,
      url: uploaded.secureUrl,
      storageProvider: 'cloudinary',
      publicId: uploaded.publicId,
      responsiveUrls: uploaded.responsiveUrls,
      mimeType: 'image/webp',
      sizeBytes: uploaded.bytes,
      width: uploaded.width ?? meta.width ?? null,
      height: uploaded.height ?? meta.height ?? null,
    };
  }

  await ensureUploadsDir();
  const destPath = path.join(UPLOADS_DIR, filename);
  await fs.writeFile(destPath, optimizedBuffer);

  return {
    filename,
    url: `/uploads/media/${filename}`,
    storageProvider: 'local',
    publicId: null,
    responsiveUrls: null,
    mimeType: 'image/webp',
    sizeBytes: optimizedBuffer.length,
    width: meta.width ?? null,
    height: meta.height ?? null,
  };
}

async function findMediaUsage(url: string): Promise<string[]> {
  const refs: string[] = [];
  const [props, plots, settings, testimonials] = await Promise.all([
    Property.find({
      $or: [
        { heroImage: url },
        { brochureUrl: url },
        { 'layoutPlan.imageUrl': url },
        { 'gallery.url': url },
        { 'developmentPhotos.url': url },
        { 'beforeAfterComparisons.beforeImageUrl': url },
        { 'beforeAfterComparisons.afterImageUrl': url },
        { 'locationHighlightImages.url': url },
      ],
    })
      .select('title')
      .lean(),
    Plot.find({ imageUrl: url })
      .populate('propertyId', 'title')
      .select('plotNumber propertyId')
      .lean(),
    WebsiteSettings.findOne({ key: 'main' }).lean(),
    Testimonial.find({ imageUrl: url }).select('customerName').lean(),
  ]);

  props.forEach((p) => refs.push(`Property: ${p.title}`));
  plots.forEach((pl) => {
    const parent = (pl.propertyId as { title?: string } | null)?.title;
    refs.push(`Plot: ${pl.plotNumber}${parent ? ` (${parent})` : ''}`);
  });
  if (settings) {
    if (settings.home?.heroBgImage === url) refs.push('CMS: Home Hero Background');
    if (settings.home?.heroGallery?.some((g) => g.url === url)) refs.push('CMS: Home Hero Gallery');
    if (settings.about?.heroImage === url) refs.push('CMS: About Hero Photo');
    if (settings.about?.leadershipBgImage === url) refs.push('CMS: About Leadership Background');
    if (settings.about?.leadershipPortraitImage === url) refs.push('CMS: About Leadership Portrait');
    if (settings.about?.albumPhotos?.some((ph) => ph.src === url)) refs.push('CMS: About Album Photo');
    if (settings.pages?.landPillars?.some((lp) => lp.image === url)) refs.push('CMS: Land Development Stage');
  }
  testimonials.forEach((t) => refs.push(`Testimonial: ${t.customerName}`));

  return refs;
}

// GET /api/admin/media
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const category = String(req.query.category || '').trim();
    const search = String(req.query.search || '').trim();

    const query: Record<string, unknown> = {};
    if (category && category !== 'All') query.category = category;
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ originalName: rx }, { filename: rx }, { altText: rx }];
    }

    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 60)));

    const mediaQuery = Media.find(query).sort({ createdAt: -1 });
    if (hasPagination) {
      mediaQuery.skip((page - 1) * limit).limit(limit);
    }

    const [mediaItems, total, props, plots, settings, testimonials] = await Promise.all([
      mediaQuery.lean(),
      Media.countDocuments(query),
      Property.find()
        .select(
          'title heroImage layoutPlan.imageUrl gallery.url developmentPhotos.url beforeAfterComparisons.beforeImageUrl beforeAfterComparisons.afterImageUrl locationHighlightImages.url'
        )
        .lean(),
      Plot.find({ imageUrl: { $ne: null } })
        .populate('propertyId', 'title')
        .select('plotNumber imageUrl propertyId')
        .lean(),
      WebsiteSettings.findOne({ key: 'main' })
        .select(
          'home.heroBgImage home.heroGallery.url about.heroImage about.leadershipBgImage about.leadershipPortraitImage about.albumPhotos.src pages.landPillars.image'
        )
        .lean(),
      Testimonial.find({ imageUrl: { $ne: null } }).select('customerName imageUrl').lean(),
    ]);

    const usageByUrl = new Map<string, string[]>();
    const addRef = (url: string | null | undefined, label: string) => {
      if (!url) return;
      const list = usageByUrl.get(url);
      if (list) list.push(label);
      else usageByUrl.set(url, [label]);
    };

    for (const p of props) {
      const propRefs = new Set<string>();
      if (p.heroImage) propRefs.add(p.heroImage);
      if (p.layoutPlan?.imageUrl) propRefs.add(p.layoutPlan.imageUrl);
      p.gallery?.forEach((g) => g.url && propRefs.add(g.url));
      p.developmentPhotos?.forEach((g) => g.url && propRefs.add(g.url));
      p.beforeAfterComparisons?.forEach((pair) => {
        if (pair.beforeImageUrl) propRefs.add(pair.beforeImageUrl);
        if (pair.afterImageUrl) propRefs.add(pair.afterImageUrl);
      });
      p.locationHighlightImages?.forEach((img) => img.url && propRefs.add(img.url));
      propRefs.forEach((u) => addRef(u, `Property: ${p.title}`));
    }
    for (const pl of plots) {
      const parent = (pl.propertyId as { title?: string } | null)?.title;
      addRef(pl.imageUrl, `Plot: ${pl.plotNumber}${parent ? ` (${parent})` : ''}`);
    }
    if (settings) {
      addRef(settings.home?.heroBgImage, 'CMS: Home Hero Background');
      settings.home?.heroGallery?.forEach((g) => addRef(g.url, 'CMS: Home Gallery'));
      addRef(settings.about?.heroImage, 'CMS: About Page Photo');
      addRef(settings.about?.leadershipBgImage, 'CMS: About Leadership Background');
      addRef(settings.about?.leadershipPortraitImage, 'CMS: About Leadership Portrait');
      settings.about?.albumPhotos?.forEach((ph) => addRef(ph.src, 'CMS: About Album Photo'));
      settings.pages?.landPillars?.forEach((lp) => addRef(lp.image, 'CMS: Land Development Stage'));
    }
    for (const t of testimonials) {
      addRef(t.imageUrl, `Testimonial: ${t.customerName}`);
    }

    const itemsWithUsage = mediaItems.map((m) => {
      const usedIn = usageByUrl.get(m.url) || [];
      return { ...m, usageCount: usedIn.length, usedIn };
    });

    res.json({
      media: itemsWithUsage,
      total,
      page: hasPagination ? page : 1,
      totalPages: hasPagination ? Math.ceil(total / limit) || 1 : 1,
      storageProvider: env.mediaProvider,
      cloudinaryConfigured: env.cloudinary.configured,
      maxUploadMb: env.uploadMaxMb,
    });
  })
);

// POST /api/admin/media/upload
router.post(
  '/upload',
  upload.array('files', 10),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      res.status(400).json({ error: 'Please select at least one image file to upload.' });
      return;
    }

    const category = (String(req.body?.category || 'general') as MediaCategory);
    const defaultAlt = String(req.body?.altText || '').trim();

    const createdDocs = [];
    for (const file of files) {
      const saved = await processAndSaveBuffer(file.buffer, file.originalname, category);
      try {
        const doc = await Media.create({
          ...saved,
          originalName: file.originalname,
          altText: defaultAlt,
          category,
          uploadedBy: req.admin!.id,
        });
        createdDocs.push(doc);
      } catch (err) {
        if (saved.storageProvider === 'cloudinary' && saved.publicId) {
          await destroyCloudinaryAsset(saved.publicId);
        }
        throw err;
      }
    }

    await recordActivity({
      admin: req.admin,
      action: 'CREATE',
      collectionName: 'Media',
      recordLabel: `${createdDocs.length} uploaded image(s)`,
      summary: `Uploaded ${createdDocs.length} optimized WebP image(s) (${category})`,
    });

    res.status(201).json({
      media: createdDocs,
      message: `Uploaded ${createdDocs.length} image${createdDocs.length > 1 ? 's' : ''} cleanly.`,
    });
  })
);

// POST /api/admin/media/upload-brochure — PDF brochure upload (Cloudinary raw / local disk)
router.post(
  '/upload-brochure',
  uploadPdf.single('file'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a PDF brochure file to upload.' });
      return;
    }

    // Verify genuine PDF signature (%PDF-) to reject spoofed extensions/MIME types
    const header = file.buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      res.status(400).json({ error: 'Invalid PDF file. Please upload a genuine PDF brochure.' });
      return;
    }

    const baseSafe =
      path
        .parse(file.originalname)
        .name.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'brochure';
    const uniqueToken = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const publicIdStem = `${baseSafe}-${uniqueToken}`;
    const filename = `${publicIdStem}.pdf`;

    let saved: {
      url: string;
      publicId: string | null;
      sizeBytes: number;
      storageProvider: 'local' | 'cloudinary';
    };

    if (env.mediaProvider === 'cloudinary' || env.isVercel) {
      const uploaded = await uploadRawPdfToCloudinary(file.buffer, { publicIdStem });
      saved = {
        url: uploaded.secureUrl,
        publicId: uploaded.publicId,
        sizeBytes: uploaded.bytes,
        storageProvider: 'cloudinary',
      };
    } else {
      await fs.mkdir(BROCHURES_DIR, { recursive: true });
      await fs.writeFile(path.join(BROCHURES_DIR, filename), file.buffer);
      saved = {
        url: `/uploads/brochures/${filename}`,
        publicId: null,
        sizeBytes: file.buffer.length,
        storageProvider: 'local',
      };
    }

    await recordActivity({
      admin: req.admin,
      action: 'CREATE',
      collectionName: 'Media',
      recordLabel: file.originalname,
      summary: `Uploaded PDF brochure "${file.originalname}"`,
    });

    res.status(201).json({
      brochure: {
        url: saved.url,
        originalName: file.originalname,
        filename,
        sizeBytes: saved.sizeBytes,
        publicId: saved.publicId,
        storageProvider: saved.storageProvider,
      },
      message: 'PDF brochure uploaded successfully.',
    });
  })
);

// PUT /api/admin/media/:id — update alt text or category
router.put(
  '/:id',
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const item = await Media.findById(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Media item not found.' });
      return;
    }

    if (req.body?.altText !== undefined) item.altText = String(req.body.altText).trim();
    if (req.body?.category !== undefined) item.category = req.body.category as MediaCategory;
    await item.save();

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'Media',
      recordId: item._id,
      recordLabel: item.originalName,
      summary: `Updated media metadata for ${item.originalName}`,
    });

    res.json({ media: item, message: 'Media metadata updated.' });
  })
);

// POST /api/admin/media/:id/replace — replace image file and update references across Properties & Settings
router.post(
  '/:id/replace',
  validateObjectId('id'),
  upload.single('file'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const item = await Media.findById(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Media item not found.' });
      return;
    }
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Replacement image file is required.' });
      return;
    }

    const oldUrl = item.url;
    const oldPublicId = item.publicId;
    const oldProvider = item.storageProvider;
    const saved = await processAndSaveBuffer(
      file.buffer,
      file.originalname,
      item.category || 'general'
    );

    try {
      // Update all references where the old URL was linked
      await Promise.all([
        Property.updateMany({ heroImage: oldUrl }, { $set: { heroImage: saved.url } }),
        Property.updateMany({ 'layoutPlan.imageUrl': oldUrl }, { $set: { 'layoutPlan.imageUrl': saved.url } }),
        Property.updateMany(
          { 'gallery.url': oldUrl },
          { $set: { 'gallery.$[elem].url': saved.url } },
          { arrayFilters: [{ 'elem.url': oldUrl }] }
        ),
        Property.updateMany(
          { 'developmentPhotos.url': oldUrl },
          { $set: { 'developmentPhotos.$[elem].url': saved.url } },
          { arrayFilters: [{ 'elem.url': oldUrl }] }
        ),
        Plot.updateMany({ imageUrl: oldUrl }, { $set: { imageUrl: saved.url } }),
        WebsiteSettings.updateOne(
          { key: 'main', 'home.heroBgImage': oldUrl },
          { $set: { 'home.heroBgImage': saved.url } }
        ),
        WebsiteSettings.updateOne(
          { key: 'main', 'home.heroGallery.url': oldUrl },
          { $set: { 'home.heroGallery.$[elem].url': saved.url } },
          { arrayFilters: [{ 'elem.url': oldUrl }] }
        ),
        WebsiteSettings.updateOne(
          { key: 'main', 'about.heroImage': oldUrl },
          { $set: { 'about.heroImage': saved.url } }
        ),
        Testimonial.updateMany({ imageUrl: oldUrl }, { $set: { imageUrl: saved.url } }),
      ]);

      item.filename = saved.filename;
      item.originalName = file.originalname;
      item.url = saved.url;
      item.storageProvider = saved.storageProvider;
      item.publicId = saved.publicId;
      item.responsiveUrls = saved.responsiveUrls;
      item.mimeType = saved.mimeType;
      item.sizeBytes = saved.sizeBytes;
      item.width = saved.width;
      item.height = saved.height;
      if (req.body?.altText) item.altText = String(req.body.altText).trim();
      await item.save();
    } catch (err) {
      if (saved.storageProvider === 'cloudinary' && saved.publicId) {
        await destroyCloudinaryAsset(saved.publicId);
      }
      throw err;
    }

    // Safely delete old replaced image from Cloudinary or local /uploads/media/ after DB save succeeds
    if (oldProvider === 'cloudinary' && oldPublicId && oldPublicId !== saved.publicId) {
      await destroyCloudinaryAsset(oldPublicId);
    } else if (oldUrl.startsWith('/uploads/media/') && !env.isVercel) {
      const oldDiskPath = path.join(UPLOADS_DIR, path.basename(oldUrl));
      await fs.unlink(oldDiskPath).catch(() => {});
    }

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'Media',
      recordId: item._id,
      recordLabel: item.originalName,
      summary: `Replaced media asset ${item.originalName} and synced references`,
    });

    res.json({ media: item, message: 'Media replaced and linked references updated.' });
  })
);

// DELETE /api/admin/media/:id — blocks deletion if asset is referenced anywhere!
router.delete(
  '/:id',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const item = await Media.findById(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Media item not found.' });
      return;
    }

    // Never allow deleting core static seed assets shipped in /images/ or /assets/ from disk
    const refs = await findMediaUsage(item.url);
    if (refs.length > 0) {
      res.status(409).json({
        error: `Cannot delete "${item.originalName}" because it is currently used in: ${refs.join(', ')}. Unlink it first.`,
        usedIn: refs,
      });
      return;
    }

    if (item.storageProvider === 'cloudinary' && item.publicId) {
      await destroyCloudinaryAsset(item.publicId);
    } else if (item.url.startsWith('/uploads/media/') && !env.isVercel) {
      const diskPath = path.join(UPLOADS_DIR, path.basename(item.url));
      await fs.unlink(diskPath).catch(() => {});
    }

    const label = item.originalName;
    await item.deleteOne();

    await recordActivity({
      admin: req.admin,
      action: 'DELETE',
      collectionName: 'Media',
      recordLabel: label,
      summary: `Deleted unused media asset "${label}"`,
    });

    res.json({ ok: true, message: `"${label}" deleted cleanly.` });
  })
);

export default router;
