import { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { isDbConnected } from '../config/db.js';
import { isValidBrochureUrl } from '../../lib/propertyMediaValidation.js';
import { Property } from '../models/Property.js';
import { Plot } from '../models/Plot.js';
import { Enquiry } from '../models/Enquiry.js';
import { SiteVisitRequest } from '../models/SiteVisitRequest.js';
import { Testimonial } from '../models/Testimonial.js';
import { WebsiteSettings } from '../models/WebsiteSettings.js';
import {
  ADMIN_COOKIE_NAME,
  asyncHandler,
  publicFormRateLimiter,
  publicProxyRateLimiter,
} from '../middleware/auth.js';
import { getOrSetPublicCache } from '../utils/publicCache.js';
import { serializePublicProperty } from '../utils/propertySync.js';
import { sortPropertiesOfferFirst } from '../../lib/propertyOrder.js';
import { mergeWebsiteSettings } from '../../lib/websiteContentDefaults.js';

const router = Router();

const PUBLIC_PLOT_STATUSES = ['Available', 'Booked', 'Reserved', 'Sold', 'Registered'] as const;
const BOOTSTRAP_EXCLUDE_GEO_FIELDS =
  '-ventureGeo.roads -ventureGeo.parks -ventureGeo.amenities -ventureGeo.ventureBounds -ventureGeo.boundaryPolygon -ventureGeo.referencePoints -ventureGeo.calibration';

function isValidEmail(val: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
}

function isValidPhone(val: string): boolean {
  const clean = val.replace(/[\s\-()]/g, '');
  return /^\+?\d{10,15}$/.test(clean);
}

// GET /api/health
router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    dbConnected: isDbConnected(),
    timestamp: new Date().toISOString(),
  });
});

function setPublicCacheHeaders(
  res: import('express').Response,
  maxAge = 0,
  sMaxAge = 60,
  swr = 3600
) {
  const cdnDirective = `public, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`;
  res.setHeader(
    'Cache-Control',
    maxAge === 0
      ? `public, max-age=0, must-revalidate, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`
      : `public, max-age=${maxAge}, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`
  );
  res.setHeader('CDN-Cache-Control', cdnDirective);
  res.setHeader('Vercel-CDN-Cache-Control', cdnDirective);
  const prevVary = String(res.getHeader('Vary') || '');
  if (!/\baccept-encoding\b/i.test(prevVary)) {
    res.append('Vary', 'Accept-Encoding');
  }
}

// GET /api/public/bootstrap — live public properties, CMS settings, and verified active testimonials
router.get(
  '/public/bootstrap',
  asyncHandler(async (req, res) => {
    const bypassCache =
      req.query.fresh === '1' && Boolean(req.cookies?.[ADMIN_COOKIE_NAME]);

    const { data, cacheStatus } = await getOrSetPublicCache(
      'bootstrap',
      300,
      async () => {
        const [properties, settings, testimonials] = await Promise.all([
          Property.find({ isPublished: true, isArchived: false })
            .select(BOOTSTRAP_EXCLUDE_GEO_FIELDS)
            .sort({ featured: -1, createdAt: 1 })
            .lean(),
          WebsiteSettings.findOne({ key: 'main' }).lean(),
          Testimonial.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 }).lean(),
        ]);

        const propertyIds = properties.map((p) => p._id);
        const plots =
          propertyIds.length > 0
            ? await Plot.find({
                propertyId: { $in: propertyIds },
                isArchived: false,
                availabilityStatus: { $in: [...PUBLIC_PLOT_STATUSES] },
              })
                .select(
                  'propertyId plotNumber plotSize unit facing dimensions roadWidthFt price priceDisplay pricePublic availabilityStatus imageUrl offerTag offerDetails isArchived'
                )
                .lean()
            : [];

        const plotsByProperty = new Map<string, typeof plots>();
        for (const plot of plots) {
          const pid = String(plot.propertyId);
          if (!plotsByProperty.has(pid)) plotsByProperty.set(pid, []);
          plotsByProperty.get(pid)!.push(plot);
        }

        const serializedProperties = sortPropertiesOfferFirst(
          properties.map((p) =>
            serializePublicProperty(p, plotsByProperty.get(String(p._id)) || [], {
              includeGisGeometry: false,
            })
          )
        );

        return {
          properties: serializedProperties,
          settings: mergeWebsiteSettings(settings as Record<string, unknown> | null),
          testimonials: testimonials.map((t) => ({
            id: String(t._id),
            customerName: t.customerName,
            location: t.location,
            projectTitle: t.projectTitle,
            quote: t.quote,
            imageUrl: t.imageUrl,
          })),
        };
      },
      { bypassCache }
    );

    if (bypassCache) {
      res.setHeader('Cache-Control', 'private, no-store');
    } else {
      setPublicCacheHeaders(res, 0, 60, 3600);
    }
    res.setHeader('X-Bootstrap-Cache', cacheStatus);
    res.json(data);
  })
);

