import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Compass,
  Globe2,
  Layers,
  Map as MapIcon,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type { GisPlot } from '../../gis/types';
import type { TelemetryState } from './HomeEarthViewport';
import {
  HOME_JOURNEY_WAYPOINTS,
  type HomeCorridorPin,
} from './homeJourneyConfig';

interface HomeJourneyHUDProps {
  visible: boolean;
  scrollProgress: number;
  telemetry: TelemetryState;
  mapMode: '3d' | '2d';
  locations: HomeCorridorPin[];
  selectedLocation: HomeCorridorPin | null;
  highlightedLocationId: string;
  plots: GisPlot[];
  loadingPlots: boolean;
  onMapModeChange: (mode: '3d' | '2d') => void;
  onSelectLocation: (loc: HomeCorridorPin) => void;
  onBackToLocations: () => void;
  onResetView: () => void;
  onJumpToProgress: (progress: number) => void;
  onZoomStep: (direction: 'in' | 'out') => void;
  onScrollBelow: () => void;
}

function formatAltitude(altMeters: number): string {
  if (altMeters >= 100_000) {
    return `${Math.round(altMeters / 1000).toLocaleString()} km`;
  }
  if (altMeters >= 1_000) {
    return `${(altMeters / 1000).toFixed(1)} km`;
  }
  return `${Math.round(altMeters)} m`;
}

