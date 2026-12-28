import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Testimonial } from '../models/Testimonial.js';
import { WebsiteSettings } from '../models/WebsiteSettings.js';
import { AdminUser, AdminRole } from '../models/AdminUser.js';
import { Property } from '../models/Property.js';
import {
  AuthenticatedRequest,
  asyncHandler,
  requireAuth,
  requireRole,
  validateObjectId,
} from '../middleware/auth.js';
import { recordActivity } from '../utils/activityLogger.js';
import {
  DEFAULT_HOME_HERO_BG,
  DEFAULT_WEBSITE_SETTINGS,
  mergeWebsiteSettings,
  resolveHomeHeroBgImage,
  WebsiteSettingsShape,
} from '../../lib/websiteContentDefaults.js';
import {
  normalizeIndianPhoneE164,
  normalizeWhatsAppDigits,
} from '../../lib/phoneUtils.js';
import {
  DEFAULT_OFFICE_LAT,
  DEFAULT_OFFICE_LNG,
  DEFAULT_OFFICE_MAPS_URL,
  extractLatLngFromGoogleMapsText,
} from '../../lib/officeLocation.js';
import { isValidGoogleMapsUrl } from '../../lib/propertyMediaValidation.js';
import { resolveGoogleMapsUrlToCoords } from '../utils/googleMapsResolver.js';

function cleanAssetUrl(raw: unknown, fallback: string): string {
  const s = String(raw ?? '').trim();
  if (!s) return fallback;
  if (s.startsWith('/') || /^https?:\/\//i.test(s)) return s;
  return fallback;
}

const router = Router();
router.use(requireAuth);

// ================= TESTIMONIALS =================

router.get(
  '/testimonials',
  asyncHandler(async (_req, res) => {
    const items = await Testimonial.find().sort({ sortOrder: 1, createdAt: -1 }).lean();
    res.json({ testimonials: items });
  })
);

router.post(
  '/testimonials',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const customerName = String(body.customerName || '').trim();
    const quote = String(body.quote || '').trim();

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Customer name is required.' });
      return;
    }
    if (quote.length < 10) {
      res.status(400).json({ error: 'Testimonial text must be at least 10 characters.' });
      return;
    }

    const created = await Testimonial.create({
      customerName,
      location: String(body.location || 'Visakhapatnam').trim(),
      projectTitle: String(body.projectTitle || '').trim(),
      quote,
      imageUrl: body.imageUrl ? String(body.imageUrl).trim() : null,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      sortOrder: Number(body.sortOrder || 0),
    });

    await recordActivity({
      admin: req.admin,
      action: 'CREATE',
      collectionName: 'Testimonials',
      recordId: created._id,
      recordLabel: created.customerName,
      summary: `Added testimonial from ${created.customerName}`,
    });

    res.status(201).json({ testimonial: created, message: 'Testimonial saved.' });
  })
);

router.put(
  '/testimonials/:id',
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const item = await Testimonial.findById(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    if (body.customerName !== undefined) {
      const name = String(body.customerName).trim();
      if (name.length < 2) {
        res.status(400).json({ error: 'Customer name is required.' });
        return;
      }
      item.customerName = name;
    }
    if (body.quote !== undefined) {
      const q = String(body.quote).trim();
      if (q.length < 10) {
        res.status(400).json({ error: 'Quote must be at least 10 characters.' });
        return;
      }
      item.quote = q;
    }
    if (body.location !== undefined) item.location = String(body.location).trim();
    if (body.projectTitle !== undefined) item.projectTitle = String(body.projectTitle).trim();
    if (body.imageUrl !== undefined) {
      item.imageUrl = body.imageUrl ? String(body.imageUrl).trim() : null;
    }
    if (body.isActive !== undefined) item.isActive = Boolean(body.isActive);
    if (body.sortOrder !== undefined) item.sortOrder = Number(body.sortOrder || 0);

    await item.save();

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'Testimonials',
      recordId: item._id,
      recordLabel: item.customerName,
      summary: `Updated testimonial for ${item.customerName} (${item.isActive ? 'Active' : 'Hidden'})`,
    });

    res.json({ testimonial: item, message: 'Testimonial updated.' });
  })
);

router.delete(
  '/testimonials/:id',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const item = await Testimonial.findById(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }
    const label = item.customerName;
    await item.deleteOne();
    await recordActivity({
      admin: req.admin,
      action: 'DELETE',
      collectionName: 'Testimonials',
      recordLabel: label,
      summary: `Deleted testimonial from ${label}`,
    });
    res.json({ ok: true, message: 'Testimonial deleted.' });
  })
);

// ================= WEBSITE SETTINGS / CMS =================

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    let settings = await WebsiteSettings.findOne({ key: 'main' }).lean();
    if (!settings) {
      settings = (await WebsiteSettings.create({ key: 'main' })).toObject();
    }
    res.json({ settings: mergeWebsiteSettings(settings as unknown as Partial<WebsiteSettingsShape>) });
  })
);