// GET /api/properties — filterable published non-archived properties
router.get(
  '/properties',
  asyncHandler(async (req, res) => {
    const query: Record<string, unknown> = { isPublished: true, isArchived: false };
    const status = String(req.query.status || '').trim();
    const category = String(req.query.category || '').trim();
    const location = String(req.query.location || '').trim();
    const plotSize = String(req.query.plotSize || '').trim();
    const featured = String(req.query.featured || '').trim();
    const search = String(req.query.search || '').trim();

    if (status && status !== 'All') {
      if (status === 'Sold Out') {
        query.availabilityStatus = 'Sold Out';
      } else {
        query.developmentStatus = status;
      }
    }
    if (category && category !== 'All') query.category = category;
    if (location && location !== 'All') query.corridorFilter = location;
    if (plotSize && plotSize !== 'All') query.plotSizeTier = plotSize;
    if (featured === 'true') query.featured = true;
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { title: rx },
        { slug: rx },
        { location: rx },
        { locality: rx },
        { city: rx },
        { state: rx },
        { corridorFilter: rx },
        { category: rx },
        { shortIntro: rx },
        { description: rx },
        { offerTag: rx },
        { offerDetails: rx },
      ];
    }

    const props = await Property.find(query)
      .select(BOOTSTRAP_EXCLUDE_GEO_FIELDS)
      .sort({ featured: -1, createdAt: 1 })
      .lean();
    const propIds = props.map((p) => p._id);
    const plots =
      propIds.length > 0
        ? await Plot.find({
            propertyId: { $in: propIds },
            isArchived: false,
            availabilityStatus: { $in: [...PUBLIC_PLOT_STATUSES] },
          })
            .select(
              'propertyId plotNumber plotSize unit facing dimensions roadWidthFt price priceDisplay pricePublic availabilityStatus imageUrl offerTag offerDetails isArchived'
            )
            .lean()
        : [];

    const byProp = new Map<string, typeof plots>();
    for (const pl of plots) {
      const pid = String(pl.propertyId);
      if (!byProp.has(pid)) byProp.set(pid, []);
      byProp.get(pid)!.push(pl);
    }

    setPublicCacheHeaders(res, 0, 30, 600);
    res.json({
      properties: sortPropertiesOfferFirst(
        props.map((p) =>
          serializePublicProperty(p, byProp.get(String(p._id)) || [], {
            includeGisGeometry: false,
          })
        )
      ),
    });
  })
);

// GET /api/properties/:slug — individual published project detail with lightweight plot summary
router.get(
  '/properties/:slug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const bypassCache =
      req.query.fresh === '1' && Boolean(req.cookies?.[ADMIN_COOKIE_NAME]);

    const { data } = await getOrSetPublicCache(
      `prop:${slug}`,
      300,
      async () => {
        const prop = await Property.findOne({ slug, isPublished: true, isArchived: false })
          .select(BOOTSTRAP_EXCLUDE_GEO_FIELDS)
          .lean();
        if (!prop) return null;

        const plots = await Plot.find({
          propertyId: prop._id,
          isArchived: false,
          availabilityStatus: { $in: [...PUBLIC_PLOT_STATUSES] },
        })
          .select(
            'propertyId plotNumber plotSize unit facing dimensions roadWidthFt price priceDisplay pricePublic availabilityStatus imageUrl offerTag offerDetails isArchived'
          )
          .lean();

        return serializePublicProperty(prop, plots, { includeGisGeometry: false });
      },
      { bypassCache }
    );

    if (!data) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    if (bypassCache) {
      res.setHeader('Cache-Control', 'private, no-store');
    } else {
      setPublicCacheHeaders(res, 0, 15, 300);
    }
    res.json({ property: data });
  })
);

