import { Types } from 'mongoose';
import { Property, IProperty } from '../models/Property.js';
import { Plot, IPlot } from '../models/Plot.js';
import { computeRingBounds } from './plotGeometry.js';
import { normalizeAmenityIconKey } from '../../lib/amenityIconKeys.js';
import { normalizeDisplayOrder } from '../../lib/propertyOrder.js';

export function slugifyText(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export async function ensureUniqueSlug(
  baseSlug: string,
  excludeId?: string | Types.ObjectId
): Promise<string> {
  const clean = slugifyText(baseSlug) || `project-${Date.now()}`;
  let candidate = clean;
  let counter = 1;
  while (true) {
    const query: Record<string, unknown> = { slug: candidate };
    if (excludeId) query._id = { $ne: new Types.ObjectId(String(excludeId)) };
    const exists = await Property.exists(query);
    if (!exists) return candidate;
    counter += 1;
    candidate = `${clean}-${counter}`;
  }
}

export async function recomputePropertyPlotStats(
  propertyId: string | Types.ObjectId,
  options: { skipBounds?: boolean } = {}
) {
  const { skipBounds = false } = options;
  const pid = new Types.ObjectId(String(propertyId));
  const query = Plot.find({ propertyId: pid, isArchived: false });
  if (skipBounds) query.select('availabilityStatus');
  const plots = await query.lean();

  const stats = {
    totalCount: plots.length,
    availableCount: plots.filter((p) => p.availabilityStatus === 'Available').length,
    bookedCount: plots.filter((p) => p.availabilityStatus === 'Booked').length,
    reservedCount: plots.filter((p) => p.availabilityStatus === 'Reserved').length,
    soldCount: plots.filter((p) => p.availabilityStatus === 'Sold').length,
    registeredCount: plots.filter((p) => p.availabilityStatus === 'Registered').length,
    blockedCount: plots.filter((p) => p.availabilityStatus === 'Blocked').length,
  };

  if (skipBounds) {
    const propHeader = await Property.findById(pid).select('availabilityStatus').lean();
    if (!propHeader) return stats;

    let nextAvailability = propHeader.availabilityStatus;
    if (stats.totalCount > 0) {
      const unavailableCount = stats.soldCount + stats.registeredCount;
      if (unavailableCount === stats.totalCount) {
        nextAvailability = 'Sold Out';
      } else if (stats.availableCount === 0 && propHeader.availabilityStatus !== 'Unavailable') {
        nextAvailability = 'Sold Out';
      } else if (
        stats.availableCount > 0 &&
        stats.availableCount / stats.totalCount <= 0.25 &&
        propHeader.availabilityStatus !== 'Unavailable'
      ) {
        nextAvailability = 'Limited Availability';
      } else if (
        stats.availableCount > 0 &&
        (propHeader.availabilityStatus === 'Sold Out' ||
          propHeader.availabilityStatus === 'Limited Availability')
      ) {
        nextAvailability = 'Available';
      }
    }

    await Property.updateOne(
      { _id: pid },
      {
        $set: {
          plotStats: stats,
          totalPlots: stats.totalCount,
          availabilityStatus: nextAvailability,
        },
      }
    );
    return stats;
  }

  const prop = await Property.findById(pid);
  if (!prop) return stats;

  prop.plotStats = stats;
  prop.totalPlots = stats.totalCount;

  // Keep ventureGeo bounds in sync when plot geometry changes
  if (plots.some((p) => Array.isArray(p.polygons) && (p.polygons as unknown[]).length > 0)) {
    const outerRings = plots.flatMap((p) =>
      Array.isArray(p.polygons)
        ? (p.polygons as number[][][][]).map((poly) => poly[0]).filter(Boolean)
        : []
    );
    const roadRings = Array.isArray(prop.ventureGeo?.roads)
      ? (prop.ventureGeo!.roads as { polygons?: number[][][][] }[]).flatMap((r) =>
          (r.polygons || []).map((poly) => poly[0]).filter(Boolean)
        )
      : [];
    const parkRings = Array.isArray(prop.ventureGeo?.parks)
      ? (prop.ventureGeo!.parks as { polygons?: number[][][][] }[]).flatMap((pk) =>
          (pk.polygons || []).map((poly) => poly[0]).filter(Boolean)
        )
      : [];
    const allRings = [...outerRings, ...roadRings, ...parkRings];
    const nextBounds = computeRingBounds(allRings);
    if (nextBounds) {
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
          ventureBounds: nextBounds,
          sourceType: 'manual',
          sourceName: '',
        };
      } else {
        prop.ventureGeo.enabled = true;
        prop.ventureGeo.ventureBounds = nextBounds;
      }
      prop.markModified('ventureGeo');
    }
  }

  // Keep availability summary in sync with concrete plot statuses when individual plots exist
  if (stats.totalCount > 0) {
    const unavailableCount = stats.soldCount + stats.registeredCount;
    if (unavailableCount === stats.totalCount) {
      prop.availabilityStatus = 'Sold Out';
    } else if (stats.availableCount === 0 && prop.availabilityStatus !== 'Unavailable') {
      prop.availabilityStatus = 'Sold Out';
    } else if (
      stats.availableCount > 0 &&
      stats.availableCount / stats.totalCount <= 0.25 &&
      prop.availabilityStatus !== 'Unavailable'
    ) {
      prop.availabilityStatus = 'Limited Availability';
    } else if (
      stats.availableCount > 0 &&
      (prop.availabilityStatus === 'Sold Out' || prop.availabilityStatus === 'Limited Availability')
    ) {
      prop.availabilityStatus = 'Available';
    }
  }

  await prop.save();
  return stats;
}

