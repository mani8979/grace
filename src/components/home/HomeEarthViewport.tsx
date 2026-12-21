import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import type { GeoAnchor, GisPlot, LocalBounds, VenturePark, VentureRoad } from '../../gis/types';
import { hasWebGLSupport, readCesiumCenterMetrics } from '../../gis/utils/cesiumHelpers';
import {
  hasPositiveSize,
  isPageVisible,
  isZeroDimensionRenderError,
  safeRequestRender,
  safeResizeCesiumViewer,
} from '../../gis/utils/cesiumViewportGuard';
import {
  buildEnuFrame,
  localXZToWGS84Cartesian,
} from '../../gis/utils/cesiumFrame';
import {
  fetchPropertyGisLayout,
  mapPublicPlotRecordsToGis,
  PublicGisPayload,
  resolveVentureAnchor,
} from '../../gis/utils/publicGisAdapter';
import { applyCesiumSatelliteLayers } from '../../gis/components/SatelliteLayer';
import { applyCesiumTerrain } from '../../gis/components/TerrainLayer';

const CesiumVentureLayer = lazyWithRetry(() => import('../../gis/components/CesiumVentureLayer'));
import { createEarthCloudCanvas } from './cloudTexture';
import { HomeLocationPinsOverlay } from './HomeLocationPinsOverlay';
import {
  sampleHomeCameraJourney,
  type CameraPose,
  type HomeCorridorPin,
  type LoadingStage,
  type TelemetryState,
} from './homeJourneyConfig';

export type { LoadingStage, TelemetryState };

interface HomeEarthViewportProps {
  scrollProgress: number;
  mapMode: '3d' | '2d';
  locations: HomeCorridorPin[];
  selectedLocation: HomeCorridorPin | null;
  highlightedLocationId: string;
  selectedPlot: GisPlot | null;
  reducedMotion: boolean;
  introActive: boolean;
  isTouchDevice: boolean;
  touchOrbitActive: boolean;
  onHoverLocation: (id: string) => void;
  onSelectLocation: (loc: HomeCorridorPin | null) => void;
  onSelectPlot: (plot: GisPlot | null) => void;
  onPlotsLoaded: (plots: GisPlot[]) => void;
  onPlotsLoadingChange: (loading: boolean) => void;
  onTelemetryChange: (telemetry: TelemetryState) => void;
  onWebGLError: (message: string) => void;
  returnToVentureTrigger: number;
  zoomStepTrigger: { direction: 'in' | 'out'; seq: number } | null;
  isStageActive?: boolean;
}

function computeEnuCameraEye(
  longitude: number,
  latitude: number,
  altitude: number,
  headingDeg: number,
  pitchDeg: number
): Cesium.Cartesian3 {
  const targetCart = Cesium.Cartesian3.fromDegrees(longitude, latitude, 0);
  const enu = Cesium.Transforms.eastNorthUpToFixedFrame(targetCart);
  const hRad = Cesium.Math.toRadians(headingDeg);
  const pRad = Cesium.Math.toRadians(pitchDeg);
  const depression = Math.max(0.08, -pRad);
  const horizDist = altitude * Math.cos(depression);
  const upDist = altitude * Math.sin(depression);

  const localEye = new Cesium.Cartesian3(
    -horizDist * Math.sin(hRad),
    -horizDist * Math.cos(hRad),
    upDist
  );
  return Cesium.Matrix4.multiplyByPoint(enu, localEye, new Cesium.Cartesian3());
}

/**
 * Singularity-free camera positioning helper using ENU offset math.
 */
function applyCameraPose(
  viewer: Cesium.Viewer,
  pose: CameraPose,
  mapMode: '3d' | '2d'
) {
  if (viewer.isDestroyed()) return;
  if (viewer.scene.mode === Cesium.SceneMode.MORPHING) return;

  if (mapMode === '2d' || viewer.scene.mode === Cesium.SceneMode.SCENE2D) {
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(
        pose.longitude,
        pose.latitude,
        Math.max(240, pose.altitude)
      ),
      orientation: {
        heading: 0,
        pitch: -Cesium.Math.PI_OVER_TWO,
        roll: 0,
      },
    });
    return;
  }

  if (pose.pitchDeg <= -82 || pose.altitude >= 1_500_000) {
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(
        pose.longitude,
        pose.latitude,
        pose.altitude
      ),
      orientation: {
        heading: Cesium.Math.toRadians(pose.headingDeg),
        pitch: Cesium.Math.toRadians(pose.pitchDeg),
        roll: 0,
      },
    });
    return;
  }

  const hRad = Cesium.Math.toRadians(pose.headingDeg);
  const pRad = Cesium.Math.toRadians(pose.pitchDeg);
  const worldEye = computeEnuCameraEye(
    pose.longitude,
    pose.latitude,
    pose.altitude,
    pose.headingDeg,
    pose.pitchDeg
  );

  viewer.camera.setView({
    destination: worldEye,
    orientation: {
      heading: hRad,
      pitch: pRad,
      roll: 0,
    },
  });
}

function computeVentureFitCamera(
  loc: HomeCorridorPin,
  anchor: GeoAnchor | null,
  bounds: LocalBounds | null,
  container: HTMLElement | null,
  mapMode: '3d' | '2d'
) {
  const clientW = container?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const clientH = container?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 800);
  const aspect = clientH > 0 ? clientW / clientH : 1.0;
  const isPortrait = aspect < 0.9;

  const lng = anchor?.lng ?? loc.longitude;
  const lat = anchor?.lat ?? loc.latitude;
  let targetCart = Cesium.Cartesian3.fromDegrees(lng, lat, 0);

  if (bounds && anchor) {
    const enu = buildEnuFrame(0, anchor);
    const cx = Number.isFinite(bounds.centerX) ? bounds.centerX : (bounds.minX + bounds.maxX) * 0.5;
    const cz = Number.isFinite(bounds.centerZ) ? bounds.centerZ : (bounds.minZ + bounds.maxZ) * 0.5;
    targetCart = localXZToWGS84Cartesian(cx, cz, 0, enu, anchor.bearingDeg || 0, anchor.scaleFactor || 1.0);
  }

  const spanW = bounds ? Math.max(70, Math.abs(bounds.maxX - bounds.minX)) : 140;
  const spanD = bounds ? Math.max(70, Math.abs(bounds.maxZ - bounds.minZ)) : 120;
  const maxSpan = Math.max(spanW, spanD);
  const radius = Math.max(60, 0.5 * Math.hypot(spanW, spanD));

  if (mapMode === '2d') {
    const portraitScale2d = isPortrait ? Math.min(2.15, Math.max(1.35, 1.0 / Math.max(0.4, aspect))) : 1.1;
    const alt2d = bounds ? Math.max(loc.cameraAltitudeM, maxSpan * portraitScale2d * 1.15) : Math.max(280, loc.cameraAltitudeM * (isPortrait ? 1.45 : 1));
    return {
      targetCart,
      boundingRadius: Math.min(180, radius * 0.72),
      range: alt2d,
      pitchDeg: -90,
      headingDeg: 0,
    };
  }

  const portraitScale3d = isPortrait ? Math.min(2.15, Math.max(1.42, 0.98 / Math.max(0.4, aspect))) : 1.0;
  const range = bounds
    ? Math.max(
        loc.cameraAltitudeM * (isPortrait ? 1.65 : 1.15),
        maxSpan * portraitScale3d * 0.98,
        radius * (isPortrait ? 2.1 : 1.95)
      )
    : loc.cameraAltitudeM * (isPortrait ? 1.6 : 1.0);
  const pitchDeg = isPortrait ? -54 : loc.cameraPitchDeg;

  return {
    targetCart,
    boundingRadius: Math.min(180, radius * 0.72),
    range: Math.min(1650, range),
    pitchDeg,
    headingDeg: loc.cameraHeadingDeg,
  };
}
function readLiveCameraCoords(viewer: Cesium.Viewer) {
  if (viewer.isDestroyed()) return undefined;
  const m = readCesiumCenterMetrics(viewer);
  if (!m) return undefined;
  return {
    latitude: m.lat,
    longitude: m.lng,
    altitude: m.altitudeMeters,
  };
}