async function streamPdfBrochure(
  req: import('express').Request,
  res: import('express').Response,
  opts: { brochureUrl: string; titleHint: string }
): Promise<void> {
  const baseFromTitle = String(opts.titleHint || 'property')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  const safeFileName = `${baseFromTitle || 'Property'}-Brochure.pdf`;
  const encodedFileName = encodeURIComponent(safeFileName);
  const disposition = req.query.download === '1' ? 'attachment' : 'inline';

  const sendPdf = (buf: Buffer) => {
    if (buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
      res.status(502).json({ error: 'Stored brochure file is invalid or corrupted.' });
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(buf.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${safeFileName}"; filename*=UTF-8''${encodedFileName}`
    );
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(buf);
  };

  if (opts.brochureUrl.startsWith('/brochures/')) {
    const fileName = path.basename(opts.brochureUrl);
    const candidates = [
      path.resolve(process.cwd(), 'public', 'brochures', fileName),
      path.resolve(process.cwd(), 'dist', 'brochures', fileName),
    ];
    for (const candidate of candidates) {
      try {
        const buf = await fs.readFile(candidate);
        sendPdf(buf);
        return;
      } catch {
        // Fallback to same-origin static CDN fetch on serverless deployments
      }
    }
    const host = req.get('x-forwarded-host') || req.get('host');
    if (host) {
      const protoHeader = req.get('x-forwarded-proto');
      const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol || 'https';
      const staticRes = await fetch(`${proto}://${host}/brochures/${encodeURIComponent(fileName)}`);
      if (staticRes.ok) {
        const buf = Buffer.from(await staticRes.arrayBuffer());
        sendPdf(buf);
        return;
      }
    }
    res.status(404).json({ error: 'Sample brochure asset not found.' });
    return;
  }

  if (opts.brochureUrl.startsWith('/uploads/brochures/')) {
    const localPath = path.resolve(
      process.cwd(),
      'uploads',
      'brochures',
      path.basename(opts.brochureUrl)
    );
    const buf = await fs.readFile(localPath);
    sendPdf(buf);
    return;
  }

  const isPrivateHost = (h: string): boolean => {
    const clean = h.toLowerCase().replace(/^\[|\]$/g, '');
    return (
      !clean ||
      clean === 'localhost' ||
      clean === '0.0.0.0' ||
      clean === '::1' ||
      clean.startsWith('fc') ||
      clean.startsWith('fd') ||
      clean.startsWith('fe80:') ||
      clean.endsWith('.local') ||
      clean.endsWith('.internal') ||
      /^(10\.|127\.|169\.254\.|192\.168\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(clean)
    );
  };

  let parsedBrochureUrl: URL;
  try {
    parsedBrochureUrl = new URL(opts.brochureUrl);
  } catch {
    res.status(400).json({ error: 'Invalid brochure URL.' });
    return;
  }
  if (
    (parsedBrochureUrl.protocol !== 'https:' && parsedBrochureUrl.protocol !== 'http:') ||
    isPrivateHost(parsedBrochureUrl.hostname)
  ) {
    res.status(400).json({ error: 'Invalid remote brochure host.' });
    return;
  }

  let upstream: Response;
  try {
    upstream = await fetch(parsedBrochureUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    res.status(504).json({ error: 'Timed out while retrieving brochure file.' });
    return;
  }
  try {
    const finalUrl = new URL(upstream.url || parsedBrochureUrl.toString());
    if (
      (finalUrl.protocol !== 'https:' && finalUrl.protocol !== 'http:') ||
      isPrivateHost(finalUrl.hostname)
    ) {
      res.status(400).json({ error: 'Redirected brochure host is not permitted.' });
      return;
    }
  } catch {
    res.status(502).json({ error: 'Invalid upstream brochure URL.' });
    return;
  }
  if (!upstream.ok) {
    res.status(502).json({ error: 'Unable to retrieve brochure file.' });
    return;
  }
  const declaredLen = Number(upstream.headers.get('content-length') || 0);
  if (declaredLen > 25 * 1024 * 1024) {
    res.status(413).json({ error: 'Remote brochure exceeds 25MB limit.' });
    return;
  }
  const buf = Buffer.from(await upstream.arrayBuffer());
  if (buf.byteLength > 25 * 1024 * 1024) {
    res.status(413).json({ error: 'Remote brochure exceeds 25MB limit.' });
    return;
  }
  sendPdf(buf);
}

// GET /api/properties/:slug/brochure — serves stored PDF brochure with proper PDF MIME & filename
router.get(
  '/properties/:slug/brochure',
  publicProxyRateLimiter,
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const prop = await Property.findOne({ slug, isPublished: true, isArchived: false })
      .select('title slug brochureUrl brochureName')
      .lean();
    if (!prop || !prop.brochureUrl || !isValidBrochureUrl(prop.brochureUrl)) {
      res.status(404).json({ error: 'Property brochure not found.' });
      return;
    }

    await streamPdfBrochure(req, res, {
      brochureUrl: prop.brochureUrl,
      titleHint: String(prop.title || prop.slug || 'property'),
    });
  })
);

// GET /api/about/old-lands/:id/brochure — serves About Old Land PDF brochure cleanly
router.get(
  '/about/old-lands/:id/brochure',
  publicProxyRateLimiter,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id || '').trim();
    const settings = await WebsiteSettings.findOne({ key: 'main' }).lean();
    const merged = mergeWebsiteSettings(settings as Record<string, unknown> | null);
    const oldLands = merged.about.oldLands || [];
    const found = oldLands.find((item) => String(item?.id || '').trim() === id);
    if (!found || !found.brochureUrl || !isValidBrochureUrl(found.brochureUrl)) {
      res.status(404).json({ error: 'Old Land brochure not found.' });
      return;
    }

    await streamPdfBrochure(req, res, {
      brochureUrl: found.brochureUrl,
      titleHint: String(found.location || `Old-Land-${id}`),
    });
  })
);

