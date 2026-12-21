import { Router } from 'express';
import { Types } from 'mongoose';
import { Property } from '../models/Property.js';
import { Plot, PlotAvailability } from '../models/Plot.js';
import {
  AuthenticatedRequest,
  asyncHandler,
  requireAuth,
  requireRole,
  validateObjectId,
} from '../middleware/auth.js';
import {
  ensureUniqueSlug,
  recomputePropertyPlotStats,
  slugifyText,
} from '../utils/propertySync.js';
import {
  computeRingBounds,
  computeRingCentroidLocal,
  createGridCellPolygon,
} from '../utils/plotGeometry.js';
import { recordActivity } from '../utils/activityLogger.js';
import { normalizeAmenityIconKey } from '../../lib/amenityIconKeys.js';
import {
  isValidBrochureUrl,
  isValidGoogleMapsUrl,
  isValidPropertyImageUrl,
  parseYouTubeUrl,
} from '../../lib/propertyMediaValidation.js';
import {
  hasPropertyOrPlotOffer,
  normalizeDisplayOrder,
  sortPropertiesOfferFirst,
} from '../../lib/propertyOrder.js';

const router = Router();
router.use(requireAuth);

const GOOGLE_MAPS_LAT_LNG_PATTERNS: RegExp[] = [
  /!3d([-+]?\d+(?:\.\d+)?)!4d([-+]?\d+(?:\.\d+)?)/i,
  /@([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)/i,
  /[?&](?:q|ll|center|destination|saddr|daddr)=([-+]?\d+(?:\.\d+)?)(?:%2C|,)\s*([-+]?\d+(?:\.\d+)?)/i,
  /\/(?:search|dir|place)\/([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)/i,
];

function extractLatLngFromString(raw: string): { lat: number; lng: number } | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  for (const rx of GOOGLE_MAPS_LAT_LNG_PATTERNS) {
    const m = s.match(rx);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 85 && Math.abs(lng) <= 180) {
        return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
      }
    }
  }
  return null;
}

function isApprovedGoogleMapsHost(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const h = u.hostname.toLowerCase();
    return (
      h === 'maps.app.goo.gl' ||
      h === 'goo.gl' ||
      h === 'maps.google.com' ||
      h === 'maps.google.co.in' ||
      h === 'google.com' ||
      h === 'www.google.com' ||
      h === 'google.co.in' ||
      h === 'www.google.co.in'
    );
  } catch {
    return false;
  }
}

// POST /api/admin/properties/resolve-google-maps — extract or follow short Google Maps links safely
router.post(
  '/resolve-google-maps',
  asyncHandler(async (req, res) => {
    const raw = String(req.body?.url || req.body?.input || '').trim();
    if (!raw) {
      res.status(400).json({ error: 'Provide a Google Maps link or coordinates.' });
      return;
    }

    const direct = extractLatLngFromString(raw);
    if (direct) {
      res.json({ lat: direct.lat, lng: direct.lng, resolvedUrl: raw });
      return;
    }

    if (!isValidGoogleMapsUrl(raw) || !isApprovedGoogleMapsHost(raw)) {
      res.status(400).json({
        error: 'Only valid Google Maps URLs (google.com/maps, maps.google.com, maps.app.goo.gl) are supported.',
      });
      return;
    }

    try {
      const upstream = await fetch(raw, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(8000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; GraceSRK-GeoResolver/1.0)',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      const finalUrl = upstream.url || raw;
      if (!isApprovedGoogleMapsHost(finalUrl)) {
        res.status(400).json({ error: 'Resolved redirect left approved Google Maps hosts.' });
        return;
      }
      const fromFinalUrl = extractLatLngFromString(finalUrl);
      if (fromFinalUrl) {
        res.json({ lat: fromFinalUrl.lat, lng: fromFinalUrl.lng, resolvedUrl: finalUrl });
        return;
      }

      const bodySlice = (await upstream.text()).slice(0, 180_000);
      const fromHtml =
        extractLatLngFromString(bodySlice) ||
        (() => {
          const metaMatch = bodySlice.match(
            /center=([-+]?\d+(?:\.\d+)?)(?:%2C|,)\s*([-+]?\d+(?:\.\d+)?)/i
          );
          if (!metaMatch) return null;
          const lat = Number(metaMatch[1]);
          const lng = Number(metaMatch[2]);
          return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 85 && Math.abs(lng) <= 180
            ? { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) }
            : null;
        })();

      if (fromHtml) {
        res.json({ lat: fromHtml.lat, lng: fromHtml.lng, resolvedUrl: finalUrl });
        return;
      }

      res.status(400).json({
        error:
          'Could not extract exact pin coordinates from this Google Maps link. Drop a pin in Google Maps and copy the full Share link or coordinates.',
      });
    } catch {
      res.status(502).json({
        error: 'Unable to contact Google Maps right now. Paste exact coordinates or try a full google.com/maps link.',
      });
    }
  })
);

function parseStringArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function sanitizePropertyInput(
  body: Record<string, unknown>,
  role: string,
  existingVerification?: string
) {
  const title = body.title !== undefined ? String(body.title).trim() : undefined;
  const location = body.location !== undefined ? String(body.location).trim() : undefined;
  const locality = body.locality !== undefined ? String(body.locality).trim() : undefined;
  const city = body.city !== undefined ? String(body.city).trim() : undefined;
  const state = body.state !== undefined ? String(body.state).trim() : undefined;
  const pincode = body.pincode !== undefined ? String(body.pincode).trim() : undefined;

  const totalPlots =
    body.totalPlots !== undefined && body.totalPlots !== '' ? Number(body.totalPlots) : undefined;
  if (totalPlots !== undefined && (Number.isNaN(totalPlots) || totalPlots < 0)) {
    throw new Error('Total Number of Plots cannot be negative.');
  }

  const priceMin =
    body.priceMin !== undefined && body.priceMin !== '' && body.priceMin !== null
      ? Number(body.priceMin)
      : null;
  const priceMax =
    body.priceMax !== undefined && body.priceMax !== '' && body.priceMax !== null
      ? Number(body.priceMax)
      : null;
  if ((priceMin !== null && priceMin < 0) || (priceMax !== null && priceMax < 0)) {
    throw new Error('Price values cannot be negative.');
  }

  // Enforce approval rule: never auto-verify, and only Admin/Super Admin may confirm Verified
  const incomingApproval = (body.approvalDetails || {}) as Record<string, unknown>;
  const requestedStatus = incomingApproval.verificationStatus
    ? String(incomingApproval.verificationStatus)
    : existingVerification || 'Details Coming Soon';

  if (requestedStatus === 'Verified' && role !== 'Super Admin' && role !== 'Admin') {
    throw new Error('Only Admin or Super Admin may mark regulatory approval details as Verified.');
  }
  if (requestedStatus === 'Verified' && !String(incomingApproval.approvalNumber || '').trim()) {
    throw new Error('Verified approval requires an official approval / permit reference number.');
  }

  const out: Record<string, unknown> = {};
  if (title !== undefined) out.title = title;
  if (location !== undefined) out.location = location;
  if (locality !== undefined) out.locality = locality;
  if (city !== undefined) out.city = city;
  if (state !== undefined) out.state = state;
  if (pincode !== undefined) out.pincode = pincode;
  if (body.corridorFilter !== undefined) {
    out.corridorFilter = String(body.corridorFilter).trim() || locality || city || 'Visakhapatnam';
  } else if (locality) {
    out.corridorFilter = locality;
  }
  if (body.category !== undefined) out.category = body.category;
  if (body.shortIntro !== undefined) {
    const unifiedDesc = String(body.shortIntro).trim();
    out.shortIntro = unifiedDesc;
    if (body.description === undefined && !Array.isArray(body.overview)) {
      out.description = unifiedDesc;
      out.overview = unifiedDesc
        .split(/\r?\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  if (body.description !== undefined) {
    out.description = String(body.description).trim();
    if (!body.overview) {
      out.overview = String(body.description)
        .split(/\r?\n\r?\n|\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  if (Array.isArray(body.overview)) {
    out.overview = body.overview.map((s) => String(s).trim()).filter(Boolean);
  }
  if (body.mapIntegration !== undefined) {
    const mp = body.mapIntegration as Record<string, unknown>;
    const rawLat =
      mp.latitude !== '' && mp.latitude !== null && mp.latitude !== undefined
        ? Number(mp.latitude)
        : null;
    const rawLng =
      mp.longitude !== '' && mp.longitude !== null && mp.longitude !== undefined
        ? Number(mp.longitude)
        : null;
    if (
      (rawLat !== null && (!Number.isFinite(rawLat) || rawLat < -85 || rawLat > 85)) ||
      (rawLng !== null && (!Number.isFinite(rawLng) || rawLng < -180 || rawLng > 180))
    ) {
      throw new Error('Latitude (-85..85) and Longitude (-180..180) must be valid coordinates.');
    }
    const mapsLinkRaw = mp.googleMapsLink ? String(mp.googleMapsLink).trim() : '';
    if (mapsLinkRaw && !isValidGoogleMapsUrl(mapsLinkRaw)) {
      throw new Error(
        'Enter a valid Google Maps location URL (google.com/maps, maps.google.com, or maps.app.goo.gl).'
      );
    }
    const mapsEmbedRaw = mp.googleMapsEmbedUrl ? String(mp.googleMapsEmbedUrl).trim() : '';
    if (mapsEmbedRaw && !isValidGoogleMapsUrl(mapsEmbedRaw)) {
      throw new Error('Enter a valid Google Maps embed URL.');
    }
    out.mapIntegration = {
      latitude: rawLat !== null ? Number(rawLat.toFixed(7)) : null,
      longitude: rawLng !== null ? Number(rawLng.toFixed(7)) : null,
      googleMapsEmbedUrl: mapsEmbedRaw || null,
      googleMapsLink: mapsLinkRaw || null,
      regionSummary: String(mp.regionSummary || location || '').trim(),
    };
  }
  if (body.totalLandArea !== undefined) {
    out.totalLandArea = String(body.totalLandArea).trim() || 'Details Coming Soon';
    out.totalExtentNote = out.totalLandArea;
  }
  if (totalPlots !== undefined) out.totalPlots = totalPlots;
  if (body.plotSizeOptions !== undefined) {
    out.plotSizeOptions = String(body.plotSizeOptions).trim() || 'Details Coming Soon';
    out.plotDimensionsSummary = out.plotSizeOptions;
    out.availablePlotSizes = out.plotSizeOptions;
  }
  if (body.plotDimensionsSummary !== undefined) {
    out.plotDimensionsSummary = String(body.plotDimensionsSummary).trim() || 'Details Coming Soon';
  }
  if (body.availablePlotSizes !== undefined) {
    out.availablePlotSizes = String(body.availablePlotSizes).trim() || 'Details Coming Soon';
  }
  if (body.plotSizeTier !== undefined) out.plotSizeTier = body.plotSizeTier;
  if (body.priceDisplay !== undefined) {
    out.priceDisplay = String(body.priceDisplay).trim() || 'Details Coming Soon';
  }
  if (body.priceMin !== undefined) out.priceMin = priceMin;
  if (body.priceMax !== undefined) out.priceMax = priceMax;
  if (body.developmentStatus !== undefined) out.developmentStatus = body.developmentStatus;
  if (body.availabilityStatus !== undefined) out.availabilityStatus = body.availabilityStatus;
  if (body.featured !== undefined) out.featured = Boolean(body.featured);
  if (body.displayOrder !== undefined) out.displayOrder = normalizeDisplayOrder(body.displayOrder);
  if (body.isPublished !== undefined) out.isPublished = Boolean(body.isPublished);
  if (body.isSampleConcept !== undefined) out.isSampleConcept = Boolean(body.isSampleConcept);
  if (body.sampleNotice !== undefined) out.sampleNotice = String(body.sampleNotice).trim();
  if (body.heroImage !== undefined) {
    out.heroImage = String(body.heroImage).trim() || '/images/hero-plotted-layout.jpg';
  }
  if (body.heroImageCaption !== undefined) out.heroImageCaption = String(body.heroImageCaption).trim();
  if (body.isIllustrativeMedia !== undefined) {
    out.isIllustrativeMedia = Boolean(body.isIllustrativeMedia);
  }
  if (body.brochureUrl !== undefined) {
    const rawBrochure = body.brochureUrl ? String(body.brochureUrl).trim() : '';
    if (rawBrochure && !isValidBrochureUrl(rawBrochure)) {
      throw new Error('Brochure URL must be a valid HTTPS/HTTP or uploaded PDF path.');
    }
    out.brochureUrl = rawBrochure || null;
  }
  if (body.brochureName !== undefined) {
    out.brochureName = String(body.brochureName || '').trim().slice(0, 180);
  }
  if (body.brochureSizeBytes !== undefined) {
    const sz =
      body.brochureSizeBytes !== null && body.brochureSizeBytes !== ''
        ? Number(body.brochureSizeBytes)
        : null;
    out.brochureSizeBytes = sz !== null && Number.isFinite(sz) && sz >= 0 ? sz : null;
  }
  if (body.brochurePublicId !== undefined) {
    out.brochurePublicId = body.brochurePublicId ? String(body.brochurePublicId).trim() : null;
  }
  if (body.youtubeVideoUrl !== undefined) {
    const rawYt = body.youtubeVideoUrl ? String(body.youtubeVideoUrl).trim() : '';
    if (!rawYt) {
      out.youtubeVideoUrl = null;
    } else {
      const parsedYt = parseYouTubeUrl(rawYt);
      if (!parsedYt) {
        throw new Error(
          'Only valid YouTube URLs are supported (youtube.com/watch, youtu.be, or YouTube Shorts). Vimeo, Facebook, Instagram, and direct video files are rejected.'
        );
      }
      out.youtubeVideoUrl = parsedYt.watchUrl;
    }
  }
  if (body.layoutPlan !== undefined) {
    const lp = body.layoutPlan as Record<string, unknown>;
    out.layoutPlan = {
      status: lp.imageUrl ? 'Available' : lp.status || 'Details Coming Soon',
      imageUrl: lp.imageUrl ? String(lp.imageUrl).trim() : null,
      caption: String(lp.caption || 'Master layout plan details').trim(),
      dimensionsNote: String(lp.dimensionsNote || '').trim(),
    };
  }
  const sanitizePhotoList = (items: unknown[]) =>
    items
      .map((item, idx) => {
        const g = (item || {}) as Record<string, unknown>;
        return {
          url: String(g.url || g.src || '').trim(),
          alt: String(g.alt || '').trim(),
          caption: String(g.caption || '').trim(),
          isIllustrative: Boolean(g.isIllustrative),
          order: Number(g.order ?? idx),
        };
      })
      .filter((g) => g.url);

  if (Array.isArray(body.gallery)) {
    out.gallery = sanitizePhotoList(body.gallery);
  }
  if (Array.isArray(body.developmentPhotos)) {
    out.developmentPhotos = sanitizePhotoList(body.developmentPhotos);
  }
  if (Array.isArray(body.beforeAfterComparisons)) {
    const cleanedPairs = [];
    for (let idx = 0; idx < body.beforeAfterComparisons.length; idx++) {
      const row = body.beforeAfterComparisons[idx] as Record<string, unknown>;
      const beforeImageUrl = String(row?.beforeImageUrl || '').trim();
      const afterImageUrl = String(row?.afterImageUrl || '').trim();
      if (!beforeImageUrl && !afterImageUrl) continue;
      if (!beforeImageUrl || !afterImageUrl) {
        throw new Error(
          `Before & After Pair #${idx + 1} requires both a Before photo and an After photo.`
        );
      }
      if (!isValidPropertyImageUrl(beforeImageUrl) || !isValidPropertyImageUrl(afterImageUrl)) {
        throw new Error(
          `Before & After Pair #${idx + 1} must use valid uploaded or HTTP(S) image URLs.`
        );
      }
      cleanedPairs.push({
        beforeImageUrl,
        afterImageUrl,
        beforeLabel: String(row?.beforeLabel || 'Before Development').trim() || 'Before Development',
        afterLabel: String(row?.afterLabel || 'After Development').trim() || 'After Development',
        caption: String(row?.caption || '').trim(),
        order: Number(row?.order ?? cleanedPairs.length),
      });
    }
    out.beforeAfterComparisons = cleanedPairs;
  }
  if (Array.isArray(body.amenityItems)) {
    const cleanedAmenityItems = body.amenityItems
      .map((item: unknown) => {
        const row = (item || {}) as Record<string, unknown>;
        const rawImg = row.imageUrl ? String(row.imageUrl).trim() : '';
        if (rawImg && !isValidPropertyImageUrl(rawImg)) {
          throw new Error(`Invalid amenity photo URL "${rawImg}". Upload or pick a valid image.`);
        }
        return {
          label: String(row.label || '').trim(),
          icon: normalizeAmenityIconKey(row.icon),
          imageUrl: rawImg,
        };
      })
      .filter((row) => row.label);
    out.amenityItems = cleanedAmenityItems;
    out.amenities = cleanedAmenityItems.map((row) => row.label);
  } else if (body.amenities !== undefined) {
    const labels = parseStringArray(body.amenities);
    out.amenities = labels;
    out.amenityItems = labels.map((label) => ({ label, icon: 'auto', imageUrl: '' }));
  }
  if (Array.isArray(body.infrastructureDetails)) {
    out.infrastructureDetails = body.infrastructureDetails
      .map((i) => {
        const row = i as Record<string, unknown>;
        return {
          title: String(row.title || '').trim(),
          specification: String(row.specification || '').trim(),
        };
      })
      .filter((i) => i.title && i.specification);
  }
  if (body.approvalDetails !== undefined) {
    out.approvalDetails = {
      authority: String(incomingApproval.authority || 'Details Coming Soon').trim(),
      verificationStatus: requestedStatus === 'Verified' ? 'Verified' : 'Details Coming Soon',
      approvalNumber:
        requestedStatus === 'Verified'
          ? String(incomingApproval.approvalNumber || '').trim()
          : null,
      note: String(
        incomingApproval.note ||
          'Grace SRK publishes official approvals only after administrative verification.'
      ).trim(),
      verifiedAt: requestedStatus === 'Verified' ? new Date() : null,
    };
  }
  if (Array.isArray(body.locationConnectivity)) {
    out.locationConnectivity = body.locationConnectivity
      .map((c) => {
        const item = c as Record<string, unknown>;
        return {
          label: String(item.label || '').trim(),
          detail: String(item.detail || '').trim(),
          verified: Boolean(item.verified),
        };
      })
      .filter((c) => Boolean(c.label));
  }
  if (Array.isArray(body.locationHighlightImages)) {
    const cleanedLocationImgs = [];
    for (let idx = 0; idx < body.locationHighlightImages.length; idx++) {
      const row = body.locationHighlightImages[idx] as Record<string, unknown>;
      const url = String(row?.url || '').trim();
      if (!url) continue;
      if (!isValidPropertyImageUrl(url)) {
        throw new Error(
          `Location Highlight Image #${idx + 1} must use a valid uploaded or HTTP(S) image URL.`
        );
      }
      cleanedLocationImgs.push({
        url,
        label: String(row?.label || '').trim(),
        order: Number(row?.order ?? cleanedLocationImgs.length),
      });
    }
    out.locationHighlightImages = cleanedLocationImgs;
  }
  if (body.seoTitle !== undefined) out.seoTitle = String(body.seoTitle).trim();
  if (body.seoDescription !== undefined) out.seoDescription = String(body.seoDescription).trim();
  if (body.whatsappInquiryText !== undefined) {
    out.whatsappInquiryText = String(body.whatsappInquiryText).trim();
  }
  if (body.offerTag !== undefined) out.offerTag = String(body.offerTag).trim().slice(0, 60);
  if (body.offerDetails !== undefined) out.offerDetails = String(body.offerDetails).trim().slice(0, 600);

  return out;
}

async function getActiveOfferPlotPropertyIdSet(): Promise<Set<string>> {
  const offerPlotPropertyIds = await Plot.distinct('propertyId', {
    isArchived: false,
    availabilityStatus: { $ne: 'Blocked' },
    $or: [{ offerTag: { $regex: /\S/ } }, { offerDetails: { $regex: /\S/ } }],
  });
  return new Set(offerPlotPropertyIds.map((pid) => String(pid)));
}

// GET /api/admin/properties
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 10)));
    const search = String(req.query.search || '').trim();
    const location = String(req.query.location || '').trim();
    const category = String(req.query.category || '').trim();
    const developmentStatus = String(req.query.developmentStatus || '').trim();
    const availabilityStatus = String(req.query.availabilityStatus || '').trim();
    const archivedParam = String(req.query.archived || 'false').trim();
    const sortParam = String(req.query.sort || 'order').trim();

    const query: Record<string, unknown> = {};
    if (archivedParam === 'false') query.isArchived = false;
    else if (archivedParam === 'true') query.isArchived = true;

    if (category && category !== 'All') query.category = category;
    if (developmentStatus && developmentStatus !== 'All') {
      query.developmentStatus = developmentStatus;
    }
    if (availabilityStatus && availabilityStatus !== 'All') {
      query.availabilityStatus = availabilityStatus;
    }
    if (location && location !== 'All') {
      const rx = new RegExp(location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$and = [
        ...(Array.isArray(query.$and) ? query.$and : []),
        { $or: [{ location: rx }, { locality: rx }, { city: rx }, { corridorFilter: rx }] },
      ];
    }
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$and = [
        ...(Array.isArray(query.$and) ? query.$and : []),
        { $or: [{ title: rx }, { slug: rx }, { location: rx }, { locality: rx }] },
      ];
    }

    const [offerPidSet, activeOrderDocs, locationsList] = await Promise.all([
      getActiveOfferPlotPropertyIdSet(),
      Property.find({ isArchived: false })
        .select('_id offerTag offerDetails displayOrder featured createdAt')
        .lean(),
      Property.distinct('location', { isArchived: false }),
    ]);

    const resolveOffer = (doc: {
      _id: unknown;
      offerTag?: string | null;
      offerDetails?: string | null;
    }) => hasPropertyOrPlotOffer(doc, undefined) || offerPidSet.has(String(doc._id));

    const canonicalActive = sortPropertiesOfferFirst(activeOrderDocs, resolveOffer);
    const offerGroupDocs = canonicalActive.filter((doc) => resolveOffer(doc));
    const standardGroupDocs = canonicalActive.filter((doc) => !resolveOffer(doc));

    const slotMetaById = new Map<
      string,
      {
        websiteSlot: number;
        hasEffectiveOffer: boolean;
        hasPlotOffer: boolean;
        groupIndex: number;
        groupTotal: number;
      }
    >();

    offerGroupDocs.forEach((doc, idx) => {
      const idStr = String(doc._id);
      slotMetaById.set(idStr, {
        websiteSlot: idx + 1,
        hasEffectiveOffer: true,
        hasPlotOffer: offerPidSet.has(idStr),
        groupIndex: idx,
        groupTotal: offerGroupDocs.length,
      });
    });

    standardGroupDocs.forEach((doc, idx) => {
      const idStr = String(doc._id);
      slotMetaById.set(idStr, {
        websiteSlot: offerGroupDocs.length + idx + 1,
        hasEffectiveOffer: false,
        hasPlotOffer: false,
        groupIndex: idx,
        groupTotal: standardGroupDocs.length,
      });
    });

    let items: Array<Record<string, unknown>>;
    let total: number;

    if (sortParam === 'order') {
      const allMatched = await Property.find(query)
        .sort({ featured: -1, createdAt: 1 })
        .lean();
      const sortedAll = sortPropertiesOfferFirst(allMatched, resolveOffer);
      total = sortedAll.length;
      items = sortedAll.slice(
        (page - 1) * limit,
        page * limit
      ) as unknown as Array<Record<string, unknown>>;
    } else {
      const sortSpec: Record<string, 1 | -1> =
        sortParam === 'oldest'
          ? { createdAt: 1 }
          : sortParam === 'updated'
            ? { updatedAt: -1 }
            : { createdAt: -1 };
      const [pagedItems, count] = await Promise.all([
        Property.find(query)
          .sort(sortSpec)
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Property.countDocuments(query),
      ]);
      items = pagedItems as unknown as Array<Record<string, unknown>>;
      total = count;
    }

    const enrichedItems = items.map((item) => {
      const idStr = String(item._id);
      const meta = slotMetaById.get(idStr);
      return {
        ...item,
        displayOrder: normalizeDisplayOrder(item.displayOrder),
        websiteSlot: meta?.websiteSlot ?? null,
        hasEffectiveOffer: meta?.hasEffectiveOffer ?? false,
        hasPlotOffer: meta?.hasPlotOffer ?? false,
        groupIndex: meta?.groupIndex ?? 0,
        groupTotal: meta?.groupTotal ?? 1,
      };
    });

    res.json({
      properties: enrichedItems,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
      locations: locationsList.filter(Boolean).sort(),
    });
  })
);

