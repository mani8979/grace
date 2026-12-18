import { featureCollection, multiPolygon, polygon } from '@turf/helpers';
import booleanValid from '@turf/boolean-valid';
import kinks from '@turf/kinks';
import booleanWithin from '@turf/boolean-within';
import intersect from '@turf/intersect';
import area from '@turf/area';
import { LocalBounds, VentureValidationResult } from '../types';

const EPS = 1e-6;

function isPointClosed(p1?: number[], p2?: number[]): boolean {
  return (
    Array.isArray(p1) &&
    Array.isArray(p2) &&
    Math.abs(p1[0] - p2[0]) < 1e-8 &&
    Math.abs(p1[1] - p2[1]) < 1e-8
  );
}

export function polygonSignedArea(ring: number[][]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[(i + 1) % ring.length];
    sum += x1 * z2 - x2 * z1;
  }
  return sum / 2;
}

function clipPolygonByEdge(
  subject: number[][],
  [ax, az]: number[],
  [bx, bz]: number[],
  windingSign: number
): number[][] {
  if (!subject.length) return [];
  const inside = ([px, pz]: number[]) => {
    const cross = (bx - ax) * (pz - az) - (bz - az) * (px - ax);
    return cross * windingSign >= -1e-9;
  };
  const intersect = ([p1x, p1z]: number[], [p2x, p2z]: number[]): number[] => {
    const a1 = p2z - p1z;
    const b1 = p1x - p2x;
    const c1 = a1 * p1x + b1 * p1z;
    const a2 = bz - az;
    const b2 = ax - bx;
    const c2 = a2 * ax + b2 * az;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1e-12) return [p1x, p1z];
    return [(b2 * c1 - b1 * c2) / det, (a1 * c2 - a2 * c1) / det];
  };

  const out: number[][] = [];
  let prev = subject[subject.length - 1];
  let prevIn = inside(prev);
  for (const curr of subject) {
    const currIn = inside(curr);
    if (currIn) {
      if (!prevIn) out.push(intersect(prev, curr));
      out.push(curr);
    } else if (prevIn) {
      out.push(intersect(prev, curr));
    }
    prev = curr;
    prevIn = currIn;
  }
  return out;
}

export function polygonsOverlapArea(ringA: number[][], ringB: number[][]): number {
  if (!ringA?.length || !ringB?.length) return 0;
  const cleanA = isPointClosed(ringA[0], ringA[ringA.length - 1])
    ? ringA.slice(0, -1)
    : ringA;
  const cleanB = isPointClosed(ringB[0], ringB[ringB.length - 1])
    ? ringB.slice(0, -1)
    : ringB;

  if (cleanA.length < 3 || cleanB.length < 3) return 0;

  const signB = polygonSignedArea(cleanB) >= 0 ? 1 : -1;
  let clipped = cleanA;
  for (let i = 0; i < cleanB.length; i += 1) {
    const a = cleanB[i];
    const b = cleanB[(i + 1) % cleanB.length];
    clipped = clipPolygonByEdge(clipped, a, b, signB);
    if (clipped.length < 3) return 0;
  }
  return Math.abs(polygonSignedArea(clipped));
}