// GET /api/properties/:slug/gis — lazy-loaded read-only 2D/3D GIS payload for a single property
router.get(
  '/properties/:slug/gis',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const bypassCache =
      req.query.fresh === '1' && Boolean(req.cookies?.[ADMIN_COOKIE_NAME]);

    const { data } = await getOrSetPublicCache(
      `gis:${slug}`,
      300,
      async () => {
        const prop = await Property.findOne({ slug, isPublished: true, isArchived: false }).lean();
        if (!prop) return null;

        const plots = await Plot.find({
          propertyId: prop._id,
          isArchived: false,
          availabilityStatus: { $in: [...PUBLIC_PLOT_STATUSES] },
        })
          .select('-notes')
          .lean();

        const serialized = serializePublicProperty(prop, plots, { includeGisGeometry: true });
        return {
          propertyId: serialized.id,
          slug: serialized.slug,
          title: serialized.title,
          location: serialized.location,
          category: serialized.category,
          status: serialized.status,
          availabilityStatus: serialized.availabilityStatus,
          hasInteractiveLayout: serialized.hasInteractiveLayout,
          plotStats: serialized.plotStats,
          ventureGeo: serialized.ventureGeo || null,
          plots: serialized.plots,
        };
      },
      { bypassCache }
    );

    if (!data) {
      res.status(404).json({ error: 'Property GIS layout not found.' });
      return;
    }

    if (bypassCache) {
      res.setHeader('Cache-Control', 'private, no-store');
    } else {
      setPublicCacheHeaders(res, 0, 15, 300);
    }
    res.json({ gis: data });
  })
);