// PUT /api/admin/properties/reorder — update website showcase displayOrder (Offer lands always precede normal lands)
router.put(
  '/reorder',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as {
      propertyId?: string;
      action?: 'first' | 'up' | 'down' | 'last';
      orderedIds?: string[];
    };

    if (Array.isArray(body.orderedIds) && body.orderedIds.length > 0) {
      const validIds = body.orderedIds.filter((id) => Types.ObjectId.isValid(String(id)));
      if (validIds.length === 0) {
        res.status(400).json({ error: 'orderedIds must contain valid property IDs.' });
        return;
      }
      await Property.bulkWrite(
        validIds.map((id, idx) => ({
          updateOne: {
            filter: { _id: new Types.ObjectId(id) },
            update: { $set: { displayOrder: idx + 1, updatedBy: req.admin!.id } },
          },
        }))
      );
      await recordActivity({
        admin: req.admin,
        action: 'UPDATE',
        collectionName: 'Properties',
        summary: `Updated display sequence for ${validIds.length} properties`,
      });
      res.json({ message: 'Property display order saved.' });
      return;
    }

    const propertyId = String(body.propertyId || '').trim();
    const action = body.action;
    if (!Types.ObjectId.isValid(propertyId) || !action || !['first', 'up', 'down', 'last'].includes(action)) {
      res.status(400).json({ error: 'Valid propertyId and action (first, up, down, last) are required.' });
      return;
    }

    const [activeDocs, offerPidSet] = await Promise.all([
      Property.find({ isArchived: false })
        .select('_id title offerTag offerDetails displayOrder featured createdAt')
        .lean(),
      getActiveOfferPlotPropertyIdSet(),
    ]);

    const resolveOffer = (doc: {
      _id: unknown;
      offerTag?: string | null;
      offerDetails?: string | null;
    }) => hasPropertyOrPlotOffer(doc, undefined) || offerPidSet.has(String(doc._id));

    const canonical = sortPropertiesOfferFirst(activeDocs, resolveOffer);
    const offerGroup = canonical.filter((doc) => resolveOffer(doc));
    const standardGroup = canonical.filter((doc) => !resolveOffer(doc));

    let targetGroup = offerGroup;
    let currentIdx = offerGroup.findIndex((doc) => String(doc._id) === propertyId);
    let groupLabel = 'Offer Lands';

    if (currentIdx === -1) {
      targetGroup = standardGroup;
      currentIdx = standardGroup.findIndex((doc) => String(doc._id) === propertyId);
      groupLabel = 'Standard Lands';
    }

    if (currentIdx === -1) {
      res.status(404).json({ error: 'Active property not found for reordering.' });
      return;
    }

    const [movedDoc] = targetGroup.splice(currentIdx, 1);
    let nextIdx = currentIdx;
    if (action === 'first') nextIdx = 0;
    else if (action === 'up') nextIdx = Math.max(0, currentIdx - 1);
    else if (action === 'down') nextIdx = Math.min(targetGroup.length, currentIdx + 1);
    else if (action === 'last') nextIdx = targetGroup.length;

    targetGroup.splice(nextIdx, 0, movedDoc);

    const combined = [...offerGroup, ...standardGroup];
    await Property.bulkWrite(
      combined.map((doc, idx) => ({
        updateOne: {
          filter: { _id: doc._id },
          update: { $set: { displayOrder: idx + 1, updatedBy: req.admin!.id } },
        },
      }))
    );

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'Properties',
      recordId: movedDoc._id,
      recordLabel: movedDoc.title,
      summary: `Reordered "${movedDoc.title}" (${action}) inside ${groupLabel}`,
    });

    res.json({
      message: `Updated position for "${movedDoc.title}" within ${groupLabel}.`,
      movedId: propertyId,
      action,
    });
  })
);