router.put(
  '/settings',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    let settings = await WebsiteSettings.findOne({ key: 'main' });
    if (!settings) {
      settings = new WebsiteSettings({ key: 'main' });
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const current = mergeWebsiteSettings(
      settings.toObject() as unknown as Partial<WebsiteSettingsShape>
    );

    if (body.home && typeof body.home === 'object') {
      const h = body.home as Record<string, unknown>;
      settings.home = {
        ...current.home,
        heroLocationLabel:
          h.heroLocationLabel !== undefined
            ? String(h.heroLocationLabel).trim()
            : current.home.heroLocationLabel,
        heroHeadlineTe:
          h.heroHeadlineTe !== undefined
            ? String(h.heroHeadlineTe).trim()
            : current.home.heroHeadlineTe,
        heroHeadlineEn:
          h.heroHeadlineEn !== undefined
            ? String(h.heroHeadlineEn).trim()
            : current.home.heroHeadlineEn,
        heroSupportingText:
          h.heroSupportingText !== undefined
            ? String(h.heroSupportingText).trim()
            : current.home.heroSupportingText,
        heroBgImage:
          h.heroBgImage !== undefined
            ? resolveHomeHeroBgImage(cleanAssetUrl(h.heroBgImage, DEFAULT_HOME_HERO_BG))
            : resolveHomeHeroBgImage(current.home.heroBgImage),
        heroScrollLabel:
          h.heroScrollLabel !== undefined
            ? String(h.heroScrollLabel).trim() || 'Scroll to Explore'
            : current.home.heroScrollLabel,
        heroPrimaryCtaLabel:
          h.heroPrimaryCtaLabel !== undefined
            ? String(h.heroPrimaryCtaLabel).trim()
            : current.home.heroPrimaryCtaLabel,
        heroPrimaryCtaLink:
          h.heroPrimaryCtaLink !== undefined
            ? String(h.heroPrimaryCtaLink).trim()
            : current.home.heroPrimaryCtaLink,
        heroSecondaryCtaLabel:
          h.heroSecondaryCtaLabel !== undefined
            ? String(h.heroSecondaryCtaLabel).trim()
            : current.home.heroSecondaryCtaLabel,
        heroSecondaryCtaLink:
          h.heroSecondaryCtaLink !== undefined
            ? String(h.heroSecondaryCtaLink).trim()
            : current.home.heroSecondaryCtaLink,
        heroGallery: Array.isArray(h.heroGallery) ? h.heroGallery : current.home.heroGallery,
        featuredPropertyIds: Array.isArray(h.featuredPropertyIds)
          ? h.featuredPropertyIds
          : current.home.featuredPropertyIds,
        companyIntroEyebrow:
          h.companyIntroEyebrow !== undefined
            ? String(h.companyIntroEyebrow).trim()
            : current.home.companyIntroEyebrow,
        companyIntroHeading:
          h.companyIntroHeading !== undefined
            ? String(h.companyIntroHeading).trim()
            : current.home.companyIntroHeading,
        companyIntroText:
          h.companyIntroText !== undefined
            ? String(h.companyIntroText).trim()
            : current.home.companyIntroText,
        showcaseEyebrow:
          h.showcaseEyebrow !== undefined
            ? String(h.showcaseEyebrow).trim()
            : current.home.showcaseEyebrow,
        showcaseHighlightSingular:
          h.showcaseHighlightSingular !== undefined
            ? String(h.showcaseHighlightSingular).trim()
            : current.home.showcaseHighlightSingular,
        showcaseHighlightPlural:
          h.showcaseHighlightPlural !== undefined
            ? String(h.showcaseHighlightPlural).trim()
            : current.home.showcaseHighlightPlural,
        showcaseSuffix:
          h.showcaseSuffix !== undefined
            ? String(h.showcaseSuffix).trim()
            : current.home.showcaseSuffix,
        earthBadgeLabel:
          h.earthBadgeLabel !== undefined
            ? String(h.earthBadgeLabel).trim() || current.home.earthBadgeLabel
            : current.home.earthBadgeLabel,
        earthLocationsLabel:
          h.earthLocationsLabel !== undefined
            ? String(h.earthLocationsLabel).trim() || current.home.earthLocationsLabel
            : current.home.earthLocationsLabel,
        earthHintText:
          h.earthHintText !== undefined
            ? String(h.earthHintText).trim() || current.home.earthHintText
            : current.home.earthHintText,
        earthLoadButtonPrefix:
          h.earthLoadButtonPrefix !== undefined
            ? String(h.earthLoadButtonPrefix).trim() || current.home.earthLoadButtonPrefix
            : current.home.earthLoadButtonPrefix,
        earthBackButtonLabel:
          h.earthBackButtonLabel !== undefined
            ? String(h.earthBackButtonLabel).trim() || current.home.earthBackButtonLabel
            : current.home.earthBackButtonLabel,
        earthDetailsButtonLabel:
          h.earthDetailsButtonLabel !== undefined
            ? String(h.earthDetailsButtonLabel).trim() || current.home.earthDetailsButtonLabel
            : current.home.earthDetailsButtonLabel,
        earthExploreBelowLabel:
          h.earthExploreBelowLabel !== undefined
            ? String(h.earthExploreBelowLabel).trim() || current.home.earthExploreBelowLabel
            : current.home.earthExploreBelowLabel,
        earthPinLabels: Array.isArray(h.earthPinLabels)
          ? (h.earthPinLabels as Array<{ propertyId?: unknown; label?: unknown }>)
              .map((item) => ({
                propertyId: String(item?.propertyId || '').trim(),
                label: String(item?.label || '').trim(),
              }))
              .filter((item) => Boolean(item.propertyId && item.label))
          : current.home.earthPinLabels,
        officeEyebrow:
          h.officeEyebrow !== undefined
            ? String(h.officeEyebrow).trim()
            : current.home.officeEyebrow,
        officeHeading:
          h.officeHeading !== undefined
            ? String(h.officeHeading).trim()
            : current.home.officeHeading,
        officeBadgeLabel: '',
        footerDarkDescription:
          h.footerDarkDescription !== undefined
            ? String(h.footerDarkDescription).trim()
            : current.home.footerDarkDescription,
        footerLightDescription:
          h.footerLightDescription !== undefined
            ? String(h.footerLightDescription).trim()
            : current.home.footerLightDescription,
        footerComplianceNote:
          h.footerComplianceNote !== undefined
            ? String(h.footerComplianceNote).trim()
            : current.home.footerComplianceNote,
      };

      // Sync Property.featured flags cleanly if featuredPropertyIds updated
      if (Array.isArray(h.featuredPropertyIds)) {
        const ids = h.featuredPropertyIds.map(String);
        await Property.updateMany({ isArchived: false }, { $set: { featured: false } });
        if (ids.length > 0) {
          await Property.updateMany(
            { _id: { $in: ids }, isArchived: false },
            { $set: { featured: true } }
          );
        }
      }
    }

    if (body.about && typeof body.about === 'object') {
      const a = body.about as Record<string, unknown>;
      const validFocusIcons = new Set(['compass', 'layers', 'shield', 'users']);
      const validAlbumIcons = new Set(['building', 'layers', 'compass', 'map']);

      settings.about = {
        ...current.about,
        eyebrow: a.eyebrow !== undefined ? String(a.eyebrow).trim() : current.about.eyebrow,
        headline: a.headline !== undefined ? String(a.headline).trim() : current.about.headline,
        introParagraph:
          a.introParagraph !== undefined
            ? String(a.introParagraph).trim()
            : current.about.introParagraph,
        secondaryParagraph:
          a.secondaryParagraph !== undefined
            ? String(a.secondaryParagraph).trim()
            : current.about.secondaryParagraph,
        heroImage:
          a.heroImage !== undefined
            ? cleanAssetUrl(a.heroImage, '/images/layout-entrance-portal.jpg')
            : current.about.heroImage,
        heroImageCaption:
          a.heroImageCaption !== undefined
            ? String(a.heroImageCaption).trim()
            : current.about.heroImageCaption,
        visionTitle:
          a.visionTitle !== undefined ? String(a.visionTitle).trim() : current.about.visionTitle,
        visionText:
          a.visionText !== undefined ? String(a.visionText).trim() : current.about.visionText,
        missionTitle:
          a.missionTitle !== undefined ? String(a.missionTitle).trim() : current.about.missionTitle,
        missionText:
          a.missionText !== undefined ? String(a.missionText).trim() : current.about.missionText,
        leadershipBgImage:
          a.leadershipBgImage !== undefined
            ? cleanAssetUrl(a.leadershipBgImage, '/images/about-leadership-bg.jpg')
            : current.about.leadershipBgImage,
        leadershipPortraitImage:
          a.leadershipPortraitImage !== undefined
            ? cleanAssetUrl(a.leadershipPortraitImage, '/images/about-leadership-portrait.jpg')
            : current.about.leadershipPortraitImage,
        leadershipFounderName:
          a.leadershipFounderName !== undefined
            ? String(a.leadershipFounderName).trim()
            : current.about.leadershipFounderName,
        leadershipRoleLabel:
          a.leadershipRoleLabel !== undefined
            ? String(a.leadershipRoleLabel).trim()
            : current.about.leadershipRoleLabel,
        leadershipBadge:
          a.leadershipBadge !== undefined
            ? (() => {
                const trimmed = String(a.leadershipBadge).trim();
                return /^sample\s+profile$/i.test(trimmed) ? '' : trimmed;
              })()
            : current.about.leadershipBadge,
        leadershipEyebrow:
          a.leadershipEyebrow !== undefined
            ? String(a.leadershipEyebrow).trim()
            : current.about.leadershipEyebrow,
        leadershipHeading:
          a.leadershipHeading !== undefined
            ? String(a.leadershipHeading).trim()
            : current.about.leadershipHeading,
        leadershipOrganization:
          a.leadershipOrganization !== undefined
            ? String(a.leadershipOrganization).trim()
            : current.about.leadershipOrganization,
        leadershipQuote:
          a.leadershipQuote !== undefined
            ? String(a.leadershipQuote).trim()
            : current.about.leadershipQuote,
        leadershipBioParagraph1:
          a.leadershipBioParagraph1 !== undefined
            ? String(a.leadershipBioParagraph1).trim()
            : current.about.leadershipBioParagraph1,
        leadershipBioParagraph2:
          a.leadershipBioParagraph2 !== undefined
            ? String(a.leadershipBioParagraph2).trim()
            : current.about.leadershipBioParagraph2,
        leadershipStats: Array.isArray(a.leadershipStats)
          ? (a.leadershipStats as Record<string, unknown>[])
              .map((st) => ({
                label: String(st?.label || '').trim(),
                value: String(st?.value || '').trim(),
              }))
              .filter((st) => st.label && st.value)
          : current.about.leadershipStats,
        leadershipFootnote:
          a.leadershipFootnote !== undefined
            ? String(a.leadershipFootnote).trim()
            : current.about.leadershipFootnote,
        focusEyebrow:
          a.focusEyebrow !== undefined ? String(a.focusEyebrow).trim() : current.about.focusEyebrow,
        focusTitle:
          a.focusTitle !== undefined ? String(a.focusTitle).trim() : current.about.focusTitle,
        focusSubtitle:
          a.focusSubtitle !== undefined
            ? String(a.focusSubtitle).trim()
            : current.about.focusSubtitle,
        focusCards: Array.isArray(a.focusCards)
          ? (a.focusCards as Record<string, unknown>[])
              .map((fc) => {
                const iconCandidate = String(fc?.iconKey || 'compass').trim();
                const iconKey = (
                  validFocusIcons.has(iconCandidate) ? iconCandidate : 'compass'
                ) as 'compass' | 'layers' | 'shield' | 'users';
                return {
                  iconKey,
                  title: String(fc?.title || '').trim(),
                  text: String(fc?.text || '').trim(),
                };
              })
              .filter((fc) => fc.title)
          : current.about.focusCards,
        valuesEyebrow:
          a.valuesEyebrow !== undefined
            ? String(a.valuesEyebrow).trim()
            : current.about.valuesEyebrow,
        valuesTitle:
          a.valuesTitle !== undefined ? String(a.valuesTitle).trim() : current.about.valuesTitle,
        valuesSubtitle:
          a.valuesSubtitle !== undefined
            ? String(a.valuesSubtitle).trim()
            : current.about.valuesSubtitle,
        coreValues: Array.isArray(a.coreValues)
          ? (a.coreValues as Record<string, unknown>[])
              .map((cv, idx) => ({
                code: String(cv?.code || String(idx + 1).padStart(2, '0')).trim(),
                title: String(cv?.title || '').trim(),
                description: String(cv?.description || '').trim(),
              }))
              .filter((cv) => cv.title)
          : current.about.coreValues,
        ctaHeadline:
          a.ctaHeadline !== undefined ? String(a.ctaHeadline).trim() : current.about.ctaHeadline,
        ctaBody: a.ctaBody !== undefined ? String(a.ctaBody).trim() : current.about.ctaBody,
        oldLandsEyebrow:
          a.oldLandsEyebrow !== undefined
            ? String(a.oldLandsEyebrow).trim()
            : current.about.oldLandsEyebrow,
        oldLandsTitle:
          a.oldLandsTitle !== undefined
            ? String(a.oldLandsTitle).trim()
            : current.about.oldLandsTitle,
        oldLandsSubtitle:
          a.oldLandsSubtitle !== undefined
            ? String(a.oldLandsSubtitle).trim()
            : current.about.oldLandsSubtitle,
        oldLandsConfigured:
          a.oldLandsConfigured !== undefined || Array.isArray(a.oldLands)
            ? true
            : current.about.oldLandsConfigured,
        oldLands: Array.isArray(a.oldLands)
          ? (a.oldLands as Record<string, unknown>[])
              .map((ol, idx) => ({
                id: String(ol?.id || `old-land-${Date.now()}-${idx}`).trim(),
                imageUrl: cleanAssetUrl(ol?.imageUrl, ''),
                brochureUrl: cleanAssetUrl(ol?.brochureUrl, ''),
                brochureName: String(ol?.brochureName || '').trim(),
                location: String(ol?.location || '').trim(),
              }))
              .filter((ol) => Boolean(ol.imageUrl || ol.brochureUrl || ol.location))
          : current.about.oldLands,
        albumEyebrow:
          a.albumEyebrow !== undefined ? String(a.albumEyebrow).trim() : current.about.albumEyebrow,
        albumTitle:
          a.albumTitle !== undefined ? String(a.albumTitle).trim() : current.about.albumTitle,
        albumSubtitle:
          a.albumSubtitle !== undefined
            ? String(a.albumSubtitle).trim()
            : current.about.albumSubtitle,
        albumCategories: Array.isArray(a.albumCategories)
          ? (a.albumCategories as Record<string, unknown>[])
              .map((cat, idx) => {
                const iconCandidate = String(cat?.iconKey || 'building').trim();
                const iconKey = (
                  validAlbumIcons.has(iconCandidate) ? iconCandidate : 'building'
                ) as 'building' | 'layers' | 'compass' | 'map';
                const subs = Array.isArray(cat?.subCategories)
                  ? cat.subCategories.map((s) => String(s || '').trim()).filter(Boolean)
                  : [];
                return {
                  id: String(cat?.id || `album-${idx + 1}`).trim(),
                  label: String(cat?.label || '').trim(),
                  subtitle: String(cat?.subtitle || '').trim(),
                  iconKey,
                  subCategories: subs,
                };
              })
              .filter((cat) => cat.id && cat.label)
          : current.about.albumCategories,
        albumPhotos: Array.isArray(a.albumPhotos)
          ? (a.albumPhotos as Record<string, unknown>[])
              .map((ph, idx) => {
                const src = cleanAssetUrl(ph?.src, '');
                const mainCategoryId = String(ph?.mainCategoryId || '').trim();
                const subRaw = ph?.subCategory ? String(ph.subCategory).trim() : '';
                return {
                  id: String(ph?.id || `album-photo-${Date.now()}-${idx}`).trim(),
                  src,
                  title: String(ph?.title || '').trim(),
                  caption: String(ph?.caption || '').trim(),
                  mainCategoryId,
                  subCategory: subRaw || null,
                };
              })
              .filter((ph) => ph.src && ph.title && ph.mainCategoryId)
          : current.about.albumPhotos,
      };
    }

    if (body.contact && typeof body.contact === 'object') {
      const c = body.contact as Record<string, unknown>;
      const cleanEmail = c.email ? String(c.email).trim() : null;
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Contact email format is invalid.' });
        return;
      }

      const nextEmbedUrl = c.googleMapsEmbedUrl ? String(c.googleMapsEmbedUrl).trim() : null;
      const nextDirectionsUrl = c.googleMapsDirectionsUrl
        ? String(c.googleMapsDirectionsUrl).trim()
        : null;

      if (nextEmbedUrl && !isValidGoogleMapsUrl(nextEmbedUrl)) {
        res.status(400).json({ error: 'Office Google Maps Embed URL must be a valid Google Maps link.' });
        return;
      }
      if (nextDirectionsUrl && !isValidGoogleMapsUrl(nextDirectionsUrl)) {
        res.status(400).json({ error: 'Office Google Maps URL must be a valid Google Maps link.' });
        return;
      }

      const urlToResolve = nextDirectionsUrl || nextEmbedUrl || DEFAULT_OFFICE_MAPS_URL;
      let resolvedLat: number | null = DEFAULT_OFFICE_LAT;
      let resolvedLng: number | null = DEFAULT_OFFICE_LNG;

      const directCoords = extractLatLngFromGoogleMapsText(urlToResolve);
      if (directCoords) {
        resolvedLat = directCoords.lat;
        resolvedLng = directCoords.lng;
      } else {
        const resolved = await resolveGoogleMapsUrlToCoords(urlToResolve);
        if (resolved.ok) {
          resolvedLat = resolved.lat;
          resolvedLng = resolved.lng;
        }
      }

      settings.contact = {
        ...current.contact,
        phone: normalizeIndianPhoneE164(c.phone ? String(c.phone).trim() : null),
        alternatePhone: normalizeIndianPhoneE164(
          c.alternatePhone ? String(c.alternatePhone).trim() : null
        ),
        email: cleanEmail,
        officeAddress: c.officeAddress ? String(c.officeAddress).trim() : null,
        officeHours:
          c.officeHours !== undefined ? String(c.officeHours).trim() : current.contact.officeHours,
        whatsappNumber: normalizeWhatsAppDigits(
          c.whatsappNumber ? String(c.whatsappNumber).trim() : null
        ),
        whatsappDefaultMessage:
          c.whatsappDefaultMessage !== undefined
            ? String(c.whatsappDefaultMessage).trim()
            : current.contact.whatsappDefaultMessage,
        googleMapsEmbedUrl: nextEmbedUrl,
        googleMapsDirectionsUrl: nextDirectionsUrl || DEFAULT_OFFICE_MAPS_URL,
        officeLat: resolvedLat,
        officeLng: resolvedLng,
        callEnabled:
          c.callEnabled !== undefined ? Boolean(c.callEnabled) : current.contact.callEnabled,
        callDisabledTitle:
          c.callDisabledTitle !== undefined
            ? String(c.callDisabledTitle).trim() || DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle
            : current.contact.callDisabledTitle,
        callDisabledMessage:
          c.callDisabledMessage !== undefined
            ? String(c.callDisabledMessage).trim() || DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage
            : current.contact.callDisabledMessage,
        socialLinks: Array.isArray(c.socialLinks) ? c.socialLinks : current.contact.socialLinks,
        pageEyebrow:
          c.pageEyebrow !== undefined ? String(c.pageEyebrow).trim() : current.contact.pageEyebrow,
        pageHeading:
          c.pageHeading !== undefined ? String(c.pageHeading).trim() : current.contact.pageHeading,
        pageSubtitle:
          c.pageSubtitle !== undefined
            ? String(c.pageSubtitle).trim()
            : current.contact.pageSubtitle,
        formHeading:
          c.formHeading !== undefined ? String(c.formHeading).trim() : current.contact.formHeading,
        deskEyebrow:
          c.deskEyebrow !== undefined ? String(c.deskEyebrow).trim() : current.contact.deskEyebrow,
        deskHeading:
          c.deskHeading !== undefined ? String(c.deskHeading).trim() : current.contact.deskHeading,
      };
    }

    if (body.join && typeof body.join === 'object') {
      const j = body.join as Record<string, unknown>;
      settings.join = {
        ...current.join,
        eyebrow: j.eyebrow !== undefined ? String(j.eyebrow).trim() : current.join.eyebrow,
        headline: j.headline !== undefined ? String(j.headline).trim() : current.join.headline,
        supportingText:
          j.supportingText !== undefined
            ? String(j.supportingText).trim()
            : current.join.supportingText,
        isApplicationsOpen:
          j.isApplicationsOpen !== undefined
            ? Boolean(j.isApplicationsOpen)
            : current.join.isApplicationsOpen,
        tracks: Array.isArray(j.tracks)
          ? (j.tracks as Record<string, unknown>[])
              .map((tr, idx) => ({
                id: String(tr?.id || `track-${idx + 1}`).trim(),
                code: String(tr?.code || String(idx + 1).padStart(2, '0')).trim(),
                title: String(tr?.title || '').trim(),
                status: (tr?.status === 'Active' ? 'Active' : 'Configurable — Confirm Directly') as
                  | 'Configurable — Confirm Directly'
                  | 'Active',
                summary: String(tr?.summary || '').trim(),
                suitableFor: Array.isArray(tr?.suitableFor)
                  ? tr.suitableFor.map((s) => String(s || '').trim()).filter(Boolean)
                  : [],
                verifiedBenefitsNote: String(tr?.verifiedBenefitsNote || '').trim(),
              }))
              .filter((tr) => tr.title && tr.summary)
          : current.join.tracks,
        rulesHeading:
          j.rulesHeading !== undefined
            ? String(j.rulesHeading).trim() || current.join.rulesHeading
            : current.join.rulesHeading,
        rulesConfigured:
          j.rulesConfigured !== undefined || Array.isArray(j.rulesItems)
            ? true
            : current.join.rulesConfigured,
        rulesItems: Array.isArray(j.rulesItems)
          ? j.rulesItems.map((rule) => String(rule || '').trim()).filter(Boolean)
          : current.join.rulesItems,
        commissionSubheading:
          j.commissionSubheading !== undefined
            ? String(j.commissionSubheading).trim() || current.join.commissionSubheading
            : current.join.commissionSubheading,
        commissionHeading:
          j.commissionHeading !== undefined
            ? String(j.commissionHeading).trim() || current.join.commissionHeading
            : current.join.commissionHeading,
        commissionStepsConfigured:
          j.commissionStepsConfigured !== undefined || Array.isArray(j.commissionSteps)
            ? true
            : current.join.commissionStepsConfigured,
        commissionSteps: Array.isArray(j.commissionSteps)
          ? (j.commissionSteps as Record<string, unknown>[])
              .map((st, idx) => ({
                id: String(st?.id || `cadre-${Date.now()}-${idx}`).trim(),
                sNo: String(st?.sNo ?? idx + 1).trim(),
                cadre: String(st?.cadre || '').trim(),
                employees: Array.isArray(st?.employees)
                  ? (st.employees as Record<string, unknown>[])
                      .map((emp, eIdx) => ({
                        id: String(emp?.id || `emp-${Date.now()}-${idx}-${eIdx}`).trim(),
                        sNo: String(emp?.sNo ?? eIdx + 1).trim(),
                        name: String(emp?.name || '').trim(),
                      }))
                      .filter((emp) => emp.name)
                  : [],
              }))
              .filter((st) => st.cadre)
          : current.join.commissionSteps,
      };
    }

    if (body.brand && typeof body.brand === 'object') {
      const b = body.brand as Record<string, unknown>;
      const brandChanged = (
        ['legalName', 'shortName', 'tagline', 'primaryMarket', 'state', 'foundedYearNote'] as const
      ).some(
        (key) => b[key] !== undefined && String(b[key]).trim() !== String(current.brand[key] || '')
      );
      if (brandChanged && req.admin!.role !== 'Super Admin' && req.admin!.role !== 'Admin') {
        res.status(403).json({ error: 'Only Admin or Super Admin may modify brand settings.' });
        return;
      }
      settings.brand = {
        ...current.brand,
        legalName: b.legalName !== undefined ? String(b.legalName).trim() : current.brand.legalName,
        shortName: b.shortName !== undefined ? String(b.shortName).trim() : current.brand.shortName,
        tagline: b.tagline !== undefined ? String(b.tagline).trim() : current.brand.tagline,
        primaryMarket:
          b.primaryMarket !== undefined
            ? String(b.primaryMarket).trim()
            : current.brand.primaryMarket,
        state: b.state !== undefined ? String(b.state).trim() : current.brand.state,
        foundedYearNote:
          b.foundedYearNote !== undefined
            ? String(b.foundedYearNote).trim()
            : current.brand.foundedYearNote,
      };
    }

    if (body.pages && typeof body.pages === 'object') {
      const pg = body.pages as Record<string, unknown>;
      settings.pages = {
        ...current.pages,
        propertiesEyebrow:
          pg.propertiesEyebrow !== undefined
            ? String(pg.propertiesEyebrow).trim()
            : current.pages.propertiesEyebrow,
        propertiesTitle:
          pg.propertiesTitle !== undefined
            ? String(pg.propertiesTitle).trim()
            : current.pages.propertiesTitle,
        propertiesSubtitle:
          pg.propertiesSubtitle !== undefined
            ? String(pg.propertiesSubtitle).trim()
            : current.pages.propertiesSubtitle,
        landEyebrow:
          pg.landEyebrow !== undefined
            ? String(pg.landEyebrow).trim()
            : current.pages.landEyebrow,
        landTitle:
          pg.landTitle !== undefined ? String(pg.landTitle).trim() : current.pages.landTitle,
        landSubtitle:
          pg.landSubtitle !== undefined
            ? String(pg.landSubtitle).trim()
            : current.pages.landSubtitle,
        landPillars: Array.isArray(pg.landPillars)
          ? (pg.landPillars as Record<string, unknown>[])
              .map((lp, idx) => ({
                code: String(lp?.code || String(idx + 1).padStart(2, '0')).trim(),
                title: String(lp?.title || '').trim(),
                description: String(lp?.description || '').trim(),
                image: cleanAssetUrl(lp?.image, '/images/hero-plotted-layout.jpg'),
                caption: String(lp?.caption || '').trim(),
              }))
              .filter((lp) => lp.title)
          : current.pages.landPillars,
        landCtaTitle:
          pg.landCtaTitle !== undefined
            ? String(pg.landCtaTitle).trim()
            : current.pages.landCtaTitle,
        galleryEyebrow:
          pg.galleryEyebrow !== undefined
            ? String(pg.galleryEyebrow).trim()
            : current.pages.galleryEyebrow,
        galleryTitle:
          pg.galleryTitle !== undefined
            ? String(pg.galleryTitle).trim()
            : current.pages.galleryTitle,
        gallerySubtitle:
          pg.gallerySubtitle !== undefined
            ? String(pg.gallerySubtitle).trim()
            : current.pages.gallerySubtitle,
      };
    }

    settings.updatedBy = req.admin!.id as unknown as typeof settings.updatedBy;
    await settings.save();

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'WebsiteSettings',
      recordId: settings._id,
      recordLabel: 'Global Website Settings',
      summary: `${req.admin!.name} updated Website CMS Settings`,
    });

    res.json({
      settings: mergeWebsiteSettings(
        settings.toObject() as unknown as Partial<WebsiteSettingsShape>
      ),
      message: 'Website content and settings updated.',
    });
  })
);