// POST /api/enquiries — public enquiry & join form submission
router.post(
  '/enquiries',
  publicFormRateLimiter,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const isJoinNetwork = body.formType === 'join-network';
    const customerName = String(body.customerName || body.fullName || body.name || '').trim();
    const phone = String(body.phone || body.mobile || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const rawMessage = String(body.message || '').trim();
    const fallbackJoinMsg = isJoinNetwork
      ? [
          `Join application (${body.joinMode === 'Team' ? 'Join as a Team' : 'Join as Individual'})`,
          body.preferredCadre ? `Selection: ${String(body.preferredCadre).trim()}` : '',
          body.teamName ? `Team: ${String(body.teamName).trim()}` : '',
        ]
          .filter(Boolean)
          .join(' — ')
      : '';
    const message = rawMessage || fallbackJoinMsg;

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid 10-15 digit phone number.' });
      return;
    }
    if (isJoinNetwork) {
      if (email && !isValidEmail(email)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
    } else if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (message.length < 4) {
      res.status(400).json({ error: 'Please add a short enquiry message.' });
      return;
    }

    const projectSlugOrVal = String(body.interestedProperty || body.interestedProject || '').trim();
    let matchedProp = null;
    if (projectSlugOrVal && projectSlugOrVal !== 'general') {
      matchedProp = await Property.findOne({
        slug: projectSlugOrVal.toLowerCase(),
        isArchived: false,
      }).select('_id slug title');
    }

    const created = await Enquiry.create({
      customerName,
      phone,
      email,
      interestedPropertyId: matchedProp?._id || null,
      interestedPropertySlug: matchedProp?.slug || (projectSlugOrVal === 'general' ? '' : projectSlugOrVal),
      interestedPropertyTitle:
        matchedProp?.title ||
        String(body.interestedPropertyTitle || '').trim() ||
        'General / All Visakhapatnam Projects',
      interestedPlotNumber: String(body.interestedPlot || '').trim(),
      enquiryType:
        body.formType === 'join-network'
          ? 'Join Network'
          : body.enquiryType || 'Plot Enquiry',
      preferredPlotSize: String(body.preferredPlotSize || '').trim(),
      areaOfInterest: String(body.areaOfInterest || '').trim(),
      experience: String(body.experience || '').trim(),
      joinMode:
        body.joinMode === 'Team' || body.joinMode === 'Individual' ? body.joinMode : '',
      teamName: String(body.teamName || '').trim(),
      teamSize: String(body.teamSize || '').trim(),
      preferredCadre: String(body.preferredCadre || '').trim(),
      message,
      enquiryDate: new Date(),
      status: 'New',
    });

    res.status(201).json({
      ok: true,
      id: String(created._id),
      message: 'Your enquiry has been received by Grace SRK Builders & Developers.',
    });
  })
);

// POST /api/site-visits — public Schedule a Site Visit submission
router.post(
  '/site-visits',
  publicFormRateLimiter,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const customerName = String(body.customerName || body.fullName || body.name || '').trim();
    const phone = String(body.phone || body.mobile || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const preferredVisitDate = String(body.preferredVisitDate || '').trim();
    const preferredTime = String(body.preferredTime || 'Morning (10:00 AM – 12:30 PM)').trim();
    const message = String(body.message || '').trim();

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid 10-15 digit phone number.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    const projectSlugOrVal = String(
      body.propertySlug || body.interestedProject || ''
    ).trim();
    let matchedProp = null;
    if (projectSlugOrVal && projectSlugOrVal !== 'general') {
      matchedProp = await Property.findOne({
        slug: projectSlugOrVal.toLowerCase(),
        isArchived: false,
      }).select('_id slug title');
    }

    const created = await SiteVisitRequest.create({
      customerName,
      phone,
      email,
      propertyId: matchedProp?._id || null,
      propertySlug: matchedProp?.slug || '',
      propertyTitle:
        matchedProp?.title ||
        String(body.propertyTitle || '').trim() ||
        'General Visakhapatnam Site Visit',
      interestedPlotNumber: String(body.interestedPlot || '').trim(),
      preferredVisitDate,
      preferredTime,
      message,
      status: 'Pending',
    });

    res.status(201).json({
      ok: true,
      id: String(created._id),
      message: 'Your site visit request has been registered with Grace SRK.',
    });
  })
);

export default router;
