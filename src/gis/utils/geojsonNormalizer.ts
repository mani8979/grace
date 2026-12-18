import { featureCollection, lineString, multiPolygon, polygon } from '@turf/helpers';
import centroid from '@turf/centroid';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import pointOnFeature from '@turf/point-on-feature';
import turfUnion from '@turf/union';
import turfBuffer from '@turf/buffer';
import { VIZAG_DEFAULT_ANCHOR } from '../mapConfig';
import {
  GeoAnchor,
  GisPlot,
  LocalBounds,
  ParsedVentureLayout,
  PlotStatusKey,
  VentureAmenity,
  VentureCalibration,
  VenturePark,
  VentureReferencePoint,
  VentureRoad,
} from '../types';
import { isPointInRing, isPointNearPolygons } from './geometryValidator';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const METERS_PER_DEG_LAT = 110574.2727;
const WGS84_A = 6378137.0;
const WGS84_B = 6356752.3142451793;
const WGS84_E2 = 1 - (WGS84_B * WGS84_B) / (WGS84_A * WGS84_A);
const WGS84_EP2 = (WGS84_A * WGS84_A - WGS84_B * WGS84_B) / (WGS84_B * WGS84_B);

interface DatasetOrigin {
  originLng: number;
  originLat: number;
  isSyntheticNearZero: boolean;
  metersPerDegLng: number;
  metersPerDegLat: number;
}

function collectCoordsFromGeometry(geometry: any, out: number[][] = []): number[][] {
  if (!geometry) return out;
  const { type, coordinates } = geometry;
  if (type === 'Point' && Array.isArray(coordinates)) out.push(coordinates);
  else if (type === 'Polygon' && Array.isArray(coordinates)) {
    for (const ring of coordinates) for (const pt of ring) out.push(pt);
  } else if (type === 'MultiPolygon' && Array.isArray(coordinates)) {
    for (const poly of coordinates) {
      for (const ring of poly) for (const pt of ring) out.push(pt);
    }
  } else if (type === 'LineString' && Array.isArray(coordinates)) {
    for (const pt of coordinates) out.push(pt);
  }
  return out;
}

function extractGeoJsonFeatures(geojson: any): any[] {
  if (!geojson) return [];
  if (Array.isArray(geojson)) return geojson;
  if (geojson.type === 'Feature') return [geojson];
  if (Array.isArray(geojson.features)) return geojson.features;
  return [];
}

export function computeDatasetOrigin(geojson: any): DatasetOrigin {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const feature of extractGeoJsonFeatures(geojson)) {
    const pts = collectCoordsFromGeometry(feature.geometry);
    for (const [lng, lat] of pts) {
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }

  if (!Number.isFinite(minLng)) {
    return {
      originLng: 0,
      originLat: 0,
      isSyntheticNearZero: true,
      metersPerDegLng: 111319.49079,
      metersPerDegLat: METERS_PER_DEG_LAT,
    };
  }

  const originLng = (minLng + maxLng) / 2;
  const originLat = (minLat + maxLat) / 2;

  return {
    originLng,
    originLat,
    isSyntheticNearZero: Math.abs(originLng) < 1.0 && Math.abs(originLat) < 1.0,
    metersPerDegLng: 111319.49079 * Math.cos(originLat * DEG_TO_RAD),
    metersPerDegLat: METERS_PER_DEG_LAT,
  };
}

export function rotateLocalEN(east: number, north: number, bearingDeg = 0): [number, number] {
  if (!bearingDeg) return [east, north];
  const rad = -bearingDeg * DEG_TO_RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [east * c - north * s, east * s + north * c];
}

export function normalizeLngLatToLocal(
  [lng, lat]: [number, number],
  origin: DatasetOrigin
): [number, number] {
  const x = (lng - origin.originLng) * origin.metersPerDegLng;
  const z = -(lat - origin.originLat) * origin.metersPerDegLat;
  return [x, z];
}

/**
 * Pure WGS84 ENU inverse projection (matches Cesium Transforms.eastNorthUpToFixedFrame
 * + Cartographic.fromCartesian without bundling the Cesium library into 2D/admin routes).
 */
export function localMetersToAnchorLngLat(
  [x, z]: [number, number],
  anchor: GeoAnchor = VIZAG_DEFAULT_ANCHOR,
  _enuMatrix?: unknown
): [number, number] {
  const lat0 = anchor.lat * DEG_TO_RAD;
  const lng0 = anchor.lng * DEG_TO_RAD;
  const sinLat = Math.sin(lat0);
  const cosLat = Math.cos(lat0);
  const sinLng = Math.sin(lng0);
  const cosLng = Math.cos(lng0);

  const n0 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const x0 = n0 * cosLat * cosLng;
  const y0 = n0 * cosLat * sinLng;
  const z0 = n0 * (1 - WGS84_E2) * sinLat;

  const scale =
    Number.isFinite(anchor.scaleFactor) && Number(anchor.scaleFactor) > 0
      ? Number(anchor.scaleFactor)
      : 1.0;
  const [east, north] = rotateLocalEN(x * scale, -z * scale, anchor.bearingDeg || 0);
  const px = x0 + -sinLng * east + -sinLat * cosLng * north;
  const py = y0 + cosLng * east + -sinLat * sinLng * north;
  const pz = z0 + cosLat * north;

  const p = Math.hypot(px, py);
  const theta = Math.atan2(pz * WGS84_A, p * WGS84_B);
  const sinTheta = Math.sin(theta);
  const cosTheta = Math.cos(theta);
  const lat = Math.atan2(
    pz + WGS84_EP2 * WGS84_B * sinTheta * sinTheta * sinTheta,
    p - WGS84_E2 * WGS84_A * cosTheta * cosTheta * cosTheta
  );
  const lng = Math.atan2(py, px);
  return [Number((lng * RAD_TO_DEG).toFixed(7)), Number((lat * RAD_TO_DEG).toFixed(7))];
}

