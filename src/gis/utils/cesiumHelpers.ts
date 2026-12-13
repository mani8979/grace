import {
  Cartesian2,
  Cartesian3,
  Cartographic,
  HeadingPitchRange,
  Math as CesiumMath,
  Matrix4,
  Viewer,
} from 'cesium';

export function hasWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export interface CesiumCenterMetrics {
  lng: number;
  lat: number;
  altitudeMeters: number;
}

export function readCesiumCenterMetrics(viewer: Viewer): CesiumCenterMetrics | null {
  try {
    const canvas = viewer.scene.canvas;
    const eyeCarto = viewer.camera.positionCartographic;
    if (
      !eyeCarto ||
      !Number.isFinite(eyeCarto.longitude) ||
      !Number.isFinite(eyeCarto.latitude) ||
      !Number.isFinite(eyeCarto.height)
    ) {
      return null;
    }

    let lng = CesiumMath.toDegrees(eyeCarto.longitude);
    let lat = CesiumMath.toDegrees(eyeCarto.latitude);
    const verticalAlt = Math.min(18000000, Math.max(18, eyeCarto.height));

    if (
      canvas &&
      canvas.clientWidth > 10 &&
      canvas.clientHeight > 10 &&
      eyeCarto.height < 22000000
    ) {
      const centerPx = new Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2);
      const ray = viewer.camera.getPickRay(centerPx);
      const groundCart =
        (eyeCarto.height < 500000 && ray ? viewer.scene.globe.pick(ray, viewer.scene) : null) ||
        viewer.camera.pickEllipsoid(centerPx);
      if (groundCart) {
        const slantDist = Cartesian3.distance(viewer.camera.positionWC, groundCart);
        const maxReasonableSlant =
          eyeCarto.height < 350000
            ? Math.max(verticalAlt * 6, 30000)
            : Math.max(verticalAlt * 2.4, 2400000);
        if (slantDist < maxReasonableSlant) {
          const gCarto = Cartographic.fromCartesian(groundCart);
          if (gCarto && Number.isFinite(gCarto.longitude) && Number.isFinite(gCarto.latitude)) {
            lng = CesiumMath.toDegrees(gCarto.longitude);
            lat = CesiumMath.toDegrees(gCarto.latitude);
          }
        }
      }
    }

    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
    return {
      lng: Math.max(-180, Math.min(180, lng)),
      lat: Math.max(-80, Math.min(80, lat)),
      altitudeMeters: verticalAlt,
    };
  } catch {
    return null;
  }
}

export interface ObliqueZoomGuardParams {
  viewer: Viewer;
  curHeight: number;
  prevHeight: number;
  lastWheelMs: number;
  lastWheelDeltaY: number;
  preMetrics: CesiumCenterMetrics | null;
  safeFallback: { lng: number; lat: number };
  terrainHeight?: number;
  minObliquePitchDeg?: number;
  setAdjusting: (active: boolean) => void;
}

/**
 * Smoothly levels an oblique 3D camera toward nadir during wheel zoom-out so Earth
 * stays centered below the camera instead of backing south toward Antarctica.
 */
export function enforceObliqueZoomGroundSafety({
  viewer,
  curHeight,
  prevHeight,
  lastWheelMs,
  lastWheelDeltaY,
  preMetrics,
  safeFallback,
  terrainHeight = 0,
  minObliquePitchDeg = -40,
  setAdjusting,
}: ObliqueZoomGuardParams): void {
  const eyeCarto = viewer.camera.positionCartographic;
  if (!eyeCarto || !Number.isFinite(eyeCarto.latitude)) return;

  const curPitchDeg = CesiumMath.toDegrees(viewer.camera.pitch);
  const eyeLatDeg = CesiumMath.toDegrees(eyeCarto.latitude);
  const recentWheelOut = performance.now() - lastWheelMs < 900 && lastWheelDeltaY > 0;
  const isZoomingOut =
    curHeight > prevHeight + 1.5 && (recentWheelOut || Math.abs(eyeLatDeg) > 68);

  const canvas = viewer.scene.canvas;
  const centerPx =
    canvas && canvas.clientWidth > 10 && canvas.clientHeight > 10
      ? new Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2)
      : null;
  const onGlobe = centerPx ? Boolean(viewer.camera.pickEllipsoid(centerPx)) : true;

  let maxAllowedPitchDeg = minObliquePitchDeg;
  if (curHeight > 3500) {
    const t = Math.min(
      1,
      Math.max(
        0,
        (Math.log10(curHeight) - Math.log10(3500)) /
          (Math.log10(220000) - Math.log10(3500))
      )
    );
    maxAllowedPitchDeg = minObliquePitchDeg + (-90 - minObliquePitchDeg) * t;
  }

  const shouldLevelPitch =
    isZoomingOut && curHeight > 3500 && curPitchDeg > maxAllowedPitchDeg + 1.2;
  const shouldClampOrbit =
    curHeight > 220000 &&
    (!onGlobe || curPitchDeg > -84 || (isZoomingOut && Math.abs(eyeLatDeg) > 68));

  if (!shouldLevelPitch && !shouldClampOrbit) return;

  const targetLng =
    preMetrics && Math.abs(preMetrics.lat) <= 68 ? preMetrics.lng : safeFallback.lng;
  const rawTargetLat =
    preMetrics && Math.abs(preMetrics.lat) <= 68 ? preMetrics.lat : safeFallback.lat;
  const targetLat = Math.max(-72, Math.min(72, rawTargetLat));

  setAdjusting(true);
  try {
    if (curHeight <= 220000) {
      const nextPitchRad = CesiumMath.toRadians(
        Math.max(-89.9, Math.min(curPitchDeg, maxAllowedPitchDeg))
      );
      const orbitDist = Math.max(
        20,
        curHeight / Math.max(0.25, Math.sin(Math.abs(nextPitchRad)))
      );
      viewer.camera.lookAt(
        Cartesian3.fromDegrees(targetLng, targetLat, terrainHeight),
        new HeadingPitchRange(viewer.camera.heading, nextPitchRad, orbitDist)
      );
      viewer.camera.lookAtTransform(Matrix4.IDENTITY);
    } else {
      viewer.camera.setView({
        destination: Cartesian3.fromDegrees(
          targetLng,
          targetLat,
          Math.min(17500000, curHeight)
        ),
        orientation: {
          heading: 0,
          pitch: -CesiumMath.PI_OVER_TWO,
          roll: 0,
        },
      });
    }
  } finally {
    setAdjusting(false);
  }
}
