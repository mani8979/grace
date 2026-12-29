import { Link } from 'react-router-dom';
import { notifyRouteLeaving, preloadRouteForPath } from '../../utils/routePreload';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Compass,
  Globe2,
  Hand,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Tag,
} from 'lucide-react';
import type { GisPlot } from '../../gis/types';
import {
  HOME_JOURNEY_WAYPOINTS,
  type HomeCorridorPin,
  type TelemetryState,
} from './homeJourneyConfig';

export interface HomeEarthCopy {
  badgeLabel?: string;
  locationsLabel?: string;
  hintText?: string;
  loadButtonPrefix?: string;
  backButtonLabel?: string;
  detailsButtonLabel?: string;
  exploreBelowLabel?: string;
}

interface HomeJourneyHUDProps {
  visible: boolean;
  scrollProgress: number;
  telemetry: TelemetryState;
  locations: HomeCorridorPin[];
  selectedLocation: HomeCorridorPin | null;
  highlightedLocationId: string;
  plots: GisPlot[];
  loadingPlots: boolean;
  onSelectLocation: (loc: HomeCorridorPin) => void;
  onBackToLocations: () => void;
  onResetView: () => void;
  onJumpToProgress: (progress: number) => void;
  onZoomStep: (direction: 'in' | 'out') => void;
  onScrollBelow: () => void;
  isTouchDevice?: boolean;
  touchOrbitActive?: boolean;
  onToggleTouchOrbit?: () => void;
  contained?: boolean;
  hideScrollBelow?: boolean;
  topPaddingClass?: string;
  earthCopy?: HomeEarthCopy;
  statusColors?: Record<string, string> | null;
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

function PropertyPinNumberButtons({
  locations,
  activeId,
  onSelect,
}: {
  locations: HomeCorridorPin[];
  activeId?: string;
  onSelect: (loc: HomeCorridorPin) => void;
}) {
  if (locations.length === 0) return null;

  return (
    <div
      className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto"
      role="group"
      aria-label="Select property by number to load plots"
    >
      {locations.map((loc) => {
        const isActive = loc.id === activeId;
        return (
          <button
            key={loc.id}
            type="button"
            onClick={() => onSelect(loc)}
            title={`${loc.code} · ${loc.ventureTitle} (${loc.totalPlots > 0 ? `${loc.totalPlots} plots` : loc.status})`}
            aria-label={`Load plots for ${loc.code} ${loc.ventureTitle}`}
            aria-pressed={isActive}
            className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg border px-2 font-mono text-xs font-semibold transition sm:min-h-[34px] sm:min-w-[34px] sm:px-2.5 ${
              isActive
                ? 'border-[#31C6E8] bg-[#31C6E8]/20 text-white shadow-[0_0_12px_rgba(49,198,232,0.3)]'
                : 'border-white/20 bg-white/5 text-white/80 hover:border-[#31C6E8]/60 hover:bg-[#0B6AB0]/50 hover:text-white'
            }`}
          >
            {loc.code}
          </button>
        );
      })}
    </div>
  );
}

export function HomeJourneyHUD({
  visible,
  scrollProgress,
  telemetry,
  locations,
  selectedLocation,
  highlightedLocationId,
  plots,
  loadingPlots,
  onSelectLocation,
  onBackToLocations,
  onResetView,
  onJumpToProgress,
  onZoomStep,
  onScrollBelow,
  isTouchDevice: _isTouchDevice = false,
  touchOrbitActive = false,
  onToggleTouchOrbit,
  contained = false,
  hideScrollBelow = false,
  topPaddingClass,
  earthCopy,
  statusColors,
}: HomeJourneyHUDProps) {
  if (!visible) return null;

  const badgeLabel = earthCopy?.badgeLabel?.trim() || 'Live 3D Earth · Cesium Satellite';
  const locationsLabel = earthCopy?.locationsLabel?.trim() || 'Visakhapatnam Locations';
  const hintText =
    earthCopy?.hintText?.trim() || 'Drag to orbit · Scroll down to continue · Click pins';
  const loadButtonPrefix = earthCopy?.loadButtonPrefix?.trim() || 'Load';
  const backButtonLabel = earthCopy?.backButtonLabel?.trim() || 'Back to Sky';
  const detailsButtonLabel = earthCopy?.detailsButtonLabel?.trim() || 'Details';
  const exploreBelowLabel = earthCopy?.exploreBelowLabel?.trim() || 'Explore GRACE SRK Below';

  const { pose, liveCoords, tileLoadPending } = telemetry;
  const isPropertyLoaded = Boolean(selectedLocation);
  const inLocationsOverview = !selectedLocation && scrollProgress >= 0.82;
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
    <div
      className={`pointer-events-none z-20 flex flex-col justify-between px-3 pb-4 sm:px-8 sm:pb-6 ${
        contained ? 'absolute inset-0' : 'fixed inset-0'
      } ${topPaddingClass || (contained ? 'pt-4 sm:pt-5' : 'pt-[76px] sm:pt-24')}`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        {inLocationsOverview ? (
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <div className="hidden items-center gap-2 rounded-xl border border-white/15 bg-[#050505]/75 px-3.5 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md sm:inline-flex">
              <Globe2 className="h-3.5 w-3.5 text-[#31C6E8]" />
              <span>{badgeLabel}</span>
              {tileLoadPending > 0 && (
                <span className="text-[11px] text-white/55">({tileLoadPending})</span>
              )}
            </div>
            {activeHighlight && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#31C6E8]/35 bg-[#050505]/80 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-md sm:px-3.5 sm:py-2">
                <span className="font-mono text-[#31C6E8]">{activeHighlight.code}</span>
                <span className="text-white/40">·</span>
                <span className="truncate">{activeHighlight.name}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="pointer-events-auto w-full rounded-2xl border border-white/12 bg-[#050505]/75 px-3.5 py-2.5 text-white backdrop-blur-md sm:w-auto sm:max-w-md sm:bg-[#050505]/65 sm:px-4 sm:py-3">
            {isPropertyLoaded && selectedLocation ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onBackToLocations}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#31C6E8]/40 bg-[#0B6AB0]/30 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7DD3FC] transition hover:bg-[#0B6AB0]/50 hover:text-white sm:min-h-0 sm:py-1 sm:tracking-[0.16em]"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span className="sm:hidden">Locations</span>
                    <span className="hidden sm:inline">
                      All Locations {locationCountRange && `(${locationCountRange})`}
                    </span>
                  </button>
                  <span className="truncate font-mono text-[10px] text-white/65">
                    PIN {selectedLocation.code}
                    <span className="hidden sm:inline"> · {selectedLocation.name}</span>
                  </span>
                  <Link
                    to={`/properties/${selectedLocation.slug}`}
                    onMouseEnter={() => preloadRouteForPath(`/properties/${selectedLocation.slug}`, { includeGisExplorer: true })}
                    onTouchStart={() => preloadRouteForPath(`/properties/${selectedLocation.slug}`, { includeGisExplorer: true })}
                    onClick={() => notifyRouteLeaving()}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-white sm:hidden"
                  >
                    Details
                    <ArrowUpRight className="h-3 w-3 text-[#31C6E8]" />
                  </Link>
                </div>
                <h2 className="mt-1.5 truncate font-display text-lg font-semibold tracking-tight text-white sm:mt-2 sm:whitespace-normal sm:text-3xl">
                  {selectedLocation.name.normalize('NFKC')}
                </h2>
                <p className="mt-1 inline-flex items-center gap-1.5 rounded-lg border-l-2 border-[#31C6E8] bg-white/10 px-2.5 py-0.5 text-xs font-bold text-[#BAE6FD]">
                  <Layers className="h-3 w-3 shrink-0 text-[#31C6E8]" />
                  <span className="truncate">{selectedLocation.ventureTitle}</span>
                </p>
                {selectedLocation.subtitle &&
                  selectedLocation.subtitle.normalize('NFKC').toLowerCase() !==
                    selectedLocation.name.normalize('NFKC').toLowerCase() && (
                    <p className="hidden text-xs text-[#31C6E8]/90 sm:mt-1 sm:block">
                      {selectedLocation.subtitle.normalize('NFKC')}
                    </p>
                  )}
                {(selectedLocation.project?.offerTag || selectedLocation.project?.offerDetails) && (
                  <div className="mt-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] text-amber-100">
                    <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                      <Tag className="h-3 w-3 shrink-0" />
                      <span>{selectedLocation.project?.offerTag || 'Special Land Offer'}</span>
                    </div>
                    {selectedLocation.project?.offerDetails && (
                      <p className="mt-0.5 text-amber-100/90 leading-snug">
                        {selectedLocation.project.offerDetails}
                      </p>
                    )}
                  </div>
                )}
                <div className="mt-1.5 hidden flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-white/65 sm:flex">
                  <span>ALT {formatAltitude(displayAlt)}</span>
                  <span>
                    {displayLat.toFixed(4)}° N, {displayLon.toFixed(4)}° E
                  </span>
                </div>
                <div className="mt-2.5 hidden flex-wrap items-center gap-2 border-t border-white/10 pt-2 sm:flex">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#31C6E8]/35 bg-[#31C6E8]/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#31C6E8]">
                    {loadingPlots
                      ? 'Loading Live Plot Geometry...'
                      : plots.length > 0
                      ? `${plots.length} Live Plots · Click any plot`
                      : `${selectedLocation.category} · ${selectedLocation.availabilityStatus}`}
                  </span>
                  <Link
                    to={`/properties/${selectedLocation.slug}`}
                    onMouseEnter={() => preloadRouteForPath(`/properties/${selectedLocation.slug}`, { includeGisExplorer: true })}
                    onTouchStart={() => preloadRouteForPath(`/properties/${selectedLocation.slug}`, { includeGisExplorer: true })}
                    onClick={() => notifyRouteLeaving()}
                    className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white transition hover:border-[#31C6E8]/60 hover:text-[#31C6E8]"
                  >
                    Property Details
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </>
            ) : (
              <>
                <div className="hidden items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-[#31C6E8] sm:flex">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#31C6E8]" />
                  <span>{pose.stageSubtitle}</span>
                  {tileLoadPending > 0 && (
                    <span className="ml-2 text-white/50">· Streaming imagery ({tileLoadPending})</span>
                  )}
                </div>
                <h2 className="font-display text-lg font-semibold tracking-tight text-white sm:mt-1 sm:text-3xl">
                  {pose.stageId === 'locations-overview' ? locationsLabel : pose.stageLabel}
                </h2>
                <div className="mt-1.5 hidden flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-white/65 sm:flex">
                  <span>ALT {formatAltitude(displayAlt)}</span>
                  <span>
                    {displayLat.toFixed(4)}° N, {displayLon.toFixed(4)}° E
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {/* 3D Zoom, Move 3D Toggle & Reset Controls (Desktop + Touch) */}
        <div className="pointer-events-auto flex shrink-0 items-center justify-end gap-2 self-end sm:self-auto">
          {(inLocationsOverview || isPropertyLoaded) && onToggleTouchOrbit && (
            <button
              type="button"
              onClick={onToggleTouchOrbit}
              data-testid="move-3d-toggle-btn"
              aria-pressed={touchOrbitActive}
              title={
                touchOrbitActive
                  ? 'Exit free 3D movement and resume page scrolling'
                  : 'Enable free 3D movement like layout viewer (pan, tilt, orbit & wheel zoom)'
              }
              className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-[11px] font-semibold backdrop-blur-md transition cursor-pointer sm:min-h-[34px] sm:px-3.5 sm:py-1.5 ${
                touchOrbitActive
                  ? 'border-[#38BDF8] bg-[#0B6AB0] text-white shadow-[0_0_18px_rgba(49,198,232,0.5)]'
                  : 'border-white/25 bg-[#050505]/80 text-white/95 hover:border-[#31C6E8] hover:bg-[#0B6AB0]/35'
              }`}
            >
              <Hand className="h-3.5 w-3.5 text-[#31C6E8]" />
              <span>{touchOrbitActive ? 'Done · Scroll' : 'Move 3D'}</span>
            </button>
          )}
          <div className="inline-flex overflow-hidden rounded-full border border-white/15 bg-[#050505]/75 backdrop-blur-md">
              <button
                type="button"
                onClick={() => onZoomStep('in')}
                aria-label="Zoom In"
                title="Zoom In"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2.5 py-1.5 text-white/85 hover:bg-white/10 hover:text-white sm:min-h-0 sm:min-w-0 sm:px-3"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <div className="w-px bg-white/10" />
              <button
                type="button"
                onClick={() => onZoomStep('out')}
                aria-label="Zoom Out"
                title="Zoom Out"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2.5 py-1.5 text-white/85 hover:bg-white/10 hover:text-white sm:min-h-0 sm:min-w-0 sm:px-3"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <div className="w-px bg-white/10" />
              <button
                type="button"
                onClick={onResetView}
                aria-label="Reset Camera Orientation"
                title="Reset Camera View"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2.5 py-1.5 text-[#31C6E8] hover:bg-white/10 hover:text-white sm:min-h-0 sm:min-w-0 sm:px-3"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
          </div>
        </div>
      </div>

      {/* Right Edge Vertical Geographical Waypoint Scrubber */}
      {!hideScrollBelow && (
        <div
          className={`pointer-events-auto ${
            contained ? 'absolute' : 'fixed'
          } right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-end gap-2.5 lg:flex`}
        >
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
                  {wp.id === 'locations-overview' ? locationsLabel : wp.label}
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
      )}

      {/* Bottom Status Bar */}
      <div className="flex flex-wrap items-end justify-between gap-2 sm:gap-3">
        {isPropertyLoaded && selectedLocation ? (
          <>
            {/* Compact Mobile Footer Bar (Plot Summary + Property Number Switcher) */}
            <div className="pointer-events-auto flex w-full flex-col gap-2 rounded-2xl border border-white/15 bg-[#050505]/80 px-3.5 py-2.5 text-xs text-white backdrop-blur-md sm:hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 truncate text-white/85">
                  <Layers className="h-3.5 w-3.5 shrink-0 text-[#31C6E8]" />
                  {loadingPlots ? (
                    <span>Loading plots…</span>
                  ) : plots.length > 0 ? (
                    <span>
                      <strong className="text-white">{plots.length}</strong> Plots ·{' '}
                      <span className="text-[#4ADE80]">{availableCount} Avail</span>
                    </span>
                  ) : (
                    <span>{selectedLocation.availabilityStatus} · Boundary View</span>
                  )}
                </span>
                {!hideScrollBelow && (
                  <button
                    type="button"
                    onClick={onScrollBelow}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-white sm:min-h-0"
                  >
                    <span>Sections</span>
                    <ChevronDown className="h-3 w-3 text-[#31C6E8]" />
                  </button>
                )}
              </div>
              {locations.length > 1 && (
                <div className="flex items-center gap-2 border-t border-white/10 pt-2">
                  <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-white/55">
                    Lands:
                  </span>
                  <PropertyPinNumberButtons
                    locations={locations}
                    activeId={selectedLocation.id}
                    onSelect={onSelectLocation}
                  />
                </div>
              )}
            </div>

            {/* Full Desktop Plot Legend */}
            <div className="pointer-events-auto hidden flex-wrap items-center gap-3 rounded-2xl border border-white/12 bg-[#050505]/72 px-4 py-2.5 text-xs text-white backdrop-blur-md sm:flex">
              <span className="inline-flex items-center gap-1.5 text-white/70">
                <Layers className="h-3.5 w-3.5 text-[#31C6E8]" />
                <strong className="text-white">{plots.length}</strong> Plots
              </span>
              {plots.length > 0 ? (
                <>
                  <span className="h-3 w-px bg-white/15" />
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: statusColors?.available || '#00C853' }}
                    />
                    Available ({availableCount})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: statusColors?.booked || '#FFD600' }}
                    />
                    Booked ({bookedCount})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: statusColors?.sold || '#F44336' }}
                    />
                    Sold ({soldCount})
                  </span>
                  {registeredCount > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: statusColors?.registered || '#2196F3' }}
                      />
                      Registered ({registeredCount})
                    </span>
                  )}
                  {reservedCount > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: statusColors?.reserved || '#FF9800' }}
                      />
                      Reserved ({reservedCount})
                    </span>
                  )}
                  <span className="text-[11px] text-white/55">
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
          </>
        ) : inLocationsOverview ? (
          <div className="pointer-events-auto flex w-full flex-col gap-2.5 rounded-2xl border border-white/15 bg-[#061A30]/85 px-3 py-2.5 text-white shadow-2xl backdrop-blur-md sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3">
            <div className="hidden items-start gap-2.5 sm:flex">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#31C6E8]" />
              <div>
                <div className="text-[13px] font-semibold text-white">
                  {hintText} {locationCountRange}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-white/70">
                  {displayLat.toFixed(4)}° N, {displayLon.toFixed(4)}° E · Alt{' '}
                  {formatAltitude(displayAlt)}
                </div>
              </div>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
              {locations.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-white/60 sm:hidden">
                    Properties:
                  </span>
                  <PropertyPinNumberButtons
                    locations={locations}
                    activeId={activeHighlight?.id}
                    onSelect={onSelectLocation}
                  />
                </div>
              )}

              <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:flex-wrap">
                {activeHighlight && (
                  <button
                    type="button"
                    onClick={() => onSelectLocation(activeHighlight)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 truncate rounded-lg border border-[#38BDF8]/50 bg-[#0B6AB0] px-3 py-2 text-xs font-semibold text-white shadow-md transition hover:bg-[#142F80] sm:min-h-[34px] sm:flex-none sm:px-4"
                  >
                    <span className="truncate">
                      {loadButtonPrefix} {activeHighlight.code} · {activeHighlight.name}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onJumpToProgress(0)}
                  className="hidden items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[11px] font-medium text-white/80 transition hover:bg-white/10 hover:text-white sm:inline-flex"
                >
                  {backButtonLabel}
                </button>
                {!hideScrollBelow && (
                  <button
                    type="button"
                    onClick={onScrollBelow}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-3.5 py-2 text-[11px] font-medium text-white transition hover:bg-white/15 sm:min-h-[34px] sm:bg-white/5 sm:px-3 sm:text-white/80"
                  >
                    <span>{detailsButtonLabel}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#31C6E8]" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="pointer-events-none" />
        )}

        {isPropertyLoaded && selectedLocation ? (
          <div className="pointer-events-auto hidden flex-wrap items-center gap-2 sm:flex">
            {locations.length > 1 && (
              <div className="flex items-center rounded-full border border-white/15 bg-[#050505]/75 px-2 py-1 backdrop-blur-md">
                <PropertyPinNumberButtons
                  locations={locations}
                  activeId={selectedLocation.id}
                  onSelect={onSelectLocation}
                />
              </div>
            )}
            <button
              type="button"
              onClick={onBackToLocations}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#31C6E8]/40 bg-[#050505]/75 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#7DD3FC] backdrop-blur-md transition hover:bg-[#0B6AB0]/40 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Locations {locationCountRange && `(${locationCountRange})`}
            </button>
            {!hideScrollBelow && (
              <button
                type="button"
                onClick={onScrollBelow}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#050505]/70 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.18em] text-white/80 backdrop-blur-md transition hover:border-[#31C6E8] hover:text-white"
              >
                <span>{exploreBelowLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#31C6E8]" />
              </button>
            )}
          </div>
        ) : !inLocationsOverview ? (
          <div className="pointer-events-auto mx-auto sm:mx-0">
            <button
              type="button"
              onClick={() => onJumpToProgress(1.0)}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#050505]/65 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.18em] text-white/80 backdrop-blur-md transition hover:border-[#31C6E8] hover:text-white"
            >
              <span>
                {scrollProgress < 0.78
                  ? 'Scroll to Explore Properties'
                  : 'Approaching Project Pins'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 animate-bounce text-[#31C6E8]" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
