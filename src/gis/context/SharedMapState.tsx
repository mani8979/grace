import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useRef,
  useEffect,
  useSyncExternalStore,
} from 'react';
import {
  GEO_SCALE_PRESETS,
  VIZAG_DEFAULT_ANCHOR,
  altitudeFromMapLibreZoom,
  mapLibreZoomFromAltitude,
} from '../mapConfig';
import { DragPreviewDelta, GeoAnchor, LocalBounds } from '../types';
import { haversineDistanceMeters } from '../utils/geoUtils';
import { isMobileScreenWidth } from '../utils/mobilePerf';

export type MapViewMode = '2d' | 'split' | '3d';
export type AdminMoveMode = null | 'venture';

export interface CameraViewState {
  lng: number;
  lat: number;
  zoom: number;
  altitudeMeters: number;
  rangeMeters: number;
  pitchDeg: number;
  headingDeg: number;
  scaleKey: string;
  useOrbitTarget: boolean;
  instant?: boolean;
  source: string;
  seq: number;
}

export interface HudTelemetrySnapshot {
  lng: number;
  lat: number;
  zoom: number;
  altitudeMeters: number;
  scaleKey: string;
  isNearPropertyScale: boolean;
}

interface SharedMapContextValue {
  isAdmin: boolean;
  propertyAnchor: GeoAnchor;
  hasLiveAnchorTransform: boolean;
  adminMoveMode: AdminMoveMode;
  setAdminMoveMode: React.Dispatch<React.SetStateAction<AdminMoveMode>>;
  dragPreviewDelta: DragPreviewDelta | null;
  setDragPreviewDelta: React.Dispatch<React.SetStateAction<DragPreviewDelta | null>>;
  updatePropertyAnchor: (opts: {
    lng: number;
    lat: number;
    bearingDeg?: number;
    scaleFactor?: number;
    flyTo?: boolean;
    keepMoveMode?: boolean;
    commit?: boolean;
  }) => Promise<boolean>;
  nudgePropertyAnchor: (deltaEastMeters?: number, deltaNorthMeters?: number) => void;
  resetPropertyAnchor: (opts?: { flyTo?: boolean; keepMoveMode?: boolean }) => void;
  viewState: CameraViewState;
  scaleKey: string;
  selectedLocation: { lng: number; lat: number; label: string; isAnchor: boolean };
  setSelectedLocation: React.Dispatch<
    React.SetStateAction<{ lng: number; lat: number; label: string; isAnchor: boolean }>
  >;
  selectGeoPoint: (pt: { lng: number; lat: number; label?: string }) => void;
  setPointerCoords: (coords: { lng: number; lat: number }) => void;
  subscribeTelemetry: (listener: () => void) => () => void;
  getTelemetrySnapshot: () => HudTelemetrySnapshot;
  subscribePointer: (listener: () => void) => () => void;
  getPointerSnapshot: () => { lng: number; lat: number };
  mapStyleMode: string;
  setMapStyleMode: React.Dispatch<React.SetStateAction<string>>;
  cycleMapStyle: () => void;
  appMode: MapViewMode;
  setAppMode: React.Dispatch<React.SetStateAction<MapViewMode>>;
  mobilePanel: '2d' | '3d';
  setMobilePanel: React.Dispatch<React.SetStateAction<'2d' | '3d'>>;
  cesiumViewStyle: string;
  setCesiumViewStyle: React.Dispatch<React.SetStateAction<string>>;
  isNearPropertyScale: boolean;
  isEngineNearProperty: (targetMode?: string) => boolean;
  showRoute: boolean;
  setShowRoute: React.Dispatch<React.SetStateAction<boolean>>;
  claimDriver: (source: string, durationMs?: number) => void;
  canEmitFrom: (source: string) => boolean;
  reportCameraTelemetry: (
    source: string,
    coords?: { lat?: number; lng?: number; zoom?: number; altitudeMeters?: number }
  ) => void;
  syncCameraFromEngine: (
    source: 'maplibre' | 'cesium',
    coords?: { lat?: number; lng?: number; zoom?: number; altitudeMeters?: number; pitchDeg?: number; headingDeg?: number }
  ) => void;
  navigateToPreset: (presetKey: string) => void;
  focusProperty: (
    styleOrPlot?: any,
    maybePlot?: any,
    anchorOverride?: GeoAnchor | null,
    options?: { instant?: boolean }
  ) => void;
  zoomBy: (delta: number) => void;
  resetToWorld: () => void;
}

const SharedMapContext = createContext<SharedMapContextValue | null>(null);