// GET /api/admin/properties/:id
router.get(
  '/:id',
  validateObjectId('id'),
  asyncHandler(async (req, res) => {
    const property = await Property.findById(req.params.id).lean();
    if (!property) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    const plotCount = await Plot.countDocuments({ propertyId: property._id, isArchived: false });
    res.json({ property: { ...property, totalPlots: plotCount }, plotCount });
  })
);

// POST /api/admin/properties
router.post(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const title = String(body.title || '').trim();
    const location = String(body.location || '').trim();

    if (!title || title.length < 2) {
      res.status(400).json({ error: 'Project Name is required (minimum 2 characters).' });
      return;
    }
    if (!location) {
      res.status(400).json({ error: 'Project Location is required.' });
      return;
    }
    if (!String(body.shortIntro || '').trim()) {
      res.status(400).json({ error: 'Short Description is required.' });
      return;
    }

    let fields: Record<string, unknown>;
    try {
      fields = sanitizePropertyInput(body, req.admin!.role);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Validation failed.' });
      return;
    }

    const requestedSlug = String(body.slug || '').trim() || slugifyText(title);
    const uniqueSlug = await ensureUniqueSlug(requestedSlug);

    if (
      fields.approvalDetails &&
      (fields.approvalDetails as Record<string, unknown>).verificationStatus === 'Verified'
    ) {
      (fields.approvalDetails as Record<string, unknown>).verifiedBy = req.admin!.id;
    }

    const mpFields = fields.mapIntegration as
      | { latitude?: number | null; longitude?: number | null }
      | undefined;
    if (
      mpFields &&
      typeof mpFields.latitude === 'number' &&
      typeof mpFields.longitude === 'number' &&
      Number.isFinite(mpFields.latitude) &&
      Number.isFinite(mpFields.longitude)
    ) {
      fields.ventureGeo = {
        enabled: true,
        anchor: {
          lat: Number(mpFields.latitude.toFixed(7)),
          lng: Number(mpFields.longitude.toFixed(7)),
          bearingDeg: 0,
          label: title,
        },
        roads: [],
        parks: [],
        amenities: [],
        ventureBounds: null,
        sourceType: 'manual',
        sourceName: '',
      };
    }

    const created = await Property.create({
      ...fields,
      totalPlots: 0,
      slug: uniqueSlug,
      createdBy: req.admin!.id,
      updatedBy: req.admin!.id,
    });

    await recordActivity({
      admin: req.admin,
      action: 'CREATE',
      collectionName: 'Properties',
      recordId: created._id,
      recordLabel: created.title,
      summary: `Created property "${created.title}" (${created.developmentStatus}, ${created.availabilityStatus})`,
    });

    res.status(201).json({ property: created, message: 'Property created cleanly.' });
  })
);

