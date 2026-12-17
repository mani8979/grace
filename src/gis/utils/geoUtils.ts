import { multiPolygon, polygon } from '@turf/helpers';
import centroid from '@turf/centroid';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import pointOnFeature from '@turf/point-on-feature';
import area from '@turf/area';
import { VIZAG_DEFAULT_ANCHOR } from '../mapConfig';

const EARTH_RADIUS_M = 6371008.8;
const DEG_TO_RAD = Math.PI / 180;

export function inferGeometryType(
  coordinates: unknown,
  explicitType?: string
): 'Polygon' | 'MultiPolygon' {
  if (explicitType === 'MultiPolygon' || explicitType === 'Polygon') {
    return explicitType;
  }
  if (!Array.isArray(coordinates) || coordinates.length === 0) return 'Polygon';
  if (
    Array.isArray(coordinates[0]) &&
    Array.isArray(coordinates[0][0]) &&
    Array.isArray(coordinates[0][0][0])
  ) {
    return 'MultiPolygon';
  }
  return 'Polygon';
}

export function getPlotCentroid(
  coordinates: unknown,
  geometryType?: string
): [number, number] {
  const fallback: [number, number] = [VIZAG_DEFAULT_ANCHOR.lng, VIZAG_DEFAULT_ANCHOR.lat];
  const type = inferGeometryType(coordinates, geometryType);
  if (!Array.isArray(coordinates) || coordinates.length === 0) {
    return fallback;
  }

  try {
    const feat =
      type === 'MultiPolygon'
        ? multiPolygon(coordinates as number[][][][])
        : polygon(coordinates as number[][][]);
    const center = centroid(feat as any);
    if (booleanPointInPolygon(center, feat as any)) {
      return center.geometry.coordinates as [number, number];
    }
    const onSurface = pointOnFeature(feat as any);
    return onSurface.geometry.coordinates as [number, number];
  } catch {
    return fallback;
  }
}

export function haversineDistanceMeters(
  [lng1, lat1]: [number, number],
  [lng2, lat2]: [number, number]
): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLng = (lng2 - lng1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

export function formatGeoDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m (${Math.round(meters / 0.3048)} ft)`;
}

export function computeMeasurePathMeters(points: [number, number][]): number {
  if (!Array.isArray(points) || points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineDistanceMeters(points[i - 1], points[i]);
  }
  return total;
}

export function computeMeasurePolygonSqMeters(points: [number, number][]): number {
  if (!Array.isArray(points) || points.length < 3) return 0;
  try {
    const ring = [...points, points[0]];
    return area(polygon([ring]));
  } catch {
    return 0;
  }
}
