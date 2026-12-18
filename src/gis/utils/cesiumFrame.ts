import { Cartesian3, Ellipsoid, Matrix4, Transforms } from 'cesium';
import { VIZAG_DEFAULT_ANCHOR } from '../mapConfig';
import { GeoAnchor } from '../types';
import { rotateLocalEN } from './geojsonNormalizer';

export function buildEnuFrame(
  baseElevationMeters = 0,
  anchor: GeoAnchor = VIZAG_DEFAULT_ANCHOR
): Matrix4 {
  const originCart = Cartesian3.fromDegrees(anchor.lng, anchor.lat, baseElevationMeters);
  return Transforms.eastNorthUpToFixedFrame(originCart, Ellipsoid.WGS84);
}

export function localXZToWGS84Cartesian(
  x: number,
  z: number,
  upMeters = 0,
  enuMatrix?: Matrix4 | null,
  bearingDeg = 0,
  scaleFactor = 1.0
): Cartesian3 {
  const mat = enuMatrix || buildEnuFrame(0, VIZAG_DEFAULT_ANCHOR);
  const s = Number.isFinite(scaleFactor) && scaleFactor > 0 ? scaleFactor : 1.0;
  const [east, north] = rotateLocalEN(x * s, -z * s, bearingDeg);
  return Matrix4.multiplyByPoint(mat, new Cartesian3(east, north, upMeters), new Cartesian3());
}