// PUT /api/admin/properties/:id
router.put(
  '/:id',
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const existing = await Property.findById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    let fields: Record<string, unknown>;
    try {
      fields = sanitizePropertyInput(
        body,
        req.admin!.role,
        existing.approvalDetails?.verificationStatus
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Validation failed.' });
      return;
    }

    if (body.title !== undefined && !String(body.title).trim()) {
      res.status(400).json({ error: 'Project Name cannot be empty.' });
      return;
    }
    if (body.location !== undefined && !String(body.location).trim()) {
      res.status(400).json({ error: 'Location cannot be empty.' });
      return;
    }

    if (body.slug && String(body.slug).trim().toLowerCase() !== existing.slug) {
      fields.slug = await ensureUniqueSlug(String(body.slug), String(existing._id));
    }

    if (
      fields.approvalDetails &&
      (fields.approvalDetails as Record<string, unknown>).verificationStatus === 'Verified'
    ) {
      (fields.approvalDetails as Record<string, unknown>).verifiedBy = req.admin!.id;
    }

    const livePlotCount = await Plot.countDocuments({ propertyId: existing._id, isArchived: false });
    fields.totalPlots = livePlotCount;

    Object.assign(existing, fields);
    const mpUpdated = fields.mapIntegration as
      | { latitude?: number | null; longitude?: number | null }
      | undefined;
    let relocatedPlots = false;
    if (
      mpUpdated &&
      typeof mpUpdated.latitude === 'number' &&
      typeof mpUpdated.longitude === 'number' &&
      Number.isFinite(mpUpdated.latitude) &&
      Number.isFinite(mpUpdated.longitude)
    ) {
      const nextLat = Number(mpUpdated.latitude.toFixed(7));
      const nextLng = Number(mpUpdated.longitude.toFixed(7));
      const prevLat = existing.ventureGeo?.anchor?.lat;
      const prevLng = existing.ventureGeo?.anchor?.lng;
      relocatedPlots =
        prevLat === undefined ||
        prevLng === undefined ||
        Math.abs(prevLat - nextLat) > 1e-6 ||
        Math.abs(prevLng - nextLng) > 1e-6;

      if (!existing.ventureGeo) {
        existing.ventureGeo = {
          enabled: true,
          anchor: {
            lat: nextLat,
            lng: nextLng,
            bearingDeg: 0,
            label: existing.title,
          },
          roads: [],
          parks: [],
          amenities: [],
          ventureBounds: null,
          sourceType: 'manual',
          sourceName: '',
        };
      } else {
        existing.ventureGeo.anchor = {
          lat: nextLat,
          lng: nextLng,
          bearingDeg: existing.ventureGeo.anchor?.bearingDeg ?? 0,
          scaleFactor: existing.ventureGeo.anchor?.scaleFactor ?? 1.0,
          label: existing.title,
        };
        if (relocatedPlots) {
          existing.ventureGeo.roads = (existing.ventureGeo.roads || []).map((r: any) => ({
            ...r,
            isRealGeoCRS: false,
          }));
          existing.ventureGeo.parks = (existing.ventureGeo.parks || []).map((pk: any) => ({
            ...pk,
            isRealGeoCRS: false,
          }));
          existing.ventureGeo.amenities = (existing.ventureGeo.amenities || []).map((a: any) => ({
            ...a,
            isRealGeoCRS: false,
          }));
        }
      }
      existing.markModified('ventureGeo');
    }
    existing.updatedBy = req.admin!.id as unknown as typeof existing.updatedBy;
    await existing.save();

    if (relocatedPlots) {
      await Plot.updateMany({ propertyId: existing._id }, { $set: { isRealGeoCRS: false } });
    }

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'Properties',
      recordId: existing._id,
      recordLabel: existing.title,
      summary: `Updated property "${existing.title}"`,
    });

    res.json({ property: existing, message: 'Property updated cleanly.' });
  })
);

