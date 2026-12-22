import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Map as MapIcon,
  Globe2,
  Columns2,
  Box,
  Search,
  X,
  Ruler,
  Undo2,
  Trash2,
  Move,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Layers,
  Loader2,
  RotateCw,
  RotateCcw,
} from 'lucide-react';
import { GEO_SCALE_PRESETS, VIZAG_DEFAULT_ANCHOR, resolveStatusColorMap } from '../mapConfig';
import { SharedMapStateProvider, useSharedMapState } from '../context/SharedMapState';
import { useMeasurement } from '../hooks/useMeasurement';
import {
  GeoAnchor,
  GisPlot,
  LocalBounds,
  VentureCalibration,
  VenturePark,
  VentureReferencePoint,
  VentureRoad,
  VentureAmenity,
} from '../types';
import {
  buildAnchoredLayoutGeoJSON,
  buildVentureBoundaryLocalRing,
  computeLocalBounds,
  deriveLayoutObjectPlacements,
  localPolygonsToAnchorGeoJSON,
  reanchorPlotGeometry,
} from '../utils/geojsonNormalizer';
import { validateVentureGeometry } from '../utils/geometryValidator';
import { formatGeoDistance } from '../utils/geoUtils';
import { formatAreaSqYardsFromSqMeters } from '../utils/formatters';
import DualMapLayout from './DualMapLayout';
import { MapToolbar } from './MapToolbar';
import { MapLegend } from './MapLegend';
import { CoordinateBar } from './CoordinateBar';
import { PlotSearch } from './PlotSearch';
import { PlotStatistics, GisPlotStatistics } from './PlotStatistics';
import { PlotFilters } from './PlotFilters';
import { PlotDetailsPanel } from './PlotDetailsPanel';

interface ExplorerShellProps {
  ventureName: string;
  rawPlots: GisPlot[];
  roads: VentureRoad[];
  parks: VenturePark[];
  amenities: VentureAmenity[];
  boundaryPolygon?: number[][][] | null;
  referencePoints?: VentureReferencePoint[];
  calibration?: VentureCalibration | null;
  ventureBounds: LocalBounds | null;
  selectedPlotNumber: string | null;
  statusColors?: Record<string, string> | null;
  deferAnchorSave?: boolean;
  onSelectPlotNumber: (plotNo: string | null) => void;
  isAdmin?: boolean;
  defaultLegendOpen?: boolean;
  debugOverlay?: boolean;
  onToggleDebugOverlay?: () => void;
  calibrationPickLabel?: string | null;
  onPickCalibrationPoint?: (pt: { lng: number; lat: number }) => void;
  onCancelCalibrationPick?: () => void;
  onEnquirePlot?: (plot: GisPlot) => void;
  onScheduleSiteVisit?: (plot: GisPlot) => void;
  onAdminEditPlot?: (plot: GisPlot) => void;
  onAdminDeletePlot?: (plot: GisPlot) => void;
  onClose?: () => void;
  heightClass?: string;
}