function flyHomeCameraToPlot(
  viewer: Cesium.Viewer,
  plot: GisPlot,
  anchor: GeoAnchor,
  mapMode: '3d' | '2d',
  reducedMotion: boolean
) {
  const longitude = plot.anchorCentroid?.[0] ?? anchor.lng;
  const latitude = plot.anchorCentroid?.[1] ?? anchor.lat;
  if (mapMode === '2d' || viewer.scene.mode === Cesium.SceneMode.SCENE2D) {
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(longitude, latitude, 130),
      orientation: {
        heading: 0,
        pitch: -Cesium.Math.PI_OVER_TWO,
        roll: 0,
      },
      duration: reducedMotion ? 0.2 : 0.9,
    });
  } else {
    const target = Cesium.Cartesian3.fromDegrees(longitude, latitude, 0);
    viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(target, 28), {
      offset: new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(-22),
        Cesium.Math.toRadians(-38),
        115
      ),
      duration: reducedMotion ? 0.2 : 1.0,
    });
  }
}

export function HomeEarthViewport({
  scrollProgress,
  mapMode,
  locations,
  selectedLocation,
  highlightedLocationId,
  selectedPlot,
  reducedMotion,
  introActive,
  isTouchDevice,
  touchOrbitActive,
  onHoverLocation,
  onSelectLocation,
  onSelectPlot,
  onPlotsLoaded,
  onPlotsLoadingChange,
  onTelemetryChange,
  onWebGLError,
  returnToVentureTrigger,
  zoomStepTrigger,
  isStageActive = true,
}: HomeEarthViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const labelsLayerRef = useRef<Cesium.ImageryLayer | null>(null);
  const cloudLayerRef = useRef<Cesium.ImageryLayer | null>(null);
  const satLayerRef = useRef<Cesium.ImageryLayer | null>(null);

  const plotsMapRef = useRef<Map<string, GisPlot>>(new Map());
  const hoveredPlotRef = useRef<GisPlot | null>(null);
  const selectedLocationRef = useRef<HomeCorridorPin | null>(selectedLocation);
  const prevSelectedLocationIdRef = useRef<string | null>(null);
  const selectedPlotRef = useRef<GisPlot | null>(selectedPlot);
  const mapModeRef = useRef<'3d' | '2d'>(mapMode);
  const scrollProgressRef = useRef<number>(scrollProgress);
  const touchOrbitActiveRef = useRef<boolean>(touchOrbitActive);
  touchOrbitActiveRef.current = touchOrbitActive;
  const lastMorphModeRef = useRef<'3d' | '2d'>('3d');
  const prevScrollAppliedRef = useRef<number>(-1);
  const lastTelemetryEmitRef = useRef<number>(0);
  const lastEmittedStageRef = useRef<string>('');
  const isStageActiveRef = useRef<boolean>(isStageActive);
  isStageActiveRef.current = isStageActive;
  const ventureLayerPreloadedRef = useRef(false);

  const [viewerInstance, setViewerInstance] = useState<Cesium.Viewer | null>(null);
  const [hoveredPlot, setHoveredPlot] = useState<GisPlot | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [loadingStage, setLoadingStage] = useState<LoadingStage>('initializing');
  const [imageryError, setImageryError] = useState<string | null>(null);
  const [retrySeq, setRetrySeq] = useState(0);
  const [liveGisPayload, setLiveGisPayload] = useState<PublicGisPayload | null>(null);

  type LocLoaderPhase = 'idle' | 'flying' | 'plots' | 'tiles' | 'done';
  const [locLoaderVisible, setLocLoaderVisible] = useState(false);
  const [locLoaderPhase, setLocLoaderPhase] = useState<LocLoaderPhase>('idle');
  const [locLoaderProgress, setLocLoaderProgress] = useState(0);
  const [locLoaderTarget, setLocLoaderTarget] = useState<HomeCorridorPin | null>(null);
  const flightDoneRef = useRef(false);
  const plotsDoneRef = useRef(false);
  const tilePendingRef = useRef(0);
  const locLoaderFinishTimerRef = useRef<number | undefined>(undefined);
  const locLoaderFadeTimerRef = useRef<number | undefined>(undefined);
  const locLoaderSafetyTimerRef = useRef<number | undefined>(undefined);
  const locLoaderTilesTimerRef = useRef<number | undefined>(undefined);
  const locLoaderCompletedRef = useRef(false);
  const fittedBoundsSlugRef = useRef<string | null>(null);
  const userMovedAfterSelectRef = useRef(false);

  const clearLocLoaderTimers = useCallback(() => {
    window.clearTimeout(locLoaderFinishTimerRef.current);
    window.clearTimeout(locLoaderFadeTimerRef.current);
    window.clearTimeout(locLoaderSafetyTimerRef.current);
    window.clearTimeout(locLoaderTilesTimerRef.current);
  }, []);

  const finishLocationLoader = useCallback(() => {
    if (locLoaderCompletedRef.current) return;
    locLoaderCompletedRef.current = true;
    clearLocLoaderTimers();
    setLocLoaderPhase('done');
    setLocLoaderProgress(100);
    locLoaderFinishTimerRef.current = window.setTimeout(() => {
      setLocLoaderVisible(false);
      locLoaderFadeTimerRef.current = window.setTimeout(() => {
        setLocLoaderPhase('idle');
        setLocLoaderProgress(0);
      }, 240);
    }, 140);
  }, [clearLocLoaderTimers]);

  const maybeCompleteLocationLoader = useCallback(() => {
    if (locLoaderCompletedRef.current) return;
    if (!flightDoneRef.current || !plotsDoneRef.current) return;
    setLocLoaderPhase('tiles');
    setLocLoaderProgress((p) => Math.max(p, 92));
    window.clearTimeout(locLoaderTilesTimerRef.current);
    locLoaderTilesTimerRef.current = window.setTimeout(() => {
      finishLocationLoader();
    }, tilePendingRef.current > 0 ? 550 : 220);
  }, [finishLocationLoader]);

  useEffect(() => () => clearLocLoaderTimers(), [clearLocLoaderTimers]);

  const onTelemetryRef = useRef(onTelemetryChange);
  onTelemetryRef.current = onTelemetryChange;
  const onSelectLocationRef = useRef(onSelectLocation);
  onSelectLocationRef.current = onSelectLocation;
  const onSelectPlotRef = useRef(onSelectPlot);
  onSelectPlotRef.current = onSelectPlot;
  const onWebGLErrorRef = useRef(onWebGLError);
  onWebGLErrorRef.current = onWebGLError;

  selectedLocationRef.current = selectedLocation;
  selectedPlotRef.current = selectedPlot;
  mapModeRef.current = mapMode;
  scrollProgressRef.current = scrollProgress;

  // Fetch live MongoDB GIS geometry strictly when visitor selects a location pin
  useEffect(() => {
    if (!selectedLocation?.slug) {
      setLiveGisPayload(null);
      plotsMapRef.current = new Map();
      onPlotsLoaded([]);
      onPlotsLoadingChange(false);
      clearLocLoaderTimers();
      locLoaderCompletedRef.current = true;
      setLocLoaderVisible(false);
      setLocLoaderPhase('idle');
      setLocLoaderProgress(0);
      return;
    }

    let cancelled = false;
    plotsDoneRef.current = false;
    setLiveGisPayload(null);
    plotsMapRef.current = new Map();
    onPlotsLoaded([]);
    onPlotsLoadingChange(true);
    fetchPropertyGisLayout(selectedLocation.slug)
      .then((payload) => {
        if (!cancelled) {
          setLiveGisPayload(payload);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLiveGisPayload(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          onPlotsLoadingChange(false);
          plotsDoneRef.current = true;
          setLocLoaderProgress((p) => Math.max(p, 80));
          maybeCompleteLocationLoader();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLocation?.slug, onPlotsLoaded, onPlotsLoadingChange, clearLocLoaderTimers, maybeCompleteLocationLoader]);

  const matchedGisPayload =
    liveGisPayload && selectedLocation?.slug && liveGisPayload.slug === selectedLocation.slug
      ? liveGisPayload
      : null;

  const activePropertyAnchor: GeoAnchor | null = useMemo(() => {
    if (!selectedLocation) return null;
    if (matchedGisPayload?.ventureGeo?.anchor || selectedLocation.project?.ventureGeo?.anchor) {
      return resolveVentureAnchor(
        matchedGisPayload?.ventureGeo || selectedLocation.project?.ventureGeo,
        selectedLocation.project?.mapIntegration,
        selectedLocation.ventureTitle
      );
    }
    return {
      lng: selectedLocation.longitude,
      lat: selectedLocation.latitude,
      bearingDeg: selectedLocation.bearingDeg,
      label: selectedLocation.ventureTitle,
      isVisualizationAnchor: !selectedLocation.isVerifiedCoord,
    };
  }, [selectedLocation, matchedGisPayload]);

  const [normalizerMod, setNormalizerMod] = useState<
    typeof import('../../gis/utils/geojsonNormalizer') | null
  >(null);

  useEffect(() => {
    if (!selectedLocation || normalizerMod) return;
    let active = true;
    import('../../gis/utils/geojsonNormalizer').then((mod) => {
      if (active) setNormalizerMod(mod);
    });
    return () => {
      active = false;
    };
  }, [selectedLocation, normalizerMod]);

  const ventureRoads = useMemo<VentureRoad[]>(() => {
    if (!normalizerMod || !matchedGisPayload) return [];
    const rawRoads = (matchedGisPayload.ventureGeo?.roads || []) as VentureRoad[];
    return rawRoads.map((r) => ({
      ...r,
      bounds:
        r.bounds ||
        normalizerMod.computeLocalBounds(
          (r.polygons || [])
            .map((poly) => (Array.isArray(poly) ? poly[0] : null))
            .filter(Boolean) as number[][][]
        ),
    }));
  }, [matchedGisPayload, normalizerMod]);

  const ventureParks = useMemo<VenturePark[]>(() => {
    if (!normalizerMod || !matchedGisPayload) return [];
    const rawParks = (matchedGisPayload.ventureGeo?.parks || []) as VenturePark[];
    return rawParks.map((p) => ({
      ...p,
      bounds:
        p.bounds ||
        normalizerMod.computeLocalBounds(
          (p.polygons || [])
            .map((poly) => (Array.isArray(poly) ? poly[0] : null))
            .filter(Boolean) as number[][][]
        ),
    }));
  }, [matchedGisPayload, normalizerMod]);

  const venturePlots = useMemo<GisPlot[]>(() => {
    if (!selectedLocation || !activePropertyAnchor || !normalizerMod || !matchedGisPayload) return [];
    const raw = mapPublicPlotRecordsToGis(matchedGisPayload.plots || []);
    if (!raw.length) return [];
    const enu = buildEnuFrame(0, activePropertyAnchor);
    return raw.map((p) => normalizerMod.reanchorPlotGeometry(p, activePropertyAnchor, enu));
  }, [matchedGisPayload, activePropertyAnchor, selectedLocation, normalizerMod]);

  const ventureBounds: LocalBounds | null =
    (matchedGisPayload?.ventureGeo?.ventureBounds as LocalBounds | null) || null;

  const ventureLayoutObjects = useMemo(() => {
    if (!venturePlots.length || !normalizerMod) return null;
    return normalizerMod.deriveLayoutObjectPlacements({
      plots: venturePlots,
      roads: ventureRoads,
      parks: ventureParks,
      amenities: (matchedGisPayload?.ventureGeo?.amenities || []) as any[],
      ventureBounds,
    });
  }, [venturePlots, ventureRoads, ventureParks, matchedGisPayload, ventureBounds, normalizerMod]);

  useEffect(() => {
    const map = new Map<string, GisPlot>();
    venturePlots.forEach((rec) => map.set(rec.plotNumber, rec));
    plotsMapRef.current = map;
    onPlotsLoaded(venturePlots);
  }, [venturePlots, onPlotsLoaded]);

  const loadSatelliteLayers = useCallback(async (viewer: Cesium.Viewer) => {
    if (viewer.isDestroyed()) return;
    setImageryError(null);
    setLoadingStage('loading_imagery');

    let imageryErrorMsg: string | null = null;
    await applyCesiumSatelliteLayers(
      viewer,
      'satellite',
      (notice: string | null) => {
        if (notice) imageryErrorMsg = notice;
      }
    );

    if (viewer.isDestroyed()) return;

    const layers = viewer.imageryLayers;
    satLayerRef.current = layers.length > 1 ? layers.get(1) : layers.length > 0 ? layers.get(0) : null;
    labelsLayerRef.current = layers.length > 2 ? layers.get(layers.length - 1) : null;

    if (satLayerRef.current) {
      satLayerRef.current.brightness = 1.06;
      satLayerRef.current.contrast = 1.08;
      satLayerRef.current.saturation = 1.12;
    }

    // Add procedural wispy Earth cloud overlay on desktop only (saves mobile GPU VRAM & texture units)
    const isMobileDevice =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || window.matchMedia?.('(pointer: coarse)').matches);
    if (!isMobileDevice) {
      try {
        const cloudCanvas = createEarthCloudCanvas(1024, 512);
        const cloudProvider = await Cesium.SingleTileImageryProvider.fromUrl(
          cloudCanvas.toDataURL('image/png')
        );
        if (!viewer.isDestroyed()) {
          const insertIndex = Math.min(2, viewer.imageryLayers.length);
          cloudLayerRef.current = viewer.imageryLayers.addImageryProvider(cloudProvider, insertIndex);
          cloudLayerRef.current.alpha = 0.0;
        }
      } catch {
        // Cloud layer is strictly decorative; skip if blocked
      }
    }

    if (imageryErrorMsg && viewer.imageryLayers.length === 0) {
      setImageryError(imageryErrorMsg);
      setLoadingStage('error');
      return;
    }

    setLoadingStage('preparing');
    window.setTimeout(() => {
      if (!viewer.isDestroyed()) {
        setLoadingStage('ready');
        safeRequestRender(viewer, containerRef.current);
      }
    }, 350);
  }, []);

  // Initialize single Cesium Viewer cleanly (waits for non-zero container dimensions so background tabs never throw)
  useEffect(() => {
    const container = containerRef.current;
    if (!container || viewerRef.current) return;

    (window as unknown as { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL = '/cesium/';
    (Cesium.buildModuleUrl as unknown as { setBaseUrl?: (u: string) => void }).setBaseUrl?.('/cesium/');

    if (!hasWebGLSupport()) {
      onWebGLErrorRef.current('WebGL graphics acceleration is unavailable in this browser.');
      return;
    }

    const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN as string | undefined;
    if (ionToken && ionToken.trim().length > 0) {
      Cesium.Ion.defaultAccessToken = ionToken.trim();
    }

    const isMobile =
      window.innerWidth < 768 || Boolean(window.matchMedia?.('(pointer: coarse)').matches);

    let disposed = false;
    let initObserver: ResizeObserver | null = null;
    let cleanupViewer: (() => void) | null = null;

    const mountViewer = () => {
      if (disposed || viewerRef.current || !hasPositiveSize(container) || !isPageVisible()) return;

      if (initObserver) {
        initObserver.disconnect();
        initObserver = null;
      }

      let viewer: Cesium.Viewer;
      try {
        setLoadingStage('initializing');
        viewer = new Cesium.Viewer(container, {
          baseLayer: false,
          geocoder: false,
          baseLayerPicker: false,
          homeButton: false,
          sceneModePicker: false,
          navigationHelpButton: false,
          animation: false,
          timeline: false,
          fullscreenButton: false,
          vrButton: false,
          infoBox: false,
          selectionIndicator: false,
          showRenderLoopErrors: false,
          shadows: false,
          shouldAnimate: false,
          requestRenderMode: true,
          maximumRenderTimeChange: Infinity,
          msaaSamples: isMobile ? 2 : 4,
          contextOptions: {
            webgl: {
              alpha: false,
              antialias: true,
              powerPreference: 'high-performance',
            },
          },
        });
      } catch (err) {
        if (isZeroDimensionRenderError(err)) {
          // Layout collapsed momentarily during mount; retry when visible and sized
          initObserver = new ResizeObserver(() => mountViewer());
          initObserver.observe(container);
          return;
        }
        onWebGLErrorRef.current(
          err instanceof Error ? err.message : 'Failed to initialize 3D geospatial engine.'
        );
        return;
      }

      viewerRef.current = viewer;
      setViewerInstance(viewer);

      const rawDpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      const targetDpr = Math.min(rawDpr, 2.0);
      viewer.useBrowserRecommendedResolution = false;
      viewer.resolutionScale = targetDpr / rawDpr;

      const scene = viewer.scene;
      scene.backgroundColor = Cesium.Color.BLACK;
      scene.globe.show = true;
      scene.globe.depthTestAgainstTerrain = false;
      scene.globe.baseColor = Cesium.Color.fromCssColorString('#143B64');
      scene.globe.enableLighting = false;
      scene.globe.showGroundAtmosphere = true;
      scene.globe.atmosphereLightIntensity = isMobile ? 10.0 : 16.0;
      scene.globe.maximumScreenSpaceError = isMobile ? 1.35 : 1.25;
      scene.globe.tileCacheSize = isMobile ? 180 : 450;
      if (scene.postProcessStages?.fxaa) {
        scene.postProcessStages.fxaa.enabled = !scene.msaaSupported;
      }
      scene.fog.enabled = !isMobile;
      scene.fog.density = 0.0001;
      scene.fog.minimumBrightness = 0.08;
      scene.pickTranslucentDepth = false;

      if (scene.skyBox) scene.skyBox.show = true;
      if (scene.skyAtmosphere) {
        scene.skyAtmosphere.show = true;
        scene.skyAtmosphere.hueShift = 0.0;
        scene.skyAtmosphere.saturationShift = 0.1;
        scene.skyAtmosphere.brightnessShift = 0.06;
      }
      if (scene.sun) scene.sun.show = !isMobile;
      if (scene.moon) scene.moon.show = false;

      viewer.clock.currentTime = Cesium.JulianDate.fromIso8601('2026-04-15T06:45:00Z');
      viewer.clock.multiplier = 0;

      const startPose = sampleHomeCameraJourney(scrollProgressRef.current);
      applyCameraPose(viewer, startPose, mapModeRef.current);

      // Keep mouse wheel free for Lenis scroll journey; allow rotate, pan & right-drag/pinch zoom + HUD +/- buttons
      const ctrl = scene.screenSpaceCameraController;
      ctrl.enableInputs = true;
      ctrl.enableRotate = true;
      ctrl.enableTranslate = true;
      ctrl.enableTilt = true;
      ctrl.enableZoom = true;
      ctrl.zoomEventTypes = [Cesium.CameraEventType.RIGHT_DRAG, Cesium.CameraEventType.PINCH];
      ctrl.minimumZoomDistance = 35;
      ctrl.maximumZoomDistance = 26_000_000;

      let recoverTimer: number | undefined;
      const syncViewportLoop = () => {
        if (disposed || viewer.isDestroyed()) return;
        if (!isStageActiveRef.current || !hasPositiveSize(container) || !isPageVisible()) {
          viewer.useDefaultRenderLoop = false;
          return;
        }
        window.clearTimeout(recoverTimer);
        if (safeResizeCesiumViewer(viewer, container)) {
          viewer.useDefaultRenderLoop = true;
          safeRequestRender(viewer, container);
        }
      };

      const scheduleViewportRecovery = () => {
        window.clearTimeout(recoverTimer);
        recoverTimer = window.setTimeout(() => {
          if (disposed || viewer.isDestroyed()) return;
          if (!isStageActiveRef.current) {
            viewer.useDefaultRenderLoop = false;
            return;
          }
          if (hasPositiveSize(container) && isPageVisible()) {
            setImageryError(null);
            safeResizeCesiumViewer(viewer, container);
            viewer.useDefaultRenderLoop = true;
            safeRequestRender(viewer, container);
          } else {
            scheduleViewportRecovery();
          }
        }, 120);
      };

      const canvasEl = scene.canvas;
      const handleContextLost = (e: Event) => {
        e.preventDefault();
        if (!viewer.isDestroyed()) {
          viewer.useDefaultRenderLoop = false;
          setImageryError('WebGL rendering context was interrupted. Click Retry to restore the globe.');
          setLoadingStage('error');
        }
      };
      const handleContextRestored = () => {
        if (!viewer.isDestroyed()) {
          setImageryError(null);
          setLoadingStage('ready');
          syncViewportLoop();
        }
      };
      canvasEl.addEventListener('webglcontextlost', handleContextLost);
      canvasEl.addEventListener('webglcontextrestored', handleContextRestored);

      const removeRenderError = scene.renderError.addEventListener((_s: any, err: any) => {
        if (viewer.isDestroyed()) return;
        if (isZeroDimensionRenderError(err)) {
          // Transient 0-width/height layout or background-tab tick: pause & auto-resume silently
          viewer.useDefaultRenderLoop = false;
          scheduleViewportRecovery();
          return;
        }
        const msg = err instanceof Error ? err.message : String(err || '3D render error');
        viewer.useDefaultRenderLoop = false;
        setImageryError(`Geospatial viewport paused (${msg}). Click Retry to reload.`);
        setLoadingStage('error');
      });

      const initProviders = async () => {
        applyCesiumTerrain(viewer);
        if (!disposed) {
          await loadSatelliteLayers(viewer);
        }
      };
      void initProviders();

      const emitLiveTelemetry = (pending = 0, force = false) => {
        if (viewer.isDestroyed()) return;
        const pNow = scrollProgressRef.current;
        const hudVisible = pNow >= 0.74;
        const nextStage = pending === 0 ? 'ready' : 'loading_imagery';
        if (!hudVisible && !force && lastEmittedStageRef.current === nextStage) {
          return;
        }
        lastEmittedStageRef.current = nextStage;
        const poseNow = sampleHomeCameraJourney(pNow);
        const liveCoords = hudVisible ? readLiveCameraCoords(viewer) : undefined;
        onTelemetryRef.current({
          pose: poseNow,
          liveCoords,
          tileLoadPending: pending,
          imageryReady: viewer.imageryLayers.length > 0,
          loadingStage: nextStage,
          isInteractingFree: pNow >= 0.82,
        });
      };

      const removeTileListener = scene.globe.tileLoadProgressEvent.addEventListener((pending: number) => {
        tilePendingRef.current = pending;
        if (pending === 0 && flightDoneRef.current && plotsDoneRef.current && !locLoaderCompletedRef.current) {
          window.clearTimeout(locLoaderTilesTimerRef.current);
          locLoaderTilesTimerRef.current = window.setTimeout(() => {
            finishLocationLoader();
          }, 450);
        }
        if (pending === 0) {
          safeRequestRender(viewer, container);
        } else if (performance.now() - lastTelemetryEmitRef.current > 120) {
          safeRequestRender(viewer, container);
        }
        const now = performance.now();
        if (now - lastTelemetryEmitRef.current > 140 || pending === 0) {
          lastTelemetryEmitRef.current = now;
          emitLiveTelemetry(pending, pending === 0);
        }
      });

      viewer.camera.percentageChanged = 0.04;
      const removeCamChanged = viewer.camera.changed.addEventListener(() => {
        if (scrollProgressRef.current < 0.74) return;
        const now = performance.now();
        if (now - lastTelemetryEmitRef.current > 110) {
          lastTelemetryEmitRef.current = now;
          emitLiveTelemetry(0);
        }
      });

      // Plot Hover & Click Picking (active only when a corridor location is selected)
      const handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
      let lastHoverPickMs = 0;
      handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.MotionEvent) => {
        if (viewer.isDestroyed()) return;
        if (!selectedLocationRef.current) {
          if (hoveredPlotRef.current) {
            hoveredPlotRef.current = null;
            setHoveredPlot(null);
          }
          scene.canvas.style.cursor = 'grab';
          return;
        }

        const now = performance.now();
        if (now - lastHoverPickMs < 75) return;
        lastHoverPickMs = now;

        try {
          const picked = scene.pick(movement.endPosition);
          const pickedEntity = Cesium.defined(picked) ? (picked.id as Cesium.Entity | undefined) : undefined;
          const plotNum = pickedEntity?.properties?.plotNumber?.getValue?.(Cesium.JulianDate.now()) as
            | string
            | undefined;

          if (plotNum && plotsMapRef.current.has(String(plotNum))) {
            const rec = plotsMapRef.current.get(String(plotNum)) || null;
            scene.canvas.style.cursor = 'pointer';
            setCursorPos({ x: movement.endPosition.x, y: movement.endPosition.y });
            if (hoveredPlotRef.current?.plotNumber !== rec?.plotNumber) {
              hoveredPlotRef.current = rec;
              setHoveredPlot(rec);
            }
          } else {
            scene.canvas.style.cursor = 'grab';
            if (hoveredPlotRef.current) {
              hoveredPlotRef.current = null;
              setHoveredPlot(null);
            }
          }
        } catch {
          // Ignore transient pick error during camera flight
        }
      }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

      handler.setInputAction((click: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
        if (viewer.isDestroyed() || !selectedLocationRef.current) return;
        try {
          const picked = scene.pick(click.position);
          const pickedEntity = Cesium.defined(picked) ? (picked.id as Cesium.Entity | undefined) : undefined;
          const plotNum = pickedEntity?.properties?.plotNumber?.getValue?.(Cesium.JulianDate.now()) as
            | string
            | undefined;
          if (!plotNum) return;

          const record = plotsMapRef.current.get(String(plotNum));
          if (record) {
            onSelectPlotRef.current(record);
          }
        } catch {
          // Ignore transient pick errors
        }
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

      const resizeObserver = new ResizeObserver(() => {
        syncViewportLoop();
      });
      resizeObserver.observe(container);

      window.addEventListener('resize', syncViewportLoop);
      document.addEventListener('visibilitychange', syncViewportLoop);

      let leavingSafetyTimer: number | undefined;
      const onRouteLeaving = () => {
        if (disposed || viewer.isDestroyed()) return;
        viewer.useDefaultRenderLoop = false;
        window.clearTimeout(leavingSafetyTimer);
        leavingSafetyTimer = window.setTimeout(() => {
          if (!disposed && !viewer.isDestroyed()) {
            syncViewportLoop();
          }
        }, 700);
      };
      window.addEventListener('grace:route-leaving', onRouteLeaving);

      // Pause immediately if layout collapsed right after Viewer constructor
      syncViewportLoop();

      cleanupViewer = () => {
        window.clearTimeout(recoverTimer);
        window.clearTimeout(leavingSafetyTimer);
        resizeObserver.disconnect();
        window.removeEventListener('resize', syncViewportLoop);
        document.removeEventListener('visibilitychange', syncViewportLoop);
        window.removeEventListener('grace:route-leaving', onRouteLeaving);
        if (typeof removeRenderError === 'function') removeRenderError();
        canvasEl.removeEventListener('webglcontextlost', handleContextLost);
        canvasEl.removeEventListener('webglcontextrestored', handleContextRestored);
        handler.destroy();
        removeTileListener();
        removeCamChanged();
        if (!viewer.isDestroyed()) {
          viewer.useDefaultRenderLoop = false;
        }
        viewerRef.current = null;
        setViewerInstance(null);
        // Yield past destination route paint before WebGL buffer/shader teardown
        window.requestAnimationFrame(() => {
          window.setTimeout(() => {
            if (!viewer.isDestroyed()) {
              viewer.destroy();
            }
          }, 90);
        });
      };
    };

    const handlePendingMount = () => mountViewer();

    if (hasPositiveSize(container) && isPageVisible()) {
      mountViewer();
    } else {
      initObserver = new ResizeObserver(handlePendingMount);
      initObserver.observe(container);
      document.addEventListener('visibilitychange', handlePendingMount);
    }

    return () => {
      disposed = true;
      if (initObserver) {
        initObserver.disconnect();
        initObserver = null;
      }
      document.removeEventListener('visibilitychange', handlePendingMount);
      if (cleanupViewer) {
        cleanupViewer();
        cleanupViewer = null;
      }
    };
  }, [loadSatelliteLayers, retrySeq]);

  // Render clean subtle corridor ring when a DB location without polygons is opened
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    const ringId = 'home-selected-corridor-ring';
    viewer.entities.removeById(ringId);

    if (selectedLocation && venturePlots.length === 0) {
      viewer.entities.add({
        id: ringId,
        position: Cesium.Cartesian3.fromDegrees(selectedLocation.longitude, selectedLocation.latitude, 8),
        point: {
          pixelSize: 12,
          color: Cesium.Color.fromCssColorString('#31C6E8'),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        ellipse: {
          height: 2,
          semiMajorAxis: 85,
          semiMinorAxis: 85,
          material: Cesium.Color.fromCssColorString('#31C6E8').withAlpha(0.14),
          outline: true,
          outlineColor: Cesium.Color.fromCssColorString('#38BDF8').withAlpha(0.95),
          outlineWidth: 2,
        },
      });
    }

    return () => {
      if (viewer.isDestroyed() || viewer.scene?.canvas?.isConnected === false) return;
      viewer.entities.removeById(ringId);
      safeRequestRender(viewer, containerRef.current);
    };
  }, [selectedLocation, venturePlots.length, viewerInstance]);

  // Pause WebGL render loop immediately whenever scrolled past 3D stage or intro active
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    if (!isStageActive || !hasPositiveSize(containerRef.current) || !isPageVisible()) {
      viewer.useDefaultRenderLoop = false;
      return;
    }
    if (safeResizeCesiumViewer(viewer, containerRef.current)) {
      viewer.useDefaultRenderLoop = true;
      safeRequestRender(viewer, containerRef.current);
    }
  }, [isStageActive, viewerInstance]);

  // Drive Camera, Cloud Layer, and Labels on scrollProgress updates
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    const p = Math.max(0, Math.min(1, scrollProgress));
    const prevP = prevScrollAppliedRef.current;
    const scrollChanged = Math.abs(p - prevP) > 0.0005;
    prevScrollAppliedRef.current = p;

    const pose = sampleHomeCameraJourney(p);

    if (p < 0.89 && prevP >= 0.89 && (selectedLocationRef.current || selectedPlotRef.current)) {
      if (selectedPlotRef.current) onSelectPlotRef.current(null);
      if (selectedLocationRef.current) onSelectLocationRef.current(null);
    }

    if (scrollChanged && !selectedLocationRef.current && (!selectedPlotRef.current || p < 0.94)) {
      applyCameraPose(viewer, pose, mapMode);
      safeRequestRender(viewer, containerRef.current);
    }

    if (cloudLayerRef.current) {
      if (mapMode === '2d' || pose.altitude < 80_000 || selectedLocationRef.current) {
        cloudLayerRef.current.alpha = 0.0;
      } else {
        const tCloud = Math.min(1, Math.max(0, (pose.altitude - 80_000) / 1_200_000));
        cloudLayerRef.current.alpha = 0.36 * tCloud;
      }
    }

    if (labelsLayerRef.current) {
      let labelAlpha = 0;
      if (mapMode === '2d') {
        labelAlpha = selectedLocationRef.current ? 0.35 : pose.altitude < 12_000_000 ? 0.88 : 0.42;
      } else if (!selectedLocationRef.current && pose.altitude < 420_000 && pose.altitude > 2_500) {
        const fadeOut = Math.min(1, (pose.altitude - 2_500) / 10_000);
        labelAlpha = 0.88 * fadeOut;
      }
      labelsLayerRef.current.alpha = labelAlpha;
    }

    const hudVisible = p >= 0.74;
    if (hudVisible && !ventureLayerPreloadedRef.current) {
      ventureLayerPreloadedRef.current = true;
      void import('../../gis/components/CesiumVentureLayer').catch(() => {});
    }
    const now = performance.now();
    const stageTransition = lastEmittedStageRef.current !== `${loadingStage}:${pose.stageId}:${Boolean(selectedLocation)}`;
    if ((hudVisible && (now - lastTelemetryEmitRef.current >= 110 || stageTransition)) || stageTransition) {
      lastTelemetryEmitRef.current = now;
      lastEmittedStageRef.current = `${loadingStage}:${pose.stageId}:${Boolean(selectedLocation)}`;
      onTelemetryRef.current({
        pose,
        liveCoords: hudVisible ? readLiveCameraCoords(viewer) : undefined,
        tileLoadPending: 0,
        imageryReady: viewer.imageryLayers.length > 0,
        loadingStage,
        isInteractingFree: p >= 0.82 || Boolean(selectedLocationRef.current),
      });
    }
  }, [scrollProgress, mapMode, loadingStage, selectedLocation]);

  // Smooth Camera Flight when visitor clicks a Location Pin (or returns to overview)
  useEffect(() => {
    const viewer = viewerRef.current;
    const prevLocId = prevSelectedLocationIdRef.current;
    const nextLocId = selectedLocation?.id ?? null;
    prevSelectedLocationIdRef.current = nextLocId;

    if (!viewer || viewer.isDestroyed() || viewer.scene.mode === Cesium.SceneMode.MORPHING) return;

    if (selectedLocation && prevLocId !== nextLocId) {
      fittedBoundsSlugRef.current = null;
      userMovedAfterSelectRef.current = false;
      if (selectedPlotRef.current) return;
      clearLocLoaderTimers();
      locLoaderCompletedRef.current = false;
      flightDoneRef.current = false;
      setLocLoaderTarget(selectedLocation);
      setLocLoaderPhase('flying');
      setLocLoaderProgress(22);
      setLocLoaderVisible(true);
      locLoaderSafetyTimerRef.current = window.setTimeout(() => {
        finishLocationLoader();
      }, 2400);

      const handleFlightSettled = () => {
        flightDoneRef.current = true;
        setLocLoaderProgress((p) => Math.max(p, 58));
        setLocLoaderPhase((ph) => (ph === 'flying' ? (plotsDoneRef.current ? 'tiles' : 'plots') : ph));
        maybeCompleteLocationLoader();
      };

      const pinGeo =
        liveGisPayload?.slug === selectedLocation.slug
          ? liveGisPayload.ventureGeo
          : selectedLocation.project?.ventureGeo;
      const pinAnchor: GeoAnchor = pinGeo?.anchor
        ? resolveVentureAnchor(
            pinGeo,
            selectedLocation.project?.mapIntegration,
            selectedLocation.ventureTitle
          )
        : {
            lng: selectedLocation.longitude,
            lat: selectedLocation.latitude,
            bearingDeg: selectedLocation.bearingDeg,
            label: selectedLocation.ventureTitle,
            isVisualizationAnchor: !selectedLocation.isVerifiedCoord,
          };
      const pinBounds =
        liveGisPayload?.slug === selectedLocation.slug
          ? (liveGisPayload.ventureGeo?.ventureBounds as LocalBounds | null) || null
          : null;

      const fit = computeVentureFitCamera(
        selectedLocation,
        pinAnchor,
        pinBounds,
        containerRef.current,
        mapMode
      );

      if (mapMode === '2d') {
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(
            pinAnchor.lng,
            pinAnchor.lat,
            fit.range
          ),
          orientation: { heading: 0, pitch: -Cesium.Math.PI_OVER_TWO, roll: 0 },
          duration: reducedMotion ? 0.25 : 1.25,
          complete: handleFlightSettled,
          cancel: handleFlightSettled,
        });
      } else {
        viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(fit.targetCart, fit.boundingRadius), {
          offset: new Cesium.HeadingPitchRange(
            Cesium.Math.toRadians(fit.headingDeg),
            Cesium.Math.toRadians(fit.pitchDeg),
            fit.range
          ),
          duration: reducedMotion ? 0.25 : 1.35,
          complete: handleFlightSettled,
          cancel: handleFlightSettled,
        });
      }
    } else if (!selectedLocation && prevLocId !== null && scrollProgressRef.current >= 0.89) {
      const targetPose = sampleHomeCameraJourney(scrollProgressRef.current);
      if (mapMode === '2d') {
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(
            targetPose.longitude,
            targetPose.latitude,
            targetPose.altitude
          ),
          orientation: { heading: 0, pitch: -Cesium.Math.PI_OVER_TWO, roll: 0 },
          duration: reducedMotion ? 0.25 : 1.05,
        });
      } else {
        const worldEye = computeEnuCameraEye(
          targetPose.longitude,
          targetPose.latitude,
          targetPose.altitude,
          targetPose.headingDeg,
          targetPose.pitchDeg
        );
        viewer.camera.flyTo({
          destination: worldEye,
          orientation: {
            heading: Cesium.Math.toRadians(targetPose.headingDeg),
            pitch: Cesium.Math.toRadians(targetPose.pitchDeg),
            roll: 0,
          },
          duration: reducedMotion ? 0.25 : 1.15,
        });
      }
    }
  }, [selectedLocation, mapMode, reducedMotion]);

  // Re-frame camera precisely once the active slug's ventureBounds finish loading
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !selectedLocation || !ventureBounds) return;
    if (matchedGisPayload?.slug !== selectedLocation.slug) return;
    if (selectedPlotRef.current || userMovedAfterSelectRef.current) return;
    if (fittedBoundsSlugRef.current === selectedLocation.slug) return;
    fittedBoundsSlugRef.current = selectedLocation.slug;

    const fit = computeVentureFitCamera(
      selectedLocation,
      activePropertyAnchor,
      ventureBounds,
      containerRef.current,
      mapMode
    );
    const onReframeDone = () => {
      if (!viewer.isDestroyed()) {
        safeRequestRender(viewer, containerRef.current);
      }
    };
    if (mapMode === '2d') {
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(
          activePropertyAnchor?.lng ?? selectedLocation.longitude,
          activePropertyAnchor?.lat ?? selectedLocation.latitude,
          fit.range
        ),
        orientation: { heading: 0, pitch: -Cesium.Math.PI_OVER_TWO, roll: 0 },
        duration: reducedMotion ? 0.15 : 0.75,
        complete: onReframeDone,
        cancel: onReframeDone,
      });
    } else {
      viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(fit.targetCart, fit.boundingRadius), {
        offset: new Cesium.HeadingPitchRange(
          Cesium.Math.toRadians(fit.headingDeg),
          Cesium.Math.toRadians(fit.pitchDeg),
          fit.range
        ),
        duration: reducedMotion ? 0.15 : 0.75,
        complete: onReframeDone,
        cancel: onReframeDone,
      });
    }
  }, [selectedLocation, matchedGisPayload?.slug, activePropertyAnchor, ventureBounds, mapMode, reducedMotion]);

  // Smooth Camera Focus on Plot Selection
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !selectedPlot || !activePropertyAnchor) return;
    userMovedAfterSelectRef.current = true;
    flyHomeCameraToPlot(viewer, selectedPlot, activePropertyAnchor, mapMode, reducedMotion);
  }, [selectedPlot, activePropertyAnchor, mapMode, reducedMotion]);

  // Return to Active Venture View or Reset Regional Locations View
  useEffect(() => {
    if (returnToVentureTrigger === 0) return;
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    const loc = selectedLocationRef.current;
    if (!loc) {
      const targetPose = sampleHomeCameraJourney(scrollProgressRef.current);
      if (mapMode === '2d') {
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(
            targetPose.longitude,
            targetPose.latitude,
            Math.max(240, targetPose.altitude)
          ),
          orientation: { heading: 0, pitch: -Cesium.Math.PI_OVER_TWO, roll: 0 },
          duration: reducedMotion ? 0.2 : 0.85,
        });
      } else {
        const worldEye = computeEnuCameraEye(
          targetPose.longitude,
          targetPose.latitude,
          targetPose.altitude,
          targetPose.headingDeg,
          targetPose.pitchDeg
        );
        viewer.camera.flyTo({
          destination: worldEye,
          orientation: {
            heading: Cesium.Math.toRadians(targetPose.headingDeg),
            pitch: Cesium.Math.toRadians(targetPose.pitchDeg),
            roll: 0,
          },
          duration: reducedMotion ? 0.2 : 0.85,
        });
      }
      return;
    }

    const fit = computeVentureFitCamera(loc, activePropertyAnchor, ventureBounds, containerRef.current, mapMode);
    if (mapMode === '2d') {
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(
          loc.longitude,
          loc.latitude,
          fit.range
        ),
        orientation: { heading: 0, pitch: -Cesium.Math.PI_OVER_TWO, roll: 0 },
        duration: reducedMotion ? 0.2 : 0.85,
      });
    } else {
      viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(fit.targetCart, fit.boundingRadius), {
        offset: new Cesium.HeadingPitchRange(
          Cesium.Math.toRadians(fit.headingDeg),
          Cesium.Math.toRadians(fit.pitchDeg),
          fit.range
        ),
        duration: reducedMotion ? 0.2 : 0.95,
      });
    }
  }, [returnToVentureTrigger, mapMode, reducedMotion, activePropertyAnchor, ventureBounds]);

  // True 2D <-> 3D Map Mode Switching preserving coordinates
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    if (lastMorphModeRef.current === mapMode) return;
    lastMorphModeRef.current = mapMode;

    const currentPose = sampleHomeCameraJourney(scrollProgressRef.current);
    const activeLoc = selectedLocationRef.current;
    const inVenture = Boolean(activeLoc);
    const targetLat =
      selectedPlotRef.current?.anchorCentroid?.[1] ??
      (activeLoc ? activeLoc.latitude : currentPose.latitude);
    const targetLon =
      selectedPlotRef.current?.anchorCentroid?.[0] ??
      (activeLoc ? activeLoc.longitude : currentPose.longitude);
    const targetAlt =
      inVenture && activeLoc
        ? selectedPlotRef.current
          ? 145
          : mapMode === '2d'
          ? 300
          : activeLoc.cameraAltitudeM
        : currentPose.altitude;

    const ctrl = viewer.scene.screenSpaceCameraController;
    ctrl.enableTilt = mapMode === '3d';

    const onMorphDone = () => {
      if (viewer.isDestroyed()) return;
      const poseToApply: CameraPose = {
        ...currentPose,
        longitude: targetLon,
        latitude: targetLat,
        altitude: targetAlt,
        headingDeg: activeLoc ? activeLoc.cameraHeadingDeg : currentPose.headingDeg,
        pitchDeg: mapMode === '2d' ? -90 : activeLoc ? activeLoc.cameraPitchDeg : currentPose.pitchDeg,
      };
      applyCameraPose(viewer, poseToApply, mapMode);
      viewer.scene.morphComplete.removeEventListener(onMorphDone);
    };

    viewer.scene.morphComplete.addEventListener(onMorphDone);
    if (mapMode === '2d') {
      viewer.scene.morphTo2D(0.45);
    } else {
      viewer.scene.morphTo3D(0.45);
    }
  }, [mapMode]);

  // Manual + / - Zoom In / Zoom Out buttons
  useEffect(() => {
    if (!zoomStepTrigger) return;
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    if (viewer.scene.mode === Cesium.SceneMode.MORPHING) return;

    const carto = viewer.camera.positionCartographic;
    const currentHeight = Math.max(45, carto?.height || 1000);
    const step = currentHeight * 0.35;

    if (zoomStepTrigger.direction === 'in') {
      viewer.camera.zoomIn(Math.min(step, Math.max(20, currentHeight - 45)));
    } else {
      viewer.camera.zoomOut(Math.min(step * 1.35, 22_000_000 - currentHeight));
    }
    safeRequestRender(viewer, containerRef.current);
  }, [zoomStepTrigger]);

  const canvasInteractive = (!isTouchDevice && scrollProgress >= 0.82) || (touchOrbitActive && scrollProgress >= 0.82);

  useEffect(() => {
    const viewer = viewerRef.current;
    const container = containerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    const ta = canvasInteractive ? 'none' : 'pan-y';
    viewer.scene.canvas.style.touchAction = ta;
    const ctrl = viewer.scene.screenSpaceCameraController;
    ctrl.enableInputs = canvasInteractive;
    ctrl.enableRotate = true;
    ctrl.enableTranslate = true;
    ctrl.enableTilt = true;
    ctrl.enableZoom = true;
    ctrl.enableLook = false;

    if (touchOrbitActive) {
      ctrl.zoomFactor = 3.2;
      ctrl.minimumZoomDistance = 12;
      ctrl.maximumZoomDistance = 26_000_000;
      ctrl.zoomEventTypes = [
        Cesium.CameraEventType.RIGHT_DRAG,
        Cesium.CameraEventType.PINCH,
        Cesium.CameraEventType.WHEEL,
      ];
      ctrl.tiltEventTypes = [
        Cesium.CameraEventType.MIDDLE_DRAG,
        Cesium.CameraEventType.PINCH,
        {
          eventType: Cesium.CameraEventType.LEFT_DRAG,
          modifier: Cesium.KeyboardEventModifier.CTRL,
        },
        {
          eventType: Cesium.CameraEventType.RIGHT_DRAG,
          modifier: Cesium.KeyboardEventModifier.CTRL,
        },
      ];
    } else {
      ctrl.zoomFactor = 3.2;
      ctrl.minimumZoomDistance = 35;
      ctrl.maximumZoomDistance = 26_000_000;
      ctrl.zoomEventTypes = [Cesium.CameraEventType.RIGHT_DRAG, Cesium.CameraEventType.PINCH];
    }

    if (!container || !touchOrbitActive) return;
    const handleMove3dWheel = (ev: WheelEvent) => {
      if (!touchOrbitActiveRef.current) return;
      ev.preventDefault();
      ev.stopPropagation();
    };
    container.addEventListener('wheel', handleMove3dWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleMove3dWheel);
    };
  }, [canvasInteractive, touchOrbitActive, viewerInstance]);

  const handlePassiveTouchPlotClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed() || !selectedLocationRef.current) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      try {
        const picked = viewer.scene.pick(new Cesium.Cartesian2(px, py));
        const pickedEntity = Cesium.defined(picked) ? (picked.id as Cesium.Entity | undefined) : undefined;
        const plotNum = pickedEntity?.properties?.plotNumber?.getValue?.(Cesium.JulianDate.now()) as
          | string
          | undefined;
        if (plotNum && plotsMapRef.current.has(String(plotNum))) {
          const rec = plotsMapRef.current.get(String(plotNum)) || null;
          if (rec) onSelectPlotRef.current(rec);
        }
      } catch {
        // Ignore transient pick error
      }
    },
    []
  );

  const showLocationPins = !introActive && !selectedLocation && scrollProgress >= 0.82;

  const loadingText =
    loadingStage === 'initializing'
      ? 'Preparing Visakhapatnam View'
      : loadingStage === 'loading_imagery'
      ? 'Loading Satellite Imagery'
      : 'Preparing Visakhapatnam Lands';

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#000000] ${
        scrollProgress < 0.14 ? 'hero-hide-credits' : ''
      }`}
    >
      <div
        ref={containerRef}
        role="region"
        style={{ touchAction: canvasInteractive ? 'none' : 'pan-y' }}
        className={`h-full w-full ${canvasInteractive ? 'pointer-events-auto' : 'pointer-events-none'}`}
        aria-label="GRACE SRK Interactive 3D Earth and Venture Map"
      />

      {/* Passive tap catcher for mobile plot selection without breaking 1-finger vertical page scroll */}
      {isTouchDevice && !touchOrbitActive && selectedLocation && venturePlots.length > 0 && !introActive && (
        <div
          onClick={handlePassiveTouchPlotClick}
          style={{ touchAction: 'pan-y' }}
          className="pointer-events-auto absolute inset-0 z-[5] bg-transparent"
          aria-hidden="true"
        />
      )}

      {/* Interactive Regional Corridor Location Pins */}
      <HomeLocationPinsOverlay
        viewer={viewerInstance}
        locations={locations}
        highlightedLocationId={highlightedLocationId}
        visible={showLocationPins}
        onHoverLocation={onHoverLocation}
        onSelectLocation={(loc) => {
          onHoverLocation(loc.id);
          onSelectLocation(loc);
        }}
      />

      {/* Live 3D Venture & Plots Render STRICTLY after clicking a Location Pin */}
      {viewerInstance && selectedLocation && activePropertyAnchor && venturePlots.length > 0 && (
        <Suspense fallback={null}>
          <CesiumVentureLayer
            viewer={viewerInstance}
            propertyAnchor={activePropertyAnchor}
            plots={venturePlots}
            roads={ventureRoads}
            parks={ventureParks}
            boundaryPolygon={matchedGisPayload?.ventureGeo?.boundaryPolygon || null}
            ventureBounds={ventureBounds}
            layoutObjects={ventureLayoutObjects}
            statusColors={
              matchedGisPayload?.ventureGeo?.statusColors ||
              selectedLocation.project?.ventureGeo?.statusColors ||
              null
            }
            selectedPlotNumber={selectedPlot?.plotNumber || null}
            hoveredPlotNumber={hoveredPlot?.plotNumber || null}
            matchingPlotSet={null}
            isFilterActive={false}
            detailTier="near"
            onTerrainInfoChange={() => {}}
          />
        </Suspense>
      )}

      {/* Corridor Land Click Loading Transition Overlay */}
      {locLoaderPhase !== 'idle' && locLoaderTarget && !introActive && (
        <div
          className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#050A14]/58 px-5 backdrop-blur-[5px] transition-opacity duration-500 ${
            locLoaderVisible ? 'opacity-100' : 'opacity-0'
          }`}
          role="status"
          aria-live="polite"
          aria-label={`Loading ${locLoaderTarget.ventureTitle}`}
        >
          <div className="w-full max-w-[320px] rounded-3xl border border-white/15 bg-[#060D1B]/90 px-6 py-6 text-center text-white shadow-[0_24px_70px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
              <span
                className={`absolute inset-0 rounded-full border-2 border-[#31C6E8]/25 ${
                  locLoaderPhase === 'done' ? '' : 'animate-ping'
                }`}
              />
              <span
                className={`absolute inset-1 rounded-full border-2 border-white/10 ${
                  locLoaderPhase === 'done'
                    ? 'border-[#00C853]/70'
                    : 'animate-spin border-t-[#31C6E8] border-r-[#0B6AB0]'
                }`}
              />
              {locLoaderPhase === 'done' ? (
                <CheckCircle2 className="h-6 w-6 text-[#4ADE80]" />
              ) : (
                <span className="font-mono text-sm font-bold tracking-wider text-[#31C6E8]">
                  {locLoaderTarget.code}
                </span>
              )}
            </div>

            <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#31C6E8]">
              {locLoaderPhase === 'done' ? 'Layout Ready' : `Pin ${locLoaderTarget.code} · Loading Land`}
            </p>
            <h3 className="mt-1 font-display text-xl font-semibold leading-snug text-white">
              {locLoaderTarget.ventureTitle}
            </h3>
            <p className="mt-1.5 text-xs text-white/65">
              {locLoaderPhase === 'flying'
                ? 'Flying to corridor coordinates…'
                : locLoaderPhase === 'plots'
                ? 'Loading live plot layout…'
                : locLoaderPhase === 'tiles'
                ? 'Sharpening satellite imagery…'
                : 'Ready to explore'}
            </p>

            <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-300 ease-out ${
                  locLoaderPhase === 'done'
                    ? 'bg-gradient-to-r from-[#00C853] to-[#4ADE80]'
                    : 'bg-gradient-to-r from-[#0B6AB0] to-[#31C6E8]'
                }`}
                style={{ width: `${locLoaderProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Subtle Loading Banner (only shown past Hero if imagery/scene is still preparing) */}
      {!introActive && scrollProgress >= 0.14 && loadingStage !== 'ready' && loadingStage !== 'error' && (
        <div className="pointer-events-none absolute left-1/2 top-24 z-30 -translate-x-1/2">
          <div className="flex items-center gap-2.5 whitespace-nowrap rounded-full border border-white/15 bg-[#050505]/85 px-4 py-2 text-xs font-medium tracking-wide text-white shadow-xl backdrop-blur-md">
            <span className="h-2 w-2 animate-ping rounded-full bg-[#31C6E8]" />
            <span>{loadingText}…</span>
          </div>
        </div>
      )}

      {/* Explicit Error & Retry Overlay */}
      {imageryError && loadingStage === 'error' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#050505]/85 px-6 backdrop-blur-md">
          <div className="max-w-md rounded-2xl border border-white/15 bg-[#0A0F1A] p-6 text-center text-white shadow-2xl">
            <AlertTriangle className="mx-auto h-9 w-9 text-[#31C6E8]" />
            <h3 className="mt-3 font-display text-2xl font-semibold">
              Geographical Imagery Interrupted
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-white/75">{imageryError}</p>
            <button
              type="button"
              onClick={() => setRetrySeq((s) => s + 1)}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#142F80] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#1a3da1]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Map Load
            </button>
          </div>
        </div>
      )}

      {/* Plot Hover Tooltip */}
      {hoveredPlot && selectedLocation && !introActive && (
        <div
          className="pointer-events-none fixed z-30 rounded-lg border border-white/15 bg-[#050505]/90 px-3 py-2 text-xs text-white shadow-2xl backdrop-blur-md"
          style={{
            left: Math.min(window.innerWidth - 210, cursorPos.x + 16),
            top: Math.max(16, cursorPos.y - 50),
          }}
        >
          <div className="flex items-center gap-2 font-semibold">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor:
                  hoveredPlot.status === 'available'
                    ? '#00C853'
                    : hoveredPlot.status === 'booked'
                    ? '#FFD600'
                    : hoveredPlot.status === 'sold'
                    ? '#F44336'
                    : hoveredPlot.status === 'registered'
                    ? '#2196F3'
                    : '#FF9800',
              }}
            />
            <span>Plot {hoveredPlot.plotNumber}</span>
            <span className="text-[10px] uppercase tracking-wider text-[#31C6E8]">
              {hoveredPlot.availabilityStatus || hoveredPlot.status}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-white/75">
            {hoveredPlot.dimensions || 'Plot'} · {hoveredPlot.areaSqYards} {hoveredPlot.unit || 'sq.yd'} · {hoveredPlot.facing}
          </div>
          {(hoveredPlot.offerTag || hoveredPlot.offerDetails) && (
            <div className="mt-1.5 rounded border border-amber-400/50 bg-amber-500/20 px-2 py-1 text-[10px] text-amber-200">
              <span className="font-bold">★ {hoveredPlot.offerTag || 'Special Offer'}</span>
              {hoveredPlot.offerDetails && (
                <span className="block text-amber-100/90 mt-0.5 line-clamp-2">
                  {hoveredPlot.offerDetails}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
