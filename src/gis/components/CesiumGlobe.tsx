import { useEffect, useRef, useState } from 'react';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import {
  BoundingSphere,
  Cartesian2,
  Cartesian3,
  Cartographic,
  Color,
  DistanceDisplayCondition,
  HeadingPitchRange,
  HorizontalOrigin,
  Ion,
  JulianDate,
  LabelStyle,
  Math as CesiumMath,
  Matrix4,
  NearFarScalar,
  PinBuilder,
  PolygonHierarchy,
  PolylineGlowMaterialProperty,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  ShadowMode,
  SunLight,
  VerticalOrigin,
  Viewer,
} from 'cesium';
import {
  AlertTriangle,
  Compass,
  Eye,
  Globe,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  RotateCw,
} from 'lucide-react';
import { TILE_PROVIDERS, VIZAG_DEFAULT_ANCHOR } from '../mapConfig';
import { useSharedMapState } from '../context/SharedMapState';
import { GisPlot, LocalBounds, VenturePark, VentureRoad } from '../types';
import { buildEnuFrame, localXZToWGS84Cartesian } from '../utils/cesiumFrame';
import {
  enforceObliqueZoomGroundSafety,
  hasWebGLSupport,
  readCesiumCenterMetrics,
} from '../utils/cesiumHelpers';
import { isCoarseOrMobileViewport } from '../utils/mobilePerf';
import {
  hasPositiveSize,
  isPageVisible,
  isZeroDimensionRenderError,
  safeRequestRender,
  safeResizeCesiumViewer,
} from '../utils/cesiumViewportGuard';
import { applyCesiumSatelliteLayers } from './SatelliteLayer';
import { applyCesiumTerrain } from './TerrainLayer';
import CesiumVentureLayer from './CesiumVentureLayer';

const VIZAG_ROUTE_ORIGIN: [number, number] = [83.3186, 17.7385];

function computeDetailTier(altitudeMeters: number, mobilePerf: boolean): 'far' | 'preload' | 'near' {
  if (altitudeMeters < (mobilePerf ? 4500 : 28000)) return 'near';
  if (altitudeMeters < (mobilePerf ? 120000 : 250000)) return 'preload';
  return 'far';
}

interface CesiumGlobeProps {
  plots: GisPlot[];
  roads: VentureRoad[];
  parks: VenturePark[];
  boundaryPolygon?: number[][][] | null;
  ventureBounds: LocalBounds | null;
  layoutObjects: any;
  selectedPlotNumber: string | null;
  hoveredPlotNumber: string | null;
  matchingPlotSet: Set<string> | null;
  isFilterActive: boolean;
  debugOverlay?: boolean;
  statusColors?: Record<string, string> | null;
  onSelectPlot?: (plotNumber: string) => void;
  onHoverPlot?: (plotNumber: string | null) => void;
  isVisible?: boolean;
}