export function getPolygonRingsLocal(geometry: any, origin: DatasetOrigin): number[][][][] {
  if (!geometry) return [];
  if (geometry.type === 'Polygon') {
    return [
      geometry.coordinates.map((ring: [number, number][]) =>
        ring.map((c) => normalizeLngLatToLocal(c, origin))
      ),
    ];
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.map((poly: [number, number][][]) =>
      poly.map((ring) => ring.map((c) => normalizeLngLatToLocal(c, origin)))
    );
  }
  return [];
}

export function localPolygonsToAnchorGeoJSON(
  localPolygons: number[][][][],
  geometryType: 'Polygon' | 'MultiPolygon' = 'Polygon',
  anchor: GeoAnchor = VIZAG_DEFAULT_ANCHOR,
  enuMatrix?: unknown
): any {
  if (geometryType === 'MultiPolygon') {
    return localPolygons.map((poly) =>
      poly.map((ring) => ring.map((pt) => localMetersToAnchorLngLat([pt[0], pt[1]], anchor, enuMatrix)))
    );
  }
  const primary = localPolygons[0] || [];
  return primary.map((ring) =>
    ring.map((pt) => localMetersToAnchorLngLat([pt[0], pt[1]], anchor, enuMatrix))
  );
}

export function shiftLocalPolygons(
  localPolygons: number[][][][],
  deltaEastM = 0,
  deltaNorthM = 0
): number[][][][] {
  const dx = Number(deltaEastM) || 0;
  const dz = -(Number(deltaNorthM) || 0);
  return localPolygons.map((poly) =>
    poly.map((ring) => ring.map(([x, z]) => [x + dx, z + dz]))
  );
}

export function computeAnchoredPointOnSurface(
  coords: any,
  geometryType: 'Polygon' | 'MultiPolygon' = 'Polygon',
  fallback: [number, number] | null = null
): [number, number] | null {
  if (!Array.isArray(coords) || coords.length === 0) return fallback;
  try {
    const feat =
      geometryType === 'MultiPolygon' ? multiPolygon(coords) : polygon(coords);
    const c = centroid(feat as any);
    if (booleanPointInPolygon(c, feat as any)) {
      return c.geometry.coordinates as [number, number];
    }
    return pointOnFeature(feat as any).geometry.coordinates as [number, number];
  } catch {
    return fallback;
  }
}

export function buildVentureBoundaryLocalRing(
  ventureBounds: LocalBounds | null,
  padX = 9,
  padZ = 8
): number[][] {
  if (!ventureBounds) return [];
  const minX = ventureBounds.minX - padX;
  const maxX = ventureBounds.maxX + padX;
  const minZ = ventureBounds.minZ - padZ;
  const maxZ = ventureBounds.maxZ + padZ;
  return [
    [minX, maxZ],
    [maxX, maxZ],
    [maxX, minZ],
    [minX, minZ],
    [minX, maxZ],
  ];
}

export function computeLocalBounds(ringsList: number[][][]): LocalBounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const ring of ringsList) {
    if (!Array.isArray(ring)) continue;
    for (const [x, z] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }

  if (!Number.isFinite(minX)) {
    return {
      minX: -40,
      maxX: 40,
      minZ: -40,
      maxZ: 40,
      width: 80,
      depth: 80,
      centerX: 0,
      centerZ: 0,
    };
  }

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    width: maxX - minX,
    depth: maxZ - minZ,
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
  };
}

export function computeRingCentroid(ring: number[][]): [number, number] {
  if (!ring || ring.length === 0) return [0, 0];
  const isClosed =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1];
  const pts = isClosed ? ring.slice(0, -1) : ring;
  if (pts.length < 3) return [pts[0][0], pts[0][1]];

  let twiceArea = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    const cross = x0 * z1 - x1 * z0;
    twiceArea += cross;
    cx += (x0 + x1) * cross;
    cz += (z0 + z1) * cross;
  }

  if (Math.abs(twiceArea) > 1e-6) {
    const areaCentroid: [number, number] = [cx / (3 * twiceArea), cz / (3 * twiceArea)];
    if (isPointInRing(areaCentroid, ring)) {
      return areaCentroid;
    }
  }

  let sx = 0;
  let sz = 0;
  for (const [px, pz] of pts) {
    sx += px;
    sz += pz;
  }
  return [sx / pts.length, sz / pts.length];
}

