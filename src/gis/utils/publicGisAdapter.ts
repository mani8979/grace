import { PlotRecord, PropertyProject, PropertyVentureGeo } from '../../data/projects';
import { VIZAG_DEFAULT_ANCHOR } from '../mapConfig';
import { GeoAnchor, GisPlot, PlotStatusKey } from '../types';
import { hasRecentAdminMutation, resolveApiUrl } from '../../utils/apiBase';

export interface ResolvedCorridorLocation {
  lat: number;
  lng: number;
  label: string;
  isVerifiedCoord: boolean;
}

export function resolveProjectCorridorLocation(
  project: Pick<PropertyProject, 'title' | 'slug' | 'corridorFilter' | 'ventureGeo' | 'mapIntegration'>,
  fallbackIdx = 0
): ResolvedCorridorLocation {
  const anchor = project.ventureGeo?.anchor;
  if (anchor && Number.isFinite(anchor.lat) && Number.isFinite(anchor.lng)) {
    return {
      lat: anchor.lat,
      lng: anchor.lng,
      label: anchor.label || project.corridorFilter || project.title,
      isVerifiedCoord: true,
    };
  }

  const lat = project.mapIntegration?.latitude;
  const lng = project.mapIntegration?.longitude;
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return {
      lat,
      lng,
      label: project.corridorFilter || project.title,
      isVerifiedCoord: true,
    };
  }

  const key = `${project.corridorFilter || ''} ${project.slug || ''} ${project.title || ''}`.toLowerCase();
  if (key.includes('north') || key.includes('anandapuram') || key.includes('madhurawada')) {
    return { lat: 17.905, lng: 83.345, label: project.corridorFilter || project.title, isVerifiedCoord: false };
  }
  if (key.includes('coastal') || key.includes('rushikonda') || key.includes('bheemili')) {
    return { lat: 17.758, lng: 83.388, label: project.corridorFilter || project.title, isVerifiedCoord: false };
  }
  if (key.includes('suburban') || key.includes('anakapalle')) {
    return { lat: 17.648, lng: 83.142, label: project.corridorFilter || project.title, isVerifiedCoord: false };
  }

  const offsets: [number, number][] = [
    [0.06, 0.01],
    [0.0, 0.04],
    [-0.08, -0.1],
  ];
  const [dLat, dLng] = offsets[fallbackIdx % offsets.length];
  return {
    lat: VIZAG_DEFAULT_ANCHOR.lat + dLat,
    lng: VIZAG_DEFAULT_ANCHOR.lng + dLng,
    label: project.corridorFilter || project.title,
    isVerifiedCoord: false,
  };
}

export interface PublicGisPayload {
  propertyId: string;
  slug: string;
  title: string;
  location: string;
  category: string;
  status: string;
  availabilityStatus: string;
  hasInteractiveLayout: boolean;
  plotStats?: PropertyProject['plotStats'];
  ventureGeo: PropertyVentureGeo | null;
  plots: PlotRecord[];
}

export function mapPublicPlotStatusKey(status: string): PlotStatusKey {
  const s = String(status || '').toLowerCase();
  if (s === 'booked') return 'booked';
  if (s === 'sold') return 'sold';
  if (s === 'registered') return 'registered';
  if (s === 'reserved') return 'reserved';
  return 'available';
}

export function mapPublicPlotRecordsToGis(plots: PlotRecord[] = []): GisPlot[] {
  return plots
    .filter((p) => Array.isArray(p.polygons) && p.polygons.length > 0)
    .map((p, idx) => {
      const hasApprovedPublicPrice = p.pricePublic !== false && p.price !== null && p.price !== undefined;
      return {
        _id: p._id || `pub-${idx}`,
        id: p._id || p.plotNo,
        plotNumber: p.plotNo,
        areaSqYds: undefined,
        areaSqYards: p.plotSize ?? (parseFloat(p.areaSqYds) || 200),
        unit: p.unit || 'sq. yd.',
        dimensions: p.dimensions,
        priceINR: hasApprovedPublicPrice ? p.price! : null,
        priceDisplay: hasApprovedPublicPrice ? p.priceNote : 'Price on Request',
        imageUrl: p.imageUrl || null,
        offerTag: p.offerTag || '',
        offerDetails: p.offerDetails || '',
        description: p.description || '',
        facing: p.facing,
        roadWidthFt: p.roadWidthFt ?? 20,
        status: mapPublicPlotStatusKey(p.availability),
        availabilityStatus: p.availability,
        geometryType: p.geometryType || 'Polygon',
        rawCoordinates: p.rawCoordinates || [],
        anchorCentroid: p.anchorCentroid || null,
        polygons: p.polygons || [],
        bounds: p.bounds || null,
        centroid: p.centroid || null,
        isRealGeoCRS: Boolean(p.isRealGeoCRS),
        render3D: p.render3D as GisPlot['render3D'],
        plotId: p.plotId || '',
        blockId: p.blockId || '',
        blockColor: p.blockColor || '',
        customColor: p.customColor || '',
        geometrySource: p.geometrySource || '',
        geometryAccuracy: p.geometryAccuracy || '',
      };
    });
}

export function resolveVentureAnchor(
  ventureGeo?: PropertyVentureGeo | null,
  mapIntegration?: PropertyProject['mapIntegration'],
  fallbackLabel = 'Grace SRK Layout'
): GeoAnchor {
  const a = ventureGeo?.anchor;
  const lat = a?.lat ?? mapIntegration?.latitude ?? VIZAG_DEFAULT_ANCHOR.lat;
  const lng = a?.lng ?? mapIntegration?.longitude ?? VIZAG_DEFAULT_ANCHOR.lng;
  return {
    lat,
    lng,
    bearingDeg: Number.isFinite(a?.bearingDeg) ? Number(a!.bearingDeg) : 0,
    scaleFactor:
      Number.isFinite(a?.scaleFactor) && Number(a!.scaleFactor) >= 0.5 && Number(a!.scaleFactor) <= 2.0
        ? Number(a!.scaleFactor)
        : 1.0,
    label: a?.label || fallbackLabel,
  };
}

export function resolveAnchorWithCorridorFallback(
  ventureGeo?: PropertyVentureGeo | null,
  project?: Pick<
    PropertyProject,
    'title' | 'slug' | 'corridorFilter' | 'ventureGeo' | 'mapIntegration'
  > | null
): GeoAnchor {
  const effectiveGeo = ventureGeo || project?.ventureGeo;
  const hasExplicitCoord = Boolean(
    effectiveGeo?.anchor ||
      (typeof project?.mapIntegration?.latitude === 'number' &&
        typeof project?.mapIntegration?.longitude === 'number')
  );
  if (hasExplicitCoord || !project) {
    return resolveVentureAnchor(effectiveGeo, project?.mapIntegration, project?.title);
  }
  const corridor = resolveProjectCorridorLocation(project);
  return {
    lat: corridor.lat,
    lng: corridor.lng,
    bearingDeg: 0,
    label: project.title,
  };
}

export async function fetchPropertyGisLayout(slug: string): Promise<PublicGisPayload> {
  const isFresh = hasRecentAdminMutation();
  const res = await fetch(
    resolveApiUrl(`/api/properties/${encodeURIComponent(slug)}/gis${isFresh ? '?fresh=1' : ''}`),
    {
      credentials: isFresh ? 'include' : 'omit',
      cache: isFresh ? 'no-store' : 'default',
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.gis) {
    throw new Error(data?.error || 'Unable to load interactive property layout from database.');
  }
  return data.gis as PublicGisPayload;
}