// ================= JOIN COMMISSION STRUCTURE & EMPLOYEE DIRECTORY CRUD =================

async function getHydratedSettingsDoc() {
  let doc = await WebsiteSettings.findOne({ key: 'main' });
  if (!doc) {
    doc = new WebsiteSettings({ key: 'main' });
  }
  const merged = mergeWebsiteSettings(
    doc.toObject() as unknown as Partial<WebsiteSettingsShape>
  );
  return { doc, merged };
}

router.get(
  '/join-commission',
  asyncHandler(async (_req, res) => {
    const { merged } = await getHydratedSettingsDoc();
    res.json({
      commissionSubheading: merged.join.commissionSubheading,
      commissionHeading: merged.join.commissionHeading,
      commissionSteps: merged.join.commissionSteps,
    });
  })
);

router.put(
  '/join-commission/headings',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { doc, merged } = await getHydratedSettingsDoc();
    const subheading = String(req.body?.commissionSubheading ?? '').trim();
    const heading = String(req.body?.commissionHeading ?? '').trim();

    doc.join = {
      ...merged.join,
      commissionSubheading: subheading || merged.join.commissionSubheading,
      commissionHeading: heading || merged.join.commissionHeading,
      commissionStepsConfigured: true,
    };
    doc.updatedBy = req.admin!.id as unknown as typeof doc.updatedBy;
    await doc.save();

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'WebsiteSettings',
      recordId: doc._id,
      recordLabel: 'Commission Structure Headings',
      summary: `${req.admin!.name} updated Join Commission Structure titles`,
    });

    const next = mergeWebsiteSettings(doc.toObject() as unknown as Partial<WebsiteSettingsShape>);
    res.json({
      commissionSubheading: next.join.commissionSubheading,
      commissionHeading: next.join.commissionHeading,
      commissionSteps: next.join.commissionSteps,
      settings: next,
      message: 'Commission Structure headings updated.',
    });
  })
);