export function reanchorPlotGeometry(
  plot: GisPlot,
  anchor: GeoAnchor = VIZAG_DEFAULT_ANCHOR,
  enuMatrix?: unknown
): GisPlot {
  if (!plot?.polygons?.length) return plot;
  if (plot.isRealGeoCRS && Array.isArray(plot.rawCoordinates) && plot.rawCoordinates.length) {
    return {
      ...plot,
      anchorCentroid:
        computeAnchoredPointOnSurface(
          plot.rawCoordinates,
          plot.geometryType || 'Polygon',
          plot.anchorCentroid
        ) || plot.anchorCentroid,
    };
  }
  const centroidPt = plot.centroid || computeRingCentroid(plot.polygons[0][0]);
  const rawCoordinates = localPolygonsToAnchorGeoJSON(
    plot.polygons,
    plot.geometryType || 'Polygon',
    anchor,
    enuMatrix
  );
  const fallbackAnchorPt = localMetersToAnchorLngLat(centroidPt, anchor, enuMatrix);
  return {
    ...plot,
    rawCoordinates,
    anchorCentroid:
      computeAnchoredPointOnSurface(
        rawCoordinates,
        plot.geometryType || 'Polygon',
        fallbackAnchorPt
      ) || fallbackAnchorPt,
  };
}

export function buildAnchoredLayoutGeoJSON(
  {
    plots = [],
    roads = [],
    parks = [],
    amenities = [],
    boundaryPolygon = null,
    referencePoints = [],
    calibration = null,
    ventureBounds = null,
    ventureName = 'Plotted Venture',
  }: {
    plots?: GisPlot[];
    roads?: VentureRoad[];
    parks?: VenturePark[];
    amenities?: VentureAmenity[];
    boundaryPolygon?: number[][][] | null;
    referencePoints?: VentureReferencePoint[];
    calibration?: VentureCalibration | null;
    ventureBounds?: LocalBounds | null;
    ventureName?: string;
  },
  anchor: GeoAnchor = VIZAG_DEFAULT_ANCHOR
) {
  const features: any[] = [];

  if (Array.isArray(boundaryPolygon) && boundaryPolygon[0]?.length >= 4) {
    const boundaryGeoCoords = localPolygonsToAnchorGeoJSON(
      [boundaryPolygon],
      'Polygon',
      anchor
    );
    const bBounds = computeLocalBounds([boundaryPolygon[0]]);
    const boundaryCenter = localMetersToAnchorLngLat(
      [bBounds.centerX, bBounds.centerZ],
      anchor
    );
    features.push({
      type: 'Feature',
      properties: {
        featureType: 'venture_boundary',
        name: ventureName,
        plotCount: plots.length,
        isIrregularBoundary: true,
      },
      geometry: { type: 'Polygon', coordinates: boundaryGeoCoords },
    });
    features.push({
      type: 'Feature',
      properties: {
        featureType: 'venture_boundary_label',
        name: `${ventureName} (${plots.length} Plots)`,
      },
      geometry: { type: 'Point', coordinates: boundaryCenter },
    });
  } else if (ventureBounds) {
    const boundaryRingLocal = buildVentureBoundaryLocalRing(ventureBounds, 9, 8);
    const boundaryGeoCoords = localPolygonsToAnchorGeoJSON(
      [[boundaryRingLocal]],
      'Polygon',
      anchor
    );
    const boundaryCenter = localMetersToAnchorLngLat(
      [ventureBounds.centerX, ventureBounds.centerZ],
      anchor
    );
    features.push({
      type: 'Feature',
      properties: {
        featureType: 'venture_boundary',
        name: ventureName,
        plotCount: plots.length,
        isIrregularBoundary: false,
      },
      geometry: { type: 'Polygon', coordinates: boundaryGeoCoords },
    });
    features.push({
      type: 'Feature',
      properties: {
        featureType: 'venture_boundary_label',
        name: `${ventureName} (${plots.length} Plots)`,
      },
      geometry: { type: 'Point', coordinates: boundaryCenter },
    });
  }

  const anchoredRoadPolys: any[] = [];
  for (const r of roads || []) {
    const coords = r.isRealGeoCRS
      ? r.anchorCoordinates
      : localPolygonsToAnchorGeoJSON(r.polygons, 'Polygon', anchor);
    if (!Array.isArray(coords) || !coords.length) continue;

    try {
      const poly = polygon(coords, {
        featureType: 'road',
        name: r.name,
        roadWidthFt: r.roadWidthFt || 20,
      });
      anchoredRoadPolys.push(poly);
    } catch {
      // skip invalid road ring
    }

    const rBounds =
      r.bounds ||
      (Array.isArray(r.polygons) && r.polygons.length
        ? computeLocalBounds(r.polygons.map((poly: any) => poly?.[0]).filter(Boolean))
        : null);
    if (rBounds) {
      const { minX, maxX, minZ, maxZ, width, depth, centerX, centerZ } = rBounds;
      const isHorizontal = width >= depth;
      const startGeo = localMetersToAnchorLngLat(
        isHorizontal ? [minX, centerZ] : [centerX, minZ],
        anchor
      );
      const endGeo = localMetersToAnchorLngLat(
        isHorizontal ? [maxX, centerZ] : [centerX, maxZ],
        anchor
      );
      features.push({
        type: 'Feature',
        properties: {
          featureType: 'road_centerline',
          name: `${r.name}${r.roadWidthFt ? ` (${r.roadWidthFt} ft)` : ''}`,
        },
        geometry: { type: 'LineString', coordinates: [startGeo, endGeo] },
      });
    }
  }

  if (anchoredRoadPolys.length > 0) {
    try {
      const unioned =
        anchoredRoadPolys.length === 1
          ? anchoredRoadPolys[0]
          : turfUnion(featureCollection(anchoredRoadPolys) as any);
      if (unioned?.geometry) {
        features.push({
          type: 'Feature',
          properties: { featureType: 'road_union', name: 'Internal Road Network' },
          geometry: unioned.geometry,
        });
      }
    } catch {
      for (const rp of anchoredRoadPolys) {
        features.push({
          type: 'Feature',
          properties: { featureType: 'road_union', name: rp.properties?.name || 'Road' },
          geometry: rp.geometry,
        });
      }
    }
  }

  for (const p of parks || []) {
    features.push({
      type: 'Feature',
      properties: { featureType: 'park', name: p.name },
      geometry: {
        type: 'Polygon',
        coordinates: p.isRealGeoCRS
          ? p.anchorCoordinates
          : localPolygonsToAnchorGeoJSON(p.polygons, 'Polygon', anchor),
      },
    });
  }

  for (const a of amenities || []) {
    features.push({
      type: 'Feature',
      properties: { featureType: 'amenity', name: a.name, amenityType: a.amenityType },
      geometry: {
        type: 'Point',
        coordinates: a.isRealGeoCRS
          ? a.anchorCoordinates
          : localMetersToAnchorLngLat(a.position, anchor),
      },
    });
  }

  for (const refPt of referencePoints || []) {
    const coord = Array.isArray(refPt.geoLngLat) && refPt.geoLngLat.length === 2
      ? refPt.geoLngLat
      : localMetersToAnchorLngLat(refPt.position || [0, 0], anchor);
    features.push({
      type: 'Feature',
      properties: {
        featureType: 'reference_point',
        refKind: refPt.refKind || 'reference',
        name: refPt.name || 'Reference Point',
        note: refPt.note || '',
      },
      geometry: { type: 'Point', coordinates: coord },
    });
  }

  for (const cp of calibration?.controlPoints || []) {
    if (!Array.isArray(cp.brochureLocalXZ)) continue;
    const localGeo = localMetersToAnchorLngLat(cp.brochureLocalXZ, anchor);
    features.push({
      type: 'Feature',
      properties: {
        featureType: 'calibration_point_local',
        cpId: cp.id,
        name: cp.label,
      },
      geometry: { type: 'Point', coordinates: localGeo },
    });
    if (Array.isArray(cp.geoLngLat) && cp.geoLngLat.length === 2) {
      features.push({
        type: 'Feature',
        properties: {
          featureType: 'calibration_point_target',
          cpId: cp.id,
          name: `${cp.label} (Satellite)`,
        },
        geometry: { type: 'Point', coordinates: cp.geoLngLat },
      });
      features.push({
        type: 'Feature',
        properties: {
          featureType: 'calibration_link',
          cpId: cp.id,
        },
        geometry: { type: 'LineString', coordinates: [localGeo, cp.geoLngLat] },
      });
    }
  }

  return { type: 'FeatureCollection', features };
}