export function serializePublicProperty(
  prop: IProperty | (Record<string, unknown> & { _id: Types.ObjectId }),
  plots: (IPlot | Record<string, unknown>)[] = [],
  options: { includeGisGeometry?: boolean } = {}
) {
  const { includeGisGeometry = true } = options;
  const p = prop as unknown as IProperty;
  const publicStatus =
    p.availabilityStatus === 'Sold Out' ? 'Sold Out' : p.developmentStatus;

  const activeNonBlockedPlots = plots
    .filter(
      (row) => !(row as IPlot).isArchived && (row as IPlot).availabilityStatus !== 'Blocked'
    )
    .slice()
    .sort((a, b) =>
      String((a as IPlot).plotNumber || '').localeCompare(
        String((b as IPlot).plotNumber || ''),
        undefined,
        { numeric: true, sensitivity: 'base' }
      )
    );

  const visiblePlots = activeNonBlockedPlots.map((row) => {
    const pl = row as IPlot;
    const isPricePublic = pl.pricePublic !== false;
    const hasPublicPrice = isPricePublic && pl.price !== null && pl.price !== undefined;
    const basePlot: Record<string, unknown> = {
      _id: String(pl._id),
      plotNo: pl.plotNumber,
      dimensions: pl.dimensions,
      areaSqYds: `${pl.plotSize} ${pl.unit}`,
      plotSize: pl.plotSize,
      unit: pl.unit,
      facing: pl.facing,
      roadWidthFt: pl.roadWidthFt ?? 20,
      availability: pl.availabilityStatus,
      price: hasPublicPrice ? pl.price : null,
      pricePublic: isPricePublic,
      priceNote: hasPublicPrice
        ? `₹${Number(pl.price).toLocaleString('en-IN')}`
        : isPricePublic && pl.priceDisplay
          ? pl.priceDisplay
          : 'Price on Request',
      imageUrl: pl.imageUrl || null,
      offerTag: pl.offerTag || '',
      offerDetails: pl.offerDetails || '',
      description: pl.description || '',
    };

    if (includeGisGeometry) {
      basePlot.geometryType = pl.geometryType || 'Polygon';
      basePlot.polygons = Array.isArray(pl.polygons) ? pl.polygons : [];
      basePlot.bounds = pl.bounds || null;
      basePlot.centroid = Array.isArray(pl.centroid) ? pl.centroid : null;
      basePlot.isRealGeoCRS = Boolean(pl.isRealGeoCRS);
      basePlot.rawCoordinates = Array.isArray(pl.rawCoordinates) ? pl.rawCoordinates : [];
      basePlot.anchorCentroid = Array.isArray(pl.anchorCentroid) ? pl.anchorCentroid : null;
      basePlot.render3D = pl.render3D;
      basePlot.plotId = pl.plotId || '';
      basePlot.blockId = pl.blockId || '';
      basePlot.blockColor = pl.blockColor || '';
      basePlot.customColor = pl.customColor || '';
      basePlot.geometrySource = pl.geometrySource || '';
      basePlot.geometryAccuracy = pl.geometryAccuracy || '';
    }

    return basePlot;
  });

  const hasInteractiveLayout = Boolean(p.ventureGeo?.enabled) || activeNonBlockedPlots.length > 0;

  return {
    id: String(p._id),
    slug: p.slug,
    isSampleConcept: Boolean(p.isSampleConcept),
    sampleNotice: p.sampleNotice,
    title: p.title,
    category: p.category,
    location: p.location,
    locality: p.locality,
    city: p.city,
    state: p.state,
    pincode: p.pincode,
    corridorFilter: p.corridorFilter || p.locality || p.city || 'Visakhapatnam',
    plotSizeTier: p.plotSizeTier || 'Details Coming Soon',
    status: publicStatus,
    developmentStatus: p.developmentStatus,
    availabilityStatus: p.availabilityStatus,
    featured: Boolean(p.featured),
    displayOrder: normalizeDisplayOrder(p.displayOrder),
    offerTag: p.offerTag || '',
    offerDetails: p.offerDetails || '',
    heroImage: p.heroImage,
    heroImageCaption: p.heroImageCaption,
    isIllustrativeMedia: Boolean(p.isIllustrativeMedia),
    brochureUrl: p.brochureUrl || null,
    brochureName: p.brochureName || '',
    brochureSizeBytes: p.brochureSizeBytes ?? null,
    youtubeVideoUrl: p.youtubeVideoUrl || null,
    plotDimensionsSummary: p.plotDimensionsSummary || p.plotSizeOptions || 'Details Coming Soon',
    availablePlotSizes: p.availablePlotSizes || p.plotSizeOptions || 'Details Coming Soon',
    totalExtentNote: p.totalExtentNote || p.totalLandArea || 'Details Coming Soon',
    totalLandArea: p.totalLandArea,
    totalPlots: p.plotStats?.totalCount ?? p.totalPlots ?? 0,
    plotStats: p.plotStats,
    hasInteractiveLayout,
    priceDisplay: p.priceDisplay || 'Details Coming Soon',
    shortIntro: p.shortIntro,
    description: p.shortIntro || p.description,
    overview: p.shortIntro
      ? String(p.shortIntro)
          .split(/\r?\n+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : p.overview && p.overview.length > 0
        ? p.overview
        : p.description
          ? p.description.split(/\r?\n+/).map((s) => s.trim()).filter(Boolean)
          : [],
    layoutPlan: {
      status: p.layoutPlan?.status || 'Details Coming Soon',
      imageUrl: p.layoutPlan?.imageUrl || null,
      caption: p.layoutPlan?.caption || 'Master layout plan details coming soon.',
      dimensionsNote: p.layoutPlan?.dimensionsNote || '',
    },
    amenities: p.amenities || [],
    amenityItems:
      Array.isArray(p.amenityItems) && p.amenityItems.length > 0
        ? p.amenityItems
            .filter((item) => Boolean(item?.label))
            .map((item) => ({
              label: item.label,
              icon: normalizeAmenityIconKey(item.icon),
              imageUrl: item.imageUrl ? String(item.imageUrl).trim() : '',
            }))
        : (p.amenities || []).map((label) => ({ label, icon: 'auto', imageUrl: '' })),
    infrastructureDetails: p.infrastructureDetails || [],
    approvalDetails: {
      authority: p.approvalDetails?.authority || 'Details Coming Soon',
      verificationStatus: p.approvalDetails?.verificationStatus || 'Details Coming Soon',
      approvalNumber:
        p.approvalDetails?.verificationStatus === 'Verified'
          ? p.approvalDetails?.approvalNumber || null
          : null,
      note: p.approvalDetails?.note || '',
    },
    locationConnectivity: p.locationConnectivity || [],
    mapIntegration: {
      latitude: p.mapIntegration?.latitude ?? null,
      longitude: p.mapIntegration?.longitude ?? null,
      googleMapsEmbedUrl: p.mapIntegration?.googleMapsEmbedUrl || null,
      googleMapsLink: p.mapIntegration?.googleMapsLink || null,
      regionSummary: p.mapIntegration?.regionSummary || p.location,
    },
    gallery: (p.gallery || [])
      .slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map((g) => ({
        src: g.url,
        alt: g.alt || p.title,
        caption: g.caption || '',
        isIllustrative: Boolean(g.isIllustrative),
      })),
    developmentPhotos: (p.developmentPhotos || [])
      .slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map((g) => ({
        src: g.url,
        alt: g.alt || p.title,
        caption: g.caption || '',
        isIllustrative: Boolean(g.isIllustrative),
      })),
    beforeAfterComparisons: (p.beforeAfterComparisons || [])
      .filter((item) => Boolean(item?.beforeImageUrl && item?.afterImageUrl))
      .slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map((item) => ({
        beforeImageUrl: item.beforeImageUrl,
        afterImageUrl: item.afterImageUrl,
        beforeLabel: item.beforeLabel || 'Before Development',
        afterLabel: item.afterLabel || 'After Development',
        caption: item.caption || '',
      })),
    locationHighlightImages: (p.locationHighlightImages || [])
      .filter((img) => Boolean(img?.url))
      .slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map((img) => ({
        url: img.url,
        label: img.label || '',
      })),
    plotInventoryNote:
      visiblePlots.length > 0
        ? `Live plot register (${visiblePlots.length} public plot ${visiblePlots.length === 1 ? 'record' : 'records'}). Sold, Booked, Registered, and Reserved plots are excluded from available inventory.`
        : p.plotInventoryNote,
    ventureGeo: p.ventureGeo
      ? {
          enabled: Boolean(p.ventureGeo.enabled),
          anchor: {
            lat: p.ventureGeo.anchor?.lat ?? p.mapIntegration?.latitude ?? 17.781,
            lng: p.ventureGeo.anchor?.lng ?? p.mapIntegration?.longitude ?? 83.344,
            bearingDeg: p.ventureGeo.anchor?.bearingDeg ?? 0,
            scaleFactor: p.ventureGeo.anchor?.scaleFactor ?? 1.0,
            label: p.ventureGeo.anchor?.label || p.title,
          },
          roads: includeGisGeometry ? p.ventureGeo.roads || [] : [],
          parks: includeGisGeometry ? p.ventureGeo.parks || [] : [],
          amenities: includeGisGeometry ? p.ventureGeo.amenities || [] : [],
          boundaryPolygon: includeGisGeometry ? p.ventureGeo.boundaryPolygon || null : null,
          referencePoints: includeGisGeometry ? p.ventureGeo.referencePoints || [] : [],
          calibration: includeGisGeometry ? p.ventureGeo.calibration || null : null,
          ventureBounds: includeGisGeometry ? p.ventureGeo.ventureBounds || null : null,
          statusColors: p.ventureGeo.statusColors || {},
          sourceType: p.ventureGeo.sourceType || 'manual',
          sourceName: p.ventureGeo.sourceName || '',
        }
      : undefined,
    plots:
      visiblePlots.length > 0
        ? visiblePlots
        : [
            {
              plotNo: 'Pending Release',
              dimensions: 'Details Coming Soon',
              areaSqYds: 'Details Coming Soon',
              facing: 'Details Coming Soon',
              availability: 'Details Coming Soon',
              priceNote: 'Details Coming Soon',
            },
          ],
    whatsappInquiryText:
      p.whatsappInquiryText ||
      `Hello Grace SRK, I would like information on ${p.title} (${p.location}).`,
    seoTitle: p.seoTitle || `${p.title} | Grace SRK Builders & Developers`,
    seoDescription: p.seoDescription || p.shortIntro,
  };
}