// POST /api/admin/properties/:id/duplicate
router.post(
  '/:id/duplicate',
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const src = await Property.findById(req.params.id).lean();
    if (!src) {
      res.status(404).json({ error: 'Source property not found.' });
      return;
    }

    const uniqueSlug = await ensureUniqueSlug(`${src.slug}-copy`);
    const {
      _id,
      createdAt,
      updatedAt,
      archivedAt,
      plotStats,
      ...rest
    } = src;
    void _id;
    void createdAt;
    void updatedAt;
    void archivedAt;
    void plotStats;

    const duplicated = await Property.create({
      ...rest,
      title: `${src.title} (Copy)`,
      slug: uniqueSlug,
      featured: false,
      isPublished: false,
      isArchived: false,
      archivedAt: null,
      totalPlots: 0,
      approvalDetails: {
        authority: 'Details Coming Soon',
        verificationStatus: 'Details Coming Soon',
        approvalNumber: null,
        note: 'Approval status reset on duplicate; requires explicit verification before publishing.',
        verifiedBy: null,
        verifiedAt: null,
      },
      plotStats: {
        totalCount: 0,
        availableCount: 0,
        reservedCount: 0,
        soldCount: 0,
        blockedCount: 0,
      },
      createdBy: req.admin!.id,
      updatedBy: req.admin!.id,
    });

    await recordActivity({
      admin: req.admin,
      action: 'DUPLICATE',
      collectionName: 'Properties',
      recordId: duplicated._id,
      recordLabel: duplicated.title,
      summary: `Duplicated "${src.title}" into draft "${duplicated.title}"`,
    });

    res.status(201).json({ property: duplicated, message: 'Property duplicated as draft.' });
  })
);

// PATCH /api/admin/properties/:id/archive
router.patch(
  '/:id/archive',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const prop = await Property.findById(req.params.id);
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    prop.isArchived = true;
    prop.archivedAt = new Date();
    prop.updatedBy = req.admin!.id as unknown as typeof prop.updatedBy;
    await prop.save();

    await recordActivity({
      admin: req.admin,
      action: 'ARCHIVE',
      collectionName: 'Properties',
      recordId: prop._id,
      recordLabel: prop.title,
      summary: `Archived property "${prop.title}" (removed from public listings while preserving plot/enquiry records)`,
    });

    res.json({ property: prop, message: 'Property archived safely.' });
  })
);

// PATCH /api/admin/properties/:id/restore
router.patch(
  '/:id/restore',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const prop = await Property.findById(req.params.id);
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    prop.isArchived = false;
    prop.archivedAt = null;
    prop.updatedBy = req.admin!.id as unknown as typeof prop.updatedBy;
    await prop.save();

    await recordActivity({
      admin: req.admin,
      action: 'RESTORE',
      collectionName: 'Properties',
      recordId: prop._id,
      recordLabel: prop.title,
      summary: `Restored archived property "${prop.title}"`,
    });

    res.json({ property: prop, message: 'Property restored.' });
  })
);

// DELETE /api/admin/properties/:id — soft archive by default to protect plot & enquiry integrity
router.delete(
  '/:id',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const prop = await Property.findById(req.params.id);
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const permanent = req.query.permanent === 'true';
    if (permanent) {
      if (req.admin!.role !== 'Super Admin') {
        res.status(403).json({ error: 'Only Super Admin can permanently delete records.' });
        return;
      }
      const linkedPlots = await Plot.countDocuments({ propertyId: prop._id });
      if (linkedPlots > 0) {
        res.status(409).json({
          error: `Cannot permanently delete "${prop.title}" while ${linkedPlots} linked plot records exist. Use Archive instead to preserve integrity.`,
        });
        return;
      }
      await prop.deleteOne();
      await recordActivity({
        admin: req.admin,
        action: 'DELETE',
        collectionName: 'Properties',
        recordId: prop._id,
        recordLabel: prop.title,
        summary: `Permanently deleted unlinked property "${prop.title}"`,
      });
      res.json({ ok: true, deletedPermanent: true, message: 'Property deleted permanently.' });
      return;
    }

    prop.isArchived = true;
    prop.archivedAt = new Date();
    await prop.save();

    await recordActivity({
      admin: req.admin,
      action: 'ARCHIVE',
      collectionName: 'Properties',
      recordId: prop._id,
      recordLabel: prop.title,
      summary: `Archived property "${prop.title}"`,
    });

    res.json({ property: prop, message: 'Property archived safely.' });
  })
);

// PUT /api/admin/properties/:id/venture-anchor — update geographic origin/rotation on 2D & 3D GIS maps
router.put(
  '/:id/venture-anchor',
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const prop = await Property.findById(req.params.id);
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const bearingDeg = Number(req.body?.bearingDeg ?? prop.ventureGeo?.anchor?.bearingDeg ?? 0);
    const scaleRaw = Number(req.body?.scaleFactor ?? prop.ventureGeo?.anchor?.scaleFactor ?? 1.0);
    const scaleFactor =
      Number.isFinite(scaleRaw) && scaleRaw >= 0.5 && scaleRaw <= 2.0 ? Number(scaleRaw.toFixed(4)) : 1.0;
    const label =
      req.body?.label !== undefined
        ? String(req.body.label).trim()
        : prop.ventureGeo?.anchor?.label || prop.title;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -85 ||
      lat > 85 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'Valid geographic latitude (-85..85) and longitude (-180..180) required.' });
      return;
    }

    const rawCurrentVenture = prop.ventureGeo
      ? typeof (prop.ventureGeo as unknown as { toObject?: () => unknown }).toObject === 'function'
        ? ((prop.ventureGeo as unknown as { toObject: () => Record<string, unknown> }).toObject())
        : (JSON.parse(JSON.stringify(prop.ventureGeo)) as Record<string, unknown>)
      : null;

    const currentVenture = rawCurrentVenture || {
      enabled: true,
      anchor: { lat, lng, bearingDeg: 0, label: prop.title },
      roads: [],
      parks: [],
      amenities: [],
      ventureBounds: null,
      sourceType: 'manual',
      sourceName: '',
    };

    const normalizedLat = Number(lat.toFixed(7));
    const normalizedLng = Number(lng.toFixed(7));
    const normalizedBearing = Number.isFinite(bearingDeg) ? Number(bearingDeg.toFixed(2)) : 0;

    const existingCalibration =
      currentVenture.calibration && typeof currentVenture.calibration === 'object'
        ? (currentVenture.calibration as Record<string, unknown>)
        : null;

    const incomingCalibration =
      req.body?.calibration && typeof req.body.calibration === 'object'
        ? req.body.calibration
        : existingCalibration
          ? {
              ...existingCalibration,
              anchorLat: normalizedLat,
              anchorLng: normalizedLng,
              bearingDeg: normalizedBearing,
              scaleFactor,
            }
          : null;

    prop.ventureGeo = {
      ...currentVenture,
      enabled: true,
      roads: (Array.isArray(currentVenture.roads) ? currentVenture.roads : []).map((r: any) => ({
        ...r,
        isRealGeoCRS: false,
      })),
      parks: (Array.isArray(currentVenture.parks) ? currentVenture.parks : []).map((pk: any) => ({
        ...pk,
        isRealGeoCRS: false,
      })),
      amenities: (Array.isArray(currentVenture.amenities) ? currentVenture.amenities : []).map(
        (a: any) => ({ ...a, isRealGeoCRS: false })
      ),
      anchor: {
        lat: normalizedLat,
        lng: normalizedLng,
        bearingDeg: normalizedBearing,
        scaleFactor,
        label,
      },
      calibration: incomingCalibration,
    } as typeof prop.ventureGeo;
    prop.markModified('ventureGeo');

    if (!prop.mapIntegration) {
      prop.mapIntegration = {
        latitude: Number(lat.toFixed(7)),
        longitude: Number(lng.toFixed(7)),
        googleMapsEmbedUrl: null,
        googleMapsLink: null,
        regionSummary: prop.location,
      };
    } else {
      prop.mapIntegration.latitude = Number(lat.toFixed(7));
      prop.mapIntegration.longitude = Number(lng.toFixed(7));
    }
    const rawMapsLink = String(req.body?.googleMapsLink || '').trim();
    if (rawMapsLink && isValidGoogleMapsUrl(rawMapsLink)) {
      prop.mapIntegration.googleMapsLink = rawMapsLink;
    }
    prop.updatedBy = req.admin!.id as unknown as typeof prop.updatedBy;
    await prop.save();
    await Plot.updateMany({ propertyId: prop._id }, { $set: { isRealGeoCRS: false } });

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'Properties',
      recordId: prop._id,
      recordLabel: prop.title,
      summary: `Updated GIS anchor for "${prop.title}" (${lat.toFixed(5)}°N, ${lng.toFixed(5)}°E, ${bearingDeg}°)`,
    });

    res.json({ property: prop, message: 'Venture GIS anchor location updated.' });
  })
);