export function offsetRingPoints(ring: number[][], insetMeters = 0): number[][] {
  if (!Array.isArray(ring) || ring.length < 3 || insetMeters === 0) return ring;
  const first = ring[0];
  const last = ring[ring.length - 1];
  const isClosed =
    ring.length > 3 &&
    Math.abs(first[0] - last[0]) < 1e-8 &&
    Math.abs(first[1] - last[1]) < 1e-8;
  const pts = isClosed ? ring.slice(0, -1) : ring;

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [px, pz] of pts) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;

  return pts.map(([px, pz]) => {
    const dx = px - cx;
    const dz = pz - cz;
    const nextX =
      Math.abs(dx) > Math.abs(insetMeters) ? px + Math.sign(dx) * insetMeters : cx;
    const nextZ =
      Math.abs(dz) > Math.abs(insetMeters) ? pz + Math.sign(dz) * insetMeters : cz;
    return [nextX, nextZ];
  });
}

function normalizeStatusKey(raw: unknown): PlotStatusKey {
  const s = String(raw || 'available').toLowerCase().trim();
  if (s === 'booked') return 'booked';
  if (s === 'sold') return 'sold';
  if (s === 'registered') return 'registered';
  if (s === 'reserved') return 'reserved';
  if (s === 'blocked') return 'blocked';
  return 'available';
}