export function isPointInRing(point: number[], ring: number[][]): boolean {
  const [px, pz] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    const intersect =
      zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointNearPolygons(
  point: number[],
  boundsList: (LocalBounds | null | undefined)[],
  paddingMeters = 0.5
): boolean {
  const [px, pz] = point;
  for (const b of boundsList) {
    if (!b) continue;
    if (
      px >= b.minX - paddingMeters &&
      px <= b.maxX + paddingMeters &&
      pz >= b.minZ - paddingMeters &&
      pz <= b.maxZ + paddingMeters
    ) {
      return true;
    }
  }
  return false;
}

function validateRing(ring: number[][] | undefined, label: string): string[] {
  const issues: string[] = [];
  if (!Array.isArray(ring) || ring.length < 4) {
    issues.push(`${label}: Polygon ring must have at least 4 coordinates.`);
    return issues;
  }
  if (!isPointClosed(ring[0], ring[ring.length - 1])) {
    issues.push(`${label}: Polygon ring is not closed.`);
  }
  const area = Math.abs(polygonSignedArea(ring));
  if (area < 0.1) {
    issues.push(`${label}: Degenerate polygon (${area.toFixed(2)} m²).`);
  }
  return issues;
}

function toTurfGeoFeature(
  coords: unknown,
  geomType: 'Polygon' | 'MultiPolygon' = 'Polygon',
  properties: Record<string, unknown> = {}
) {
  if (!Array.isArray(coords) || coords.length === 0) return null;
  try {
    return geomType === 'MultiPolygon'
      ? multiPolygon(coords as number[][][][], properties)
      : polygon(coords as number[][][], properties);
  } catch {
    return null;
  }
}

export function validateVentureGeometry(params: {
  plots?: {
    plotId?: string;
    plotNumber: string;
    dimensions?: string;
    areaSqYards?: number;
    polygons: number[][][][];
    bounds: LocalBounds | null;
    rawCoordinates: unknown;
    geometryType?: 'Polygon' | 'MultiPolygon';
  }[];
  roads?: {
    name: string;
    polygons: number[][][][];
    bounds: LocalBounds;
    anchorCoordinates?: unknown;
  }[];
  ventureBoundaryRing?: number[][];
}): VentureValidationResult {
  const plots = params.plots || [];
  const roads = params.roads || [];
  const plotRoadIntersections: { plotNumber: string; roadName: string; areaSqM: number }[] = [];
  const plotPlotIntersections: { plotA: string; plotB: string; areaSqM: number }[] = [];
  const outsideBoundaryPlots: string[] = [];
  const duplicatePlotIds: string[] = [];
  const outOfBoundsPlots: string[] = [];
  const missingMetadataPlots: string[] = [];
  const invalidPlotIds = new Set<string>();

  const seenPlotNumbers = new Set<string>();
  const seenPlotIds = new Set<string>();
  const numericPlotNos = new Set<number>();
  const plotTurfFeatures: { plot: (typeof plots)[number]; feat: ReturnType<typeof toTurfGeoFeature> }[] = [];
  const roadTurfFeatures: { road: (typeof roads)[number]; feat: ReturnType<typeof toTurfGeoFeature> }[] = [];

  let boundaryTurf = null;
  if (params.ventureBoundaryRing && params.ventureBoundaryRing.length >= 4) {
    boundaryTurf = toTurfGeoFeature([params.ventureBoundaryRing], 'Polygon', {
      featureType: 'venture_boundary',
    });
  }

  for (const plot of plots) {
    const outer = plot.polygons?.[0]?.[0];
    const ringIssues = validateRing(outer, `Plot ${plot.plotNumber}`);
    if (ringIssues.length > 0) invalidPlotIds.add(plot.plotNumber);

    if (seenPlotNumbers.has(plot.plotNumber)) {
      invalidPlotIds.add(plot.plotNumber);
    }
    seenPlotNumbers.add(plot.plotNumber);
    if (plot.plotId) {
      if (seenPlotIds.has(plot.plotId)) {
        duplicatePlotIds.push(plot.plotId);
        invalidPlotIds.add(plot.plotNumber);
      }
      seenPlotIds.add(plot.plotId);
    }
    const parsedNum = Number(String(plot.plotNumber).replace(/^\D+/, ''));
    if (Number.isInteger(parsedNum) && parsedNum > 0) {
      numericPlotNos.add(parsedNum);
    }
    if (!plot.dimensions || !String(plot.dimensions).trim() || !plot.areaSqYards || plot.areaSqYards <= 0) {
      missingMetadataPlots.push(plot.plotNumber);
    }

    const wgsFeat = toTurfGeoFeature(plot.rawCoordinates, plot.geometryType || 'Polygon', {
      plotNumber: plot.plotNumber,
    });

    if (wgsFeat) {
      try {
        const ring = (plot.rawCoordinates as number[][][])?.[0] || [];
        const hasOutOfBounds = ring.some(
          (pt) =>
            !Array.isArray(pt) ||
            !Number.isFinite(pt[0]) ||
            !Number.isFinite(pt[1]) ||
            Math.abs(pt[0]) > 180 ||
            Math.abs(pt[1]) > 85
        );
        if (hasOutOfBounds) {
          outOfBoundsPlots.push(plot.plotNumber);
          invalidPlotIds.add(plot.plotNumber);
        }
        if (!booleanValid(wgsFeat as any)) invalidPlotIds.add(plot.plotNumber);
        if ((kinks(wgsFeat as any)?.features?.length || 0) > 0) invalidPlotIds.add(plot.plotNumber);
        if (boundaryTurf && !booleanWithin(wgsFeat as any, boundaryTurf as any)) {
          outsideBoundaryPlots.push(plot.plotNumber);
          invalidPlotIds.add(plot.plotNumber);
        }
      } catch {
        // Ignore Turf edge tolerance failure
      }
      plotTurfFeatures.push({ plot, feat: wgsFeat });
    }
  }

  for (const road of roads) {
    const rFeat = toTurfGeoFeature(road.anchorCoordinates, 'Polygon', { name: road.name });
    if (rFeat) roadTurfFeatures.push({ road, feat: rFeat });
  }

  // Plot-to-road overlaps
  for (const { plot, feat: plotFeat } of plotTurfFeatures) {
    if (!plotFeat || !plot.bounds) continue;
    for (const { road, feat: roadFeat } of roadTurfFeatures) {
      if (!roadFeat || !road.bounds) continue;
      if (
        plot.bounds.maxX <= road.bounds.minX + EPS ||
        plot.bounds.minX >= road.bounds.maxX - EPS ||
        plot.bounds.maxZ <= road.bounds.minZ + EPS ||
        plot.bounds.minZ >= road.bounds.maxZ - EPS
      ) {
        continue;
      }
      try {
        const inter = intersect(featureCollection([plotFeat as any, roadFeat as any]) as any);
        const areaSqM = inter ? area(inter) : 0;
        if (areaSqM > 0.2) {
          invalidPlotIds.add(plot.plotNumber);
          plotRoadIntersections.push({
            plotNumber: plot.plotNumber,
            roadName: road.name,
            areaSqM: Number(areaSqM.toFixed(2)),
          });
        }
      } catch {
        const areaSqM = polygonsOverlapArea(plot.polygons[0][0], road.polygons[0][0]);
        if (areaSqM > 0.2) {
          invalidPlotIds.add(plot.plotNumber);
          plotRoadIntersections.push({
            plotNumber: plot.plotNumber,
            roadName: road.name,
            areaSqM: Number(areaSqM.toFixed(2)),
          });
        }
      }
    }
  }

  // Plot-to-plot overlaps
  for (let i = 0; i < plotTurfFeatures.length; i += 1) {
    for (let j = i + 1; j < plotTurfFeatures.length; j += 1) {
      const a = plotTurfFeatures[i];
      const b = plotTurfFeatures[j];
      if (!a.feat || !b.feat || !a.plot.bounds || !b.plot.bounds) continue;
      if (
        a.plot.bounds.maxX <= b.plot.bounds.minX + EPS ||
        a.plot.bounds.minX >= b.plot.bounds.maxX - EPS ||
        a.plot.bounds.maxZ <= b.plot.bounds.minZ + EPS ||
        a.plot.bounds.minZ >= b.plot.bounds.maxZ - EPS
      ) {
        continue;
      }
      try {
        const inter = intersect(featureCollection([a.feat as any, b.feat as any]) as any);
        const areaSqM = inter ? area(inter) : 0;
        if (areaSqM > 0.2) {
          invalidPlotIds.add(a.plot.plotNumber);
          invalidPlotIds.add(b.plot.plotNumber);
          plotPlotIntersections.push({
            plotA: a.plot.plotNumber,
            plotB: b.plot.plotNumber,
            areaSqM: Number(areaSqM.toFixed(2)),
          });
        }
      } catch {
        const areaSqM = polygonsOverlapArea(a.plot.polygons[0][0], b.plot.polygons[0][0]);
        if (areaSqM > 0.2) {
          invalidPlotIds.add(a.plot.plotNumber);
          invalidPlotIds.add(b.plot.plotNumber);
          plotPlotIntersections.push({
            plotA: a.plot.plotNumber,
            plotB: b.plot.plotNumber,
            areaSqM: Number(areaSqM.toFixed(2)),
          });
        }
      }
    }
  }

  const missingNumbers: number[] = [];
  if (numericPlotNos.size >= 2) {
    const maxNo = Math.max(...Array.from(numericPlotNos));
    for (let n = 1; n <= maxNo; n += 1) {
      if (!numericPlotNos.has(n)) missingNumbers.push(n);
    }
  }

  return {
    isValid: invalidPlotIds.size === 0 && duplicatePlotIds.length === 0 && missingNumbers.length === 0,
    plotPlotIntersections,
    plotRoadIntersections,
    outsideBoundaryPlots,
    invalidPlotIds: Array.from(invalidPlotIds),
    duplicatePlotIds,
    missingNumbers,
    outOfBoundsPlots,
    missingMetadataPlots,
    counts: {
      totalPlots: plots.length,
      validPlots: Math.max(0, plots.length - invalidPlotIds.size),
    },
  };
}