// POST /api/admin/properties/:id/venture-layout — import GeoJSON layout OR generate grid geometry for existing plots
router.post(
  '/:id/venture-layout',
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const prop = await Property.findById(req.params.id);
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const generateGridForExisting = Boolean(body.generateGridForExisting);
    const replaceExisting = Boolean(body.replaceExisting);

    if (generateGridForExisting) {
      const existingPlots = await Plot.find({ propertyId: prop._id, isArchived: false }).sort({
        plotNumber: 1,
        createdAt: 1,
      });

      if (existingPlots.length === 0) {
        res.status(400).json({ error: 'No active plot records exist yet to auto-place on the layout grid.' });
        return;
      }

      const gridBulkOps: Parameters<typeof Plot.bulkWrite>[0] = [];
      for (let idx = 0; idx < existingPlots.length; idx += 1) {
        const pl = existingPlots[idx];
        const hasPoly = Array.isArray(pl.polygons) && (pl.polygons as unknown[]).length > 0;
        if (!hasPoly || replaceExisting) {
          const cell = createGridCellPolygon(idx);
          gridBulkOps.push({
            updateOne: {
              filter: { _id: pl._id },
              update: {
                $set: {
                  polygons: cell.polygons,
                  bounds: cell.bounds,
                  centroid: cell.centroid,
                  geometryType: 'Polygon',
                  isRealGeoCRS: false,
                },
              },
            },
          });
        }
      }
      if (gridBulkOps.length > 0) {
        await Plot.bulkWrite(gridBulkOps, { ordered: false });
      }
      const updatedCount = gridBulkOps.length;

      if (!prop.ventureGeo) {
        prop.ventureGeo = {
          enabled: true,
          anchor: {
            lat: prop.mapIntegration?.latitude ?? 17.781,
            lng: prop.mapIntegration?.longitude ?? 83.344,
            bearingDeg: 0,
            label: prop.title,
          },
          roads: [],
          parks: [],
          amenities: [],
          ventureBounds: null,
          sourceType: 'manual',
          sourceName: 'Auto-Generated Grid Layout',
        };
      } else {
        prop.ventureGeo.enabled = true;
      }
      prop.markModified('ventureGeo');
      await prop.save();
      await recomputePropertyPlotStats(prop._id);

      const refreshedProp = await Property.findById(prop._id).lean();
      const refreshedPlots = await Plot.find({ propertyId: prop._id, isArchived: false })
        .sort({ plotNumber: 1 })
        .lean();

      res.json({
        property: refreshedProp,
        plots: refreshedPlots,
        message: `Assigned GIS layout geometry to ${updatedCount} plot(s).`,
      });
      return;
    }

    const incomingGeo = (body.ventureGeo || {}) as Record<string, unknown>;
    const incomingAnchor = (incomingGeo.anchor || {}) as Record<string, unknown>;
    const lat = Number(incomingAnchor.lat ?? prop.mapIntegration?.latitude ?? 17.781);
    const lng = Number(incomingAnchor.lng ?? prop.mapIntegration?.longitude ?? 83.344);
    const bearingDeg = Number(incomingAnchor.bearingDeg ?? prop.ventureGeo?.anchor?.bearingDeg ?? 0);
    const scaleRaw = Number(incomingAnchor.scaleFactor ?? prop.ventureGeo?.anchor?.scaleFactor ?? 1.0);
    const scaleFactor =
      Number.isFinite(scaleRaw) && scaleRaw >= 0.5 && scaleRaw <= 2.0 ? Number(scaleRaw.toFixed(4)) : 1.0;
    const incomingPlots = Array.isArray(body.plots)
      ? (body.plots as Record<string, unknown>[])
      : [];

    const validStatuses: PlotAvailability[] = [
      'Available',
      'Booked',
      'Reserved',
      'Sold',
      'Registered',
      'Blocked',
    ];

    if (replaceExisting && incomingPlots.length > 0) {
      await Plot.deleteMany({ propertyId: prop._id, isArchived: false });
    }

    const bulkUpsertOps: Parameters<typeof Plot.bulkWrite>[0] = [];

    for (const raw of incomingPlots) {
      const plotNumber = String(raw.plotNumber || raw.plotNo || '').trim();
      if (!plotNumber) continue;

      const statusRaw = String(raw.status || raw.availabilityStatus || 'Available').trim();
      const matchedStatus =
        validStatuses.find((s) => s.toLowerCase() === statusRaw.toLowerCase()) || 'Available';

      const plotSize = Math.max(1, Number(raw.plotSize ?? raw.areaSqYards ?? 200) || 200);
      const unit = raw.unit === 'sq. ft.' ? 'sq. ft.' : 'sq. yd.';
      const priceVal =
        raw.price !== undefined && raw.price !== null && raw.price !== ''
          ? Math.max(0, Number(raw.price))
          : raw.priceINR !== undefined && raw.priceINR !== null && raw.priceINR !== ''
            ? Math.max(0, Number(raw.priceINR))
            : null;

      const polygons = Array.isArray(raw.polygons)
        ? (raw.polygons as number[][][][])
        : [];
      const outerRings = polygons.map((poly) => poly[0]).filter(Boolean);
      const bounds = raw.bounds || (outerRings.length ? computeRingBounds(outerRings) : null);
      const centroid =
        Array.isArray(raw.centroid) && raw.centroid.length === 2
          ? (raw.centroid as number[])
          : outerRings[0]
            ? computeRingCentroidLocal(outerRings[0])
            : null;

      bulkUpsertOps.push({
        updateOne: {
          filter: { propertyId: prop._id, plotNumber },
          update: {
            $set: {
              propertyId: prop._id,
              plotNumber,
              plotSize,
              unit,
              facing: String(raw.facing || 'East').trim() || 'East',
              dimensions: String(raw.dimensions || '40 x 45 ft').trim() || '40 x 45 ft',
              roadWidthFt: Number(raw.roadWidthFt ?? 20) || 20,
              frontageFt: raw.frontageFt !== undefined ? Number(raw.frontageFt) : null,
              depthFt: raw.depthFt !== undefined ? Number(raw.depthFt) : null,
              price: priceVal,
              priceDisplay:
                String(raw.priceDisplay || '').trim() ||
                (priceVal !== null ? `₹${priceVal.toLocaleString('en-IN')}` : 'Price on Request'),
              pricePublic: raw.pricePublic !== undefined ? Boolean(raw.pricePublic) : true,
              availabilityStatus: matchedStatus,
              geometryType: raw.geometryType === 'MultiPolygon' ? 'MultiPolygon' : 'Polygon',
              polygons,
              bounds,
              centroid,
              isRealGeoCRS: Boolean(raw.isRealGeoCRS),
              rawCoordinates: Array.isArray(raw.rawCoordinates) ? raw.rawCoordinates : [],
              anchorCentroid: Array.isArray(raw.anchorCentroid) ? raw.anchorCentroid : null,
              render3D: raw.render3D || undefined,
              plotId: String(raw.plotId || '').trim(),
              blockId: String(raw.blockId || '').trim(),
              blockColor: String(raw.blockColor || '').trim(),
              geometrySource: String(raw.geometrySource || '').trim(),
              geometryAccuracy: String(raw.geometryAccuracy || '').trim(),
              description: String(raw.description || '').trim(),
              isArchived: false,
              archivedAt: null,
            },
          },
          upsert: true,
        },
      });
    }

    if (bulkUpsertOps.length > 0) {
      await Plot.bulkWrite(bulkUpsertOps, { ordered: false });
    }
    const upserted = bulkUpsertOps.length;

    const savedAnchorLat = Number.isFinite(lat) ? Number(lat.toFixed(7)) : 17.781;
    const savedAnchorLng = Number.isFinite(lng) ? Number(lng.toFixed(7)) : 83.344;
    const existingStatusColors =
      (prop.ventureGeo?.statusColors as Record<string, string> | undefined) || {};
    const nextStatusColors =
      incomingGeo.statusColors && typeof incomingGeo.statusColors === 'object'
        ? (incomingGeo.statusColors as Record<string, string>)
        : existingStatusColors;

    prop.ventureGeo = {
      enabled: true,
      anchor: {
        lat: savedAnchorLat,
        lng: savedAnchorLng,
        bearingDeg: Number.isFinite(bearingDeg) ? Number(bearingDeg.toFixed(2)) : 0,
        scaleFactor,
        label: String(incomingAnchor.label || prop.title).trim(),
      },
      roads: Array.isArray(incomingGeo.roads) ? incomingGeo.roads : [],
      parks: Array.isArray(incomingGeo.parks) ? incomingGeo.parks : [],
      amenities: Array.isArray(incomingGeo.amenities) ? incomingGeo.amenities : [],
      boundaryPolygon: Array.isArray(incomingGeo.boundaryPolygon) ? incomingGeo.boundaryPolygon : null,
      referencePoints: Array.isArray(incomingGeo.referencePoints) ? incomingGeo.referencePoints : [],
      calibration: incomingGeo.calibration || null,
      ventureBounds: incomingGeo.ventureBounds || prop.ventureGeo?.ventureBounds || null,
      statusColors: nextStatusColors,
      sourceType: String(incomingGeo.sourceType || 'geojson'),
      sourceName: String(incomingGeo.sourceName || 'Uploaded GeoJSON Layout'),
    };
    prop.markModified('ventureGeo');
    if (prop.mapIntegration) {
      prop.mapIntegration.latitude = savedAnchorLat;
      prop.mapIntegration.longitude = savedAnchorLng;
    }
    prop.updatedBy = req.admin!.id as unknown as typeof prop.updatedBy;
    await prop.save();
    await recomputePropertyPlotStats(prop._id);

    const refreshedProp = await Property.findById(prop._id).lean();
    const refreshedPlots = await Plot.find({ propertyId: prop._id, isArchived: false })
      .sort({ plotNumber: 1 })
      .lean();

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'Properties',
      recordId: prop._id,
      recordLabel: prop.title,
      summary: `Imported GeoJSON GIS venture layout (${upserted} plots) into "${prop.title}"`,
    });

    res.json({
      property: refreshedProp,
      plots: refreshedPlots,
      upsertedCount: upserted,
      message: `Venture GeoJSON layout saved with ${upserted} interactive plot(s).`,
    });
  })
);