function VentureExplorerInner({
  ventureName,
  rawPlots,
  roads: rawRoads,
  parks: rawParks,
  amenities,
  boundaryPolygon = null,
  referencePoints = [],
  calibration = null,
  ventureBounds,
  selectedPlotNumber,
  statusColors = null,
  deferAnchorSave = false,
  onSelectPlotNumber,
  isAdmin = false,
  defaultLegendOpen,
  debugOverlay: debugOverlayProp,
  onToggleDebugOverlay,
  calibrationPickLabel = null,
  onPickCalibrationPoint,
  onCancelCalibrationPick,
  onEnquirePlot,
  onScheduleSiteVisit,
  onAdminEditPlot,
  onAdminDeletePlot,
  onClose,
  heightClass = 'h-[620px]',
}: ExplorerShellProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const {
    propertyAnchor,
    hasLiveAnchorTransform,
    adminMoveMode,
    setAdminMoveMode,
    updatePropertyAnchor,
    nudgePropertyAnchor,
    scaleKey,
    appMode,
    setAppMode,
    mobilePanel,
    setMobilePanel,
    cesiumViewStyle,
    mapStyleMode,
    cycleMapStyle,
    isNearPropertyScale,
    isEngineNearProperty,
    navigateToPreset,
    focusProperty,
    zoomBy,
  } = useSharedMapState();

  const measurement = useMeasurement();
  const [hoveredPlotNumber, setHoveredPlotNumber] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('plotNumber');
  const [queryDrawerOpen, setQueryDrawerOpen] = useState(false);
  const [showLegendPopover, setShowLegendPopover] = useState(
    () => (defaultLegendOpen !== undefined ? defaultLegendOpen : false)
  );
  const [internalDebug, setInternalDebug] = useState(false);
  const resolvedColors = useMemo(() => resolveStatusColorMap(statusColors), [statusColors]);
  const debugOverlay = debugOverlayProp !== undefined ? debugOverlayProp : internalDebug;
  const toggleDebug = () => {
    if (onToggleDebugOverlay) onToggleDebugOverlay();
    else setInternalDebug((v) => !v);
  };
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const [savingRotation, setSavingRotation] = useState(false);
  const [rotateError, setRotateError] = useState<string | null>(null);
  const rotateStartBearingRef = useRef<number>(0);
  const latestAnchorRef = useRef(propertyAnchor);
  latestAnchorRef.current = propertyAnchor;
  const latestBearingRef = useRef<number>(Number(propertyAnchor.bearingDeg || 0));
  latestBearingRef.current = Number(propertyAnchor.bearingDeg || 0);
  const [bearingInput, setBearingInput] = useState<string>(() =>
    String(Number(Number(propertyAnchor.bearingDeg || 0).toFixed(1)))
  );

  useEffect(() => {
    const val = Number(Number(propertyAnchor.bearingDeg || 0).toFixed(1));
    setBearingInput(String(val === 0 ? 0 : val));
  }, [propertyAnchor.bearingDeg]);

  const normalizeBearing = (deg: number) => {
    if (!Number.isFinite(deg)) return 0;
    let wrapped = ((deg + 180) % 360 + 360) % 360 - 180;
    if (wrapped === -180 && deg > 0) wrapped = 180;
    const rounded = Number(wrapped.toFixed(1));
    return rounded === 0 ? 0 : rounded;
  };

  const applyBearing = async (nextBearing: number, commit: boolean): Promise<boolean> => {
    const clean = normalizeBearing(nextBearing);
    latestBearingRef.current = clean;
    setBearingInput(String(clean));
    const anchorNow = latestAnchorRef.current;
    latestAnchorRef.current = {
      ...anchorNow,
      bearingDeg: clean,
    };
    return updatePropertyAnchor({
      lng: anchorNow.lng,
      lat: anchorNow.lat,
      bearingDeg: clean,
      scaleFactor: anchorNow.scaleFactor,
      keepMoveMode: true,
      commit,
    });
  };

  const stepBearingBy = (delta: number, commit = false) => {
    void applyBearing(latestBearingRef.current + delta, commit);
  };

  const handleSaveRotation = async (closeAfter = true): Promise<boolean> => {
    if (savingRotation) return false;
    setSavingRotation(true);
    setRotateError(null);
    const trimmedInput = bearingInput.trim();
    const parsedTyped =
      trimmedInput !== '' && trimmedInput !== '-' ? Number(trimmedInput) : NaN;
    const targetBearing = Number.isFinite(parsedTyped)
      ? normalizeBearing(parsedTyped)
      : latestBearingRef.current;
    try {
      const ok = await applyBearing(targetBearing, true);
      if (!ok) {
        setRotateError('Unable to save rotation. Please verify coordinates and try again.');
        return false;
      }
      rotateStartBearingRef.current = latestBearingRef.current;
      if (closeAfter) setRotateOpen(false);
      return true;
    } catch {
      setRotateError('Unable to save rotation. Please verify coordinates and try again.');
      return false;
    } finally {
      setSavingRotation(false);
    }
  };

  const forceLocalReanchor = hasLiveAnchorTransform || rotateOpen || adminMoveMode === 'venture';

  const roads = useMemo(
    () =>
      (rawRoads || []).map((r) => ({
        ...r,
        ...(forceLocalReanchor && r.isRealGeoCRS ? { isRealGeoCRS: false } : {}),
        bounds:
          r.bounds ||
          computeLocalBounds((r.polygons || []).map((poly: any) => poly?.[0]).filter(Boolean)),
      })),
    [rawRoads, forceLocalReanchor]
  );

  const parks = useMemo(
    () =>
      (rawParks || []).map((p) => ({
        ...p,
        ...(forceLocalReanchor && p.isRealGeoCRS ? { isRealGeoCRS: false } : {}),
        bounds:
          p.bounds ||
          computeLocalBounds((p.polygons || []).map((poly: any) => poly?.[0]).filter(Boolean)),
      })),
    [rawParks, forceLocalReanchor]
  );

  const effectiveAmenities = useMemo(
    () =>
      forceLocalReanchor
        ? (amenities || []).map((a) => (a.isRealGeoCRS ? { ...a, isRealGeoCRS: false } : a))
        : amenities,
    [amenities, forceLocalReanchor]
  );

  const plots = useMemo(() => {
    return rawPlots.map((p) =>
      reanchorPlotGeometry(
        forceLocalReanchor && p.isRealGeoCRS ? { ...p, isRealGeoCRS: false } : p,
        propertyAnchor
      )
    );
  }, [rawPlots, propertyAnchor, forceLocalReanchor]);

  const anchoredLayoutGeoJSON = useMemo(
    () =>
      buildAnchoredLayoutGeoJSON(
        {
          plots,
          roads,
          parks,
          amenities: effectiveAmenities,
          boundaryPolygon,
          referencePoints,
          calibration,
          ventureBounds,
          ventureName,
        },
        propertyAnchor
      ),
    [plots, roads, parks, effectiveAmenities, boundaryPolygon, referencePoints, calibration, ventureBounds, ventureName, propertyAnchor]
  );

  const layoutObjects = useMemo(
    () => deriveLayoutObjectPlacements({ plots, roads, parks, amenities, ventureBounds }),
    [plots, roads, parks, amenities, ventureBounds]
  );

  const validation = useMemo(() => {
    const boundaryLocal =
      Array.isArray(boundaryPolygon) && boundaryPolygon[0]?.length >= 4
        ? boundaryPolygon[0]
        : ventureBounds
          ? buildVentureBoundaryLocalRing(ventureBounds, 9, 8)
          : [];
    const ventureBoundaryRing =
      boundaryLocal.length >= 4
        ? localPolygonsToAnchorGeoJSON([[boundaryLocal]], 'Polygon', propertyAnchor)[0]
        : undefined;
    const anchoredRoads = roads.map((r) => ({
      ...r,
      anchorCoordinates: localPolygonsToAnchorGeoJSON(r.polygons, 'Polygon', propertyAnchor),
    }));
    return validateVentureGeometry({
      plots,
      roads: anchoredRoads,
      ventureBoundaryRing,
    });
  }, [plots, roads, boundaryPolygon, ventureBounds, propertyAnchor]);

  const statistics: GisPlotStatistics = useMemo(
    () =>
      plots.reduce(
        (acc, p) => {
          acc.total += 1;
          const st = String(p.status || 'available').toLowerCase();
          if (st === 'available') acc.available += 1;
          else if (st === 'booked') acc.booked += 1;
          else if (st === 'sold') acc.sold += 1;
          else if (st === 'registered') acc.registered += 1;
          else if (st === 'reserved') acc.reserved += 1;
          else if (st === 'blocked') acc.blocked += 1;
          return acc;
        },
        { total: 0, available: 0, booked: 0, sold: 0, reserved: 0, registered: 0, blocked: 0 }
      ),
    [plots]
  );

  const offerCount = useMemo(
    () =>
      plots.filter((p) =>
        Boolean((p.offerTag && p.offerTag.trim()) || (p.offerDetails && p.offerDetails.trim()))
      ).length,
    [plots]
  );

  const filteredPlots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = plots.filter((plot) => {
      const st = String(plot.status || 'available').toLowerCase();
      const hasOffer = Boolean(
        (plot.offerTag && plot.offerTag.trim()) || (plot.offerDetails && plot.offerDetails.trim())
      );
      if (statusFilter === 'offer' && !hasOffer) return false;
      if (statusFilter !== 'all' && statusFilter !== 'offer' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        plot.plotNumber.toLowerCase().includes(q) ||
        String(plot.facing || '').toLowerCase().includes(q) ||
        String(plot.offerTag || '').toLowerCase().includes(q) ||
        st.includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'priceAsc') return (Number(a.priceINR) || 0) - (Number(b.priceINR) || 0);
      if (sortBy === 'priceDesc') return (Number(b.priceINR) || 0) - (Number(a.priceINR) || 0);
      if (sortBy === 'areaAsc') return (Number(a.areaSqYards) || 0) - (Number(b.areaSqYards) || 0);
      if (sortBy === 'areaDesc') return (Number(b.areaSqYards) || 0) - (Number(a.areaSqYards) || 0);
      return a.plotNumber.localeCompare(b.plotNumber, undefined, {
        numeric: true,
        sensitivity: 'base',
      });
    });
  }, [plots, searchQuery, statusFilter, sortBy]);

  const isFilterActive = Boolean(searchQuery.trim() || statusFilter !== 'all');
  const matchingPlotSet = useMemo(
    () => (isFilterActive ? new Set(filteredPlots.map((p) => p.plotNumber)) : null),
    [filteredPlots, isFilterActive]
  );

  const selectedPlot = useMemo(
    () => (selectedPlotNumber ? plots.find((p) => p.plotNumber === selectedPlotNumber) || null : null),
    [plots, selectedPlotNumber]
  );

  const handleFocusPlot = (plot: GisPlot) => {
    onSelectPlotNumber(plot.plotNumber);
    focusProperty('oblique', plot);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setQueryDrawerOpen(false);
    }
  };

  const handleSelectPlotFromMap = (plotNumber: string) => {
    onSelectPlotNumber(plotNumber);
  };

  const handleGlobeNavigate = () => {
    const order = ['world', 'continent', 'country', 'regional', 'property'];
    const curIdx = order.indexOf(scaleKey === 'plot' ? 'property' : scaleKey);
    const nextKey = order[(curIdx + 1) % order.length];
    navigateToPreset(nextKey);
  };

  const handleResetView = () => {
    onSelectPlotNumber(null);
    if (measurement.isMeasuring) {
      measurement.stopMeasuring();
    }
    setStatusFilter('all');
    setSearchQuery('');
    focusProperty('oblique', null, null, { instant: true });
  };

  const handleToggleFullscreen = async () => {
    if (!rootRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await rootRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen API refusal
    }
  };

  const handleToggleMoveVenture = async () => {
    if (rotateOpen) {
      if (Math.abs(latestBearingRef.current - rotateStartBearingRef.current) > 0.01) {
        const ok = await handleSaveRotation(true);
        if (!ok) return;
      } else {
        setRotateOpen(false);
      }
    }
    setAdminMoveMode((prev) => (prev === 'venture' ? null : 'venture'));
    if (!isNearPropertyScale) {
      focusProperty('oblique', null, null, { instant: true });
    }
  };

  const handleToggleRotateVenture = async () => {
    setAdminMoveMode(null);
    if (rotateOpen) {
      if (Math.abs(latestBearingRef.current - rotateStartBearingRef.current) > 0.01) {
        await handleSaveRotation(true);
      } else {
        setRotateError(null);
        setRotateOpen(false);
      }
      return;
    }
    rotateStartBearingRef.current = normalizeBearing(Number(propertyAnchor.bearingDeg || 0));
    setRotateError(null);
    setRotateOpen(true);
    if (!isNearPropertyScale) {
      focusProperty('oblique', null, null, { instant: true });
    }
  };

  return (
    <div
      ref={rootRef}
      className={`relative w-full flex flex-col overflow-hidden bg-slate-950 select-none ${
        isAdmin ? 'border border-[#E2E8EF]' : 'border-0'
      } ${isFullscreen ? 'h-screen' : heightClass}`}
    >
      {/* Top Venture GIS Header */}
      <header className="relative z-30 bg-gradient-to-r from-[#164B78] via-[#1264A0] to-[#1264A0] text-white border-b border-[#20B7D5]/30 px-3 sm:px-5 py-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="leading-tight min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="font-heading text-sm sm:text-base font-bold tracking-tight text-white truncate">
                {ventureName}
              </h3>
              {isAdmin && (
                <span className="hidden 2xl:inline-block shrink-0 px-1.5 py-0.5 rounded bg-slate-950/50 border border-[#20B7D5]/35 text-[9px] font-bold uppercase tracking-wider text-sky-200">
                  2D / 3D GIS Explorer
                </span>
              )}
            </div>
            {isAdmin && (
              <p className="admin-num hidden 2xl:block text-[10px] text-sky-100/80 whitespace-nowrap">
                Anchor: {propertyAnchor.lat.toFixed(6)}°N, {propertyAnchor.lng.toFixed(6)}°E
              </p>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-0.5 bg-slate-950/40 border border-white/15 rounded-xl px-1.5 py-1 text-[10.5px] shrink-0">
            <HeaderStatChip
              label="Total"
              count={statistics.total}
              dot="#f8fafc"
              onClick={() => {
                setStatusFilter('all');
                setQueryDrawerOpen(true);
              }}
            />
            <HeaderStatChip
              label="Avail"
              count={statistics.available}
              dot={resolvedColors.available}
              onClick={() => {
                setStatusFilter('available');
                setQueryDrawerOpen(true);
              }}
            />
            <HeaderStatChip
              label="Booked"
              count={statistics.booked}
              dot={resolvedColors.booked}
              onClick={() => {
                setStatusFilter('booked');
                setQueryDrawerOpen(true);
              }}
            />
            <HeaderStatChip
              label="Res."
              count={statistics.reserved}
              dot={resolvedColors.reserved}
              onClick={() => {
                setStatusFilter('reserved');
                setQueryDrawerOpen(true);
              }}
            />
            <HeaderStatChip
              label="Sold"
              count={statistics.sold}
              dot={resolvedColors.sold}
              onClick={() => {
                setStatusFilter('sold');
                setQueryDrawerOpen(true);
              }}
            />
            <HeaderStatChip
              label="Reg."
              count={statistics.registered}
              dot={resolvedColors.registered}
              onClick={() => {
                setStatusFilter('registered');
                setQueryDrawerOpen(true);
              }}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Compact inline 2D / Split / 3D switcher in public view (removes second header bar) */}
            {!isAdmin && (
              <div className="flex items-center gap-0.5 bg-slate-950/40 border border-white/15 rounded-xl p-0.5">
                <div className="hidden md:flex items-center gap-0.5">
                  <ModePillButton
                    active={appMode === '2d'}
                    icon={MapIcon}
                    label="2D"
                    onClick={() => {
                      setAppMode('2d');
                      if (!isEngineNearProperty('2d')) focusProperty('oblique', null, null, { instant: true });
                    }}
                  />
                  <ModePillButton
                    active={appMode === 'split'}
                    icon={Columns2}
                    label="Split"
                    onClick={() => {
                      setAppMode('split');
                      if (!isEngineNearProperty('split')) focusProperty('oblique', null, null, { instant: true });
                    }}
                  />
                  <ModePillButton
                    active={appMode === '3d'}
                    icon={Globe2}
                    label="3D"
                    onClick={() => {
                      setAppMode('3d');
                      if (!isEngineNearProperty('3d')) focusProperty('oblique', null, null, { instant: true });
                    }}
                  />
                </div>
                <div className="flex md:hidden items-center gap-0.5">
                  <ModePillButton
                    active={appMode === '2d' || (appMode === 'split' && mobilePanel === '2d')}
                    icon={MapIcon}
                    label="2D"
                    onClick={() => {
                      setMobilePanel('2d');
                      setAppMode('2d');
                      if (!isEngineNearProperty('2d')) focusProperty('oblique', null, null, { instant: true });
                    }}
                  />
                  <ModePillButton
                    active={appMode === '3d' || (appMode === 'split' && mobilePanel === '3d')}
                    icon={Box}
                    label="3D"
                    onClick={() => {
                      setMobilePanel('3d');
                      setAppMode('3d');
                      if (!isEngineNearProperty('3d')) focusProperty('oblique', null, null, { instant: true });
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setQueryDrawerOpen((v) => !v)}
              aria-label={`Filter plots (${plots.length})`}
              className={`inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                queryDrawerOpen
                  ? 'bg-white text-[#1264A0] border-white shadow'
                  : 'bg-slate-950/35 hover:bg-slate-950/55 text-white border-white/20'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span className="sm:hidden">{plots.length}</span>
              <span className="hidden sm:inline">{isAdmin ? `Query (${plots.length})` : `Plots (${plots.length})`}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={handleToggleMoveVenture}
                title="Drag the entire venture layout (boundary, plots & roads together) to a new location"
                className={`inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  adminMoveMode === 'venture'
                    ? 'bg-[#A6CA45] text-slate-950 border-lime-200 shadow'
                    : 'bg-slate-950/60 hover:bg-slate-950 text-sky-200 border-white/20'
                }`}
              >
                <Move className="w-3.5 h-3.5" />
                <span>{adminMoveMode === 'venture' ? 'Moving Whole Venture' : 'Move Whole Venture'}</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                data-testid="toggle-rotate-venture-btn"
                onClick={handleToggleRotateVenture}
                title="Rotate the entire plot layout (plots, roads & boundary together) in 2D and 3D"
                className={`inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  rotateOpen
                    ? 'bg-[#38BDF8] text-slate-950 border-sky-200 shadow'
                    : 'bg-slate-950/60 hover:bg-slate-950 text-sky-200 border-white/20'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>
                  {rotateOpen || Math.abs(Number(propertyAnchor.bearingDeg || 0)) >= 0.05
                    ? `Rotate (${Number(propertyAnchor.bearingDeg || 0).toFixed(1)}°)`
                    : 'Rotate Map'}
                </span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={toggleDebug}
                data-testid="toggle-gis-debug-btn"
                title="Inspect plot IDs, block IDs, roads, irregular boundary & reference points"
                className={`inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  debugOverlay
                    ? 'bg-amber-400 text-slate-950 border-amber-200 shadow'
                    : 'bg-slate-950/60 hover:bg-slate-950 text-amber-200 border-white/20'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{debugOverlay ? 'Inspector On' : 'Plot Inspector'}</span>
              </button>
            )}

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close 2D & 3D Plot Explorer"
                title="Close Plot Explorer"
                data-testid="close-mobile-explorer-modal"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Admin-only Secondary Switcher & Geographic Scale Presets */}
      {isAdmin && (
        <div className="relative z-20 shrink-0 bg-slate-900 border-b border-[#20B7D5]/20 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-slate-800/90 border border-white/10 rounded-xl p-0.5">
            <div className="hidden md:flex items-center gap-0.5">
              <ModePillButton
                active={appMode === '2d'}
                icon={MapIcon}
                label="2D Map"
                onClick={() => {
                  setAppMode('2d');
                  if (!isEngineNearProperty('2d')) focusProperty('oblique', null, null, { instant: true });
                }}
              />
              <ModePillButton
                active={appMode === 'split'}
                icon={Columns2}
                label="Split View"
                onClick={() => {
                  setAppMode('split');
                  if (!isEngineNearProperty('split')) focusProperty('oblique', null, null, { instant: true });
                }}
              />
              <ModePillButton
                active={appMode === '3d'}
                icon={Globe2}
                label="3D Globe"
                onClick={() => {
                  setAppMode('3d');
                  if (!isEngineNearProperty('3d')) focusProperty('oblique', null, null, { instant: true });
                }}
              />
            </div>

            <div className="flex md:hidden items-center gap-0.5">
              <ModePillButton
                active={appMode === '2d' || (appMode === 'split' && mobilePanel === '2d')}
                icon={MapIcon}
                label="2D Map"
                onClick={() => {
                  setMobilePanel('2d');
                  setAppMode('2d');
                  if (!isEngineNearProperty('2d')) focusProperty('oblique', null, null, { instant: true });
                }}
              />
              <ModePillButton
                active={appMode === '3d' || (appMode === 'split' && mobilePanel === '3d')}
                icon={Box}
                label="3D View"
                onClick={() => {
                  setMobilePanel('3d');
                  setAppMode('3d');
                  if (!isEngineNearProperty('3d')) focusProperty('oblique', null, null, { instant: true });
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            {GEO_SCALE_PRESETS.map((preset) => {
              const active =
                scaleKey === preset.key || (preset.key === 'property' && scaleKey === 'plot');
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => navigateToPreset(preset.key)}
                  title={preset.description}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#1264A0] text-white shadow-sm'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            {selectedPlot && (
              <button
                type="button"
                onClick={() => handleFocusPlot(selectedPlot)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  scaleKey === 'plot'
                    ? 'bg-[#20B7D5] text-slate-950'
                    : 'bg-slate-800/80 text-sky-300 hover:bg-slate-700'
                }`}
              >
                Plot {selectedPlot.plotNumber}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Interactive Dual-Map Viewport */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <DualMapLayout
          plots={plots}
          roads={roads}
          parks={parks}
          boundaryPolygon={boundaryPolygon}
          statusColors={statusColors}
          ventureBounds={ventureBounds}
          layoutObjects={layoutObjects}
          anchoredLayoutGeoJSON={anchoredLayoutGeoJSON}
          selectedPlotNumber={selectedPlotNumber}
          hoveredPlotNumber={hoveredPlotNumber}
          matchingPlotSet={matchingPlotSet}
          isFilterActive={isFilterActive}
          measureMode={measurement.isMeasuring ? 'distance' : null}
          measurePointsGeo={measurement.geoPoints}
          onAddMeasureGeoPoint={measurement.addGeoPoint}
          debugOverlay={debugOverlay}
          calibrationPickActive={Boolean(calibrationPickLabel)}
          onPickCalibrationPoint={onPickCalibrationPoint}
          onSelectPlot={handleSelectPlotFromMap}
          onHoverPlot={setHoveredPlotNumber}
        />

        {/* Calibration Control-Point Picker Banner */}
        {isAdmin && calibrationPickLabel && (
          <div
            data-testid="calibration-pick-banner"
            className="absolute top-3 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-xl bg-amber-950/95 text-amber-50 border border-amber-400/70 rounded-xl px-3.5 py-2 shadow-2xl flex items-center justify-between gap-2 text-xs"
          >
            <span>
              <strong>Calibration Pick:</strong> Click the matching satellite location on the 2D map for{' '}
              <strong className="text-amber-300">{calibrationPickLabel}</strong>
            </span>
            {onCancelCalibrationPick && (
              <button
                type="button"
                onClick={onCancelCalibrationPick}
                className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer shrink-0"
              >
                Cancel
              </button>
            )}
          </div>
        )}

        {/* Toolbar & Collapsible Query Drawer */}
        <div
          className={`absolute bottom-3 left-2.5 sm:left-3 z-20 flex items-start gap-2 pointer-events-none ${
            isAdmin ? 'top-12' : 'top-3'
          }`}
        >
          <MapToolbar
            isAdmin={isAdmin}
            appMode={appMode}
            isNearPropertyScale={isNearPropertyScale}
            cesiumViewStyle={cesiumViewStyle}
            onToggleCameraStyle={() =>
              focusProperty(cesiumViewStyle === 'topdown' ? 'oblique' : 'topdown')
            }
            onToggleSplitView={() => setAppMode(appMode === 'split' ? '2d' : 'split')}
            mapStyleMode={mapStyleMode}
            onCycleMapStyle={cycleMapStyle}
            isMeasuring={measurement.isMeasuring}
            onToggleMeasure={measurement.toggleMeasuring}
            onPrint={() => window.print()}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onZoomIn={() => zoomBy(1.1)}
            onZoomOut={() => zoomBy(-1.1)}
            onResetView={handleResetView}
            onGlobeNavigate={handleGlobeNavigate}
          />

          {queryDrawerOpen && (
            <aside
              aria-label="Plot Query and Filters"
              onWheel={(e) => e.stopPropagation()}
              className="w-[270px] sm:w-[305px] max-h-full flex flex-col bg-white/98 border border-[#E2E8EF] rounded-2xl shadow-2xl overflow-hidden pointer-events-auto"
            >
              <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between bg-[#F7F9FB] shrink-0">
                <div>
                  <h4 className="font-heading text-sm font-bold text-slate-900">
                    Plot Query &amp; Stats
                  </h4>
                  <p className="text-[10px] text-slate-500">Click any status or plot to inspect</p>
                </div>
                <button
                  type="button"
                  onClick={() => setQueryDrawerOpen(false)}
                  aria-label="Close query drawer"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-3">
                <PlotSearch
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  filteredPlots={filteredPlots}
                  onSelectAndFocusPlot={handleFocusPlot}
                />
                <PlotStatistics
                  statistics={statistics}
                  activeFilter={statusFilter}
                  onSelectFilter={setStatusFilter}
                />
                <div className="border-t border-slate-100 pt-2.5">
                  <PlotFilters
                    statusFilter={statusFilter}
                    onStatusChange={setStatusFilter}
                    sortBy={sortBy}
                    onSortChange={setSortBy}
                    filteredPlots={filteredPlots}
                    selectedPlotNumber={selectedPlotNumber}
                    onSelectAndFocusPlot={handleFocusPlot}
                    statistics={statistics}
                    offerCount={offerCount}
                  />
                </div>
              </div>
            </aside>
          )}
        </div>

        {/* Right Floating Selected Plot Inspector */}
        <div className="lg:absolute lg:top-13 lg:bottom-10 lg:right-3 z-20 flex flex-col justify-start pointer-events-none">
          <PlotDetailsPanel
            key={selectedPlot?.plotNumber || 'none'}
            plot={selectedPlot}
            ventureName={ventureName}
            onClose={() => onSelectPlotNumber(null)}
            onOpenEnquiry={onEnquirePlot}
            onScheduleSiteVisit={onScheduleSiteVisit}
            onFocusPlot={handleFocusPlot}
            isAdmin={isAdmin}
            onAdminEditPlot={onAdminEditPlot}
            onAdminDeletePlot={onAdminDeletePlot}
            hideMobile={queryDrawerOpen}
          />
        </div>

        {/* Rotate Whole Plot Map HUD (Admin Only — Live 2D & 3D Sync) */}
        {isAdmin && rotateOpen && (
          <div
            data-testid="admin-rotate-venture-hud"
            onWheel={(e) => e.stopPropagation()}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-3xl bg-slate-950/95 text-white border border-[#38BDF8]/70 rounded-xl px-3.5 py-2.5 shadow-2xl space-y-2 text-xs pointer-events-auto"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-[#38BDF8] font-bold">
                <RotateCw className="w-4 h-4 shrink-0" />
                <span>Rotate Plot Map</span>
                <label className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded bg-slate-800 border border-white/15 font-mono text-[11px] text-amber-200">
                  <input
                    type="number"
                    data-testid="rotate-bearing-input"
                    aria-label="Rotation angle in degrees"
                    min={-180}
                    max={180}
                    step={0.5}
                    value={bearingInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setBearingInput(raw);
                      const num = Number(raw);
                      if (raw.trim() !== '' && raw !== '-' && Number.isFinite(num)) {
                        void applyBearing(num, false);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveRotation(true);
                      }
                    }}
                    className="w-16 bg-transparent text-amber-200 font-mono text-[11px] text-right focus:outline-none"
                  />
                  <span>°</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {[-45, -15, -5, -1, 1, 5, 15, 45, 180].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    data-testid={`rotate-step-${delta}`}
                    onClick={() => stepBearingBy(delta, false)}
                    className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/15 text-[10.5px] font-mono font-semibold text-slate-100 cursor-pointer"
                  >
                    {delta > 0 ? `+${delta}°` : `${delta}°`}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void applyBearing(0, false)}
                  title="Reset rotation to 0°"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/15 text-[10.5px] font-semibold text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>0°</span>
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[10px] font-mono text-slate-400">-180°</span>
              <input
                type="range"
                data-testid="hud-rotate-slider"
                min={-180}
                max={180}
                step={0.5}
                value={Number(propertyAnchor.bearingDeg || 0)}
                onChange={(e) => void applyBearing(Number(e.target.value), false)}
                className="flex-1 min-w-[140px] accent-[#38BDF8] cursor-pointer"
              />
              <span className="text-[10px] font-mono text-slate-400">+180°</span>
              <button
                type="button"
                data-testid="hud-rotate-cancel-btn"
                disabled={savingRotation}
                onClick={() => {
                  setRotateError(null);
                  void applyBearing(rotateStartBearingRef.current, false);
                  setRotateOpen(false);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-white/15 text-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="hud-rotate-save-btn"
                disabled={savingRotation}
                onClick={() => void handleSaveRotation(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1264A0] hover:bg-[#1677C8] disabled:opacity-60 text-white text-[11px] font-bold cursor-pointer"
              >
                {savingRotation && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>
                  {savingRotation
                    ? 'Applying...'
                    : deferAnchorSave
                    ? 'Apply Preview'
                    : 'Save Rotation'}
                </span>
              </button>
            </div>
            {rotateError && (
              <div role="alert" className="text-[11px] text-rose-300 font-medium">
                {rotateError}
              </div>
            )}
          </div>
        )}

        {/* Whole-Venture Relocation HUD (Admin Only) */}
        {isAdmin && adminMoveMode === 'venture' && (
          <div
            data-testid="admin-direct-move-hud"
            onWheel={(e) => e.stopPropagation()}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-2xl bg-slate-950/95 text-white border border-[#20B7D5]/60 rounded-xl px-3.5 py-2 shadow-2xl flex flex-wrap items-center justify-between gap-2 text-xs pointer-events-auto"
          >
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-[#A6CA45] font-bold">
                <Move className="w-4 h-4 shrink-0" />
                <span>Move Whole Venture:</span>
              </div>
              <span className="text-[11px] text-slate-200">
                Drag inside the venture boundary to move all plots together · Drag outside to pan map
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-900 border border-white/15 px-1.5 py-0.5">
                <span className="text-[10px] text-slate-400 px-1">5m:</span>
                <button
                  type="button"
                  title="Move Whole Venture 5m West"
                  onClick={() => nudgePropertyAnchor(-5, 0)}
                  className="p-1 rounded hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Move Whole Venture 5m North"
                  onClick={() => nudgePropertyAnchor(0, 5)}
                  className="p-1 rounded hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Move Whole Venture 5m South"
                  onClick={() => nudgePropertyAnchor(0, -5)}
                  className="p-1 rounded hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Move Whole Venture 5m East"
                  onClick={() => nudgePropertyAnchor(5, 0)}
                  className="p-1 rounded hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setAdminMoveMode(null)}
                className="px-2.5 py-1 rounded-lg bg-[#1264A0] hover:bg-[#164B78] text-white text-[11px] font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* Geodesic Measurement HUD */}
        {measurement.isMeasuring && (
          <div
            onWheel={(e) => e.stopPropagation()}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-1.5rem)] max-w-md bg-white/98 border border-[#1264A0]/30 rounded-xl shadow-xl px-4 py-3 pointer-events-auto"
          >
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2 text-[#1264A0] font-semibold text-xs uppercase tracking-wide">
                <Ruler className="w-4 h-4" />
                <span>2D Geodesic Measurement</span>
              </div>
              <button
                type="button"
                onClick={measurement.stopMeasuring}
                className="p-1 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
                aria-label="Close measurement"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <div className="bg-[#F7F9FB] border border-[#E2E8EF] rounded-lg px-3 py-1.5">
                <div className="text-[10px] font-semibold uppercase text-slate-500">Distance</div>
                <div className="admin-num text-xs font-bold text-slate-900 mt-0.5">
                  {formatGeoDistance(measurement.geoDistanceMeters)}
                </div>
              </div>
              <div className="bg-[#F7F9FB] border border-[#E2E8EF] rounded-lg px-3 py-1.5">
                <div className="text-[10px] font-semibold uppercase text-slate-500">Area</div>
                <div className="admin-num text-xs font-bold text-slate-900 mt-0.5">
                  {measurement.geoPoints.length >= 3
                    ? formatAreaSqYardsFromSqMeters(measurement.geoAreaSqMeters)
                    : 'Click 3+ pts'}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>{measurement.geoPoints.length} pts placed on 2D map</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={measurement.undoPoint}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={measurement.clearPoints}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Map Style Button on Bottom-Right when Legend is clean on Left (Public Mobile/Desktop) */}
        {!isAdmin && !selectedPlot && (
          <button
            type="button"
            onClick={cycleMapStyle}
            title={`Map Style: ${mapStyleMode} (Switch Satellite / Streets)`}
            aria-label="Switch Map Style"
            className="hidden sm:inline-flex absolute bottom-3 right-3 z-20 items-center gap-1.5 rounded-lg border border-white/20 bg-slate-900/90 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-lg backdrop-blur-sm transition hover:bg-slate-800 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 text-[#20B7D5]" />
            <span>{mapStyleMode === 'streets' ? 'Streets' : 'Satellite'}</span>
          </button>
        )}

        {showLegendPopover && !queryDrawerOpen && (
          <div className={`absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-20 ${selectedPlot ? 'hidden lg:block' : ''}`}>
            <MapLegend validation={validation} showValidation={isAdmin} statusColors={statusColors} />
          </div>
        )}
      </div>

      <CoordinateBar onToggleLegend={() => setShowLegendPopover((v) => !v)} />
    </div>
  );
}

export interface VenturePlotExplorerProps extends ExplorerShellProps {
  initialAnchor?: GeoAnchor;
  anchorFocusSeq?: number;
  onAnchorCommit?: (anchor: GeoAnchor) => Promise<boolean | void> | boolean | void;
  defaultMode?: '2d' | 'split' | '3d';
}

export function VenturePlotExplorer({
  initialAnchor = VIZAG_DEFAULT_ANCHOR,
  anchorFocusSeq = 0,
  onAnchorCommit,
  defaultMode,
  isAdmin = false,
  ...rest
}: VenturePlotExplorerProps) {
  return (
    <SharedMapStateProvider
      initialAnchor={initialAnchor}
      ventureBounds={rest.ventureBounds}
      anchorFocusSeq={anchorFocusSeq}
      onAnchorCommit={onAnchorCommit}
      defaultMode={defaultMode}
      isAdmin={isAdmin}
    >
      <VentureExplorerInner isAdmin={isAdmin} {...rest} />
    </SharedMapStateProvider>
  );
}

function HeaderStatChip({
  label,
  count,
  dot,
  onClick,
}: {
  label: string;
  count: number;
  dot: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="admin-num inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg hover:bg-white/10 transition cursor-pointer whitespace-nowrap"
    >
      <span
        className="w-2.5 h-2.5 rounded-[3px] border border-slate-900/40 shrink-0"
        style={{ backgroundColor: dot }}
      />
      <span className="text-sky-100/90">{label}:</span>
      <strong className="text-white">{count}</strong>
    </button>
  );
}

function ModePillButton({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
        active ? 'bg-[#1264A0] text-white shadow-sm' : 'text-slate-300 hover:bg-slate-700 hover:text-white'
      }`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </button>
  );
}