export function HomeJourneyHUD({
  visible,
  scrollProgress,
  telemetry,
  mapMode,
  locations,
  selectedLocation,
  highlightedLocationId,
  plots,
  loadingPlots,
  onMapModeChange,
  onSelectLocation,
  onBackToLocations,
  onResetView,
  onJumpToProgress,
  onZoomStep,
  onScrollBelow,
}: HomeJourneyHUDProps) {
  if (!visible) return null;

  const { pose, liveCoords, tileLoadPending } = telemetry;
  const isPropertyLoaded = Boolean(selectedLocation);
  const inLocationsOverview = !selectedLocation && scrollProgress >= 0.78;
  const activeHighlight =
    locations.find((l) => l.id === highlightedLocationId) ?? locations[0] ?? null;

  const displayLat = liveCoords?.latitude ?? pose.latitude;
  const displayLon = liveCoords?.longitude ?? pose.longitude;
  const displayAlt = liveCoords?.altitude ?? pose.altitude;

  const availableCount = plots.filter((p) => p.status === 'available').length;
  const bookedCount = plots.filter((p) => p.status === 'booked').length;
  const soldCount = plots.filter((p) => p.status === 'sold').length;
  const registeredCount = plots.filter((p) => p.status === 'registered').length;
  const reservedCount = plots.filter((p) => p.status === 'reserved').length;

  const locationCountRange =
    locations.length > 1
      ? `01–${String(locations.length).padStart(2, '0')}`
      : locations.length === 1
      ? '01'
      : '';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-4 pb-5 pt-20 sm:px-8 sm:pb-7 sm:pt-24">
      <div className="flex items-start justify-between gap-4">
        {inLocationsOverview ? (
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#050505]/75 px-3.5 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md">
              <Globe2 className="h-3.5 w-3.5 text-[#31C6E8]" />
              <span>
                {mapMode === '3d'
                  ? 'Live 3D Earth · Cesium Satellite'
                  : 'Live 2D Map · Satellite View'}
              </span>
              {tileLoadPending > 0 && (
                <span className="text-[11px] text-white/55">({tileLoadPending})</span>
              )}
            </div>
            {activeHighlight && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#31C6E8]/35 bg-[#050505]/80 px-3.5 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md">
                <span className="font-mono text-[#31C6E8]">{activeHighlight.code}</span>
                <span className="text-white/40">·</span>
                <span>{activeHighlight.name}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="pointer-events-auto max-w-md rounded-2xl border border-white/12 bg-[#050505]/65 px-4 py-3 text-white backdrop-blur-md">
            {isPropertyLoaded && selectedLocation ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onBackToLocations}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#31C6E8]/40 bg-[#0B6AB0]/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7DD3FC] transition hover:bg-[#0B6AB0]/50 hover:text-white"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    All Locations {locationCountRange && `(${locationCountRange})`}
                  </button>
                  <span className="font-mono text-[10px] text-white/60">
                    PIN {selectedLocation.code} · {selectedLocation.name}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {selectedLocation.ventureTitle}
                </h2>
                <p className="mt-0.5 text-xs text-[#31C6E8]/90">{selectedLocation.subtitle}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-white/65">
                  <span>ALT {formatAltitude(displayAlt)}</span>
                  <span>
                    {displayLat.toFixed(4)}° N, {displayLon.toFixed(4)}° E
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#31C6E8]/35 bg-[#31C6E8]/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#31C6E8]">
                    {loadingPlots
                      ? 'Loading Live Plot Geometry...'
                      : plots.length > 0
                      ? `${plots.length} Live Plots · Click any plot`
                      : `${selectedLocation.category} · ${selectedLocation.availabilityStatus}`}
                  </span>
                  <Link
                    to={`/properties/${selectedLocation.slug}`}
                    className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white transition hover:border-[#31C6E8]/60 hover:text-[#31C6E8]"
                  >
                    Property Details
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-[#31C6E8]">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#31C6E8]" />
                  <span>{pose.stageSubtitle}</span>
                  {tileLoadPending > 0 && (
                    <span className="ml-2 text-white/50">· Streaming imagery ({tileLoadPending})</span>
                  )}
                </div>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {pose.stageLabel}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-white/65">
                  <span>ALT {formatAltitude(displayAlt)}</span>
                  <span>
                    {displayLat.toFixed(4)}° N, {displayLon.toFixed(4)}° E
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {/* 2D / 3D Mode Switcher, Zoom & Reset */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div
            className="inline-flex rounded-full border border-white/15 bg-[#050505]/70 p-1 backdrop-blur-md"
            role="group"
            aria-label="Map Dimension Mode"
          >
            <button
              type="button"
              onClick={() => onMapModeChange('3d')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                mapMode === '3d'
                  ? 'bg-[#142F80] text-white shadow-sm'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <Globe2 className="h-3.5 w-3.5 text-[#31C6E8]" />
              3D Globe
            </button>
            <button
              type="button"
              onClick={() => onMapModeChange('2d')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                mapMode === '2d'
                  ? 'bg-[#142F80] text-white shadow-sm'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5 text-[#31C6E8]" />
              2D Map
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="inline-flex overflow-hidden rounded-full border border-white/15 bg-[#050505]/75 backdrop-blur-md">
              <button
                type="button"
                onClick={() => onZoomStep('in')}
                aria-label="Zoom In"
                title="Zoom In"
                className="px-3 py-1.5 text-white/85 hover:bg-white/10 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <div className="w-px bg-white/10" />
              <button
                type="button"
                onClick={() => onZoomStep('out')}
                aria-label="Zoom Out"
                title="Zoom Out"
                className="px-3 py-1.5 text-white/85 hover:bg-white/10 hover:text-white"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <div className="w-px bg-white/10" />
              <button
                type="button"
                onClick={onResetView}
                aria-label="Reset Camera Orientation"
                title="Reset Camera View"
                className="px-3 py-1.5 text-[#31C6E8] hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Edge Vertical Geographical Waypoint Scrubber */}
      <div className="pointer-events-auto fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-end gap-2.5 lg:flex">
        {HOME_JOURNEY_WAYPOINTS.map((wp) => {
          const isCurrent = pose.stageId === wp.id;
          return (
            <button
              key={wp.id}
              type="button"
              onClick={() => onJumpToProgress(wp.progress)}
              className="group flex items-center gap-2.5 focus:outline-none"
            >
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em] transition-all ${
                  isCurrent
                    ? 'bg-[#050505]/80 text-[#31C6E8] opacity-100 backdrop-blur-md'
                    : 'bg-[#050505]/60 text-white/60 opacity-0 group-hover:opacity-100'
                }`}
              >
                {wp.label}
              </span>
              <span
                className={`block rounded-full transition-all duration-300 ${
                  isCurrent
                    ? 'h-3 w-3 bg-[#31C6E8] ring-4 ring-[#31C6E8]/25'
                    : 'h-2 w-2 bg-white/35 group-hover:bg-white/80'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Bottom Status Bar */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        {isPropertyLoaded && selectedLocation ? (
          <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-2xl border border-white/12 bg-[#050505]/72 px-4 py-2.5 text-xs text-white backdrop-blur-md">
            <span className="inline-flex items-center gap-1.5 text-white/70">
              <Layers className="h-3.5 w-3.5 text-[#31C6E8]" />
              <strong className="text-white">{plots.length}</strong> Plots
            </span>
            {plots.length > 0 ? (
              <>
                <span className="h-3 w-px bg-white/15" />
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#00C853]" />
                  Available ({availableCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#FFD600]" />
                  Booked ({bookedCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#F44336]" />
                  Sold ({soldCount})
                </span>
                {registeredCount > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#2196F3]" />
                    Registered ({registeredCount})
                  </span>
                )}
                {reservedCount > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#FF9800]" />
                    Reserved ({reservedCount})
                  </span>
                )}
                <span className="hidden text-[11px] text-white/55 sm:inline">
                  · Click any plot to inspect dimensions &amp; details
                </span>
              </>
            ) : (
              <span className="text-[11px] text-white/65">
                {loadingPlots
                  ? 'Fetching live layout geometry...'
                  : 'Survey boundary preview · View property details for schedules'}
              </span>
            )}
          </div>
        ) : inLocationsOverview ? (
          <div className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#061A30]/85 px-4 py-3 text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-start gap-2.5">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#31C6E8]" />
              <div>
                <div className="text-xs font-semibold text-white sm:text-[13px]">
                  Drag to orbit · Scroll down to continue · Click pins {locationCountRange}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-white/70">
                  {displayLat.toFixed(4)}° N, {displayLon.toFixed(4)}° E · Alt{' '}
                  {formatAltitude(displayAlt)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeHighlight && (
                <button
                  type="button"
                  onClick={() => onSelectLocation(activeHighlight)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#38BDF8]/50 bg-[#0B6AB0] px-4 py-2 text-xs font-semibold text-white shadow-md transition hover:bg-[#142F80]"
                >
                  <span>
                    Load {activeHighlight.code} · {activeHighlight.name}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onJumpToProgress(0.28)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[11px] font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                Global Earth
              </button>
              <button
                type="button"
                onClick={onScrollBelow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[11px] font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <span>Details</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#31C6E8]" />
              </button>
            </div>
          </div>
        ) : (
          <div className="pointer-events-none" />
        )}

        {isPropertyLoaded ? (
          <div className="pointer-events-auto mx-auto flex flex-wrap items-center gap-2 sm:mx-0">
            <button
              type="button"
              onClick={onBackToLocations}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#31C6E8]/40 bg-[#050505]/75 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#7DD3FC] backdrop-blur-md transition hover:bg-[#0B6AB0]/40 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Locations {locationCountRange && `(${locationCountRange})`}
            </button>
            <button
              type="button"
              onClick={onScrollBelow}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#050505]/70 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.18em] text-white/80 backdrop-blur-md transition hover:border-[#31C6E8] hover:text-white"
            >
              <span>Explore GRACE SRK Below</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#31C6E8]" />
            </button>
          </div>
        ) : !inLocationsOverview ? (
          <div className="pointer-events-auto mx-auto sm:mx-0">
            <button
              type="button"
              onClick={() => onJumpToProgress(Math.min(1, scrollProgress + 0.16))}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#050505]/65 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.18em] text-white/80 backdrop-blur-md transition hover:border-[#31C6E8] hover:text-white"
            >
              <span>
                {scrollProgress < 0.28
                  ? 'Pulling Back to Global Earth'
                  : scrollProgress < 0.72
                  ? 'Descending Toward India'
                  : 'Approaching Visakhapatnam Locations'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 animate-bounce text-[#31C6E8]" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