// PUT /api/admin/properties/:id/status-colors — update per-status map hex colors for a venture
router.put(
  '/:id/status-colors',
  requireRole('Super Admin', 'Admin', 'Editor'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const prop = await Property.findById(req.params.id);
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const incoming = (req.body?.statusColors || {}) as Record<string, unknown>;
    const allowedKeys = ['available', 'booked', 'reserved', 'sold', 'registered', 'blocked'];
    const cleanColors: Record<string, string> = {};
    for (const key of allowedKeys) {
      const val = String(incoming[key] || '').trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        cleanColors[key] = val.toUpperCase();
      }
    }

    const currentVenture = prop.ventureGeo
      ? typeof (prop.ventureGeo as unknown as { toObject?: () => unknown }).toObject === 'function'
        ? (prop.ventureGeo as unknown as { toObject: () => Record<string, unknown> }).toObject()
        : (JSON.parse(JSON.stringify(prop.ventureGeo)) as Record<string, unknown>)
      : {
          enabled: false,
          anchor: {
            lat: prop.mapIntegration?.latitude ?? 17.781,
            lng: prop.mapIntegration?.longitude ?? 83.344,
            bearingDeg: 0,
            scaleFactor: 1.0,
            label: prop.title,
          },
          roads: [],
          parks: [],
          amenities: [],
          ventureBounds: null,
          sourceType: 'manual',
          sourceName: '',
        };

    prop.ventureGeo = {
      ...currentVenture,
      statusColors: cleanColors,
    } as typeof prop.ventureGeo;
    prop.markModified('ventureGeo');
    prop.updatedBy = req.admin!.id as unknown as typeof prop.updatedBy;
    await prop.save();

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'Properties',
      recordId: prop._id,
      recordLabel: prop.title,
      summary: `Updated plot status color palette for "${prop.title}"`,
    });

    res.json({
      property: prop.toObject(),
      statusColors: cleanColors,
      message: 'Plot status colors saved & synced to public maps.',
    });
  })
);

export default router;