export default function CesiumGlobe({
  plots,
  roads,
  parks,
  boundaryPolygon = null,
  ventureBounds,
  layoutObjects,
  selectedPlotNumber,
  hoveredPlotNumber,
  matchingPlotSet,
  isFilterActive,
  statusColors = null,
  onSelectPlot,
  onHoverPlot,
  isVisible = true,
}: CesiumGlobeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const propertyEntityRef = useRef<any>(null);
  const selectedEntityRef = useRef<any>(null);
  const routeEntityRef = useRef<any>(null);
  const dragPreviewEntityRef = useRef<any>(null);
  const cesiumDragRef = useRef<{
    startLng: number;
    startLat: number;
    lastDLng: number;
    lastDLat: number;
    moved: boolean;
  } | null>(null);
  const compassIconRef = useRef<SVGSVGElement | null>(null);
  const isProgrammaticRef = useRef(false);
  const isAdjustingCameraRef = useRef(false);
  const programTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastUserInputMsRef = useRef(0);
  const lastWheelMsRef = useRef(0);
  const lastWheelDeltaYRef = useRef(0);
  const lastCameraEmitRef = useRef(0);
  const lastHoverPickMsRef = useRef(0);
  const lastAppliedSeqRef = useRef(0);
  const lastHoveredPlotRef = useRef<string | null>(null);
  const initialStyleAppliedRef = useRef(false);
  const terrainHeightRef = useRef(0);
  const isVisibleRef = useRef(isVisible);
  isVisibleRef.current = isVisible;

  const {
    isAdmin,
    viewState,
    propertyAnchor,
    adminMoveMode,
    dragPreviewDelta,
    setDragPreviewDelta,
    updatePropertyAnchor,
    selectedLocation,
    selectGeoPoint,
    mapStyleMode,
    cesiumViewStyle,
    showRoute,
    reportCameraTelemetry,
    syncCameraFromEngine,
    claimDriver,
    focusProperty,
    resetToWorld,
    setPointerCoords,
    setAppMode,
  } = useSharedMapState();

  const initialMobilePerf = isCoarseOrMobileViewport();
  const isTiltedRef = useRef((viewState.pitchDeg ?? -90) > -75);
  const isCesiumNearPropRef = useRef(viewState.altitudeMeters < 2500);
  const detailTierRef = useRef(computeDetailTier(viewState.altitudeMeters, initialMobilePerf));

  const [viewerReady, setViewerReady] = useState<Viewer | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [globeNotice, setGlobeNotice] = useState<string | null>(null);
  const [webglFatalError, setWebglFatalError] = useState<string | null>(null);
  const [terrainLabel, setTerrainLabel] = useState('WGS84 Ellipsoid');
  const [isTilted, setIsTilted] = useState(isTiltedRef.current);
  const [isCesiumNearProperty, setIsCesiumNearProperty] = useState(isCesiumNearPropRef.current);
  const [detailTier, setDetailTier] = useState<'far' | 'preload' | 'near'>(detailTierRef.current);
  const [isDraggingVenture, setIsDraggingVenture] = useState(false);

  const activeAnchor = propertyAnchor || VIZAG_DEFAULT_ANCHOR;
  const lastEyeHeightRef = useRef(viewState.altitudeMeters || 225);
  const lastSafeTargetRef = useRef<{ lng: number; lat: number }>({
    lng: activeAnchor.lng,
    lat: activeAnchor.lat,
  });

  const activeAnchorRef = useRef(activeAnchor);
  activeAnchorRef.current = activeAnchor;
  const adminMoveModeRef = useRef(adminMoveMode);
  adminMoveModeRef.current = adminMoveMode;
  const setDragPreviewDeltaRef = useRef(setDragPreviewDelta);
  setDragPreviewDeltaRef.current = setDragPreviewDelta;
  const updatePropertyAnchorRef = useRef(updatePropertyAnchor);
  updatePropertyAnchorRef.current = updatePropertyAnchor;
  const ventureBoundsRef = useRef(ventureBounds);
  ventureBoundsRef.current = ventureBounds;
  const onSelectPlotRef = useRef(onSelectPlot);
  onSelectPlotRef.current = onSelectPlot;
  const onHoverPlotRef = useRef(onHoverPlot);
  onHoverPlotRef.current = onHoverPlot;
  const reportTelemetryRef = useRef(reportCameraTelemetry);
  reportTelemetryRef.current = reportCameraTelemetry;
  const syncCameraRef = useRef(syncCameraFromEngine);
  syncCameraRef.current = syncCameraFromEngine;
  const claimDriverRef = useRef(claimDriver);
  claimDriverRef.current = claimDriver;
  const selectGeoPointRef = useRef(selectGeoPoint);
  selectGeoPointRef.current = selectGeoPoint;
  const focusPropertyRef = useRef(focusProperty);
  focusPropertyRef.current = focusProperty;
  const setPointerCoordsRef = useRef(setPointerCoords);
  setPointerCoordsRef.current = setPointerCoords;

  const markProgrammatic = (ms = 1150) => {
    isProgrammaticRef.current = true;
    if (programTimerRef.current) clearTimeout(programTimerRef.current);
    programTimerRef.current = setTimeout(() => {
      isProgrammaticRef.current = false;
    }, ms);
  };

  const readCameraCenterMetrics = (viewer: Viewer) => readCesiumCenterMetrics(viewer);

  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;

    if (!hasWebGLSupport()) {
      setWebglFatalError(
        '3D Globe rendering requires WebGL, which is disabled or unsupported in this browser environment.'
      );
      setIsLoaded(true);
      return;
    }

    if (TILE_PROVIDERS.cesiumIonToken) {
      Ion.defaultAccessToken = TILE_PROVIDERS.cesiumIonToken;
    }

    let viewer: Viewer;
    try {
      const mobilePerf = isCoarseOrMobileViewport();
      const hiddenCreditContainer = document.createElement('div');
      hiddenCreditContainer.style.display = 'none';

      viewer = new Viewer(containerRef.current, {
        baseLayer: false,
        animation: false,
        baseLayerPicker: false,
        creditContainer: hiddenCreditContainer,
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
        shadows: false,
        terrainShadows: ShadowMode.DISABLED,
        msaaSamples: mobilePerf ? 2 : 4,
        contextOptions: {
          webgl: {
            alpha: false,
            antialias: true,
            powerPreference: 'high-performance',
          },
        },
      });

      const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      const targetDpr = Math.min(dpr, 2.0);
      viewer.useBrowserRecommendedResolution = false;
      viewer.resolutionScale = targetDpr / dpr;
      if (viewer.scene.postProcessStages?.fxaa) {
        viewer.scene.postProcessStages.fxaa.enabled = !viewer.scene.msaaSupported;
      }

      viewer.scene.backgroundColor = Color.BLACK;
      if (viewer.scene.skyBox) viewer.scene.skyBox.show = true;
      if (viewer.scene.sun) viewer.scene.sun.show = !mobilePerf;
      if (viewer.scene.moon) viewer.scene.moon.show = !mobilePerf;
      if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = true;
      if (viewer.scene.fog) viewer.scene.fog.enabled = !mobilePerf;

      viewer.clock.currentTime = JulianDate.fromIso8601('2026-04-15T06:15:00Z');
      viewer.scene.light = new SunLight({ intensity: 5.4 });
      viewer.scene.globe.baseColor = Color.fromCssColorString('#081726');
      viewer.scene.globe.enableLighting = false;
      viewer.scene.globe.depthTestAgainstTerrain = false;
      viewer.scene.globe.maximumScreenSpaceError = mobilePerf ? 1.25 : 1.15;
      viewer.scene.globe.tileCacheSize = mobilePerf ? 200 : 380;

      const ctrl = viewer.scene.screenSpaceCameraController;
      ctrl.enableInputs = true;
      ctrl.enableZoom = true;
      ctrl.enableTilt = true;
      ctrl.enableRotate = true;
      ctrl.enableTranslate = true;
      ctrl.enableLook = false;
      ctrl.enableCollisionDetection = true;
      ctrl.minimumZoomDistance = 12;
      ctrl.maximumZoomDistance = 17500000;
      ctrl.zoomFactor = 3.2;
      viewer.scene.pickTranslucentDepth = false;

      const tunePrimaryImageryLayer = () => {
        if (viewer.isDestroyed()) return;
        const layers = viewer.imageryLayers;
        const satLayer = layers.length > 1 ? layers.get(1) : layers.length > 0 ? layers.get(0) : null;
        if (satLayer) {
          satLayer.brightness = 1.07;
          satLayer.contrast = 1.10;
          satLayer.saturation = 1.14;
        }
        safeRequestRender(viewer, containerRef.current);
      };

      void applyCesiumSatelliteLayers(viewer, mapStyleMode, (msg) => {
        if (!viewer.isDestroyed()) setGlobeNotice(msg);
      }).then(tunePrimaryImageryLayer);
      applyCesiumTerrain(viewer, (label) => {
        if (!viewer.isDestroyed()) setTerrainLabel(label);
      });

      const syncCameraUiState = (altMeters: number, pitchDegVal: number, headingRadVal = 0) => {
        if (compassIconRef.current) {
          const deg = Math.round(((CesiumMath.toDegrees(headingRadVal) % 360) + 360) % 360);
          compassIconRef.current.style.transform = `rotate(${-deg}deg)`;
        }
        const tiltedNow = pitchDegVal > -75;
        if (tiltedNow !== isTiltedRef.current) {
          isTiltedRef.current = tiltedNow;
          setIsTilted(tiltedNow);
        }
        const nearPropNow = altMeters < 2500;
        if (nearPropNow !== isCesiumNearPropRef.current) {
          isCesiumNearPropRef.current = nearPropNow;
          setIsCesiumNearProperty(nearPropNow);
        }
        const tierNow = computeDetailTier(altMeters, mobilePerf);
        if (tierNow !== detailTierRef.current) {
          detailTierRef.current = tierNow;
          setDetailTier(tierNow);
        }
      };

      markProgrammatic(650);
      lastAppliedSeqRef.current = viewState.seq;
      if (viewState.useOrbitTarget) {
        const targetCart = Cartesian3.fromDegrees(
          viewState.lng,
          viewState.lat,
          terrainHeightRef.current
        );
        const hpr = new HeadingPitchRange(
          CesiumMath.toRadians(viewState.headingDeg || 0),
          CesiumMath.toRadians(viewState.pitchDeg ?? -40),
          viewState.rangeMeters || viewState.altitudeMeters
        );
        viewer.camera.lookAt(targetCart, hpr);
        viewer.camera.lookAtTransform(Matrix4.IDENTITY);
      } else {
        viewer.camera.setView({
          destination: Cartesian3.fromDegrees(viewState.lng, viewState.lat, viewState.altitudeMeters),
          orientation: {
            heading: CesiumMath.toRadians(viewState.headingDeg || 0),
            pitch: CesiumMath.toRadians(viewState.pitchDeg ?? -90),
            roll: 0,
          },
        });
      }
      syncCameraUiState(
        viewState.altitudeMeters,
        viewState.pitchDeg ?? -90,
        CesiumMath.toRadians(viewState.headingDeg || 0)
      );
      viewer.useDefaultRenderLoop = Boolean(isVisibleRef.current);

      const pinBuilder = new PinBuilder();
      const propCanvas = pinBuilder.fromText('GS', Color.fromCssColorString('#1264A0'), 44);
      const selCanvas = pinBuilder.fromColor(Color.fromCssColorString('#20B7D5'), 36);

      propertyEntityRef.current = viewer.entities.add({
        id: 'grace-venture-anchor-pin',
        position: Cartesian3.fromDegrees(activeAnchor.lng, activeAnchor.lat, 20),
        billboard: {
          image: propCanvas instanceof HTMLCanvasElement ? propCanvas.toDataURL() : propCanvas,
          verticalOrigin: VerticalOrigin.BOTTOM,
          scaleByDistance: new NearFarScalar(800, 1.0, 22000000, 0.72),
          distanceDisplayCondition: new DistanceDisplayCondition(900, 25000000),
        },
        label: {
          text: activeAnchor.label || 'Grace SRK Layout',
          font: 'bold 12px Inter, sans-serif',
          fillColor: Color.WHITE,
          outlineColor: Color.fromCssColorString('#1264A0'),
          outlineWidth: 3,
          style: LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: VerticalOrigin.TOP,
          pixelOffset: new Cartesian2(0, 6),
          distanceDisplayCondition: new DistanceDisplayCondition(900, 22000000),
        },
      });

      selectedEntityRef.current = viewer.entities.add({
        id: 'synced-selection-pin',
        show: false,
        position: Cartesian3.fromDegrees(activeAnchor.lng, activeAnchor.lat, 22),
        billboard: {
          image: selCanvas instanceof HTMLCanvasElement ? selCanvas.toDataURL() : selCanvas,
          verticalOrigin: VerticalOrigin.BOTTOM,
          scaleByDistance: new NearFarScalar(500, 0.95, 22000000, 0.65),
        },
        label: {
          text: 'Selected Location',
          font: '600 11px Inter, sans-serif',
          fillColor: Color.fromCssColorString('#e0f2fe'),
          outlineColor: Color.fromCssColorString('#0c4a6e'),
          outlineWidth: 3,
          style: LabelStyle.FILL_AND_OUTLINE,
          horizontalOrigin: HorizontalOrigin.LEFT,
          pixelOffset: new Cartesian2(14, -22),
          distanceDisplayCondition: new DistanceDisplayCondition(0, 20000000),
        },
      });

      routeEntityRef.current = viewer.entities.add({
        id: 'venture-access-route',
        show: false,
        polyline: {
          positions: Cartesian3.fromDegreesArray([
            VIZAG_ROUTE_ORIGIN[0],
            VIZAG_ROUTE_ORIGIN[1],
            activeAnchor.lng - 0.006,
            activeAnchor.lat - 0.004,
            activeAnchor.lng,
            activeAnchor.lat,
          ]),
          width: 4,
          clampToGround: true,
          material: new PolylineGlowMaterialProperty({
            glowPower: 0.25,
            color: Color.fromCssColorString('#20B7D5'),
          }),
        },
      });

      let isShiftHeld = false;
      const onKeyShift = (e: KeyboardEvent) => {
        isShiftHeld = Boolean(e.shiftKey);
      };
      window.addEventListener('keydown', onKeyShift);
      window.addEventListener('keyup', onKeyShift);

      const handleWebglContextLost = (e: Event) => {
        e.preventDefault();
        if (!viewer.isDestroyed()) {
          setWebglFatalError(
            '3D WebGL graphics context was interrupted while rendering. Please retry 3D view or switch to 2D Map.'
          );
        }
      };
      const handleWebglContextRestored = () => {
        if (!viewer.isDestroyed()) {
          setWebglFatalError(null);
          viewer.useDefaultRenderLoop = Boolean(isVisibleRef.current);
          viewer.scene.requestRender();
        }
      };
      viewer.scene.canvas.addEventListener('webglcontextlost', handleWebglContextLost);
      viewer.scene.canvas.addEventListener('webglcontextrestored', handleWebglContextRestored);

      let recoverTimer: ReturnType<typeof setTimeout> | null = null;
      const scheduleViewportRecovery = () => {
        if (recoverTimer) clearTimeout(recoverTimer);
        recoverTimer = setTimeout(() => {
          recoverTimer = null;
          if (viewer.isDestroyed()) return;
          if (isVisibleRef.current && hasPositiveSize(containerRef.current) && isPageVisible()) {
            setWebglFatalError(null);
            safeResizeCesiumViewer(viewer, containerRef.current);
            viewer.useDefaultRenderLoop = true;
            safeRequestRender(viewer, containerRef.current);
          } else {
            scheduleViewportRecovery();
          }
        }, 120);
      };

      const removeRenderErrorListener = viewer.scene.renderError.addEventListener(
        (_scene: any, err: any) => {
          if (viewer.isDestroyed()) return;
          if (isZeroDimensionRenderError(err)) {
            viewer.useDefaultRenderLoop = false;
            scheduleViewportRecovery();
            return;
          }
          const msg = err instanceof Error ? err.message : String(err || '3D render error');
          viewer.useDefaultRenderLoop = false;
          setWebglFatalError(
            `3D Globe encountered a rendering error (${msg}). You can continue in 2D Map mode.`
          );
        }
      );

      const handler = new ScreenSpaceEventHandler(viewer.scene.canvas);

      const pickGroundLngLat = (screenPos: Cartesian2) => {
        try {
          const ray = viewer.camera.getPickRay(screenPos);
          const cart = ray
            ? viewer.scene.globe.pick(ray, viewer.scene) || viewer.camera.pickEllipsoid(screenPos)
            : null;
          if (!cart) return null;
          const c = Cartographic.fromCartesian(cart);
          const lng = CesiumMath.toDegrees(c.longitude);
          const lat = CesiumMath.toDegrees(c.latitude);
          return Number.isFinite(lng) && Number.isFinite(lat) ? { lng, lat } : null;
        } catch {
          return null;
        }
      };

      const finishCesiumDrag = () => {
        const sess = cesiumDragRef.current;
        if (!sess) return;
        cesiumDragRef.current = null;
        setIsDraggingVenture(false);

        if (!viewer.isDestroyed()) {
          const ctrlNow = viewer.scene.screenSpaceCameraController;
          ctrlNow.enableRotate = true;
          ctrlNow.enableTranslate = true;
          ctrlNow.enableTilt = true;
        }

        if (sess.moved && (Math.abs(sess.lastDLng) > 1e-8 || Math.abs(sess.lastDLat) > 1e-8)) {
          const anchorNow = activeAnchorRef.current;
          updatePropertyAnchorRef.current?.({
            lng: anchorNow.lng + sess.lastDLng,
            lat: anchorNow.lat + sess.lastDLat,
            bearingDeg: anchorNow.bearingDeg,
            scaleFactor: anchorNow.scaleFactor,
            flyTo: false,
            keepMoveMode: true,
          });
        }
        setDragPreviewDeltaRef.current?.(null);
      };

      window.addEventListener('mouseup', finishCesiumDrag);

      handler.setInputAction((movement: { position: Cartesian2 }) => {
        if (viewer.isDestroyed() || adminMoveModeRef.current !== 'venture') return;

        const start = pickGroundLngLat(movement.position);
        if (!start) return;

        const picked = (() => {
          try {
            return viewer.scene.pick(movement.position);
          } catch {
            return null;
          }
        })();
        const pickedId = String(picked?.id?.id || '');
        const isVentureEntity =
          pickedId === 'grace-venture-anchor-pin' ||
          pickedId.startsWith('venture-') ||
          pickedId.startsWith('cesium-plot-') ||
          Boolean(picked?.id?.properties?.plotNumber);

        const anchorNow = activeAnchorRef.current;
        const vb = ventureBoundsRef.current || { minX: -35, maxX: 35, minZ: -35, maxZ: 35 };
        const eastM =
          (start.lng - anchorNow.lng) * 111319.49079 * Math.cos((anchorNow.lat * Math.PI) / 180);
        const northM = (start.lat - anchorNow.lat) * 110574.2727;
        const invScale =
          Number.isFinite(anchorNow.scaleFactor) && Number(anchorNow.scaleFactor) > 0
            ? 1 / Number(anchorNow.scaleFactor)
            : 1;
        const bRad = ((anchorNow.bearingDeg || 0) * Math.PI) / 180;
        const cosB = Math.cos(bRad);
        const sinB = Math.sin(bRad);
        const localEast = (eastM * cosB - northM * sinB) * invScale;
        const localNorth = (eastM * sinB + northM * cosB) * invScale;
        const zM = -localNorth;
        const isInsideBounds =
          localEast >= vb.minX - 12 &&
          localEast <= vb.maxX + 12 &&
          zM >= vb.minZ - 12 &&
          zM <= vb.maxZ + 12;

        if (!isVentureEntity && !isInsideBounds && !isShiftHeld) return;

        const ctrlNow = viewer.scene.screenSpaceCameraController;
        ctrlNow.enableRotate = false;
        ctrlNow.enableTranslate = false;
        ctrlNow.enableTilt = false;
        cesiumDragRef.current = {
          startLng: start.lng,
          startLat: start.lat,
          lastDLng: 0,
          lastDLat: 0,
          moved: false,
        };
        setIsDraggingVenture(true);
      }, ScreenSpaceEventType.LEFT_DOWN);

      handler.setInputAction(() => finishCesiumDrag(), ScreenSpaceEventType.LEFT_UP);

      handler.setInputAction((movement: { position: Cartesian2 }) => {
        if (viewer.isDestroyed()) return;
        if (adminMoveModeRef.current === 'venture' || cesiumDragRef.current) return;
        try {
          const picked = viewer.scene.pick(movement.position);
          const pickedId = picked?.id?.id;
          if (pickedId === 'grace-venture-anchor-pin') {
            focusPropertyRef.current?.('oblique');
            return;
          }
          const plotNum = picked?.id?.properties?.plotNumber?.getValue?.();
          if (plotNum) {
            onSelectPlotRef.current?.(plotNum);
            return;
          }

          const ray = viewer.camera.getPickRay(movement.position);
          const cartesian = ray ? viewer.scene.globe.pick(ray, viewer.scene) : null;
          if (cartesian) {
            const carto = Cartographic.fromCartesian(cartesian);
            const lng = CesiumMath.toDegrees(carto.longitude);
            const lat = CesiumMath.toDegrees(carto.latitude);
            if (Number.isFinite(lng) && Number.isFinite(lat)) {
              selectGeoPointRef.current?.({ lng, lat });
            }
          }
        } catch {
          // Ignore transient pick error while zooming/panning
        }
      }, ScreenSpaceEventType.LEFT_CLICK);

      handler.setInputAction((movement: { endPosition: Cartesian2 }) => {
        if (viewer.isDestroyed()) return;
        if (cesiumDragRef.current) {
          const cur = pickGroundLngLat(movement.endPosition);
          if (cur) {
            const dLng = cur.lng - cesiumDragRef.current.startLng;
            const dLat = cur.lat - cesiumDragRef.current.startLat;
            cesiumDragRef.current.lastDLng = dLng;
            cesiumDragRef.current.lastDLat = dLat;
            if (Math.abs(dLng) > 1e-8 || Math.abs(dLat) > 1e-8) {
              cesiumDragRef.current.moved = true;
            }
            setDragPreviewDeltaRef.current?.({ dLng, dLat, targetPlotNumber: null });
            viewer.scene.requestRender();
          }
          return;
        }
        if (mobilePerf) return;
        const nowHover = performance.now();
        // Skip expensive GPU ReadPixels picking during rapid continuous wheel scrolling
        if (nowHover - lastWheelMsRef.current < 160) return;
        if (nowHover - lastHoverPickMsRef.current < 70) return;
        lastHoverPickMsRef.current = nowHover;

        try {
          const picked = viewer.scene.pick(movement.endPosition);
          const plotNum = picked?.id?.properties?.plotNumber?.getValue?.() || null;
          if (lastHoveredPlotRef.current !== plotNum) {
            lastHoveredPlotRef.current = plotNum;
            viewer.scene.canvas.style.cursor = plotNum ? 'pointer' : '';
            onHoverPlotRef.current?.(plotNum);
          }

          const ray = viewer.camera.getPickRay(movement.endPosition);
          const cartesian = ray ? viewer.scene.globe.pick(ray, viewer.scene) : null;
          if (cartesian) {
            const carto = Cartographic.fromCartesian(cartesian);
            const lng = CesiumMath.toDegrees(carto.longitude);
            const lat = CesiumMath.toDegrees(carto.latitude);
            if (Number.isFinite(lng) && Number.isFinite(lat)) {
              setPointerCoordsRef.current?.({ lng, lat });
            }
          }
        } catch {
          // Ignore transient pick errors during wheel scroll / camera transitions
        }
      }, ScreenSpaceEventType.MOUSE_MOVE);

      let lastWheelPointerPickMs = 0;
      const onUserCesiumInput = (ev?: Event) => {
        const nowInput = performance.now();
        lastUserInputMsRef.current = nowInput;
        if (ev && ev.type === 'wheel') {
          const we = ev as WheelEvent;
          lastWheelMsRef.current = nowInput;
          lastWheelDeltaYRef.current = Number.isFinite(we.deltaY) ? we.deltaY : 0;
          if (!mobilePerf && nowInput - lastWheelPointerPickMs > 90) {
            lastWheelPointerPickMs = nowInput;
            const rect = viewer.scene.canvas.getBoundingClientRect();
            const px = we.clientX - rect.left;
            const py = we.clientY - rect.top;
            if (px >= 0 && py >= 0 && px <= rect.width && py <= rect.height) {
              const pt = pickGroundLngLat(new Cartesian2(px, py));
              if (pt) setPointerCoordsRef.current?.(pt);
            }
          }
        }
        claimDriverRef.current?.('cesium', 500);
        if (isProgrammaticRef.current) {
          viewer.camera.cancelFlight?.();
          isProgrammaticRef.current = false;
          if (programTimerRef.current) {
            clearTimeout(programTimerRef.current);
            programTimerRef.current = null;
          }
        }
      };
      const domEl = containerRef.current;
      domEl.addEventListener('wheel', onUserCesiumInput, { capture: true, passive: true });
      domEl.addEventListener('pointerdown', onUserCesiumInput, { capture: true, passive: true });
      domEl.addEventListener('touchstart', onUserCesiumInput, { capture: true, passive: true });

      const moveThrottleMs = mobilePerf ? 85 : 50;
      const handleCameraMove = () => {
        if (viewer.isDestroyed() || isAdjustingCameraRef.current) return;
        const eyeCarto = viewer.camera.positionCartographic;
        const curHeight =
          eyeCarto && Number.isFinite(eyeCarto.height) ? eyeCarto.height : lastEyeHeightRef.current;
        const prevHeight = lastEyeHeightRef.current;
        lastEyeHeightRef.current = curHeight;

        const preMetrics = readCameraCenterMetrics(viewer);
        if (preMetrics && Math.abs(preMetrics.lat) <= 68) {
          lastSafeTargetRef.current = { lng: preMetrics.lng, lat: preMetrics.lat };
        }

        // Smoothly level oblique camera pitch toward nadir during wheel zoom-out so Earth
        // stays centered below the camera instead of backing south toward Antarctica.
        if (!isProgrammaticRef.current) {
          enforceObliqueZoomGroundSafety({
            viewer,
            curHeight,
            prevHeight,
            lastWheelMs: lastWheelMsRef.current,
            lastWheelDeltaY: lastWheelDeltaYRef.current,
            preMetrics,
            safeFallback: lastSafeTargetRef.current || {
              lng: activeAnchorRef.current.lng,
              lat: activeAnchorRef.current.lat,
            },
            terrainHeight: terrainHeightRef.current,
            setAdjusting: (active) => {
              isAdjustingCameraRef.current = active;
            },
          });
        }

        const pitchDeg = CesiumMath.toDegrees(viewer.camera.pitch);
        const metrics = readCameraCenterMetrics(viewer);
        const alt =
          metrics?.altitudeMeters ?? Math.max(18, viewer.camera.positionCartographic?.height || 0);
        syncCameraUiState(alt, pitchDeg, viewer.camera.heading);

        if (isProgrammaticRef.current) return;
        if (performance.now() - lastUserInputMsRef.current > 2500) return;
        const now = performance.now();
        if (now - lastCameraEmitRef.current < moveThrottleMs) return;
        lastCameraEmitRef.current = now;
        if (metrics) syncCameraRef.current?.('cesium', metrics);
      };

      const handleMoveEnd = () => {
        if (viewer.isDestroyed()) return;
        const pitchDeg = CesiumMath.toDegrees(viewer.camera.pitch);
        if (isProgrammaticRef.current) {
          isProgrammaticRef.current = false;
          if (programTimerRef.current) {
            clearTimeout(programTimerRef.current);
            programTimerRef.current = null;
          }
          const eyeAlt = Math.max(18, viewer.camera.positionCartographic?.height || 0);
          syncCameraUiState(eyeAlt, pitchDeg, viewer.camera.heading);
          return;
        }
        if (performance.now() - lastUserInputMsRef.current > 2500) return;
        const metrics = readCameraCenterMetrics(viewer);
        if (metrics) {
          syncCameraUiState(metrics.altitudeMeters, pitchDeg, viewer.camera.heading);
          syncCameraRef.current?.('cesium', metrics);
        }
      };

      viewer.camera.percentageChanged = mobilePerf ? 0.06 : 0.04;
      viewer.camera.changed.addEventListener(handleCameraMove);
      viewer.camera.moveEnd.addEventListener(handleMoveEnd);

      let lastTileRenderMs = 0;
      const removeTileProgressListener = viewer.scene.globe.tileLoadProgressEvent.addEventListener(
        (queuedTileCount: number) => {
          if (viewer.isDestroyed() || !isVisibleRef.current) return;
          const now = performance.now();
          if (queuedTileCount === 0 || now - lastTileRenderMs >= 140) {
            lastTileRenderMs = now;
            viewer.scene.requestRender();
          }
        }
      );

      viewerRef.current = viewer;
      setViewerReady(viewer);
      setIsLoaded(true);
      viewer.scene.requestRender();

      const syncViewportLoop = () => {
        if (viewer.isDestroyed()) return;
        if (!isVisibleRef.current || !hasPositiveSize(containerRef.current) || !isPageVisible()) {
          viewer.useDefaultRenderLoop = false;
          return;
        }
        if (recoverTimer) {
          clearTimeout(recoverTimer);
          recoverTimer = null;
        }
        if (safeResizeCesiumViewer(viewer, containerRef.current)) {
          viewer.useDefaultRenderLoop = true;
          markProgrammatic(600);
          safeRequestRender(viewer, containerRef.current);
        }
      };

      const ro = new ResizeObserver((entries) => {
        if (viewer.isDestroyed()) return;
        const rect = entries?.[0]?.contentRect;
        if (!rect || rect.width <= 0 || rect.height <= 0 || !hasPositiveSize(containerRef.current)) {
          viewer.useDefaultRenderLoop = false;
          return;
        }
        syncViewportLoop();
      });
      ro.observe(containerRef.current);
      document.addEventListener('visibilitychange', syncViewportLoop);

      let leavingSafetyTimer: number | undefined;
      const onRouteLeaving = () => {
        if (viewer.isDestroyed()) return;
        viewer.useDefaultRenderLoop = false;
        window.clearTimeout(leavingSafetyTimer);
        leavingSafetyTimer = window.setTimeout(() => {
          if (!viewer.isDestroyed()) syncViewportLoop();
        }, 700);
      };
      window.addEventListener('grace:route-leaving', onRouteLeaving);

      syncViewportLoop();

      return () => {
        if (recoverTimer) clearTimeout(recoverTimer);
        window.clearTimeout(leavingSafetyTimer);
        ro.disconnect();
        document.removeEventListener('visibilitychange', syncViewportLoop);
        window.removeEventListener('grace:route-leaving', onRouteLeaving);
        if (typeof removeTileProgressListener === 'function') removeTileProgressListener();
        if (typeof removeRenderErrorListener === 'function') removeRenderErrorListener();
        viewer.scene?.canvas?.removeEventListener('webglcontextlost', handleWebglContextLost);
        viewer.scene?.canvas?.removeEventListener('webglcontextrestored', handleWebglContextRestored);
        window.removeEventListener('keydown', onKeyShift);
        window.removeEventListener('keyup', onKeyShift);
        window.removeEventListener('mouseup', finishCesiumDrag);
        domEl.removeEventListener('wheel', onUserCesiumInput, { capture: true });
        domEl.removeEventListener('pointerdown', onUserCesiumInput, { capture: true });
        domEl.removeEventListener('touchstart', onUserCesiumInput, { capture: true });
        if (programTimerRef.current) clearTimeout(programTimerRef.current);
        handler.destroy();
        if (!viewer.isDestroyed()) {
          viewer.useDefaultRenderLoop = false;
        }
        viewerRef.current = null;
        setViewerReady(null);
        window.requestAnimationFrame(() => {
          window.setTimeout(() => {
            if (!viewer.isDestroyed()) viewer.destroy();
          }, 90);
        });
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL context error';
      setWebglFatalError(
        `3D Globe view could not initialize on this device (${msg}). You can continue exploring in 2D Map mode.`
      );
      setIsLoaded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryKey]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    if (!isVisible) {
      viewer.useDefaultRenderLoop = false;
      return;
    }
    viewer.useDefaultRenderLoop = true;
    const syncSize = () => {
      if (!viewer.isDestroyed() && hasPositiveSize(containerRef.current) && isPageVisible()) {
        markProgrammatic(350);
        safeResizeCesiumViewer(viewer, containerRef.current);
        safeRequestRender(viewer, containerRef.current);
      }
    };
    const raf = requestAnimationFrame(syncSize);
    const t = setTimeout(syncSize, 80);
    const tLate = setTimeout(syncSize, 260);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      clearTimeout(tLate);
    };
  }, [isVisible]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    if (!initialStyleAppliedRef.current) {
      initialStyleAppliedRef.current = true;
      return;
    }
    setGlobeNotice(null);
    void applyCesiumSatelliteLayers(viewer, mapStyleMode, (msg) => {
      if (!viewer.isDestroyed()) setGlobeNotice(msg);
    }).then(() => {
      if (viewer.isDestroyed()) return;
      const layers = viewer.imageryLayers;
      const satLayer = layers.length > 1 ? layers.get(1) : layers.length > 0 ? layers.get(0) : null;
      if (satLayer) {
        satLayer.brightness = 1.07;
        satLayer.contrast = 1.10;
        satLayer.saturation = 1.14;
      }
      safeRequestRender(viewer, containerRef.current);
    });
    viewer.scene.requestRender();
  }, [mapStyleMode]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    if (viewState.seq === lastAppliedSeqRef.current) return;
    lastAppliedSeqRef.current = viewState.seq;
    if (viewState.source === 'cesium') return;

    if (
      !Number.isFinite(viewState.lng) ||
      !Number.isFinite(viewState.lat) ||
      !Number.isFinite(viewState.altitudeMeters)
    ) {
      return;
    }

    lastEyeHeightRef.current = Math.min(17500000, Math.max(18, viewState.altitudeMeters));
    if (Math.abs(viewState.lat) <= 68) {
      lastSafeTargetRef.current = { lng: viewState.lng, lat: viewState.lat };
    }

    const mobilePerf = isCoarseOrMobileViewport();
    const nearNow = viewState.altitudeMeters < 2500;
    if (nearNow !== isCesiumNearPropRef.current) {
      isCesiumNearPropRef.current = nearNow;
      setIsCesiumNearProperty(nearNow);
    }
    const tierNow = computeDetailTier(viewState.altitudeMeters, mobilePerf);
    if (tierNow !== detailTierRef.current) {
      detailTierRef.current = tierNow;
      setDetailTier(tierNow);
    }

    if (
      isVisibleRef.current &&
      containerRef.current &&
      containerRef.current.clientWidth > 0 &&
      containerRef.current.clientHeight > 0
    ) {
      markProgrammatic(450);
      viewer.useDefaultRenderLoop = true;
      viewer.resize();
    }

    const isInteractiveFollow = viewState.source === 'maplibre';

    if (isInteractiveFollow) {
      markProgrammatic(180);
      viewer.camera.cancelFlight?.();
      lastEyeHeightRef.current = Math.min(17500000, Math.max(18, viewState.altitudeMeters));
      if (Math.abs(viewState.lat) <= 68) {
        lastSafeTargetRef.current = { lng: viewState.lng, lat: viewState.lat };
      }
      if (viewState.altitudeMeters > 450000) {
        viewer.camera.setView({
          destination: Cartesian3.fromDegrees(
            viewState.lng,
            Math.max(-80, Math.min(80, viewState.lat)),
            Math.min(17500000, viewState.altitudeMeters)
          ),
          orientation: { heading: 0, pitch: -CesiumMath.PI_OVER_TWO, roll: 0 },
        });
      } else {
        const targetCartesian = Cartesian3.fromDegrees(
          viewState.lng,
          viewState.lat,
          terrainHeightRef.current
        );
        const curPitch = viewer.camera.pitch;
        const basePitch = curPitch > -0.08 ? -0.7 : curPitch;
        const blend =
          viewState.altitudeMeters <= 3500
            ? 0
            : Math.min(
                1,
                Math.max(
                  0,
                  (Math.log10(viewState.altitudeMeters) - Math.log10(3500)) /
                    (Math.log10(220000) - Math.log10(3500))
                )
              );
        const safePitch = basePitch + (-CesiumMath.PI_OVER_TWO - basePitch) * blend;
        const orbitDist = Math.max(
          18,
          viewState.altitudeMeters / Math.max(0.22, Math.sin(Math.abs(safePitch)))
        );
        viewer.camera.lookAt(targetCartesian, new HeadingPitchRange(0, safePitch, orbitDist));
        viewer.camera.lookAtTransform(Matrix4.IDENTITY);
      }
      viewer.scene.requestRender();
    } else if (viewState.useOrbitTarget) {
      const targetCartesian = Cartesian3.fromDegrees(
        viewState.lng,
        viewState.lat,
        terrainHeightRef.current
      );
      const hpr = new HeadingPitchRange(
        CesiumMath.toRadians(viewState.headingDeg || 0),
        CesiumMath.toRadians(viewState.pitchDeg ?? -40),
        viewState.rangeMeters || viewState.altitudeMeters
      );

      if (viewState.instant || !isVisibleRef.current) {
        markProgrammatic(260);
        viewer.camera.cancelFlight?.();
        viewer.camera.lookAt(targetCartesian, hpr);
        viewer.camera.lookAtTransform(Matrix4.IDENTITY);
        viewer.scene.requestRender();
      } else {
        const sphere = new BoundingSphere(targetCartesian, 12);
        markProgrammatic(1300);
        viewer.camera.flyToBoundingSphere(sphere, {
          offset: hpr,
          duration: 1.05,
          complete: () => {
            isProgrammaticRef.current = false;
          },
          cancel: () => {
            isProgrammaticRef.current = false;
          },
        });
      }
    } else if (viewState.instant || !isVisibleRef.current) {
      markProgrammatic(260);
      viewer.camera.cancelFlight?.();
      viewer.camera.setView({
        destination: Cartesian3.fromDegrees(viewState.lng, viewState.lat, viewState.altitudeMeters),
        orientation: {
          heading: 0,
          pitch: CesiumMath.toRadians(viewState.pitchDeg ?? -90),
          roll: 0,
        },
      });
      viewer.scene.requestRender();
    } else {
      markProgrammatic(1250);
      viewer.camera.flyTo({
        destination: Cartesian3.fromDegrees(viewState.lng, viewState.lat, viewState.altitudeMeters),
        orientation: {
          heading: 0,
          pitch: CesiumMath.toRadians(viewState.pitchDeg ?? -90),
          roll: 0,
        },
        duration: 1.05,
        complete: () => {
          isProgrammaticRef.current = false;
        },
        cancel: () => {
          isProgrammaticRef.current = false;
        },
      });
    }
  }, [viewState]);

  useEffect(() => {
    const h = terrainHeightRef.current || 0;
    const dLng = dragPreviewDelta && !dragPreviewDelta.targetPlotNumber ? dragPreviewDelta.dLng : 0;
    const dLat = dragPreviewDelta && !dragPreviewDelta.targetPlotNumber ? dragPreviewDelta.dLat : 0;
    const curLng = activeAnchor.lng + dLng;
    const curLat = activeAnchor.lat + dLat;

    if (propertyEntityRef.current) {
      propertyEntityRef.current.position = Cartesian3.fromDegrees(curLng, curLat, h + 20);
      if (propertyEntityRef.current.label) {
        propertyEntityRef.current.label.text = activeAnchor.label || 'Grace SRK Layout';
      }
    }
    if (routeEntityRef.current?.polyline) {
      routeEntityRef.current.polyline.positions = Cartesian3.fromDegreesArray([
        VIZAG_ROUTE_ORIGIN[0],
        VIZAG_ROUTE_ORIGIN[1],
        curLng - 0.006,
        curLat - 0.004,
        curLng,
        curLat,
      ]);
    }
    viewerRef.current?.scene?.requestRender?.();
  }, [activeAnchor.lng, activeAnchor.lat, activeAnchor.label, dragPreviewDelta]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    if (!dragPreviewDelta || dragPreviewDelta.targetPlotNumber) {
      if (dragPreviewEntityRef.current) {
        dragPreviewEntityRef.current.show = false;
        viewer.scene.requestRender();
      }
      return;
    }

    const vb = ventureBounds || { minX: -35, maxX: 35, minZ: -35, maxZ: 35 };
    const previewAnchor = {
      ...activeAnchor,
      lng: activeAnchor.lng + dragPreviewDelta.dLng,
      lat: activeAnchor.lat + dragPreviewDelta.dLat,
    };
    const enu = buildEnuFrame(terrainHeightRef.current || 0, previewAnchor);
    const previewBearing = previewAnchor.bearingDeg || 0;
    const previewScale = previewAnchor.scaleFactor || 1.0;
    const minX = vb.minX - 9;
    const maxX = vb.maxX + 9;
    const minZ = vb.minZ - 8;
    const maxZ = vb.maxZ + 8;
    const corners = [
      [minX, minZ],
      [maxX, minZ],
      [maxX, maxZ],
      [minX, maxZ],
      [minX, minZ],
    ];
    const previewRing =
      Array.isArray(boundaryPolygon) && boundaryPolygon[0]?.length >= 4
        ? boundaryPolygon[0]
        : corners;
    const linePositions = previewRing.map(([x, z]) =>
      localXZToWGS84Cartesian(
        x,
        z,
        (terrainHeightRef.current || 0) + 1.8,
        enu,
        previewBearing,
        previewScale
      )
    );
    const polyPositions = previewRing.slice(0, -1).map(([x, z]) =>
      localXZToWGS84Cartesian(
        x,
        z,
        (terrainHeightRef.current || 0) + 0.6,
        enu,
        previewBearing,
        previewScale
      )
    );

    if (!dragPreviewEntityRef.current) {
      dragPreviewEntityRef.current = viewer.entities.add({
        id: 'cesium-drag-preview-footprint',
        show: true,
        polygon: {
          hierarchy: new PolygonHierarchy(polyPositions),
          material: Color.fromCssColorString('#20B7D5').withAlpha(0.26),
          height: (terrainHeightRef.current || 0) + 0.5,
        },
        polyline: {
          positions: linePositions,
          width: 4,
          material: Color.fromCssColorString('#38bdf8'),
          clampToGround: true,
        },
      });
    } else {
      dragPreviewEntityRef.current.show = true;
      dragPreviewEntityRef.current.polygon.hierarchy = new PolygonHierarchy(polyPositions);
      dragPreviewEntityRef.current.polyline.positions = linePositions;
    }
    viewer.scene.requestRender();
  }, [dragPreviewDelta, activeAnchor, ventureBounds, boundaryPolygon]);

  useEffect(() => {
    const entity = selectedEntityRef.current;
    if (!entity) return;

    const isSameAsProperty =
      Math.abs(selectedLocation.lng - activeAnchor.lng) < 0.002 &&
      Math.abs(selectedLocation.lat - activeAnchor.lat) < 0.002;

    entity.show = !isSameAsProperty;
    entity.position = Cartesian3.fromDegrees(selectedLocation.lng, selectedLocation.lat, 20);
    if (entity.label) {
      entity.label.text = `${selectedLocation.label || 'Point'} (${selectedLocation.lat.toFixed(3)}°, ${selectedLocation.lng.toFixed(3)}°)`;
    }
    viewerRef.current?.scene?.requestRender?.();
  }, [selectedLocation, activeAnchor.lng, activeAnchor.lat]);

  useEffect(() => {
    if (routeEntityRef.current) {
      routeEntityRef.current.show = Boolean(showRoute);
      viewerRef.current?.scene?.requestRender?.();
    }
  }, [showRoute]);

  const handleResetNorth = () => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    if (isCesiumNearProperty) {
      const center = readCameraCenterMetrics(viewer);
      const tgtLng = center?.lng ?? activeAnchor.lng;
      const tgtLat = center?.lat ?? activeAnchor.lat;
      const safePitch = viewer.camera.pitch > -0.08 ? -0.7 : viewer.camera.pitch;
      const orbitDist = Math.max(
        18,
        (center?.altitudeMeters || 225) / Math.max(0.22, Math.sin(Math.abs(safePitch)))
      );
      markProgrammatic(300);
      viewer.camera.cancelFlight?.();
      viewer.camera.lookAt(
        Cartesian3.fromDegrees(tgtLng, tgtLat, terrainHeightRef.current),
        new HeadingPitchRange(0, safePitch, orbitDist)
      );
      viewer.camera.lookAtTransform(Matrix4.IDENTITY);
      if (compassIconRef.current) {
        compassIconRef.current.style.transform = 'rotate(0deg)';
      }
      viewer.scene.requestRender();
      return;
    }
    markProgrammatic(650);
    viewer.camera.flyTo({
      destination: viewer.camera.position.clone(),
      orientation: { heading: 0, pitch: viewer.camera.pitch, roll: 0 },
      duration: 0.5,
      complete: () => {
        isProgrammaticRef.current = false;
      },
    });
  };

  const handleToggleTilt = () => {
    if (isCesiumNearProperty) {
      focusProperty(isTilted ? 'topdown' : 'oblique');
      return;
    }
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    const nextTilted = !isTilted;
    isTiltedRef.current = nextTilted;
    setIsTilted(nextTilted);
    markProgrammatic(650);
    viewer.camera.flyTo({
      destination: viewer.camera.position.clone(),
      orientation: {
        heading: 0,
        pitch: CesiumMath.toRadians(nextTilted ? -40 : -90),
        roll: 0,
      },
      duration: 0.5,
      complete: () => {
        isProgrammaticRef.current = false;
      },
    });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-black touch-none overscroll-none">
      <div
        ref={containerRef}
        className={`h-full w-full ${
          isDraggingVenture
            ? 'cursor-grabbing'
            : adminMoveMode === 'venture'
              ? 'cursor-grab'
              : ''
        }`}
        data-testid="cesium-globe-panel"
      />

      <CesiumVentureLayer
        viewer={viewerReady}
        propertyAnchor={activeAnchor}
        plots={plots}
        roads={roads}
        parks={parks}
        boundaryPolygon={boundaryPolygon}
        ventureBounds={ventureBounds}
        layoutObjects={layoutObjects}
        selectedPlotNumber={selectedPlotNumber}
        hoveredPlotNumber={hoveredPlotNumber}
        matchingPlotSet={matchingPlotSet}
        isFilterActive={isFilterActive}
        statusColors={statusColors}
        detailTier={detailTier}
        onTerrainInfoChange={(info) => {
          setTerrainLabel(info);
          const m = String(info).match(/\(([-+]?\d+(?:\.\d+)?)m/);
          if (m) terrainHeightRef.current = Number(m[1]) || 0;
        }}
      />

      {webglFatalError && (
        <div
          role="alert"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#081726]/95 px-6 text-center text-white"
        >
          <div className="max-w-md space-y-4 rounded-xl border border-[#20B7D5]/35 bg-slate-900/95 p-6 shadow-2xl">
            <AlertTriangle className="mx-auto h-8 w-8 text-amber-400" />
            <div className="space-y-1.5">
              <h4 className="font-heading text-lg font-semibold tracking-[-0.015em] text-white">
                3D Globe View Unavailable
              </h4>
              <p className="text-xs leading-relaxed text-slate-300">{webglFatalError}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setWebglFatalError(null);
                  setIsLoaded(false);
                  setRetryKey((k) => k + 1);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-sky-400/50 bg-slate-800 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 cursor-pointer"
              >
                Retry 3D Globe
              </button>
              <button
                type="button"
                onClick={() => setAppMode('2d')}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1264A0] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#164B78] cursor-pointer"
              >
                Switch to 2D Map
              </button>
            </div>
          </div>
        </div>
      )}

      {!isLoaded && !webglFatalError && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/92 text-white">
          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900/95 px-4 py-2.5 text-xs font-medium shadow-xl">
            <Loader2 className="h-4 w-4 animate-spin text-[#20B7D5]" />
            Initializing 3D Earth &amp; Venture View...
          </div>
        </div>
      )}

      {isAdmin && (
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-slate-900/92 px-2.5 py-1 text-[11px] font-semibold text-white shadow">
            <Globe className="h-3.5 w-3.5 text-[#20B7D5]" />
            <span>3D Earth &amp; Venture</span>
          </span>
          <span className="hidden lg:inline-flex items-center rounded-lg border border-white/15 bg-slate-900/85 px-2 py-1 text-[10px] text-slate-300">
            {terrainLabel}
          </span>
        </div>
      )}

      {isAdmin ? (
        <div
          onWheel={(e) => e.stopPropagation()}
          className="absolute right-3 top-3 z-10 flex items-center gap-1"
        >
          <button
            type="button"
            onClick={handleResetNorth}
            title="Align Globe North Up"
            className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-slate-900/92 px-2 py-1 text-[11px] font-medium text-white shadow hover:bg-slate-800 cursor-pointer"
          >
            <Compass
              ref={compassIconRef}
              className="h-3.5 w-3.5 text-[#20B7D5] transition-transform"
            />
            N
          </button>
          <button
            type="button"
            onClick={handleToggleTilt}
            title="Toggle Camera Tilt"
            className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-slate-900/92 px-2 py-1 text-[11px] font-medium text-white shadow hover:bg-slate-800 cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">{isTilted ? 'Top' : 'Tilt'}</span>
          </button>
          {isCesiumNearProperty ? (
            <button
              type="button"
              onClick={resetToWorld}
              title="Zoom Back Out to Earth Globe"
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-[#1264A0]/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow hover:bg-[#164B78] cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5" />
              World Globe
            </button>
          ) : (
            <button
              type="button"
              onClick={() => focusProperty('oblique')}
              title="Fly to 3D Venture on Earth"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-700/90 px-2.5 py-1 text-[11px] font-semibold text-white shadow hover:bg-emerald-600 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" />
              Venture 3D
            </button>
          )}
        </div>
      ) : (
        <div
          onWheel={(e) => e.stopPropagation()}
          className="absolute right-3 top-3 z-10 flex items-center"
        >
          <button
            type="button"
            onClick={handleResetNorth}
            title="Align North Up"
            className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-slate-900/90 px-2 py-1 text-[11px] font-medium text-white shadow hover:bg-slate-800 cursor-pointer"
          >
            <Compass
              ref={compassIconRef}
              className="h-3.5 w-3.5 text-[#20B7D5] transition-transform"
            />
            N
          </button>
        </div>
      )}

      {isAdmin && isCesiumNearProperty && (
        <div
          onWheel={(e) => e.stopPropagation()}
          className="hidden sm:flex items-center gap-1 absolute bottom-8 right-3 z-20 rounded-xl border border-white/20 bg-slate-900/88 p-1 shadow-xl backdrop-blur-md"
          aria-label="3D Globe Property Camera Angles"
        >
          <button
            type="button"
            onClick={() => focusProperty('oblique')}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
              cesiumViewStyle === 'oblique'
                ? 'bg-[#1264A0] text-white shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Compass className="h-3 w-3" />
            Oblique 3D
          </button>
          <button
            type="button"
            onClick={() => focusProperty('topdown')}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
              cesiumViewStyle === 'topdown'
                ? 'bg-[#1264A0] text-white shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Layers className="h-3 w-3" />
            Top-Down
          </button>
          <button
            type="button"
            onClick={() => focusProperty('lowAngle')}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
              cesiumViewStyle === 'lowAngle'
                ? 'bg-[#1264A0] text-white shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Eye className="h-3 w-3" />
            Low Angle
          </button>
          <button
            type="button"
            onClick={() => focusProperty('oblique')}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-slate-800 hover:text-white border-l border-white/15 pl-2 cursor-pointer"
          >
            <Maximize2 className="h-3 w-3" />
            Fit
          </button>
        </div>
      )}

      {globeNotice && (
        <div className="absolute bottom-8 left-3 z-10 flex max-w-sm items-start gap-2 rounded-lg border border-amber-400/50 bg-amber-950/92 px-3 py-2 text-[11px] text-amber-100 shadow-lg">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>{globeNotice}</span>
        </div>
      )}
    </div>
  );
}
