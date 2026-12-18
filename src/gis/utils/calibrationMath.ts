/**
 * Pure 2D Similarity (Helmert) calibration solver for aligning brochure-reconstructed
 * local coordinates (x = East m, z = -North m) to satellite WGS84 [lng, lat] points.
 * Supports 2+ control point pairs and returns anchor [lng, lat], rotation bearingDeg,
 * uniform scaleFactor, and per-point + RMS residual error in meters.
 */
import type { CalibrationControlPoint } from '../types';

const DEG_TO_RAD = Math.PI / 180;
const METERS_PER_DEG_LAT = 110574.2727;

export interface SolvedCalibration {
  anchorLat: number;
  anchorLng: number;
  bearingDeg: number;
  scaleFactor: number;
  rmsErrorMeters: number;
  residuals: { id: string; label: string; errorMeters: number }[];
}

export function solveSimilarityCalibration(
  pairs: CalibrationControlPoint[]
): SolvedCalibration | null {
  const valid = pairs.filter(
    (p): p is CalibrationControlPoint & { geoLngLat: [number, number] } =>
      Array.isArray(p.geoLngLat) &&
      p.geoLngLat.length === 2 &&
      Number.isFinite(p.geoLngLat[0]) &&
      Number.isFinite(p.geoLngLat[1]) &&
      Array.isArray(p.brochureLocalXZ) &&
      p.brochureLocalXZ.length === 2
  );
  if (valid.length < 2) return null;

  // Use mean of target WGS84 points as temporary tangent-plane origin
  const refLng = valid.reduce((s, p) => s + p.geoLngLat[0], 0) / valid.length;
  const refLat = valid.reduce((s, p) => s + p.geoLngLat[1], 0) / valid.length;
  const mPerDegLng = 111319.49079 * Math.cos(refLat * DEG_TO_RAD);

  // Source points in (East, North) meters; target points in (East, North) meters
  const src = valid.map((p) => [p.brochureLocalXZ[0], -p.brochureLocalXZ[1]]);
  const tgt = valid.map((p) => [
    (p.geoLngLat[0] - refLng) * mPerDegLng,
    (p.geoLngLat[1] - refLat) * METERS_PER_DEG_LAT,
  ]);

  const n = valid.length;
  const smx = src.reduce((s, p) => s + p[0], 0) / n;
  const smy = src.reduce((s, p) => s + p[1], 0) / n;
  const tmx = tgt.reduce((s, p) => s + p[0], 0) / n;
  const tmy = tgt.reduce((s, p) => s + p[1], 0) / n;

  // Solve tgt = [a -b; b a] * src + [tx; ty] via closed-form least squares
  let denom = 0;
  let numA = 0;
  let numB = 0;
  for (let i = 0; i < n; i++) {
    const sx = src[i][0] - smx;
    const sy = src[i][1] - smy;
    const tx = tgt[i][0] - tmx;
    const ty = tgt[i][1] - tmy;
    denom += sx * sx + sy * sy;
    numA += sx * tx + sy * ty;
    numB += sx * ty - sy * tx;
  }
  if (denom < 1e-4) return null;

  const a = numA / denom;
  const b = numB / denom;
  const scaleRaw = Math.hypot(a, b);
  const scaleFactor = Number(Math.min(2.0, Math.max(0.5, scaleRaw)).toFixed(4));
  // Note: rotateLocalEN uses rad = -bearingDeg * DEG_TO_RAD, so atan2(b, a) = -bearingRad
  const bearingRad = -Math.atan2(b, a);
  const bearingDeg = Number(((bearingRad / DEG_TO_RAD + 540) % 360 - 180).toFixed(2));

  // Translation of local origin (0, 0) in target tangent plane
  const transE = tmx - (a * smx - b * smy);
  const transN = tmy - (b * smx + a * smy);

  const anchorLng = Number((refLng + transE / mPerDegLng).toFixed(7));
  const anchorLat = Number((refLat + transN / METERS_PER_DEG_LAT).toFixed(7));

  let sumSq = 0;
  const residuals = valid.map((p, i) => {
    const predE = a * src[i][0] - b * src[i][1] + transE;
    const predN = b * src[i][0] + a * src[i][1] + transN;
    const errM = Math.hypot(predE - tgt[i][0], predN - tgt[i][1]);
    sumSq += errM * errM;
    return { id: p.id, label: p.label, errorMeters: Number(errM.toFixed(2)) };
  });

  return {
    anchorLat,
    anchorLng,
    bearingDeg,
    scaleFactor,
    rmsErrorMeters: Number(Math.sqrt(sumSq / n).toFixed(2)),
    residuals,
  };
}