export function classifyScaleKey(zoom: number): string {
  if (zoom < 2.6) return 'world';
  if (zoom < 4.1) return 'continent';
  if (zoom < 8.5) return 'country';
  if (zoom < 15.0) return 'regional';
  if (zoom < 18.5) return 'property';
  return 'plot';
}

const INITIAL_WORLD: CameraViewState = {
  lng: 66.0,
  lat: 19.0,
  zoom: 1.8,
  altitudeMeters: 16500000,
  rangeMeters: 16500000,
  pitchDeg: -90,
  headingDeg: 0,
  scaleKey: 'world',
  useOrbitTarget: false,
  source: 'init',
  seq: 0,
};

function computeBoundsFitParams(
  bounds: LocalBounds | null | undefined,
  anchor: GeoAnchor,
  style: string,
  isPlot: boolean
) {
  const isMob = isMobileScreenWidth();
  if (isPlot) {
    return { zoom: 19.0, rangeMeters: 75, pitchDeg: -36 };
  }
  const baseRange = style === 'topdown' ? (isMob ? 410 : 335) : isMob ? 360 : 295;
  const baseZoom = isMob ? 16.85 : 17.55;
  const pitchDeg = style === 'topdown' ? -90 : isMob ? -46 : -40;

  if (!bounds) {
    return { zoom: baseZoom, rangeMeters: baseRange, pitchDeg };
  }

  const spanW = Math.max(70, Math.abs(bounds.maxX - bounds.minX));
  const spanD = Math.max(70, Math.abs(bounds.maxZ - bounds.minZ));
  const maxSpan = Math.max(spanW, spanD);
  const radius = Math.max(55, 0.5 * Math.hypot(spanW, spanD));

  // MapLibre uses a 512px world tile reference (78271.51696 m/px at z=0, equator).
  // Fit both horizontal and vertical spans cleanly so wide/tall layouts never clip on mobile.
  const winW = typeof window !== 'undefined' ? window.innerWidth : isMob ? 375 : 1200;
  const winH = typeof window !== 'undefined' ? window.innerHeight : isMob ? 740 : 800;
  const mapCssWidth = isMob ? Math.max(300, winW - 32) : Math.max(480, Math.min(880, winW * 0.48));
  const mapCssHeight = isMob ? Math.max(360, Math.min(540, winH * 0.58)) : 520;
  const cosLat = Math.max(0.25, Math.cos(((anchor.lat || 17.781) * Math.PI) / 180));
  const fitZoomW = Math.log2((78271.51696 * cosLat * mapCssWidth) / (spanW * (isMob ? 1.26 : 1.24)));
  const fitZoomH = Math.log2((78271.51696 * cosLat * mapCssHeight) / (spanD * (isMob ? 1.32 : 1.28)));
  const zoom = Math.min(18.1, Math.max(15.2, Math.min(baseZoom, fitZoomW, fitZoomH)));

  const mobilePitch = style === 'topdown' ? -90 : -54;
  const finalPitch = style === 'topdown' ? -90 : isMob ? mobilePitch : pitchDeg;
  const rangeMeters = Math.max(
    baseRange,
    isMob ? Math.max(maxSpan * 1.85, radius * 2.15) : radius * 2.05
  );
  return { zoom, rangeMeters, pitchDeg: finalPitch };
}

function createInitialPropertyView(
  anchor: GeoAnchor,
  bounds?: LocalBounds | null
): CameraViewState {
  const fit = computeBoundsFitParams(bounds, anchor, 'oblique', false);
  return {
    lng: anchor.lng,
    lat: anchor.lat,
    zoom: fit.zoom,
    altitudeMeters: fit.rangeMeters,
    rangeMeters: fit.rangeMeters,
    pitchDeg: fit.pitchDeg,
    headingDeg: 0,
    scaleKey: 'property',
    useOrbitTarget: true,
    instant: true,
    source: 'init',
    seq: 0,
  };
}