router.post(
  '/join-commission/steps',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { doc, merged } = await getHydratedSettingsDoc();
    const cadre = String(req.body?.cadre || '').trim();
    const sNo = String(req.body?.sNo ?? merged.join.commissionSteps.length + 1).trim();
    if (!cadre) {
      res.status(400).json({ error: 'Cadre name is required.' });
      return;
    }

    const employees = Array.isArray(req.body?.employees)
      ? (req.body.employees as Record<string, unknown>[])
          .map((emp, idx) => ({
            id: String(emp?.id || `emp-${Date.now()}-${idx}`).trim(),
            sNo: String(emp?.sNo ?? idx + 1).trim(),
            name: String(emp?.name || '').trim(),
          }))
          .filter((emp) => emp.name)
      : [];

    const newStep = {
      id: `cadre-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sNo: sNo || String(merged.join.commissionSteps.length + 1),
      cadre,
      employees,
    };

    doc.join = {
      ...merged.join,
      commissionStepsConfigured: true,
      commissionSteps: [...merged.join.commissionSteps, newStep],
    };
    doc.updatedBy = req.admin!.id as unknown as typeof doc.updatedBy;
    await doc.save();

    await recordActivity({
      admin: req.admin,
      action: 'CREATE',
      collectionName: 'WebsiteSettings',
      recordId: doc._id,
      recordLabel: newStep.cadre,
      summary: `Added commission cadre step "${newStep.cadre}" (S.No ${newStep.sNo})`,
    });

    const next = mergeWebsiteSettings(doc.toObject() as unknown as Partial<WebsiteSettingsShape>);
    res.status(201).json({
      step: newStep,
      commissionSteps: next.join.commissionSteps,
      settings: next,
      message: `Added cadre "${newStep.cadre}".`,
    });
  })
);

router.put(
  '/join-commission/steps/:stepId',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { doc, merged } = await getHydratedSettingsDoc();
    const stepId = String(req.params.stepId || '').trim();
    const steps = [...merged.join.commissionSteps];
    const idx = steps.findIndex((s) => s.id === stepId);
    if (idx < 0) {
      res.status(404).json({ error: 'Commission cadre step not found.' });
      return;
    }

    const direction = req.body?.direction;
    if (direction === 'up' || direction === 'down') {
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target >= 0 && target < steps.length) {
        [steps[idx], steps[target]] = [steps[target], steps[idx]];
      }
    } else {
      const nextCadre =
        req.body?.cadre !== undefined ? String(req.body.cadre).trim() : steps[idx].cadre;
      if (!nextCadre) {
        res.status(400).json({ error: 'Cadre name cannot be empty.' });
        return;
      }
      const nextSNo =
        req.body?.sNo !== undefined ? String(req.body.sNo).trim() : steps[idx].sNo;
      const nextEmployees = Array.isArray(req.body?.employees)
        ? (req.body.employees as Record<string, unknown>[])
            .map((emp, eIdx) => ({
              id: String(emp?.id || `emp-${Date.now()}-${eIdx}`).trim(),
              sNo: String(emp?.sNo ?? eIdx + 1).trim(),
              name: String(emp?.name || '').trim(),
            }))
            .filter((emp) => emp.name)
        : steps[idx].employees;
      steps[idx] = {
        ...steps[idx],
        sNo: nextSNo || steps[idx].sNo,
        cadre: nextCadre,
        employees: nextEmployees,
      };
    }

    doc.join = {
      ...merged.join,
      commissionStepsConfigured: true,
      commissionSteps: steps,
    };
    doc.updatedBy = req.admin!.id as unknown as typeof doc.updatedBy;
    await doc.save();

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'WebsiteSettings',
      recordId: doc._id,
      recordLabel: steps[idx]?.cadre || stepId,
      summary: `Updated commission cadre step "${steps[idx]?.cadre || stepId}"`,
    });

    const next = mergeWebsiteSettings(doc.toObject() as unknown as Partial<WebsiteSettingsShape>);
    res.json({
      commissionSteps: next.join.commissionSteps,
      settings: next,
      message: 'Commission cadre step updated.',
    });
  })
);

router.delete(
  '/join-commission/steps/:stepId',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { doc, merged } = await getHydratedSettingsDoc();
    const stepId = String(req.params.stepId || '').trim();
    const existing = merged.join.commissionSteps.find((s) => s.id === stepId);
    if (!existing) {
      res.status(404).json({ error: 'Commission cadre step not found.' });
      return;
    }

    const remaining = merged.join.commissionSteps.filter((s) => s.id !== stepId);
    doc.join = {
      ...merged.join,
      commissionStepsConfigured: true,
      commissionSteps: remaining,
    };
    doc.updatedBy = req.admin!.id as unknown as typeof doc.updatedBy;
    await doc.save();

    await recordActivity({
      admin: req.admin,
      action: 'DELETE',
      collectionName: 'WebsiteSettings',
      recordId: doc._id,
      recordLabel: existing.cadre,
      summary: `Deleted commission cadre step "${existing.cadre}"`,
    });

    const next = mergeWebsiteSettings(doc.toObject() as unknown as Partial<WebsiteSettingsShape>);
    res.json({
      commissionSteps: next.join.commissionSteps,
      settings: next,
      message: `Removed cadre "${existing.cadre}".`,
    });
  })
);

router.post(
  '/join-commission/steps/:stepId/employees',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { doc, merged } = await getHydratedSettingsDoc();
    const stepId = String(req.params.stepId || '').trim();
    const steps = [...merged.join.commissionSteps];
    const idx = steps.findIndex((s) => s.id === stepId);
    if (idx < 0) {
      res.status(404).json({ error: 'Commission cadre step not found.' });
      return;
    }

    const name = String(req.body?.name || '').trim();
    const sNo = String(req.body?.sNo ?? steps[idx].employees.length + 1).trim();
    if (!name) {
      res.status(400).json({ error: 'Employee name is required.' });
      return;
    }

    const newEmployee = {
      id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sNo: sNo || String(steps[idx].employees.length + 1),
      name,
    };
    steps[idx] = {
      ...steps[idx],
      employees: [...steps[idx].employees, newEmployee],
    };

    doc.join = {
      ...merged.join,
      commissionStepsConfigured: true,
      commissionSteps: steps,
    };
    doc.updatedBy = req.admin!.id as unknown as typeof doc.updatedBy;
    await doc.save();

    await recordActivity({
      admin: req.admin,
      action: 'CREATE',
      collectionName: 'WebsiteSettings',
      recordId: doc._id,
      recordLabel: `${steps[idx].cadre} · ${newEmployee.name}`,
      summary: `Added employee "${newEmployee.name}" (S.No ${newEmployee.sNo}) under ${steps[idx].cadre}`,
    });

    const next = mergeWebsiteSettings(doc.toObject() as unknown as Partial<WebsiteSettingsShape>);
    res.status(201).json({
      employee: newEmployee,
      commissionSteps: next.join.commissionSteps,
      settings: next,
      message: `Added "${newEmployee.name}" to ${steps[idx].cadre}.`,
    });
  })
);

router.put(
  '/join-commission/steps/:stepId/employees/:empId',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { doc, merged } = await getHydratedSettingsDoc();
    const stepId = String(req.params.stepId || '').trim();
    const empId = String(req.params.empId || '').trim();
    const steps = [...merged.join.commissionSteps];
    const stepIdx = steps.findIndex((s) => s.id === stepId);
    if (stepIdx < 0) {
      res.status(404).json({ error: 'Commission cadre step not found.' });
      return;
    }

    const employees = [...steps[stepIdx].employees];
    const empIdx = employees.findIndex((e) => e.id === empId);
    if (empIdx < 0) {
      res.status(404).json({ error: 'Employee record not found in this cadre.' });
      return;
    }

    const nextName =
      req.body?.name !== undefined ? String(req.body.name).trim() : employees[empIdx].name;
    if (!nextName) {
      res.status(400).json({ error: 'Employee name cannot be empty.' });
      return;
    }
    const nextSNo =
      req.body?.sNo !== undefined ? String(req.body.sNo).trim() : employees[empIdx].sNo;

    employees[empIdx] = {
      ...employees[empIdx],
      sNo: nextSNo || employees[empIdx].sNo,
      name: nextName,
    };
    steps[stepIdx] = { ...steps[stepIdx], employees };

    doc.join = {
      ...merged.join,
      commissionStepsConfigured: true,
      commissionSteps: steps,
    };
    doc.updatedBy = req.admin!.id as unknown as typeof doc.updatedBy;
    await doc.save();

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'WebsiteSettings',
      recordId: doc._id,
      recordLabel: `${steps[stepIdx].cadre} · ${nextName}`,
      summary: `Updated employee "${nextName}" (S.No ${employees[empIdx].sNo}) under ${steps[stepIdx].cadre}`,
    });

    const next = mergeWebsiteSettings(doc.toObject() as unknown as Partial<WebsiteSettingsShape>);
    res.json({
      employee: employees[empIdx],
      commissionSteps: next.join.commissionSteps,
      settings: next,
      message: `Updated "${nextName}".`,
    });
  })
);

router.delete(
  '/join-commission/steps/:stepId/employees/:empId',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { doc, merged } = await getHydratedSettingsDoc();
    const stepId = String(req.params.stepId || '').trim();
    const empId = String(req.params.empId || '').trim();
    const steps = [...merged.join.commissionSteps];
    const stepIdx = steps.findIndex((s) => s.id === stepId);
    if (stepIdx < 0) {
      res.status(404).json({ error: 'Commission cadre step not found.' });
      return;
    }

    const removed = steps[stepIdx].employees.find((e) => e.id === empId);
    if (!removed) {
      res.status(404).json({ error: 'Employee record not found in this cadre.' });
      return;
    }

    steps[stepIdx] = {
      ...steps[stepIdx],
      employees: steps[stepIdx].employees.filter((e) => e.id !== empId),
    };

    doc.join = {
      ...merged.join,
      commissionStepsConfigured: true,
      commissionSteps: steps,
    };
    doc.updatedBy = req.admin!.id as unknown as typeof doc.updatedBy;
    await doc.save();

    await recordActivity({
      admin: req.admin,
      action: 'DELETE',
      collectionName: 'WebsiteSettings',
      recordId: doc._id,
      recordLabel: `${steps[stepIdx].cadre} · ${removed.name}`,
      summary: `Removed employee "${removed.name}" from ${steps[stepIdx].cadre}`,
    });

    const next = mergeWebsiteSettings(doc.toObject() as unknown as Partial<WebsiteSettingsShape>);
    res.json({
      commissionSteps: next.join.commissionSteps,
      settings: next,
      message: `Removed "${removed.name}".`,
    });
  })
);

// ================= ADMIN USERS (SUPER ADMIN ONLY FOR MUTATIONS) =================

router.get(
  '/users',
  requireRole('Super Admin', 'Admin'),
  asyncHandler(async (_req, res) => {
    const users = await AdminUser.find().sort({ createdAt: 1 }).lean();
    res.json({ users });
  })
);

router.post(
  '/users',
  requireRole('Super Admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const role = (String(req.body?.role || 'Editor') as AdminRole);

    if (name.length < 2) {
      res.status(400).json({ error: 'Name is required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid email address required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Initial password must be at least 8 characters.' });
      return;
    }
    if (!['Super Admin', 'Admin', 'Editor'].includes(role)) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }

    const exists = await AdminUser.exists({ email });
    if (exists) {
      res.status(409).json({ error: `Admin user with email "${email}" already exists.` });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await AdminUser.create({
      name,
      email,
      passwordHash,
      role,
      isActive: true,
    });

    await recordActivity({
      admin: req.admin,
      action: 'CREATE',
      collectionName: 'AdminUsers',
      recordId: created._id,
      recordLabel: created.email,
      summary: `Created ${created.role} account for ${created.email}`,
    });

    res.status(201).json({
      user: {
        _id: created._id,
        name: created.name,
        email: created.email,
        role: created.role,
        isActive: created.isActive,
        createdAt: created.createdAt,
      },
      message: `${created.role} account created cleanly.`,
    });
  })
);

router.put(
  '/users/:id',
  requireRole('Super Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const user = await AdminUser.findById(req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Admin user not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    if (String(user._id) === req.admin!.id) {
      if (body.isActive === false) {
        res.status(400).json({ error: 'You cannot deactivate your own active session account.' });
        return;
      }
      if (body.role && body.role !== 'Super Admin') {
        res.status(400).json({ error: 'You cannot demote your own Super Admin role.' });
        return;
      }
    }

    if (body.name !== undefined) user.name = String(body.name).trim();
    if (body.role !== undefined && ['Super Admin', 'Admin', 'Editor'].includes(String(body.role))) {
      user.role = body.role as AdminRole;
    }
    if (body.isActive !== undefined) user.isActive = Boolean(body.isActive);
    if (body.newPassword && String(body.newPassword).length >= 8) {
      user.passwordHash = await bcrypt.hash(String(body.newPassword), 12);
      user.passwordChangedAt = new Date();
    }

    await user.save();

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'AdminUsers',
      recordId: user._id,
      recordLabel: user.email,
      summary: `Updated admin user ${user.email} (${user.role}, active=${user.isActive})`,
    });

    res.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
      },
      message: 'Admin user updated.',
    });
  })
);

// PATCH /api/admin/settings/call-status — one-click Calling Enable/Disable + Phone + Disabled Message update
router.patch(
  '/settings/call-status',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const { doc, merged } = await getHydratedSettingsDoc();

    const nextCallEnabled =
      body.callEnabled !== undefined ? Boolean(body.callEnabled) : merged.contact.callEnabled;

    let nextPhone = merged.contact.phone;
    if (body.phone !== undefined) {
      const rawPhone = String(body.phone ?? '').trim();
      if (!rawPhone) {
        nextPhone = null;
      } else {
        const normalized = normalizeIndianPhoneE164(rawPhone);
        const digitCount = normalized ? normalized.replace(/\D/g, '').length : 0;
        if (!normalized || digitCount < 8) {
          res.status(400).json({
            error: 'Please enter a valid phone number (e.g. +91 98XXXXXXXX or 10-digit mobile).',
          });
          return;
        }
        nextPhone = normalized;
      }
    }

    const nextDisabledTitle =
      body.callDisabledTitle !== undefined
        ? String(body.callDisabledTitle ?? '').trim() ||
          DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle
        : merged.contact.callDisabledTitle;

    const nextDisabledMessage =
      body.callDisabledMessage !== undefined
        ? String(body.callDisabledMessage ?? '').trim() ||
          DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage
        : merged.contact.callDisabledMessage;

    doc.contact = {
      ...merged.contact,
      callEnabled: nextCallEnabled,
      phone: nextPhone,
      callDisabledTitle: nextDisabledTitle,
      callDisabledMessage: nextDisabledMessage,
    };
    doc.markModified('contact');
    doc.updatedBy = req.admin!.id as unknown as typeof doc.updatedBy;
    await doc.save();

    await recordActivity({
      admin: req.admin,
      action: 'UPDATE',
      collectionName: 'WebsiteSettings',
      recordId: doc._id,
      recordLabel: nextCallEnabled ? 'Calling Enabled' : 'Calling Disabled',
      summary: `${nextCallEnabled ? 'Enabled' : 'Disabled'} public direct calling${
        nextPhone ? ` (${nextPhone})` : ''
      }`,
    });

    const next = mergeWebsiteSettings(doc.toObject() as unknown as Partial<WebsiteSettingsShape>);
    res.json({
      callEnabled: next.contact.callEnabled,
      phone: next.contact.phone,
      callDisabledTitle: next.contact.callDisabledTitle,
      callDisabledMessage: next.contact.callDisabledMessage,
      settings: next,
      message:
        body.phone !== undefined && body.callEnabled === undefined && body.callDisabledTitle === undefined
          ? next.contact.phone
            ? `Business call number saved (${next.contact.phone}).`
            : 'Business call number cleared.'
          : body.callDisabledTitle !== undefined && body.callEnabled === undefined && body.phone === undefined
          ? 'Calling disabled notice text saved.'
          : next.contact.callEnabled
          ? 'Direct calling settings saved & ENABLED on the website.'
          : 'Direct calling settings saved & DISABLED on the website.',
    });
  })
);

export default router;
