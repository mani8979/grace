import React, { useMemo, useRef, useState } from 'react';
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
} from 'lucide-react';
import { GEO_SCALE_PRESETS, VIZAG_DEFAULT_ANCHOR } from '../mapConfig';
import { SharedMapStateProvider, useSharedMapState } from '../context/SharedMapState';
import { useMeasurement } from '../hooks/useMeasurement';
import {
  GeoAnchor,
  GisPlot,
  LocalBounds,
  VenturePark,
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
  ventureBounds: LocalBounds | null;
  selectedPlotNumber: string | null;
  onSelectPlotNumber: (plotNo: string | null) => void;
  isAdmin?: boolean;
  defaultLegendOpen?: boolean;
  onEnquirePlot?: (plot: GisPlot) => void;
  onScheduleSiteVisit?: (plot: GisPlot) => void;
  onAdminEditPlot?: (plot: GisPlot) => void;
  onAdminDeletePlot?: (plot: GisPlot) => void;
  heightClass?: string;
}

function VentureExplorerInner({
  ventureName,
  rawPlots,
  roads: rawRoads,
  parks: rawParks,
  amenities,
  ventureBounds,
  selectedPlotNumber,
  onSelectPlotNumber,
  isAdmin = false,
  defaultLegendOpen,
  onEnquirePlot,
  onScheduleSiteVisit,
  onAdminEditPlot,
  onAdminDeletePlot,
  heightClass = 'h-[620px]',
}: ExplorerShellProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const {
    propertyAnchor,
    adminMoveMode,
    setAdminMoveMode,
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
  const [isFullscreen, setIsFullscreen] = useState(false);

  const roads = useMemo(
    () =>
      (rawRoads || []).map((r) => ({
        ...r,
        bounds:
          r.bounds ||
          computeLocalBounds((r.polygons || []).map((poly: any) => poly?.[0]).filter(Boolean)),
      })),
    [rawRoads]
  );

  const parks = useMemo(
    () =>
      (rawParks || []).map((p) => ({
        ...p,
        bounds:
          p.bounds ||
          computeLocalBounds((p.polygons || []).map((poly: any) => poly?.[0]).filter(Boolean)),
      })),
    [rawParks]
  );

  const plots = useMemo(() => {
    return rawPlots.map((p) => reanchorPlotGeometry(p, propertyAnchor));
  }, [rawPlots, propertyAnchor]);

  const anchoredLayoutGeoJSON = useMemo(
    () =>
      buildAnchoredLayoutGeoJSON(
        {
          plots,
          roads,
          parks,
          amenities,
          ventureBounds,
          ventureName,
        },
        propertyAnchor
      ),
    [plots, roads, parks, amenities, ventureBounds, ventureName, propertyAnchor]
  );

  const layoutObjects = useMemo(
    () => deriveLayoutObjectPlacements({ plots, roads, parks, amenities, ventureBounds }),
    [plots, roads, parks, amenities, ventureBounds]
  );

  const validation = useMemo(() => {
    const boundaryLocal = ventureBounds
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
  }, [plots, roads, ventureBounds, propertyAnchor]);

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

  const handleToggleMoveVenture = () => {
    setAdminMoveMode((prev) => (prev === 'venture' ? null : 'venture'));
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
                <span className="hidden sm:inline-block shrink-0 px-1.5 py-0.5 rounded bg-slate-950/50 border border-[#20B7D5]/35 text-[9px] font-bold uppercase tracking-wider text-sky-200">
                  2D / 3D GIS Explorer
                </span>
              )}
            </div>
            {isAdmin && (
              <p className="admin-num hidden md:block text-[10px] text-sky-100/80">
                Anchor: {propertyAnchor.lat.toFixed(6)}°N, {propertyAnchor.lng.toFixed(6)}°E
              </p>
            )}
          </div>

          {isAdmin && (
            <div className="hidden xl:flex items-center gap-1 bg-slate-950/35 border border-white/15 rounded-xl px-2 py-1 text-[11px]">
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
                dot="#00C853"
                onClick={() => {
                  setStatusFilter('available');
                  setQueryDrawerOpen(true);
                }}
              />
              <HeaderStatChip
                label="Booked"
                count={statistics.booked}
                dot="#FFD600"
                onClick={() => {
                  setStatusFilter('booked');
                  setQueryDrawerOpen(true);
                }}
              />
              <HeaderStatChip
                label="Reserved"
                count={statistics.reserved}
                dot="#FF9800"
                onClick={() => {
                  setStatusFilter('reserved');
                  setQueryDrawerOpen(true);
                }}
              />
              <HeaderStatChip
                label="Sold"
                count={statistics.sold}
                dot="#F44336"
                onClick={() => {
                  setStatusFilter('sold');
                  setQueryDrawerOpen(true);
                }}
              />
              <HeaderStatChip
                label="Reg"
                count={statistics.registered}
                dot="#2196F3"
                onClick={() => {
                  setStatusFilter('registered');
                  setQueryDrawerOpen(true);
                }}
              />
            </div>
          )}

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
          onSelectPlot={handleSelectPlotFromMap}
          onHoverPlot={setHoveredPlotNumber}
        />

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
            <MapLegend validation={validation} showValidation={isAdmin} />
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
  onAnchorCommit?: (anchor: GeoAnchor) => void;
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
      className="admin-num inline-flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
    >
      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: dot }} />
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