export function normalizeStatusTitle(raw: unknown): string {
  const s = normalizeStatusKey(raw);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Parse a GeoJSON FeatureCollection into normalized local geometry & initial anchor.
 */
export function parseVentureGeoJSON(
  geojson: any,
  targetAnchor: GeoAnchor = VIZAG_DEFAULT_ANCHOR,
  ventureTitle = 'Plotted Venture'
): ParsedVentureLayout {
  const rawMetaCal = geojson?.metadata?.calibration;
  const computedOrigin = computeDatasetOrigin(geojson);
  const origin: DatasetOrigin =
    !computedOrigin.isSyntheticNearZero &&
    rawMetaCal &&
    Number.isFinite(Number(rawMetaCal.anchorLat)) &&
    Number.isFinite(Number(rawMetaCal.anchorLng))
      ? {
          originLng: Number(rawMetaCal.anchorLng),
          originLat: Number(rawMetaCal.anchorLat),
          isSyntheticNearZero: false,
          metersPerDegLng: 111319.49079 * Math.cos(Number(rawMetaCal.anchorLat) * DEG_TO_RAD),
          metersPerDegLat: METERS_PER_DEG_LAT,
        }
      : computedOrigin;
  const effectiveAnchor: GeoAnchor = origin.isSyntheticNearZero
    ? targetAnchor
    : {
        lng: Number(rawMetaCal?.anchorLng ?? origin.originLng),
        lat: Number(rawMetaCal?.anchorLat ?? origin.originLat),
        bearingDeg: Number(rawMetaCal?.bearingDeg ?? targetAnchor.bearingDeg ?? 0),
        scaleFactor: Number(rawMetaCal?.scaleFactor ?? targetAnchor.scaleFactor ?? 1.0),
        label: ventureTitle,
        isVisualizationAnchor: false,
      };

  const plots: GisPlot[] = [];
  const roads: VentureRoad[] = [];
  const parks: VenturePark[] = [];
  const amenities: VentureAmenity[] = [];
  const referencePoints: VentureReferencePoint[] = [];
  let boundaryPolygon: number[][][] | undefined;

  for (const feature of extractGeoJsonFeatures(geojson)) {
    const props = feature.properties || {};
    const geomType = feature.geometry?.type;
    const rawType = String(props.featureType || props.feature_type || '').toLowerCase().trim();
    const hasPlotKey = Boolean(
      props.plotNumber ||
        props.plotNo ||
        props.plot_no ||
        props.PlotNo ||
        props.Plot_No ||
        props.plot ||
        props.Plot
    );
    const featureType =
      rawType ||
      (hasPlotKey || geomType === 'Polygon' || geomType === 'MultiPolygon' ? 'plot' : undefined);

    if (featureType === 'plot') {
      const polygons = getPolygonRingsLocal(feature.geometry, origin);
      if (polygons.length === 0) continue;
      const primaryOuter = polygons[0][0];
      const bounds = computeLocalBounds([primaryOuter]);
      const plotCentroid = computeRingCentroid(primaryOuter);
      const fallbackAnchorPt = origin.isSyntheticNearZero
        ? localMetersToAnchorLngLat(plotCentroid, effectiveAnchor)
        : [
            feature.geometry.coordinates?.[0]?.[0]?.[0] || effectiveAnchor.lng,
            feature.geometry.coordinates?.[0]?.[0]?.[1] || effectiveAnchor.lat,
          ] as [number, number];
      const anchorCoordinates = origin.isSyntheticNearZero
        ? localPolygonsToAnchorGeoJSON(polygons, feature.geometry.type, effectiveAnchor)
        : feature.geometry.coordinates;
      const anchorCentroid =
        computeAnchoredPointOnSurface(anchorCoordinates, feature.geometry.type, fallbackAnchorPt) ||
        fallbackAnchorPt;

      const plotNumber = String(
        props.plotNumber ||
          props.plotNo ||
          props.plot_no ||
          props.PlotNo ||
          props.Plot_No ||
          props.plot ||
          props.Plot ||
          props.name ||
          props.Name ||
          props.title ||
          feature.id ||
          `P-${plots.length + 1}`
      ).trim();
      const status = normalizeStatusKey(props.status || props.availabilityStatus);

      plots.push({
        id: String(props.plotId || props.plot_id || feature.id || plotNumber),
        plotId: String(props.plotId || props.plot_id || feature.id || plotNumber),
        plotNumber,
        blockId: String(props.blockId || props.block_id || ''),
        blockColor: String(props.blockColor || props.block_color || ''),
        geometrySource: String(props.geometrySource || props.geometry_status || ''),
        geometryAccuracy: String(props.geometryAccuracy || ''),
        areaSqYards: Number(props.areaSqYards ?? props.area_sq_yards ?? props.plotSize ?? 200) || 200,
        unit: props.unit === 'sq. ft.' ? 'sq. ft.' : 'sq. yd.',
        dimensions: String(props.dimensions || props.dimension_ft || '40 x 45 ft'),
        frontageFt: props.frontageFt ?? null,
        depthFt: props.depthFt ?? null,
        priceINR:
          props.priceINR !== undefined && props.priceINR !== null
            ? Number(props.priceINR)
            : props.price !== undefined && props.price !== null
              ? Number(props.price)
              : null,
        facing: String(props.facing || 'East'),
        roadWidthFt: Number(props.roadWidthFt ?? 20) || 20,
        status,
        availabilityStatus: normalizeStatusTitle(status),
        demoOnly: Boolean(props.demoOnly),
        isRealGeoCRS: !origin.isSyntheticNearZero,
        geometryType: feature.geometry.type === 'MultiPolygon' ? 'MultiPolygon' : 'Polygon',
        render3D: props.render3D || {
          layer: 'plot-surface',
          baseElevationM: 0.12,
          extrusionHeightM: 0.18,
          boundaryHeightM: 0.35,
          labelHeightM: 0.42,
          labelAnchor: 'polygon-centroid',
          renderHintOnly: true,
        },
        rawCoordinates: anchorCoordinates,
        anchorCentroid,
        polygons,
        bounds,
        centroid: plotCentroid,
      });
    } else if (featureType === 'road') {
      let effectiveGeom = feature.geometry;
      if (effectiveGeom?.type === 'LineString' && Array.isArray(effectiveGeom.coordinates)) {
        const widthFt = Number(props.roadWidthFt || 20);
        const halfWidthKm = (widthFt * 0.3048) / 2000;
        try {
          const lineFeat = origin.isSyntheticNearZero
            ? lineString(
                effectiveGeom.coordinates.map((pt: [number, number]) =>
                  localMetersToAnchorLngLat(
                    normalizeLngLatToLocal(pt, origin),
                    effectiveAnchor
                  )
                )
              )
            : lineString(effectiveGeom.coordinates);
          const buffered = turfBuffer(lineFeat, halfWidthKm, { units: 'kilometers' });
          if (buffered?.geometry?.type === 'Polygon') {
            if (origin.isSyntheticNearZero) {
              const invCos = Math.cos(effectiveAnchor.lat * DEG_TO_RAD);
              effectiveGeom = {
                type: 'Polygon',
                coordinates: buffered.geometry.coordinates.map((ring: number[][]) =>
                  ring.map(([lng, lat]) => [
                    origin.originLng +
                      ((lng - effectiveAnchor.lng) * 111319.49079 * invCos) /
                        origin.metersPerDegLng,
                    origin.originLat +
                      ((lat - effectiveAnchor.lat) * METERS_PER_DEG_LAT) / origin.metersPerDegLat,
                  ])
                ),
              };
            } else {
              effectiveGeom = buffered.geometry;
            }
          }
        } catch {
          // keep original
        }
      }
      const polygons = getPolygonRingsLocal(effectiveGeom, origin);
      if (polygons.length === 0) continue;
      const bounds = computeLocalBounds(polygons.map((p) => p[0]));
      roads.push({
        name: props.name || 'Internal Road',
        surface: props.surface || 'asphalt',
        roadWidthFt: props.roadWidthFt || 20,
        demoOnly: Boolean(props.demoOnly),
        isRealGeoCRS: !origin.isSyntheticNearZero,
        render3D: props.render3D,
        anchorCoordinates: origin.isSyntheticNearZero
          ? localPolygonsToAnchorGeoJSON(polygons, 'Polygon', effectiveAnchor)
          : effectiveGeom.coordinates,
        polygons,
        bounds,
        orientation: bounds.width >= bounds.depth ? 'horizontal' : 'vertical',
      });
    } else if (featureType === 'park') {
      const polygons = getPolygonRingsLocal(feature.geometry, origin);
      if (polygons.length === 0) continue;
      const bounds = computeLocalBounds(polygons.map((p) => p[0]));
      const parkCentroid = computeRingCentroid(polygons[0][0]);
      parks.push({
        name: props.name || 'Community Park',
        demoOnly: Boolean(props.demoOnly),
        isRealGeoCRS: !origin.isSyntheticNearZero,
        render3D: props.render3D,
        anchorCoordinates: origin.isSyntheticNearZero
          ? localPolygonsToAnchorGeoJSON(polygons, 'Polygon', effectiveAnchor)
          : feature.geometry.coordinates,
        polygons,
        bounds,
        centroid: parkCentroid,
      });
    } else if (featureType === 'amenity') {
      const coords: [number, number] =
        feature.geometry?.type === 'Point'
          ? normalizeLngLatToLocal(feature.geometry.coordinates, origin)
          : [0, 0];
      amenities.push({
        name: props.name || 'Amenity',
        amenityType: props.amenityType || 'amenity',
        demoOnly: Boolean(props.demoOnly),
        isRealGeoCRS: !origin.isSyntheticNearZero,
        render3D: props.render3D,
        position: coords,
        anchorCoordinates: origin.isSyntheticNearZero
          ? localMetersToAnchorLngLat(coords, effectiveAnchor)
          : feature.geometry.coordinates,
      });
    } else if (featureType === 'venture_boundary' && feature.geometry?.type === 'Polygon') {
      const localPolys = getPolygonRingsLocal(feature.geometry, origin);
      if (localPolys[0]?.[0]?.length >= 4) {
        boundaryPolygon = localPolys[0];
      }
    } else if (
      (featureType === 'reference_point' || featureType === 'viewport_center') &&
      feature.geometry?.type === 'Point'
    ) {
      const rawCoord = feature.geometry.coordinates as [number, number];
      referencePoints.push({
        id: String(feature.id || props.name || referencePoints.length),
        name: String(props.name || 'Reference Point'),
        refKind: String(props.refKind || featureType),
        position: normalizeLngLatToLocal(rawCoord, origin),
        geoLngLat: [rawCoord[0], rawCoord[1]],
        note: String(props.note || ''),
        distanceFromGooglePinM:
          typeof props.distanceFromGooglePinM === 'number' ? props.distanceFromGooglePinM : undefined,
        geometryAccuracy: String(props.geometryAccuracy || ''),
      });
    }
  }

  const allOuterRings = [
    ...plots.flatMap((p) => p.polygons.map((poly) => poly[0])),
    ...roads.flatMap((r) => r.polygons.map((poly) => poly[0])),
    ...parks.flatMap((pk) => pk.polygons.map((poly) => poly[0])),
  ];
  const ventureBounds = allOuterRings.length ? computeLocalBounds(allOuterRings) : null;
  if (ventureBounds) {
    for (const am of amenities) {
      const [ax, az] = am.position;
      if (ax < ventureBounds.minX) ventureBounds.minX = ax;
      if (ax > ventureBounds.maxX) ventureBounds.maxX = ax;
      if (az < ventureBounds.minZ) ventureBounds.minZ = az;
      if (az > ventureBounds.maxZ) ventureBounds.maxZ = az;
    }
    ventureBounds.width = ventureBounds.maxX - ventureBounds.minX;
    ventureBounds.depth = ventureBounds.maxZ - ventureBounds.minZ;
    ventureBounds.centerX = (ventureBounds.minX + ventureBounds.maxX) / 2;
    ventureBounds.centerZ = (ventureBounds.minZ + ventureBounds.maxZ) / 2;
  }

  const parsedCalibration: VentureCalibration | null = rawMetaCal
    ? {
        anchorLat: Number(rawMetaCal.anchorLat ?? effectiveAnchor.lat),
        anchorLng: Number(rawMetaCal.anchorLng ?? effectiveAnchor.lng),
        bearingDeg: Number(rawMetaCal.bearingDeg ?? effectiveAnchor.bearingDeg ?? 0),
        scaleFactor: Number(rawMetaCal.scaleFactor ?? effectiveAnchor.scaleFactor ?? 1.0),
        isCalibrated: Boolean(rawMetaCal.isCalibrated),
        accuracyLabel: String(rawMetaCal.accuracyLabel || 'approximate_uncalibrated'),
        note: String(rawMetaCal.note || ''),
        rmsErrorMeters:
          typeof rawMetaCal.rmsErrorMeters === 'number' ? rawMetaCal.rmsErrorMeters : null,
        controlPointPresets: Array.isArray(rawMetaCal.controlPointPresets)
          ? rawMetaCal.controlPointPresets
          : [],
        controlPoints: Array.isArray(rawMetaCal.controlPoints) ? rawMetaCal.controlPoints : [],
      }
    : null;

  return {
    metadata: geojson?.metadata || {},
    ventureName: geojson?.name || ventureTitle,
    plots,
    roads,
    parks,
    amenities,
    boundaryPolygon,
    referencePoints,
    calibration: parsedCalibration,
    ventureBounds,
    sourceAnchor: effectiveAnchor,
  };
}

export function deriveLayoutObjectPlacements({
  plots = [],
  roads: rawRoads = [],
  parks: rawParks = [],
  amenities = [],
  ventureBounds = null,
}: {
  plots?: GisPlot[];
  roads?: VentureRoad[];
  parks?: VenturePark[];
  amenities?: VentureAmenity[];
  ventureBounds?: LocalBounds | null;
}) {
  const roads = rawRoads.map((r) => ({
    ...r,
    bounds:
      r.bounds ||
      computeLocalBounds((r.polygons || []).map((poly: any) => poly?.[0]).filter(Boolean)),
  }));
  const parks = rawParks.map((p) => ({
    ...p,
    bounds:
      p.bounds ||
      computeLocalBounds((p.polygons || []).map((poly: any) => poly?.[0]).filter(Boolean)),
  }));
  const vb = ventureBounds || computeLocalBounds(plots.flatMap((p) => p.polygons.map((poly) => poly[0])));
  const plotBoundsList = plots.map((p) => p.bounds).filter(Boolean);
  const roadBoundsList = roads.map((r) => r.bounds).filter(Boolean);

  const entrance = amenities.find((a) => a.amenityType === 'entrance') || {
    name: 'Main Entrance',
    position: [vb.minX, vb.maxZ] as [number, number],
  };

  const [entX, entZ] = entrance.position;
  const minPlotX = plotBoundsList.length
    ? Math.min(...plotBoundsList.map((b) => b!.minX))
    : vb.minX;
  const firstHorizontalRoad = roads.find((r) => r.orientation === 'horizontal');

  const approachX = Math.min(entX, minPlotX - 4.8);
  const roadConnectors: any[] = [];
  if (firstHorizontalRoad) {
    const zStart = entZ + 1.2;
    const zEnd = firstHorizontalRoad.bounds.minZ;
    roadConnectors.push({
      x: approachX,
      zCenter: (zStart + zEnd) / 2,
      width: 5.2,
      length: Math.abs(zStart - zEnd),
      joinX: (approachX + firstHorizontalRoad.bounds.minX) / 2,
      joinZ: firstHorizontalRoad.bounds.centerZ,
      joinWidth: Math.abs(firstHorizontalRoad.bounds.minX - approachX) + 1.0,
      joinDepth: firstHorizontalRoad.bounds.depth,
    });
  }

  const isClearForGreenery = (x: number, z: number, plotPad = 1.6, roadPad = 0.65) =>
    !isPointNearPolygons([x, z], plotBoundsList, plotPad) &&
    !isPointNearPolygons([x, z], roadBoundsList, roadPad);

  const roadTrees: any[] = [];
  const parkTrees: any[] = [];
  const surroundingTrees: any[] = [];
  const streetlights: any[] = [];
  const parkBenches: any[] = [];
  const shrubs: any[] = [];
  const humans: any[] = [];
  const gazebos: any[] = [];

  if (firstHorizontalRoad) {
    for (let z = firstHorizontalRoad.bounds.maxZ + 3.5; z <= entZ - 2.5; z += 7.5) {
      if (isClearForGreenery(approachX - 4.0, z)) {
        roadTrees.push({ x: approachX - 4.0, z, variant: 'palm', scale: 0.94, rotY: z * 0.5 });
      }
      if (isClearForGreenery(approachX + 4.1, z, 2.0, 0.7)) {
        shrubs.push({ x: approachX + 4.1, z, scale: 0.78, rotY: z * 0.4 });
      }
      streetlights.push({ x: approachX - 2.4, z: z + 2.2, rotY: Math.PI / 2 });
    }
  }

  const verticalRoads = roads.filter((r) => r.orientation === 'vertical');
  const horizontalRoads = roads.filter((r) => r.orientation === 'horizontal');

  horizontalRoads.forEach((hRoad, rIdx) => {
    for (let x = hRoad.bounds.minX + 5.5; x <= hRoad.bounds.maxX - 5.5; x += 11.5) {
      const nearCross = verticalRoads.some(
        (v) => x >= v.bounds.minX - 2.8 && x <= v.bounds.maxX + 2.8
      );
      if (nearCross) continue;
      const southSide = (rIdx + Math.round(x)) % 2 === 0;
      streetlights.push({
        x,
        z: southSide ? hRoad.bounds.maxZ - 0.36 : hRoad.bounds.minZ + 0.36,
        rotY: southSide ? Math.PI : 0,
      });
    }
  });

  if (plotBoundsList.length) {
    const plotMinZ = Math.min(...plotBoundsList.map((b) => b!.minZ));
    const plotMaxZ = Math.max(...plotBoundsList.map((b) => b!.maxZ));
    for (let x = minPlotX - 4; x <= vb.maxX + 4; x += 10.5) {
      if (isClearForGreenery(x, plotMinZ - 4.2)) {
        roadTrees.push({ x, z: plotMinZ - 4.2, variant: 'canopy', scale: 0.92, rotY: x * 0.35 });
      }
      if (isClearForGreenery(x, plotMaxZ + 4.4)) {
        roadTrees.push({ x, z: plotMaxZ + 4.4, variant: 'palm', scale: 0.9, rotY: x * 0.6 });
      }
    }
  }

  for (let i = 0; i < 24; i += 1) {
    const angle = (i / 24) * Math.PI * 2;
    const radiusX = (vb.width || 80) * 0.8 + (i % 3) * 14;
    const radiusZ = (vb.depth || 80) * 0.8 + ((i + 1) % 3) * 14;
    const tx = vb.centerX + Math.cos(angle) * radiusX;
    const tz = vb.centerZ + Math.sin(angle) * radiusZ;
    surroundingTrees.push({
      x: tx,
      z: tz,
      variant: i % 3 === 0 ? 'ornamental' : 'canopy',
      scale: 1.05 + (i % 3) * 0.2,
      rotY: angle * 2,
    });
  }

  parks.forEach((park) => {
    const { minX, maxX, minZ, maxZ, centerX, centerZ, width, depth } = park.bounds;
    const padX = Math.min(1.6, width * 0.18);
    const padZ = Math.min(1.8, depth * 0.15);
    [
      [minX + padX, minZ + padZ, 'ornamental'],
      [maxX - padX, minZ + padZ, 'ornamental'],
      [minX + padX, maxZ - padZ, 'canopy'],
      [maxX - padX, maxZ - padZ, 'canopy'],
    ].forEach(([x, z, variant], i) => {
      parkTrees.push({ x, z, variant, scale: 0.7, rotY: i * 1.1 });
    });
    parkBenches.push(
      { x: centerX, z: minZ + Math.min(3.0, depth * 0.24), rotY: 0 },
      { x: centerX, z: maxZ - Math.min(3.0, depth * 0.24), rotY: Math.PI }
    );
    gazebos.push({ x: centerX, z: centerZ, scale: 0.44 });
  });

  const gatePlacement = { x: approachX, z: entZ + 1.5, rotY: 0, scale: 0.46 };
  const guardhousePlacement = { x: approachX - 4.7, z: entZ - 1.4, rotY: 0, scale: 0.78 };
  const firstPark = parks[0];
  const siteOfficePlacement = firstPark
    ? {
        x: firstPark.bounds.centerX,
        z: firstPark.bounds.maxZ + 9.2,
        rotY: Math.PI,
        scale: 0.48,
      }
    : {
        x: approachX + 10,
        z: entZ + 12,
        rotY: 0,
        scale: 0.48,
      };

  return {
    entrance,
    roadConnectors,
    roadTrees,
    parkTrees,
    surroundingTrees,
    streetlights,
    parkBenches,
    shrubs,
    humans,
    gazebos,
    gatePlacement,
    guardhousePlacement,
    siteOfficePlacement,
  };
}