export function SharedMapStateProvider({
  initialAnchor = VIZAG_DEFAULT_ANCHOR,
  ventureBounds = null,
  anchorFocusSeq = 0,
  defaultMode,
  isAdmin = false,
  onAnchorCommit,
  children,
}: {
  initialAnchor?: GeoAnchor;
  ventureBounds?: LocalBounds | null;
  anchorFocusSeq?: number;
  defaultMode?: MapViewMode;
  isAdmin?: boolean;
  onAnchorCommit?: (anchor: GeoAnchor) => Promise<boolean | void> | boolean | void;
  children: React.ReactNode;
}) {
  const baseAnchorRef = useRef<GeoAnchor>(initialAnchor);
  const ventureBoundsRef = useRef<LocalBounds | null>(ventureBounds);
  ventureBoundsRef.current = ventureBounds;
  const [propertyAnchor, setPropertyAnchor] = useState<GeoAnchor>(initialAnchor);
  const [hasLiveAnchorTransform, setHasLiveAnchorTransform] = useState(false);
  const [adminMoveMode, setAdminMoveMode] = useState<AdminMoveMode>(null);
  const [dragPreviewDelta, setDragPreviewDelta] = useState<DragPreviewDelta | null>(null);
  const lastFocusSeqRef = useRef(anchorFocusSeq);
  const lastInternalCommitAtRef = useRef(-Infinity);
  const lastSyncedAnchorCoordRef = useRef({ lng: initialAnchor.lng, lat: initialAnchor.lat });
  const initialBoundsFittedRef = useRef(Boolean(ventureBounds));

  const initialViewRef = useRef<CameraViewState | null>(null);
  if (!initialViewRef.current) {
    initialViewRef.current = createInitialPropertyView(initialAnchor, ventureBounds);
  }
  const initialView = initialViewRef.current;

  const [viewState, setViewState] = useState<CameraViewState>(initialView);
  const [scaleKey, setScaleKey] = useState<string>(initialView.scaleKey);
  const [isNearPropertyScale, setIsNearPropertyScale] = useState(true);
  const [selectedLocation, setSelectedLocation] = useState(() => ({
    lng: initialAnchor.lng,
    lat: initialAnchor.lat,
    label: initialAnchor.label,
    isAnchor: true,
  }));
  const [mapStyleMode, setMapStyleMode] = useState('satellite');
  const [appMode, setAppMode] = useState<MapViewMode>(
    () => defaultMode || (isMobileScreenWidth() ? '2d' : 'split')
  );
  const [mobilePanel, setMobilePanel] = useState<'2d' | '3d'>('2d');
  const [cesiumViewStyle, setCesiumViewStyle] = useState('oblique');
  const [showRoute, setShowRoute] = useState(false);

  const seqRef = useRef(1);
  const driverRef = useRef<{ source: string | null; expiresAt: number }>({
    source: null,
    expiresAt: 0,
  });
  const viewStateRef = useRef(viewState);
  viewStateRef.current = viewState;
  const propertyAnchorRef = useRef(propertyAnchor);
  propertyAnchorRef.current = propertyAnchor;
  const onAnchorCommitRef = useRef(onAnchorCommit);
  onAnchorCommitRef.current = onAnchorCommit;

  const hudTelemetryRef = useRef<HudTelemetrySnapshot>({
    lng: initialView.lng,
    lat: initialView.lat,
    zoom: initialView.zoom,
    altitudeMeters: initialView.altitudeMeters,
    scaleKey: initialView.scaleKey,
    isNearPropertyScale: true,
  });
  const pointerCoordsRef = useRef({ lng: initialAnchor.lng, lat: initialAnchor.lat });
  const telemetryListenersRef = useRef(new Set<() => void>());
  const pointerListenersRef = useRef(new Set<() => void>());
  const lastPointerEmitMsRef = useRef(0);

  const enginePositionsRef = useRef({
    maplibre: { lng: initialView.lng, lat: initialView.lat, zoom: initialView.zoom },
    cesium: {
      lng: initialView.lng,
      lat: initialView.lat,
      altitudeMeters: initialView.altitudeMeters,
    },
  });

  const subscribeTelemetry = useCallback((listener: () => void) => {
    telemetryListenersRef.current.add(listener);
    return () => {
      telemetryListenersRef.current.delete(listener);
    };
  }, []);

  const getTelemetrySnapshot = useCallback(() => hudTelemetryRef.current, []);

  const subscribePointer = useCallback((listener: () => void) => {
    pointerListenersRef.current.add(listener);
    return () => {
      pointerListenersRef.current.delete(listener);
    };
  }, []);

  const getPointerSnapshot = useCallback(() => pointerCoordsRef.current, []);

  const publishTelemetrySnapshot = useCallback(
    (nextSnap: Omit<HudTelemetrySnapshot, 'isNearPropertyScale'>) => {
      const anchor = propertyAnchorRef.current;
      const dist = haversineDistanceMeters(
        [nextSnap.lng, nextSnap.lat],
        [anchor.lng, anchor.lat]
      );
      const nearProp = nextSnap.zoom >= 15.0 && dist <= 2500;
      const enriched: HudTelemetrySnapshot = { ...nextSnap, isNearPropertyScale: nearProp };
      hudTelemetryRef.current = enriched;
      telemetryListenersRef.current.forEach((fn) => fn());
      setScaleKey((prev) => (prev === enriched.scaleKey ? prev : enriched.scaleKey));
      setIsNearPropertyScale((prev) => (prev === nearProp ? prev : nearProp));
    },
    []
  );

  const setPointerCoords = useCallback((coords: { lng: number; lat: number }) => {
    if (!coords || !Number.isFinite(coords.lng) || !Number.isFinite(coords.lat)) return;
    const now = performance.now();
    if (now - lastPointerEmitMsRef.current < 55) return;
    const prev = pointerCoordsRef.current;
    if (Math.abs(coords.lng - prev.lng) < 0.00003 && Math.abs(coords.lat - prev.lat) < 0.00003) {
      return;
    }
    lastPointerEmitMsRef.current = now;
    pointerCoordsRef.current = { lng: coords.lng, lat: coords.lat };
    pointerListenersRef.current.forEach((fn) => fn());
  }, []);

  useEffect(() => {
    publishTelemetrySnapshot(hudTelemetryRef.current);
  }, [propertyAnchor.lng, propertyAnchor.lat, publishTelemetrySnapshot]);

  const claimDriver = useCallback((source: string, durationMs = 700) => {
    driverRef.current = { source, expiresAt: performance.now() + durationMs };
  }, []);

  const canEmitFrom = useCallback((source: string) => {
    const { source: activeSource, expiresAt } = driverRef.current;
    if (!activeSource || performance.now() > expiresAt) return true;
    return activeSource === source;
  }, []);

  const applyViewUpdate = useCallback(
    (
      nextPartial: Partial<CameraViewState> & { zoomDelta?: number }
    ) => {
      const prev = viewStateRef.current;
      const curHud = hudTelemetryRef.current;
      const baseZoom = typeof nextPartial.zoomDelta === 'number' ? curHud.zoom : prev.zoom;
      const nextZoom =
        typeof nextPartial.zoomDelta === 'number'
          ? Math.min(20, Math.max(1.0, baseZoom + nextPartial.zoomDelta))
          : typeof nextPartial.zoom === 'number'
            ? Math.min(20, Math.max(1.0, nextPartial.zoom))
            : typeof nextPartial.altitudeMeters === 'number'
              ? mapLibreZoomFromAltitude(nextPartial.altitudeMeters, nextPartial.lat ?? curHud.lat)
              : prev.zoom;

      const nextLat =
        typeof nextPartial.lat === 'number'
          ? Math.min(85, Math.max(-85, nextPartial.lat))
          : typeof nextPartial.zoomDelta === 'number'
            ? curHud.lat
            : prev.lat;
      const nextLng =
        typeof nextPartial.lng === 'number'
          ? nextPartial.lng
          : typeof nextPartial.zoomDelta === 'number'
            ? curHud.lng
            : prev.lng;

      const nextAlt =
        typeof nextPartial.altitudeMeters === 'number'
          ? nextPartial.altitudeMeters
          : altitudeFromMapLibreZoom(nextZoom, nextLat);

      const nextScaleKey = nextPartial.scaleKey || classifyScaleKey(nextZoom);

      seqRef.current += 1;
      const nextState: CameraViewState = {
        lng: nextLng,
        lat: nextLat,
        zoom: nextZoom,
        altitudeMeters: nextAlt,
        rangeMeters: nextPartial.rangeMeters ?? nextAlt,
        pitchDeg: typeof nextPartial.pitchDeg === 'number' ? nextPartial.pitchDeg : prev.pitchDeg,
        headingDeg:
          typeof nextPartial.headingDeg === 'number' ? nextPartial.headingDeg : prev.headingDeg,
        useOrbitTarget:
          typeof nextPartial.useOrbitTarget === 'boolean' ? nextPartial.useOrbitTarget : false,
        scaleKey: nextScaleKey,
        instant: Boolean(nextPartial.instant),
        source: nextPartial.source || 'programmatic',
        seq: seqRef.current,
      };

      if (nextState.source !== 'cesium') {
        enginePositionsRef.current.maplibre = {
          lng: nextState.lng,
          lat: nextState.lat,
          zoom: nextState.zoom,
        };
      }
      if (nextState.source !== 'maplibre') {
        enginePositionsRef.current.cesium = {
          lng: nextState.lng,
          lat: nextState.lat,
          altitudeMeters: nextState.altitudeMeters,
        };
      }

      viewStateRef.current = nextState;
      setViewState(nextState);
      publishTelemetrySnapshot({
        lng: nextState.lng,
        lat: nextState.lat,
        zoom: nextState.zoom,
        altitudeMeters: nextState.altitudeMeters,
        scaleKey: nextState.scaleKey,
      });
    },
    [publishTelemetrySnapshot]
  );

  const reportCameraTelemetry = useCallback(
    (
      source: string,
      coords: { lat?: number; lng?: number; zoom?: number; altitudeMeters?: number } = {}
    ) => {
      const prev = hudTelemetryRef.current;
      const nextLat =
        typeof coords.lat === 'number' ? Math.min(85, Math.max(-85, coords.lat)) : prev.lat;
      const nextLng = typeof coords.lng === 'number' ? coords.lng : prev.lng;
      const nextZoom =
        typeof coords.zoom === 'number'
          ? Math.min(20, Math.max(1.0, coords.zoom))
          : typeof coords.altitudeMeters === 'number'
            ? mapLibreZoomFromAltitude(coords.altitudeMeters, nextLat)
            : prev.zoom;
      const nextAlt =
        typeof coords.altitudeMeters === 'number'
          ? coords.altitudeMeters
          : altitudeFromMapLibreZoom(nextZoom, nextLat);

      if (source === 'maplibre') {
        enginePositionsRef.current.maplibre = { lng: nextLng, lat: nextLat, zoom: nextZoom };
      } else if (source === 'cesium') {
        enginePositionsRef.current.cesium = { lng: nextLng, lat: nextLat, altitudeMeters: nextAlt };
      }

      publishTelemetrySnapshot({
        lng: nextLng,
        lat: nextLat,
        zoom: nextZoom,
        altitudeMeters: nextAlt,
        scaleKey: classifyScaleKey(nextZoom),
      });
    },
    [publishTelemetrySnapshot]
  );

  const syncCameraFromEngine = useCallback(
    (
      source: 'maplibre' | 'cesium',
      coords: {
        lat?: number;
        lng?: number;
        zoom?: number;
        altitudeMeters?: number;
        pitchDeg?: number;
        headingDeg?: number;
      } = {}
    ) => {
      if (!canEmitFrom(source)) return;
      claimDriver(source, 360);

      const prev = hudTelemetryRef.current;
      const nextLat =
        typeof coords.lat === 'number' ? Math.min(85, Math.max(-85, coords.lat)) : prev.lat;
      const nextLng = typeof coords.lng === 'number' ? coords.lng : prev.lng;
      const nextZoom =
        typeof coords.zoom === 'number'
          ? Math.min(20, Math.max(1.0, coords.zoom))
          : typeof coords.altitudeMeters === 'number'
            ? mapLibreZoomFromAltitude(coords.altitudeMeters, nextLat)
            : prev.zoom;
      const nextAlt =
        typeof coords.altitudeMeters === 'number'
          ? coords.altitudeMeters
          : altitudeFromMapLibreZoom(nextZoom, nextLat);

      applyViewUpdate({
        lng: nextLng,
        lat: nextLat,
        zoom: nextZoom,
        altitudeMeters: nextAlt,
        rangeMeters: nextAlt,
        pitchDeg: coords.pitchDeg,
        headingDeg: coords.headingDeg,
        useOrbitTarget: source === 'maplibre',
        instant: true,
        source,
      });
    },
    [applyViewUpdate, canEmitFrom, claimDriver]
  );

  const isEngineNearProperty = useCallback(
    (targetMode = 'split') => {
      const m2d = enginePositionsRef.current.maplibre;
      const m3d = enginePositionsRef.current.cesium;
      const near2d =
        m2d.zoom >= 15.0 &&
        haversineDistanceMeters([m2d.lng, m2d.lat], [propertyAnchor.lng, propertyAnchor.lat]) <= 2500;
      const near3d =
        m3d.altitudeMeters <= 2500 &&
        haversineDistanceMeters([m3d.lng, m3d.lat], [propertyAnchor.lng, propertyAnchor.lat]) <= 2500;
      if (targetMode === '2d') return near2d;
      if (targetMode === '3d') return near3d;
      return near2d || near3d;
    },
    [propertyAnchor.lng, propertyAnchor.lat]
  );

  const selectGeoPoint = useCallback(
    ({ lng, lat, label }: { lng: number; lat: number; label?: string }) => {
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
      const dist = haversineDistanceMeters([lng, lat], [propertyAnchor.lng, propertyAnchor.lat]);
      setSelectedLocation({
        lng,
        lat,
        label:
          label ||
          (dist < 1500
            ? propertyAnchor.label
            : `Selected (${lat.toFixed(4)}, ${lng.toFixed(4)})`),
        isAnchor: dist < 1500,
      });
    },
    [propertyAnchor]
  );

  const navigateToPreset = useCallback(
    (presetKey: string) => {
      claimDriver('preset', 1500);
      const preset = GEO_SCALE_PRESETS.find((p) => p.key === presetKey);
      if (!preset) return;

      const isPropertyTarget = Boolean(preset.useAnchor);
      const targetLng = isPropertyTarget ? propertyAnchor.lng : preset.lng ?? propertyAnchor.lng;
      const targetLat = isPropertyTarget ? propertyAnchor.lat : preset.lat ?? propertyAnchor.lat;

      if (isPropertyTarget) {
        setSelectedLocation({
          lng: propertyAnchor.lng,
          lat: propertyAnchor.lat,
          label: propertyAnchor.label,
          isAnchor: true,
        });
      }
      if (presetKey === 'property') setCesiumViewStyle('oblique');

      applyViewUpdate({
        lng: targetLng,
        lat: targetLat,
        zoom: preset.zoom2D,
        altitudeMeters: preset.cesiumHeight,
        rangeMeters: preset.cesiumRangeM,
        pitchDeg: preset.cesiumPitchDeg,
        headingDeg: preset.cesiumHeadingDeg,
        useOrbitTarget: isPropertyTarget,
        scaleKey: preset.key,
        source: 'preset',
      });
    },
    [applyViewUpdate, claimDriver, propertyAnchor]
  );

  const focusProperty = useCallback(
    (
      styleOrPlot: any = 'oblique',
      maybePlot: any = null,
      anchorOverride: GeoAnchor | null = null,
      options: { instant?: boolean } = {}
    ) => {
      const { instant = false } = options || {};
      claimDriver('preset', instant ? 1100 : 1500);
      const activeAnchor = anchorOverride || propertyAnchorRef.current;
      const style = typeof styleOrPlot === 'string' ? styleOrPlot : 'oblique';
      const plotOverride =
        styleOrPlot && typeof styleOrPlot === 'object' ? styleOrPlot : maybePlot;

      const isPlot = Boolean(plotOverride);
      const target: [number, number] = plotOverride?.anchorCentroid || [
        activeAnchor.lng,
        activeAnchor.lat,
      ];

      setCesiumViewStyle(style);
      setSelectedLocation({
        lng: target[0],
        lat: target[1],
        label: isPlot ? `Plot ${plotOverride.plotNumber}` : activeAnchor.label,
        isAnchor: true,
      });

      const fit = computeBoundsFitParams(
        ventureBoundsRef.current,
        activeAnchor,
        style,
        isPlot
      );
      const presetZoom = fit.zoom;
      const rangeMeters = fit.rangeMeters;
      const pitchDeg = fit.pitchDeg;
      const headingDeg = 0;

      pointerCoordsRef.current = { lng: target[0], lat: target[1] };
      pointerListenersRef.current.forEach((fn) => fn());

      applyViewUpdate({
        lng: target[0],
        lat: target[1],
        zoom: presetZoom,
        altitudeMeters: rangeMeters,
        rangeMeters,
        pitchDeg,
        headingDeg,
        useOrbitTarget: true,
        instant,
        scaleKey: isPlot ? 'plot' : 'property',
        source: 'preset',
      });
    },
    [applyViewUpdate, claimDriver]
  );

  useEffect(() => {
    const normalized: GeoAnchor = {
      ...initialAnchor,
      bearingDeg: Number.isFinite(initialAnchor.bearingDeg) ? Number(initialAnchor.bearingDeg) : 0,
      scaleFactor:
        Number.isFinite(initialAnchor.scaleFactor) && Number(initialAnchor.scaleFactor) > 0
          ? Number(initialAnchor.scaleFactor)
          : 1.0,
    };
    baseAnchorRef.current = normalized;
    propertyAnchorRef.current = normalized;
    setPropertyAnchor(normalized);
    setHasLiveAnchorTransform(false);

    const seqChanged = anchorFocusSeq !== lastFocusSeqRef.current;
    lastFocusSeqRef.current = anchorFocusSeq;

    const prevCoords = lastSyncedAnchorCoordRef.current;
    const coordMovedDistM = haversineDistanceMeters(
      [prevCoords.lng, prevCoords.lat],
      [normalized.lng, normalized.lat]
    );
    lastSyncedAnchorCoordRef.current = { lng: normalized.lng, lat: normalized.lat };

    const isRecentInternalDrag = performance.now() - lastInternalCommitAtRef.current < 1500;
    if (seqChanged || (!isRecentInternalDrag && coordMovedDistM > 50)) {
      focusProperty('oblique', null, normalized, { instant: true });
    } else if (coordMovedDistM > 0.01) {
      setSelectedLocation((prev) =>
        prev.isAnchor
          ? { lng: normalized.lng, lat: normalized.lat, label: normalized.label, isAnchor: true }
          : prev
      );
    }
  }, [
    initialAnchor.lng,
    initialAnchor.lat,
    initialAnchor.bearingDeg,
    initialAnchor.scaleFactor,
    initialAnchor.label,
    anchorFocusSeq,
    focusProperty,
  ]);

  useEffect(() => {
    if (!ventureBounds || initialBoundsFittedRef.current) return;
    initialBoundsFittedRef.current = true;
    if (!driverRef.current.source) {
      focusProperty('oblique', null, propertyAnchorRef.current, { instant: true });
    }
  }, [ventureBounds, focusProperty]);

  const updatePropertyAnchor = useCallback(
    async ({
      lng,
      lat,
      bearingDeg,
      scaleFactor,
      flyTo = false,
      keepMoveMode = false,
      commit = true,
    }: {
      lng: number;
      lat: number;
      bearingDeg?: number;
      scaleFactor?: number;
      flyTo?: boolean;
      keepMoveMode?: boolean;
      commit?: boolean;
    }): Promise<boolean> => {
      const nextLng = Number(Number(lng).toFixed(6));
      const nextLat = Number(Number(lat).toFixed(6));
      if (!Number.isFinite(nextLng) || !Number.isFinite(nextLat)) return false;

      const clampedLng = Math.min(180, Math.max(-180, nextLng));
      const clampedLat = Math.min(85, Math.max(-85, nextLat));
      if (commit) {
        lastInternalCommitAtRef.current = performance.now();
        lastSyncedAnchorCoordRef.current = { lng: clampedLng, lat: clampedLat };
      }

      const prevAnchor = propertyAnchorRef.current;
      const nextBearing =
        bearingDeg !== undefined && Number.isFinite(bearingDeg)
          ? Number(bearingDeg)
          : prevAnchor.bearingDeg || 0;
      const nextScale =
        scaleFactor !== undefined && Number.isFinite(scaleFactor) && scaleFactor > 0
          ? Number(scaleFactor)
          : prevAnchor.scaleFactor || 1.0;

      const nextAnchor: GeoAnchor = {
        ...prevAnchor,
        lng: clampedLng,
        lat: clampedLat,
        bearingDeg: nextBearing,
        scaleFactor: nextScale,
        isCustomAnchor: true,
      };
      propertyAnchorRef.current = nextAnchor;
      setPropertyAnchor(nextAnchor);
      setHasLiveAnchorTransform(true);
      setSelectedLocation((prev) =>
        prev.isAnchor
          ? { lng: clampedLng, lat: clampedLat, label: nextAnchor.label, isAnchor: true }
          : prev
      );
      if (!keepMoveMode) setAdminMoveMode(null);

      if (flyTo) {
        focusProperty('oblique', null, nextAnchor, { instant: true });
      }

      if (commit && onAnchorCommitRef.current) {
        const res = await onAnchorCommitRef.current(nextAnchor);
        return res !== false;
      }
      return true;
    },
    [focusProperty]
  );

  const nudgePropertyAnchor = useCallback(
    (deltaEastMeters = 0, deltaNorthMeters = 0) => {
      const cur = propertyAnchorRef.current;
      const latRad = (cur.lat * Math.PI) / 180;
      const nextLat = cur.lat + Number(deltaNorthMeters) / 110574.2727;
      const nextLng = cur.lng + Number(deltaEastMeters) / (111319.49079 * Math.cos(latRad));
      void updatePropertyAnchor({
        lng: nextLng,
        lat: nextLat,
        bearingDeg: cur.bearingDeg,
        scaleFactor: cur.scaleFactor,
        flyTo: false,
        keepMoveMode: true,
      });
    },
    [updatePropertyAnchor]
  );

  const resetPropertyAnchor = useCallback(
    (options: { flyTo?: boolean; keepMoveMode?: boolean } = {}) => {
      const { flyTo = true, keepMoveMode = false } = options;
      const base: GeoAnchor = { ...baseAnchorRef.current, isCustomAnchor: false };
      propertyAnchorRef.current = base;
      setPropertyAnchor(base);
      setHasLiveAnchorTransform(false);
      if (!keepMoveMode) setAdminMoveMode(null);
      onAnchorCommitRef.current?.(base);
      if (flyTo) {
        focusProperty('oblique', null, base, { instant: true });
      }
    },
    [focusProperty]
  );

  const cycleMapStyle = useCallback(() => {
    setMapStyleMode((prev) => {
      if (prev === 'satellite') return 'satellite-clean';
      if (prev === 'satellite-clean') return 'streets';
      return 'satellite';
    });
  }, []);

  const zoomBy = useCallback(
    (delta: number) => {
      claimDriver('preset', 500);
      applyViewUpdate({
        zoomDelta: delta,
        useOrbitTarget: isNearPropertyScale,
        source: 'toolbar-zoom',
      });
    },
    [applyViewUpdate, claimDriver, isNearPropertyScale]
  );

  const resetToWorld = useCallback(() => {
    claimDriver('preset', 1500);
    setCesiumViewStyle('oblique');
    setSelectedLocation({
      lng: propertyAnchor.lng,
      lat: propertyAnchor.lat,
      label: propertyAnchor.label,
      isAnchor: true,
    });
    pointerCoordsRef.current = { lng: INITIAL_WORLD.lng, lat: INITIAL_WORLD.lat };
    pointerListenersRef.current.forEach((fn) => fn());
    applyViewUpdate({ ...INITIAL_WORLD, source: 'preset' });
  }, [applyViewUpdate, propertyAnchor]);

  const value = useMemo<SharedMapContextValue>(
    () => ({
      isAdmin,
      propertyAnchor,
      hasLiveAnchorTransform,
      adminMoveMode,
      setAdminMoveMode,
      dragPreviewDelta,
      setDragPreviewDelta,
      updatePropertyAnchor,
      nudgePropertyAnchor,
      resetPropertyAnchor,
      viewState,
      scaleKey,
      selectedLocation,
      setSelectedLocation,
      selectGeoPoint,
      setPointerCoords,
      subscribeTelemetry,
      getTelemetrySnapshot,
      subscribePointer,
      getPointerSnapshot,
      mapStyleMode,
      setMapStyleMode,
      cycleMapStyle,
      appMode,
      setAppMode,
      mobilePanel,
      setMobilePanel,
      cesiumViewStyle,
      setCesiumViewStyle,
      isNearPropertyScale,
      isEngineNearProperty,
      showRoute,
      setShowRoute,
      claimDriver,
      canEmitFrom,
      reportCameraTelemetry,
      syncCameraFromEngine,
      navigateToPreset,
      focusProperty,
      zoomBy,
      resetToWorld,
    }),
    [
      isAdmin,
      propertyAnchor,
      hasLiveAnchorTransform,
      adminMoveMode,
      dragPreviewDelta,
      updatePropertyAnchor,
      nudgePropertyAnchor,
      resetPropertyAnchor,
      viewState,
      scaleKey,
      selectedLocation,
      selectGeoPoint,
      setPointerCoords,
      subscribeTelemetry,
      getTelemetrySnapshot,
      subscribePointer,
      getPointerSnapshot,
      mapStyleMode,
      cycleMapStyle,
      appMode,
      mobilePanel,
      cesiumViewStyle,
      isNearPropertyScale,
      isEngineNearProperty,
      showRoute,
      claimDriver,
      canEmitFrom,
      reportCameraTelemetry,
      syncCameraFromEngine,
      navigateToPreset,
      focusProperty,
      zoomBy,
      resetToWorld,
    ]
  );

  return <SharedMapContext.Provider value={value}>{children}</SharedMapContext.Provider>;
}

export function useSharedMapState() {
  const ctx = useContext(SharedMapContext);
  if (!ctx) throw new Error('useSharedMapState must be used inside SharedMapStateProvider');
  return ctx;
}

export function useHudTelemetry() {
  const { subscribeTelemetry, getTelemetrySnapshot } = useSharedMapState();
  return useSyncExternalStore(subscribeTelemetry, getTelemetrySnapshot, getTelemetrySnapshot);
}

export function usePointerCoords() {
  const { subscribePointer, getPointerSnapshot } = useSharedMapState();
  return useSyncExternalStore(subscribePointer, getPointerSnapshot, getPointerSnapshot);
}
