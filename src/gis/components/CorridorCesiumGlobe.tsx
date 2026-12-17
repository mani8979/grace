import { useEffect, useMemo, useRef, useState } from 'react';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import {
  BoundingSphere,
  Cartesian2,
  Cartesian3,
  Color,
  DistanceDisplayCondition,
  HeadingPitchRange,
  Ion,
  JulianDate,
  Math as CesiumMath,
  Matrix4,
  NearFarScalar,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  ShadowMode,
  VerticalOrigin,
  Viewer,
} from 'cesium';
import {
  AlertTriangle,
  Compass,
  Globe,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { ResponsivePicture } from '../../components/ResponsivePicture';
import { PropertyProject } from '../../data/projects';
import { TILE_PROVIDERS, VIZAG_DEFAULT_ANCHOR } from '../mapConfig';
import { GeoAnchor, GisPlot, LocalBounds, VenturePark, VentureRoad } from '../types';
import {
  enforceObliqueZoomGroundSafety,
  hasWebGLSupport,
  readCesiumCenterMetrics,
} from '../utils/cesiumHelpers';
import { buildEnuFrame } from '../utils/cesiumFrame';
import {
  computeLocalBounds,
  deriveLayoutObjectPlacements,
  reanchorPlotGeometry,
} from '../utils/geojsonNormalizer';
import { isCoarseOrMobileViewport } from '../utils/mobilePerf';
import {
  hasPositiveSize,
  isPageVisible,
  isZeroDimensionRenderError,
  safeRequestRender,
  safeResizeCesiumViewer,
} from '../utils/cesiumViewportGuard';
import {
  fetchPropertyGisLayout,
  mapPublicPlotRecordsToGis,
  PublicGisPayload,
  resolveVentureAnchor,
} from '../utils/publicGisAdapter';
import CesiumVentureLayer from './CesiumVentureLayer';
import { applyCesiumSatelliteLayers } from './SatelliteLayer';
import { applyCesiumTerrain } from './TerrainLayer';

export type CorridorViewPreset = 'corridor' | 'coastline' | 'world';

export interface CorridorMarkerItem {
  project: PropertyProject;
  indexLabel: string;
  lat: number;
  lng: number;
  isVerifiedCoord: boolean;
  hasInteractiveLayout: boolean;
}

interface CorridorCesiumGlobeProps {
  corridors: CorridorMarkerItem[];
  selectedProjectId: string;
  viewPreset: CorridorViewPreset;
  focusSeq: number;
  onSelectCorridor: (projectId: string) => void;
  onOpenGlobal3D: (project: PropertyProject) => void;
}

function drawCorridorPinCanvas(
  indexLabel: string,
  label: string,
  isSelected: boolean,
  hasLive3D: boolean
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const dpr = 2;
  const maxText = label.length > 22 ? `${label.slice(0, 21)}…` : label;

  const badgeW = 30;
  const padX = 10;
  const approxTextW = Math.max(82, maxText.length * 7.2);
  const pillW = badgeW + approxTextW + padX * 2;
  const pillH = 30;
  const stemH = 12;
  const totalW = Math.ceil(pillW + 10);
  const totalH = pillH + stemH + 10;

  canvas.width = totalW * dpr;
  canvas.height = totalH * dpr;
  if (!ctx) return canvas;

  ctx.scale(dpr, dpr);
  const x0 = 5;
  const y0 = 4;

  ctx.shadowColor = 'rgba(2, 6, 23, 0.55)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  // Pill background
  ctx.fillStyle = isSelected ? '#1264A0' : '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x0, y0, pillW, pillH, 4);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = isSelected ? '#20B7D5' : '#1264A0';
  ctx.lineWidth = isSelected ? 2 : 1.5;
  ctx.stroke();

  // Number badge block on left
  ctx.fillStyle = isSelected ? '#0C3D66' : '#1264A0';
  ctx.beginPath();
  ctx.roundRect(x0 + 2, y0 + 2, badgeW - 2, pillH - 4, 3);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(indexLabel, x0 + 1 + (badgeW - 2) / 2, y0 + pillH / 2 + 0.5);

  // Corridor title
  ctx.fillStyle = isSelected ? '#ffffff' : '#1C2733';
  ctx.font = '600 11.5px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(maxText, x0 + badgeW + 8, y0 + pillH / 2 + 0.5);

  // Live 3D dot indicator
  if (hasLive3D) {
    ctx.fillStyle = '#20B7D5';
    ctx.beginPath();
    ctx.arc(x0 + pillW - 9, y0 + pillH / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stem & ground anchor dot
  const anchorX = x0 + pillW / 2;
  ctx.strokeStyle = isSelected ? '#20B7D5' : '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(anchorX, y0 + pillH);
  ctx.lineTo(anchorX, y0 + pillH + stemH);
  ctx.stroke();

  ctx.fillStyle = isSelected ? '#20B7D5' : '#1264A0';
  ctx.beginPath();
  ctx.arc(anchorX, y0 + pillH + stemH, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  return canvas;
}

export default function CorridorCesiumGlobe({
  corridors,
  selectedProjectId,
  viewPreset,
  focusSeq,
  onSelectCorridor,
  onOpenGlobal3D,
}: CorridorCesiumGlobeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const entityIdsRef = useRef<string[]>([]);
  const isProgrammaticRef = useRef(false);
  const isAdjustingCameraRef = useRef(false);
  const programTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastWheelMsRef = useRef(0);
  const lastWheelDeltaYRef = useRef(0);
  const lastEyeHeightRef = useRef(58000);
  const lastSafeTargetRef = useRef<{ lng: number; lat: number }>({
    lng: VIZAG_DEFAULT_ANCHOR.lng,
    lat: VIZAG_DEFAULT_ANCHOR.lat,
  });
  const terrainHeightRef = useRef(0);
  const initialFlySkippedRef = useRef(false);

  const onSelectRef = useRef(onSelectCorridor);
  onSelectRef.current = onSelectCorridor;
  const corridorsRef = useRef(corridors);
  corridorsRef.current = corridors;

  const [viewerReady, setViewerReady] = useState<Viewer | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [globeNotice, setGlobeNotice] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [activeCoords, setActiveCoords] = useState<{ lat: number; lng: number; altM: number }>({
    lat: VIZAG_DEFAULT_ANCHOR.lat,
    lng: VIZAG_DEFAULT_ANCHOR.lng,
    altM: 58000,
  });
  const [liveGisPayload, setLiveGisPayload] = useState<PublicGisPayload | null>(null);

  const selectedCorridor = useMemo(
    () => corridors.find((c) => c.project.id === selectedProjectId) || corridors[0] || null,
    [corridors, selectedProjectId]
  );

  const overviewCenter = useMemo(() => {
    if (!corridors.length) return { lng: 83.24, lat: 17.71 };
    const sum = corridors.reduce(
      (acc, c) => ({ lng: acc.lng + c.lng, lat: acc.lat + c.lat }),
      { lng: 0, lat: 0 }
    );
    return {
      lng: sum.lng / corridors.length,
      lat: sum.lat / corridors.length,
    };
  }, [corridors]);
  const overviewCenterRef = useRef(overviewCenter);
  overviewCenterRef.current = overviewCenter;

  // Fetch live 3D venture plots for any corridor that publishes interactive 3D geometry
  const interactiveCorridor = useMemo(
    () =>
      corridors.find((c) => c.project.id === selectedProjectId && c.hasInteractiveLayout) ||
      corridors.find((c) => c.hasInteractiveLayout) ||
      null,
    [corridors, selectedProjectId]
  );

  useEffect(() => {
    if (!interactiveCorridor) {
      setLiveGisPayload(null);
      return;
    }
    let cancelled = false;
    fetchPropertyGisLayout(interactiveCorridor.project.slug)
      .then((payload) => {
        if (!cancelled) setLiveGisPayload(payload);
      })
      .catch(() => {
        if (!cancelled) setLiveGisPayload(null);
      });
    return () => {
      cancelled = true;
    };
  }, [interactiveCorridor?.project.slug]);

  const ventureAnchor: GeoAnchor = useMemo(
    () =>
      resolveVentureAnchor(
        liveGisPayload?.ventureGeo || interactiveCorridor?.project.ventureGeo,
        interactiveCorridor?.project.mapIntegration,
        interactiveCorridor?.project.title || 'Grace SRK Venture'
      ),
    [liveGisPayload, interactiveCorridor]
  );

  const ventureRoads = useMemo<VentureRoad[]>(
    () =>
      ((liveGisPayload?.ventureGeo?.roads || []) as VentureRoad[]).map((r) => ({
        ...r,
        bounds:
          r.bounds ||
          computeLocalBounds((r.polygons || []).map((poly: any) => poly?.[0]).filter(Boolean)),
      })),
    [liveGisPayload]
  );

  const ventureParks = useMemo<VenturePark[]>(
    () =>
      ((liveGisPayload?.ventureGeo?.parks || []) as VenturePark[]).map((p) => ({
        ...p,
        bounds:
          p.bounds ||
          computeLocalBounds((p.polygons || []).map((poly: any) => poly?.[0]).filter(Boolean)),
      })),
    [liveGisPayload]
  );

  const venturePlots = useMemo<GisPlot[]>(() => {
    const raw = mapPublicPlotRecordsToGis(liveGisPayload?.plots || []);
    if (!raw.length) return [];
    const enu = buildEnuFrame(0, ventureAnchor);
    return raw.map((p) => reanchorPlotGeometry(p, ventureAnchor, enu));
  }, [liveGisPayload, ventureAnchor]);

  const ventureBounds: LocalBounds | null =
    (liveGisPayload?.ventureGeo?.ventureBounds as LocalBounds | null) || null;

  const ventureLayoutObjects = useMemo(() => {
    if (!venturePlots.length) return null;
    return deriveLayoutObjectPlacements({
      plots: venturePlots,
      roads: ventureRoads,
      parks: ventureParks,
      amenities: (liveGisPayload?.ventureGeo?.amenities || []) as any[],
      ventureBounds,
    });
  }, [venturePlots, ventureRoads, ventureParks, liveGisPayload, ventureBounds]);

  const detailTier: 'far' | 'preload' | 'near' =
    activeCoords.altM < 18000 ? 'near' : activeCoords.altM < 180000 ? 'preload' : 'far';

  const markProgrammatic = (ms = 1200) => {
    isProgrammaticRef.current = true;
    if (programTimerRef.current) clearTimeout(programTimerRef.current);
    programTimerRef.current = setTimeout(() => {
      isProgrammaticRef.current = false;
    }, ms);
  };

  // Initialize Cesium 3D Globe
  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;

    if (!hasWebGLSupport()) {
      setWebglError('3D Globe view requires WebGL support in this browser.');
      setIsLoaded(true);
      return;
    }

    if (TILE_PROVIDERS.cesiumIonToken) {
      Ion.defaultAccessToken = TILE_PROVIDERS.cesiumIonToken;
    }

    let viewer: Viewer;
    try {
      const mobilePerf = isCoarseOrMobileViewport();
      const hiddenCredits = document.createElement('div');
      hiddenCredits.style.display = 'none';

      viewer = new Viewer(containerRef.current, {
        baseLayer: false,
        animation: false,
        baseLayerPicker: false,
        creditContainer: hiddenCredits,
        fullscreenButton: false,
        geocoder: false,
        homeButton: false,
        infoBox: false,
        sceneModePicker: false,
        selectionIndicator: false,
        timeline: false,
        navigationHelpButton: false,
        showRenderLoopErrors: false,
        requestRenderMode: true,
        maximumRenderTimeChange: Infinity,
        shadows: !mobilePerf,
        terrainShadows: mobilePerf ? ShadowMode.DISABLED : ShadowMode.RECEIVE_ONLY,
      });

      const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      if (mobilePerf) {
        viewer.useBrowserRecommendedResolution = false;
        viewer.resolutionScale = dpr > 1.4 ? 1.4 / dpr : 1.0;
      } else {
        viewer.useBrowserRecommendedResolution = true;
        viewer.resolutionScale = 1.0;
      }
      viewer.scene.msaaSamples = 1;
      viewer.scene.backgroundColor = Color.fromCssColorString('#06111c');
      if (viewer.scene.skyBox) viewer.scene.skyBox.show = true;
      if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = true;
      if (viewer.scene.fog) viewer.scene.fog.enabled = !mobilePerf;

      viewer.clock.currentTime = JulianDate.fromIso8601('2026-04-15T06:45:00Z');
      viewer.scene.globe.baseColor = Color.fromCssColorString('#081726');
      viewer.scene.globe.enableLighting = false;
      viewer.scene.globe.depthTestAgainstTerrain = true;
      viewer.scene.globe.maximumScreenSpaceError = mobilePerf ? 2.4 : 1.5;
      viewer.scene.globe.tileCacheSize = mobilePerf ? 40 : 100;

      const ctrl = viewer.scene.screenSpaceCameraController;
      ctrl.enableInputs = true;
      ctrl.enableZoom = true;
      ctrl.enableTilt = true;
      ctrl.enableRotate = true;
      ctrl.enableTranslate = true;
      ctrl.enableLook = false;
      ctrl.enableCollisionDetection = true;
      ctrl.minimumZoomDistance = 35;
      ctrl.maximumZoomDistance = 17500000;
      ctrl.zoomFactor = 3.0;
      viewer.scene.pickTranslucentDepth = false;

      applyCesiumSatelliteLayers(viewer, 'satellite', (msg) => {
        if (!viewer.isDestroyed()) setGlobeNotice(msg);
      });
      applyCesiumTerrain(viewer);

      // Initial camera: scenic 3D perspective over Visakhapatnam corridor + coastline
      const centerLng = overviewCenterRef.current.lng;
      const centerLat = overviewCenterRef.current.lat;
      lastSafeTargetRef.current = { lng: centerLng, lat: centerLat };
      lastEyeHeightRef.current = 142000;
      markProgrammatic(700);
      viewer.camera.lookAt(
        Cartesian3.fromDegrees(centerLng, centerLat, 0),
        new HeadingPitchRange(CesiumMath.toRadians(2), CesiumMath.toRadians(-58), 142000)
      );
      viewer.camera.lookAtTransform(Matrix4.IDENTITY);

      const handleWebglContextLost = (e: Event) => {
        e.preventDefault();
        if (!viewer.isDestroyed()) {
          setWebglError('3D WebGL context was interrupted. Click Retry 3D or open the full 3D Globe.');
        }
      };
      const handleWebglContextRestored = () => {
        if (!viewer.isDestroyed()) {
          setWebglError(null);
          viewer.useDefaultRenderLoop = true;
          viewer.scene.requestRender();
        }
      };
      viewer.scene.canvas.addEventListener('webglcontextlost', handleWebglContextLost);
      viewer.scene.canvas.addEventListener('webglcontextrestored', handleWebglContextRestored);

      let inViewport = true;
      let recoverTimer: ReturnType<typeof setTimeout> | null = null;
      const syncViewportLoop = () => {
        if (viewer.isDestroyed()) return;
        const el = containerRef.current;
        if (!inViewport || !hasPositiveSize(el) || !isPageVisible()) {
          viewer.useDefaultRenderLoop = false;
          return;
        }
        if (recoverTimer) {
          clearTimeout(recoverTimer);
          recoverTimer = null;
        }
        if (safeResizeCesiumViewer(viewer, el)) {
          viewer.useDefaultRenderLoop = true;
          safeRequestRender(viewer, el);
        }
      };

      const scheduleRecover = () => {
        if (recoverTimer) clearTimeout(recoverTimer);
        recoverTimer = setTimeout(() => {
          recoverTimer = null;
          if (viewer.isDestroyed()) return;
          if (hasPositiveSize(containerRef.current) && isPageVisible()) {
            setWebglError(null);
            safeResizeCesiumViewer(viewer, containerRef.current);
            viewer.useDefaultRenderLoop = true;
            safeRequestRender(viewer, containerRef.current);
          } else {
            scheduleRecover();
          }
        }, 120);
      };

      const removeRenderError = viewer.scene.renderError.addEventListener((_s: any, err: any) => {
        if (viewer.isDestroyed()) return;
        if (isZeroDimensionRenderError(err)) {
          viewer.useDefaultRenderLoop = false;
          scheduleRecover();
          return;
        }
        const msg = err instanceof Error ? err.message : String(err || '3D render error');
        viewer.useDefaultRenderLoop = false;
        setWebglError(`3D render notice (${msg}).`);
      });

      const domEl = containerRef.current;
      const onInput = (ev?: Event) => {
        if (ev && ev.type === 'wheel') {
          const we = ev as WheelEvent;
          lastWheelMsRef.current = performance.now();
          lastWheelDeltaYRef.current = Number.isFinite(we.deltaY) ? we.deltaY : 0;
        }
        if (isProgrammaticRef.current) {
          viewer.camera.cancelFlight?.();
          isProgrammaticRef.current = false;
          if (programTimerRef.current) {
            clearTimeout(programTimerRef.current);
            programTimerRef.current = null;
          }
        }
      };
      domEl.addEventListener('wheel', onInput, { capture: true, passive: true });
      domEl.addEventListener('pointerdown', onInput, { capture: true, passive: true });

      const handler = new ScreenSpaceEventHandler(viewer.scene.canvas);
      handler.setInputAction((movement: { position: Cartesian2 }) => {
        if (viewer.isDestroyed()) return;
        try {
          const picked = viewer.scene.pick(movement.position);
          const pid = picked?.id?.properties?.corridorProjectId?.getValue?.();
          if (pid) {
            onSelectRef.current(pid);
          }
        } catch {
          // Ignore transient pick error during camera movement
        }
      }, ScreenSpaceEventType.LEFT_CLICK);

      let lastHoverMs = 0;
      handler.setInputAction((movement: { endPosition: Cartesian2 }) => {
        if (viewer.isDestroyed() || mobilePerf) return;
        const now = performance.now();
        if (now - lastWheelMsRef.current < 160 || now - lastHoverMs < 80) return;
        lastHoverMs = now;
        try {
          const picked = viewer.scene.pick(movement.endPosition);
          const pid = picked?.id?.properties?.corridorProjectId?.getValue?.();
          viewer.scene.canvas.style.cursor = pid ? 'pointer' : '';
        } catch {
          // Ignore transient pick error
        }
      }, ScreenSpaceEventType.MOUSE_MOVE);

      let lastTelemetryMs = 0;
      const handleCameraMove = () => {
        if (viewer.isDestroyed() || isAdjustingCameraRef.current) return;
        const eyeCarto = viewer.camera.positionCartographic;
        const curHeight =
          eyeCarto && Number.isFinite(eyeCarto.height) ? eyeCarto.height : lastEyeHeightRef.current;
        const prevHeight = lastEyeHeightRef.current;
        lastEyeHeightRef.current = curHeight;

        const preMetrics = readCesiumCenterMetrics(viewer);
        if (preMetrics && Math.abs(preMetrics.lat) <= 68) {
          lastSafeTargetRef.current = { lng: preMetrics.lng, lat: preMetrics.lat };
        }

        if (!isProgrammaticRef.current) {
          enforceObliqueZoomGroundSafety({
            viewer,
            curHeight,
            prevHeight,
            lastWheelMs: lastWheelMsRef.current,
            lastWheelDeltaY: lastWheelDeltaYRef.current,
            preMetrics,
            safeFallback: lastSafeTargetRef.current,
            terrainHeight: terrainHeightRef.current,
            setAdjusting: (active) => {
              isAdjustingCameraRef.current = active;
            },
          });
        }

        const now = performance.now();
        if (now - lastTelemetryMs > 90) {
          lastTelemetryMs = now;
          const m = readCesiumCenterMetrics(viewer);
          if (m) setActiveCoords({ lat: m.lat, lng: m.lng, altM: m.altitudeMeters });
        }
      };

      const handleMoveEnd = () => {
        if (viewer.isDestroyed()) return;
        if (isProgrammaticRef.current) {
          isProgrammaticRef.current = false;
          if (programTimerRef.current) {
            clearTimeout(programTimerRef.current);
            programTimerRef.current = null;
          }
        }
        const m = readCesiumCenterMetrics(viewer);
        if (m) setActiveCoords({ lat: m.lat, lng: m.lng, altM: m.altitudeMeters });
      };

      viewer.camera.percentageChanged = 0.05;
      viewer.camera.changed.addEventListener(handleCameraMove);
      viewer.camera.moveEnd.addEventListener(handleMoveEnd);

      let lastTileRenderMs = 0;
      const removeTileProgress = viewer.scene.globe.tileLoadProgressEvent.addEventListener(
        (queued: number) => {
          if (viewer.isDestroyed()) return;
          const now = performance.now();
          if (queued === 0 || now - lastTileRenderMs >= 140) {
            lastTileRenderMs = now;
            viewer.scene.requestRender();
          }
        }
      );

      const ro = new ResizeObserver((entries) => {
        if (viewer.isDestroyed()) return;
        const rect = entries?.[0]?.contentRect;
        if (inViewport && rect && rect.width > 0 && rect.height > 0 && hasPositiveSize(containerRef.current) && isPageVisible()) {
          markProgrammatic(400);
          syncViewportLoop();
        } else {
          viewer.useDefaultRenderLoop = false;
        }
      });
      ro.observe(containerRef.current);
      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((e) => e.isIntersecting);
          if (visible !== inViewport) {
            inViewport = visible;
            syncViewportLoop();
          }
        },
        { rootMargin: '120px 0px' }
      );
      io.observe(containerRef.current);
      document.addEventListener('visibilitychange', syncViewportLoop);
      syncViewportLoop();

      viewerRef.current = viewer;
      setViewerReady(viewer);
      setIsLoaded(true);
      safeRequestRender(viewer, containerRef.current);

      return () => {
        if (recoverTimer) clearTimeout(recoverTimer);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener('visibilitychange', syncViewportLoop);
        if (typeof removeTileProgress === 'function') removeTileProgress();
        if (typeof removeRenderError === 'function') removeRenderError();
        viewer.scene?.canvas?.removeEventListener('webglcontextlost', handleWebglContextLost);
        viewer.scene?.canvas?.removeEventListener('webglcontextrestored', handleWebglContextRestored);
        domEl.removeEventListener('wheel', onInput, { capture: true });
        domEl.removeEventListener('pointerdown', onInput, { capture: true });
        if (programTimerRef.current) clearTimeout(programTimerRef.current);
        handler.destroy();
        if (!viewer.isDestroyed()) viewer.destroy();
        viewerRef.current = null;
        setViewerReady(null);
      };
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'Unable to initialize 3D Globe.');
      setIsLoaded(true);
    }
  }, [retryKey]);

  // Render 3D Corridor Pins & Footprints
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    for (const id of entityIdsRef.current) {
      viewer.entities.removeById(id);
    }
    entityIdsRef.current = [];

    const nextIds: string[] = [];
    for (const c of corridors) {
      const isSelected = c.project.id === selectedProjectId;
      const pinCanvas = drawCorridorPinCanvas(
        c.indexLabel,
        c.project.corridorFilter || c.project.title,
        isSelected,
        c.hasInteractiveLayout
      );
      const pinId = `corridor-3d-pin-${c.project.id}`;
      viewer.entities.add({
        id: pinId,
        properties: { corridorProjectId: c.project.id },
        position: Cartesian3.fromDegrees(c.lng, c.lat, 35),
        billboard: {
          image: pinCanvas.toDataURL(),
          verticalOrigin: VerticalOrigin.BOTTOM,
          scale: isSelected ? 0.56 : 0.48,
          scaleByDistance: new NearFarScalar(1200, 1.0, 12000000, 0.72),
          distanceDisplayCondition: c.hasInteractiveLayout
            ? new DistanceDisplayCondition(900, 12000000)
            : undefined,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
      nextIds.push(pinId);

      const ringId = `corridor-3d-ring-${c.project.id}`;
      viewer.entities.add({
        id: ringId,
        properties: { corridorProjectId: c.project.id },
        position: Cartesian3.fromDegrees(c.lng, c.lat, 5),
        ellipse: {
          height: 1,
          semiMajorAxis: isSelected ? 1500 : 950,
          semiMinorAxis: isSelected ? 1500 : 950,
          material: Color.fromCssColorString(isSelected ? '#20B7D5' : '#1264A0').withAlpha(
            isSelected ? 0.28 : 0.16
          ),
          outline: true,
          outlineColor: Color.fromCssColorString(isSelected ? '#20B7D5' : '#ffffff').withAlpha(0.85),
          outlineWidth: 2,
          distanceDisplayCondition: new DistanceDisplayCondition(1500, 1200000),
        },
      });
      nextIds.push(ringId);
    }

    entityIdsRef.current = nextIds;
    viewer.scene.requestRender();
  }, [corridors, selectedProjectId, viewerReady]);

  // Camera Preset Transitions
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    if (!initialFlySkippedRef.current) {
      initialFlySkippedRef.current = true;
      return;
    }

    markProgrammatic(1250);
    if (viewPreset === 'world') {
      lastSafeTargetRef.current = { lng: 78.96, lat: 20.59 };
      viewer.camera.flyTo({
        destination: Cartesian3.fromDegrees(78.96, 20.59, 9800000),
        orientation: { heading: 0, pitch: -CesiumMath.PI_OVER_TWO, roll: 0 },
        duration: 1.05,
        complete: () => {
          isProgrammaticRef.current = false;
        },
        cancel: () => {
          isProgrammaticRef.current = false;
        },
      });
      return;
    }

    if (viewPreset === 'coastline') {
      lastSafeTargetRef.current = { lng: 83.34, lat: 17.75 };
      const sphere = new BoundingSphere(Cartesian3.fromDegrees(83.34, 17.75, 0), 120);
      viewer.camera.flyToBoundingSphere(sphere, {
        offset: new HeadingPitchRange(CesiumMath.toRadians(-32), CesiumMath.toRadians(-34), 38000),
        duration: 1.0,
        complete: () => {
          isProgrammaticRef.current = false;
        },
        cancel: () => {
          isProgrammaticRef.current = false;
        },
      });
      return;
    }

    // 'corridor' overview showing Eastern Ghats Basin + Coastal + Suburban Belt
    lastSafeTargetRef.current = { lng: overviewCenter.lng, lat: overviewCenter.lat };
    const sphere = new BoundingSphere(
      Cartesian3.fromDegrees(overviewCenter.lng, overviewCenter.lat, 0),
      120
    );
    markProgrammatic(1250);
    viewer.camera.flyToBoundingSphere(sphere, {
      offset: new HeadingPitchRange(CesiumMath.toRadians(2), CesiumMath.toRadians(-58), 142000),
      duration: 1.0,
      complete: () => {
        isProgrammaticRef.current = false;
      },
      cancel: () => {
        isProgrammaticRef.current = false;
      },
    });
  }, [viewPreset, overviewCenter.lng, overviewCenter.lat]);

  // Fly to selected corridor when explicitly triggered (pin click or selector bar click)
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || focusSeq === 0 || !selectedCorridor) return;

    lastSafeTargetRef.current = { lng: selectedCorridor.lng, lat: selectedCorridor.lat };
    const range = selectedCorridor.hasInteractiveLayout ? 700 : 12000;
    const pitch = selectedCorridor.hasInteractiveLayout ? -38 : -42;
    const sphere = new BoundingSphere(
      Cartesian3.fromDegrees(selectedCorridor.lng, selectedCorridor.lat, terrainHeightRef.current),
      20
    );
    markProgrammatic(1200);
    viewer.camera.flyToBoundingSphere(sphere, {
      offset: new HeadingPitchRange(0, CesiumMath.toRadians(pitch), range),
      duration: 1.0,
      complete: () => {
        isProgrammaticRef.current = false;
      },
      cancel: () => {
        isProgrammaticRef.current = false;
      },
    });
  }, [focusSeq, selectedCorridor]);

  const handleZoomStep = (direction: 'in' | 'out') => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    const h = viewer.camera.positionCartographic?.height || 10000;
    const step = Math.max(80, h * 0.42);
    if (direction === 'in') {
      viewer.camera.zoomIn(step);
    } else {
      lastWheelMsRef.current = performance.now();
      lastWheelDeltaYRef.current = 120;
      viewer.camera.zoomOut(step);
    }
    viewer.scene.requestRender();
  };

  const handleResetOverview = () => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    lastSafeTargetRef.current = { lng: overviewCenter.lng, lat: overviewCenter.lat };
    const sphere = new BoundingSphere(
      Cartesian3.fromDegrees(overviewCenter.lng, overviewCenter.lat, 0),
      120
    );
    markProgrammatic(1050);
    viewer.camera.flyToBoundingSphere(sphere, {
      offset: new HeadingPitchRange(CesiumMath.toRadians(2), CesiumMath.toRadians(-58), 142000),
      duration: 0.9,
      complete: () => {
        isProgrammaticRef.current = false;
      },
      cancel: () => {
        isProgrammaticRef.current = false;
      },
    });
  };

  if (webglError) {
    return (
      <div className="relative aspect-[16/10] min-h-[360px] w-full overflow-hidden bg-[#081726]">
        <ResponsivePicture
          src="/images/vizag-hills-aerial.jpg"
          alt="Visakhapatnam 3D corridor fallback aerial view"
          sizes="(max-width: 1024px) 100vw, 800px"
          loading="lazy"
          className="h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/70 p-6 text-center text-white space-y-3">
          <AlertTriangle className="h-7 w-7 text-amber-400" />
          <p className="text-xs max-w-md text-slate-200">{webglError}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setWebglError(null);
                setIsLoaded(false);
                setRetryKey((k) => k + 1);
              }}
              className="px-3.5 py-1.5 bg-slate-800 border border-sky-400/50 text-xs font-semibold rounded-[2px] cursor-pointer"
            >
              Retry 3D Map
            </button>
            {selectedCorridor && (
              <button
                type="button"
                onClick={() => onOpenGlobal3D(selectedCorridor.project)}
                className="px-3.5 py-1.5 bg-[#1264A0] text-xs font-semibold rounded-[2px] cursor-pointer"
              >
                Open Full 3D Global Map
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative aspect-[16/10] min-h-[360px] sm:min-h-[420px] w-full overflow-hidden bg-[#06111c] touch-none overscroll-none">
      <div
        ref={containerRef}
        data-testid="corridor-cesium-globe"
        className="h-full w-full"
      />

      {interactiveCorridor && venturePlots.length > 0 && (
        <CesiumVentureLayer
          viewer={viewerReady}
          propertyAnchor={ventureAnchor}
          plots={venturePlots}
          roads={ventureRoads}
          parks={ventureParks}
          ventureBounds={ventureBounds}
          layoutObjects={ventureLayoutObjects}
          selectedPlotNumber={null}
          hoveredPlotNumber={null}
          matchingPlotSet={null}
          isFilterActive={false}
          detailTier={detailTier}
          onTerrainInfoChange={(info) => {
            const m = String(info).match(/\(([-+]?\d+(?:\.\d+)?)m/);
            if (m) terrainHeightRef.current = Number(m[1]) || 0;
          }}
        />
      )}

      {!isLoaded && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#06111c]/90 text-white">
          <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-slate-900/95 px-4 py-2.5 text-xs font-medium shadow-xl">
            <Loader2 className="h-4 w-4 animate-spin text-[#20B7D5]" />
            Loading 3D Visakhapatnam &amp; Global Earth Map...
          </div>
        </div>
      )}

      {/* Top-left Live 3D Globe Badge */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded bg-slate-950/85 border border-[#20B7D5]/40 px-2.5 py-1 text-[11px] font-semibold text-white shadow">
          <Globe className="h-3.5 w-3.5 text-[#20B7D5]" />
          <span>Live 3D Earth · Cesium Satellite</span>
        </span>
        {selectedCorridor && (
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded bg-slate-950/80 border border-white/15 px-2 py-1 text-[10px] text-sky-100">
            <span>
              {selectedCorridor.indexLabel} · {selectedCorridor.project.corridorFilter}
            </span>
          </span>
        )}
      </div>

      {/* Top-right Zoom & Overview Controls */}
      <div
        onWheel={(e) => e.stopPropagation()}
        className="absolute right-3 top-3 z-10 flex flex-col gap-1"
      >
        <div className="flex flex-col overflow-hidden rounded border border-white/20 bg-slate-950/88 text-white shadow-lg">
          <button
            type="button"
            onClick={() => handleZoomStep('in')}
            title="Zoom In 3D Globe"
            aria-label="Zoom In 3D Globe"
            className="p-1.5 hover:bg-slate-800 border-b border-white/10 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomStep('out')}
            title="Zoom Out 3D Globe"
            aria-label="Zoom Out 3D Globe"
            className="p-1.5 hover:bg-slate-800 border-b border-white/10 cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetOverview}
            title="Reset to Visakhapatnam 3D Corridors"
            aria-label="Reset 3D Corridor Overview"
            className="p-1.5 hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#20B7D5]" />
          </button>
        </div>
      </div>

      {/* Bottom Interactive Overlay: Coordinates + Link to Original Full 3D Global Map */}
      <div
        onWheel={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 rounded bg-[#0D2136]/92 border border-white/15 px-3 py-2 text-[11px] text-white shadow-xl backdrop-blur-xs"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-slate-200">
            <Compass className="h-3.5 w-3.5 shrink-0 text-[#20B7D5]" />
            <span className="truncate font-medium">
              Drag to orbit · Scroll to zoom Earth · Click pins 01–{String(corridors.length).padStart(2, '0')}
            </span>
          </div>
          <div className="text-[10px] text-sky-200/85 font-mono">
            {activeCoords.lat.toFixed(4)}° N, {activeCoords.lng.toFixed(4)}° E · Alt{' '}
            {activeCoords.altM >= 1000
              ? `${(activeCoords.altM / 1000).toFixed(1)} km`
              : `${Math.round(activeCoords.altM)} m`}
          </div>
        </div>

        {selectedCorridor && (
          <button
            type="button"
            onClick={() => onOpenGlobal3D(selectedCorridor.project)}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#1264A0] hover:bg-[#164B78] border border-[#20B7D5]/60 px-3 py-1.5 text-[11px] font-semibold text-white shadow transition cursor-pointer shrink-0"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#20B7D5]" />
            <span>Open Original 3D Global Map</span>
          </button>
        )}
      </div>

      {globeNotice && (
        <div className="pointer-events-none absolute bottom-16 left-3 z-10 rounded bg-amber-950/90 border border-amber-400/40 px-2.5 py-1 text-[10px] text-amber-100">
          {globeNotice}
        </div>
      )}
    </div>
  );
}
