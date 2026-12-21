import { useEffect, useRef, useState } from 'react';
import {
  Map as MapLibreInstance,
  Marker,
  ScaleControl,
  setWorkerUrl,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Compass, Layers, Loader2, MapPin, AlertTriangle } from 'lucide-react';
import { TILE_PROVIDERS, VIZAG_DEFAULT_ANCHOR } from '../mapConfig';
import { useSharedMapState } from '../context/SharedMapState';
import { GisPlot } from '../types';
import { isCoarseOrMobileViewport } from '../utils/mobilePerf';
import { buildMapLibreSatelliteStyle } from './maplibreSatelliteStyle';
import GeoJSONLayer from './GeoJSONLayer';

setWorkerUrl(maplibreWorkerUrl);

function createPinElement(variant: 'property' | 'selected', labelText: string) {
  const wrap = document.createElement('div');
  wrap.className = 'relative flex items-center justify-center cursor-pointer select-none';

  if (variant === 'property') {
    const safeLabel = labelText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    wrap.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translateY(-6px);">
        <div style="font-family:Inter,Manrope,system-ui,sans-serif;background:#1264A0;color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;border:1.5px solid #20B7D5;box-shadow:0 3px 10px rgba(0,0,0,0.45);white-space:nowrap;margin-bottom:3px;max-width:190px;overflow:hidden;text-overflow:ellipsis;">
          ${safeLabel}
        </div>
        <div style="width:16px;height:16px;border-radius:999px;background:#00C853;border:3px solid #ffffff;box-shadow:0 0 0 3px rgba(0,200,83,0.45),0 4px 10px rgba(0,0,0,0.5);"></div>
      </div>
    `;
  } else {
    wrap.innerHTML = `
      <div style="width:14px;height:14px;border-radius:999px;background:#38bdf8;border:2.5px solid #ffffff;box-shadow:0 0 0 4px rgba(56,189,248,0.4),0 3px 8px rgba(0,0,0,0.45);"></div>
    `;
  }
  return wrap;
}

interface MapLibreMapProps {
  plots: GisPlot[];
  anchoredLayoutGeoJSON: any;
  selectedPlotNumber: string | null;
  hoveredPlotNumber: string | null;
  matchingPlotSet: Set<string> | null;
  isFilterActive: boolean;
  measureMode?: 'distance' | 'area' | null;
  measurePoints?: [number, number][];
  onAddMeasurePoint?: (pt: [number, number]) => void;
  debugOverlay?: boolean;
  statusColors?: Record<string, string> | null;
  calibrationPickActive?: boolean;
  onPickCalibrationPoint?: (pt: { lng: number; lat: number }) => void;
  onSelectPlot?: (plotNumber: string) => void;
  onHoverPlot?: (plotNumber: string | null) => void;
  isVisible?: boolean;
}

export default function MapLibreMap({
  plots,
  anchoredLayoutGeoJSON,
  selectedPlotNumber,
  hoveredPlotNumber,
  matchingPlotSet,
  isFilterActive,
  measureMode = null,
  measurePoints = [],
  onAddMeasurePoint,
  debugOverlay = false,
  statusColors = null,
  calibrationPickActive = false,
  onPickCalibrationPoint,
  onSelectPlot,
  onHoverPlot,
  isVisible = true,
}: MapLibreMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreInstance | null>(null);
  const propertyMarkerRef = useRef<Marker | null>(null);
  const selectedMarkerRef = useRef<Marker | null>(null);
  const isProgrammaticRef = useRef(false);
  const progTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSyncEmitRef = useRef(0);
  const lastUserInputMsRef = useRef(0);
  const lastAppliedSeqRef = useRef(0);
  const appliedStyleModeRef = useRef<string | null>(null);
  const dragSessionRef = useRef<{
    startLng: number;
    startLat: number;
    lastDLng: number;
    lastDLat: number;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const [styleVersion, setStyleVersion] = useState(0);
  const [isLoadingTiles, setIsLoadingTiles] = useState(true);
  const [tileNotice, setTileNotice] = useState<string | null>(null);
  const [isDraggingVenture, setIsDraggingVenture] = useState(false);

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
    showRoute,
    reportCameraTelemetry,
    syncCameraFromEngine,
    claimDriver,
    focusProperty,
    setPointerCoords,
  } = useSharedMapState();

  const activeAnchor = propertyAnchor || VIZAG_DEFAULT_ANCHOR;

  const activeAnchorRef = useRef(activeAnchor);
  activeAnchorRef.current = activeAnchor;
  const adminMoveModeRef = useRef(adminMoveMode);
  adminMoveModeRef.current = adminMoveMode;
  const setDragPreviewDeltaRef = useRef(setDragPreviewDelta);
  setDragPreviewDeltaRef.current = setDragPreviewDelta;
  const updatePropertyAnchorRef = useRef(updatePropertyAnchor);
  updatePropertyAnchorRef.current = updatePropertyAnchor;

  const measureModeRef = useRef(measureMode);
  measureModeRef.current = measureMode;
  const onAddMeasurePointRef = useRef(onAddMeasurePoint);
  onAddMeasurePointRef.current = onAddMeasurePoint;
  const calPickActiveRef = useRef(calibrationPickActive);
  calPickActiveRef.current = calibrationPickActive;
  const onPickCalPtRef = useRef(onPickCalibrationPoint);
  onPickCalPtRef.current = onPickCalibrationPoint;
  const selectGeoPointRef = useRef(selectGeoPoint);
  selectGeoPointRef.current = selectGeoPoint;
  const focusPropertyRef = useRef(focusProperty);
  focusPropertyRef.current = focusProperty;
  const reportTelemetryRef = useRef(reportCameraTelemetry);
  reportTelemetryRef.current = reportCameraTelemetry;
  const syncCameraRef = useRef(syncCameraFromEngine);
  syncCameraRef.current = syncCameraFromEngine;
  const claimDriverRef = useRef(claimDriver);
  claimDriverRef.current = claimDriver;
  const setPointerCoordsRef = useRef(setPointerCoords);
  setPointerCoordsRef.current = setPointerCoords;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const mobilePerf = isCoarseOrMobileViewport();
    appliedStyleModeRef.current = mapStyleMode;
    const mapOptions: any = {
      container: containerRef.current,
      style: buildMapLibreSatelliteStyle(mapStyleMode),
      center: [viewState.lng, viewState.lat],
      zoom: viewState.zoom,
      pitch: 0,
      bearing: 0,
      minZoom: 1,
      maxZoom: 20.5,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: false,
      antialias: true,
      fadeDuration: mobilePerf ? 120 : 250,
      maxTileCacheSize: mobilePerf ? 140 : 250,
    };
    if (typeof window !== 'undefined') {
      mapOptions.pixelRatio = Math.min(window.devicePixelRatio || 1, 2.0);
    }

    const map = new MapLibreInstance(mapOptions);
    map.touchZoomRotate.disableRotation();
    map.addControl(new ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');

    let tileErrorBurst = 0;
    map.on('style.load', () => {
      tileErrorBurst = 0;
      setTileNotice(null);
      setStyleVersion((v) => v + 1);
    });
    map.on('dataloading', () => setIsLoadingTiles(true));
    map.on('idle', () => {
      setIsLoadingTiles(false);
      if (tileErrorBurst > 0) {
        tileErrorBurst = 0;
        setTileNotice(null);
      }
    });

    map.on('sourcedata', (e: any) => {
      if (e?.isSourceLoaded && e?.sourceId === 'basemap-tiles' && tileErrorBurst > 0) {
        tileErrorBurst = 0;
        setTileNotice(null);
      }
    });

    map.on('error', (e: any) => {
      const msg = e?.error?.message || '';
      const status = e?.error?.status;
      // Ignore aborted requests from rapid wheel zooming or isolated high-zoom misses
      if (!msg || /abort/i.test(msg)) return;
      if (status === 404 && map.getZoom() >= 15) return;
      if (/tile|source|http|401|403|404|429|failed to fetch/i.test(msg)) {
        tileErrorBurst += 1;
        if (tileErrorBurst >= 4) {
          setTileNotice(
            'Satellite tile request warning — check connectivity or configure VITE_MAPTILER_API_KEY.'
          );
        }
      }
    });

    const cancelActiveFlightOnly = () => {
      lastUserInputMsRef.current = performance.now();
      claimDriverRef.current?.('maplibre', 450);
      if (isProgrammaticRef.current) {
        map.stop();
        isProgrammaticRef.current = false;
        if (progTimeoutRef.current) {
          clearTimeout(progTimeoutRef.current);
          progTimeoutRef.current = null;
        }
      }
    };
    const domEl = containerRef.current;
    domEl.addEventListener('wheel', cancelActiveFlightOnly, { capture: true, passive: true });
    domEl.addEventListener('pointerdown', cancelActiveFlightOnly, { capture: true, passive: true });
    domEl.addEventListener('touchstart', cancelActiveFlightOnly, { capture: true, passive: true });

    const moveThrottleMs = mobilePerf ? 75 : 45;
    map.on('move', () => {
      if (isProgrammaticRef.current) return;
      const now = performance.now();
      if (now - lastSyncEmitRef.current < moveThrottleMs) return;
      lastSyncEmitRef.current = now;
      const center = map.getCenter();
      if (now - lastUserInputMsRef.current < 2500) {
        syncCameraRef.current?.('maplibre', {
          lng: center.lng,
          lat: center.lat,
          zoom: map.getZoom(),
        });
      }
    });

    map.on('moveend', () => {
      if (isProgrammaticRef.current) {
        isProgrammaticRef.current = false;
        if (progTimeoutRef.current) {
          clearTimeout(progTimeoutRef.current);
          progTimeoutRef.current = null;
        }
        return;
      }
      const center = map.getCenter();
      if (performance.now() - lastUserInputMsRef.current < 2500) {
        syncCameraRef.current?.('maplibre', {
          lng: center.lng,
          lat: center.lat,
          zoom: map.getZoom(),
        });
      }
    });

    map.on('mousedown', (e) => {
      if (adminMoveModeRef.current !== 'venture' || e.originalEvent?.button !== 0) return;

      const candidateLayers = [
        'venture-boundary-fill',
        'venture-plots-fill',
        'venture-roads-fill',
        'venture-park-fill',
      ].filter((id) => Boolean(map.getLayer(id)));

      const hit =
        candidateLayers.length > 0
          ? map.queryRenderedFeatures(e.point, { layers: candidateLayers })
          : [];
      const clickedMarker = Boolean(
        e.originalEvent?.target instanceof Node &&
          propertyMarkerRef.current?.getElement()?.contains(e.originalEvent.target)
      );
      const nearAnchorM =
        Math.hypot(
          (e.lngLat.lng - activeAnchorRef.current.lng) *
            111319.49079 *
            Math.cos((activeAnchorRef.current.lat * Math.PI) / 180),
          (e.lngLat.lat - activeAnchorRef.current.lat) * 110574.2727
        ) < 40;

      if (hit.length > 0 || clickedMarker || nearAnchorM || e.originalEvent?.shiftKey) {
        map.dragPan.disable();
        dragSessionRef.current = {
          startLng: e.lngLat.lng,
          startLat: e.lngLat.lat,
          lastDLng: 0,
          lastDLat: 0,
          moved: false,
        };
        setIsDraggingVenture(true);
      }
    });

    map.on('mousemove', (e) => {
      if (dragSessionRef.current) {
        const dLng = e.lngLat.lng - dragSessionRef.current.startLng;
        const dLat = e.lngLat.lat - dragSessionRef.current.startLat;
        dragSessionRef.current.lastDLng = dLng;
        dragSessionRef.current.lastDLat = dLat;
        if (Math.abs(dLng) > 1e-8 || Math.abs(dLat) > 1e-8) {
          dragSessionRef.current.moved = true;
        }
        setDragPreviewDeltaRef.current?.({ dLng, dLat, targetPlotNumber: null });
        return;
      }
      if (!mobilePerf) {
        setPointerCoordsRef.current?.({ lng: e.lngLat.lng, lat: e.lngLat.lat });
      }
    });

    const finishVentureDrag = () => {
      const sess = dragSessionRef.current;
      if (!sess) return;
      dragSessionRef.current = null;
      setIsDraggingVenture(false);
      map.dragPan.enable();

      if (sess.moved && (Math.abs(sess.lastDLng) > 1e-8 || Math.abs(sess.lastDLat) > 1e-8)) {
        suppressNextClickRef.current = true;
        setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 120);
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

    window.addEventListener('mouseup', finishVentureDrag);
    map.on('mouseup', finishVentureDrag);

    map.on('click', (e) => {
      if (suppressNextClickRef.current || adminMoveModeRef.current === 'venture') return;
      if (calPickActiveRef.current) {
        onPickCalPtRef.current?.({ lng: e.lngLat.lng, lat: e.lngLat.lat });
        return;
      }
      if ((e.originalEvent as any)?.__plotHandled) return;
      if (measureModeRef.current) {
        onAddMeasurePointRef.current?.([e.lngLat.lng, e.lngLat.lat]);
        return;
      }
      selectGeoPointRef.current?.({ lng: e.lngLat.lng, lat: e.lngLat.lat });
    });

    const propEl = createPinElement('property', activeAnchor.label || 'Grace SRK Layout');
    propEl.addEventListener('click', (ev) => {
      if (adminMoveModeRef.current === 'venture') return;
      ev.stopPropagation();
      focusPropertyRef.current?.('oblique');
    });
    const propMarker = new Marker({ element: propEl, anchor: 'bottom', draggable: false })
      .setLngLat([activeAnchor.lng, activeAnchor.lat])
      .addTo(map);
    propertyMarkerRef.current = propMarker;

    const selEl = createPinElement('selected', 'Selected');
    const selMarker = new Marker({ element: selEl, anchor: 'center' })
      .setLngLat([activeAnchor.lng, activeAnchor.lat])
      .addTo(map);
    selectedMarkerRef.current = selMarker;

    mapRef.current = map;

    const ro = new ResizeObserver((entries) => {
      const rect = entries?.[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        map.resize();
      }
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      window.removeEventListener('mouseup', finishVentureDrag);
      domEl.removeEventListener('wheel', cancelActiveFlightOnly, { capture: true });
      domEl.removeEventListener('pointerdown', cancelActiveFlightOnly, { capture: true });
      domEl.removeEventListener('touchstart', cancelActiveFlightOnly, { capture: true });
      if (progTimeoutRef.current) clearTimeout(progTimeoutRef.current);
      propMarker.remove();
      selMarker.remove();
      mapRef.current = null;
      appliedStyleModeRef.current = null;
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          try {
            map.remove();
          } catch {
            // Ignore already removed map instance
          }
        }, 0);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    const raf = requestAnimationFrame(() => mapRef.current?.resize());
    return () => cancelAnimationFrame(raf);
  }, [isVisible]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedStyleModeRef.current === mapStyleMode) return;
    appliedStyleModeRef.current = mapStyleMode;
    setTileNotice(null);
    setIsLoadingTiles(true);
    map.setStyle(buildMapLibreSatelliteStyle(mapStyleMode), { diff: false });
  }, [mapStyleMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || viewState.seq === lastAppliedSeqRef.current) return;
    lastAppliedSeqRef.current = viewState.seq;
    if (viewState.source === 'maplibre') return;
    if (
      !Number.isFinite(viewState.lng) ||
      !Number.isFinite(viewState.lat) ||
      !Number.isFinite(viewState.zoom)
    ) {
      return;
    }

    if (progTimeoutRef.current) clearTimeout(progTimeoutRef.current);
    isProgrammaticRef.current = true;

    if (
      containerRef.current &&
      containerRef.current.clientWidth > 0 &&
      containerRef.current.clientHeight > 0
    ) {
      map.resize();
    }

    const curCenter = map.getCenter();
    const curZoom = map.getZoom();
    const dLng = Math.abs(curCenter.lng - viewState.lng);
    const dLat = Math.abs(curCenter.lat - viewState.lat);
    const dZoom = Math.abs(curZoom - viewState.zoom);

    if (!viewState.instant && dLng < 1e-6 && dLat < 1e-6 && dZoom < 0.01) {
      isProgrammaticRef.current = false;
      return;
    }

    const isInstantJump = viewState.source === 'cesium' || Boolean(viewState.instant);
    if (isInstantJump) {
      map.stop();
      map.jumpTo({ center: [viewState.lng, viewState.lat], zoom: viewState.zoom, pitch: 0, bearing: 0 });
      progTimeoutRef.current = setTimeout(() => {
        isProgrammaticRef.current = false;
      }, 60);
    } else {
      map.flyTo({
        center: [viewState.lng, viewState.lat],
        zoom: viewState.zoom,
        duration: viewState.source === 'toolbar-zoom' ? 280 : 800,
        essential: true,
      });
      progTimeoutRef.current = setTimeout(
        () => {
          isProgrammaticRef.current = false;
        },
        viewState.source === 'toolbar-zoom' ? 350 : 950
      );
    }
  }, [viewState]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.dragPan.enable();
    if (propertyMarkerRef.current) {
      propertyMarkerRef.current.setDraggable(false);
    }
  }, [adminMoveMode]);

  useEffect(() => {
    if (!propertyMarkerRef.current) return;
    const dLng = dragPreviewDelta && !dragPreviewDelta.targetPlotNumber ? dragPreviewDelta.dLng : 0;
    const dLat = dragPreviewDelta && !dragPreviewDelta.targetPlotNumber ? dragPreviewDelta.dLat : 0;
    propertyMarkerRef.current.setLngLat([activeAnchor.lng + dLng, activeAnchor.lat + dLat]);
  }, [activeAnchor.lng, activeAnchor.lat, dragPreviewDelta]);

  useEffect(() => {
    if (!selectedMarkerRef.current) return;
    const isSameAsProperty =
      Math.abs(selectedLocation.lng - activeAnchor.lng) < 0.002 &&
      Math.abs(selectedLocation.lat - activeAnchor.lat) < 0.002;
    const el = selectedMarkerRef.current.getElement();
    el.style.display = isSameAsProperty ? 'none' : 'flex';
    selectedMarkerRef.current.setLngLat([selectedLocation.lng, selectedLocation.lat]);
  }, [selectedLocation, activeAnchor.lng, activeAnchor.lat]);

  const basemapName =
    mapStyleMode === 'streets'
      ? TILE_PROVIDERS.streets.name
      : TILE_PROVIDERS.satellite.name;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#08131d] touch-none overscroll-none">
      <div
        ref={containerRef}
        className={`h-full w-full ${
          isDraggingVenture
            ? 'cursor-grabbing'
            : adminMoveMode === 'venture'
              ? 'cursor-grab'
              : measureMode || calibrationPickActive
                ? 'cursor-crosshair'
                : ''
        }`}
        data-testid="maplibre-2d-panel"
      />

      <GeoJSONLayer
        map={mapRef.current}
        styleVersion={styleVersion}
        plots={plots}
        anchoredLayoutGeoJSON={anchoredLayoutGeoJSON}
        propertyAnchor={activeAnchor}
        dragPreviewDelta={dragPreviewDelta}
        statusColors={statusColors}
        selectedPlotNumber={selectedPlotNumber}
        hoveredPlotNumber={hoveredPlotNumber}
        matchingPlotSet={matchingPlotSet}
        isFilterActive={isFilterActive}
        showRoute={showRoute}
        debugOverlay={debugOverlay}
        measurePoints={measurePoints}
        measureMode={measureMode}
        onSelectPlot={onSelectPlot}
        onHoverPlot={onHoverPlot}
      />

      {isAdmin && (
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5 max-w-[calc(100%-9.5rem)] sm:max-w-none">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#20B7D5]/40 bg-slate-900/90 px-2 sm:px-2.5 py-1 text-[11px] font-semibold text-white shadow">
            <Compass className="h-3.5 w-3.5 text-[#20B7D5] shrink-0" />
            <span className="sm:hidden">2D Map</span>
            <span className="hidden sm:inline">2D Satellite &amp; Plot Layout</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900/88 px-2 py-1 text-[10px] font-medium text-slate-200">
            <Layers className="h-3 w-3 text-sky-400" />
            {basemapName}
          </span>
          {isLoadingTiles && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-slate-900/90 px-2 py-1 text-[10px] text-sky-200">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span className="hidden sm:inline">Loading imagery</span>
            </span>
          )}
        </div>
      )}

      {!isAdmin && isLoadingTiles && (
        <div className="pointer-events-none absolute right-3 top-3 z-10">
          <span className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-slate-900/85 px-2 py-1 text-[10px] text-sky-200">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span className="hidden sm:inline">Loading imagery</span>
          </span>
        </div>
      )}

      {isAdmin && (
        <div
          onWheel={(e) => e.stopPropagation()}
          className="absolute right-3 top-3 z-10 flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => focusProperty('oblique')}
            className="inline-flex items-center gap-1 rounded-lg border border-[#20B7D5]/40 bg-[#1264A0]/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow transition hover:bg-[#164B78] cursor-pointer"
            title="Center map onto this plotted development"
          >
            <MapPin className="h-3.5 w-3.5" />
            Focus Venture
          </button>
        </div>
      )}

      {tileNotice && (
        <div className="absolute bottom-9 left-3 z-10 flex max-w-xs items-start gap-2 rounded-lg border border-amber-400/50 bg-amber-950/92 px-3 py-2 text-[11px] text-amber-100 shadow-lg">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>{tileNotice}</span>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2 right-2 z-10 max-w-[calc(100%-8.5rem)] sm:max-w-none truncate rounded bg-slate-950/85 px-1.5 py-0.5 text-[9px] text-slate-300">
        {mapStyleMode === 'streets'
          ? TILE_PROVIDERS.streets.attribution
          : TILE_PROVIDERS.satellite.attribution}
      </div>
    </div>
  );
}
