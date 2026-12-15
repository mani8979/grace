import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, Compass, Layers, MapPin } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import type { GisPlot } from '../gis/types';
import { usePageMeta } from '../utils/usePageMeta';
import { HomeEarthViewport, type TelemetryState } from '../components/home/HomeEarthViewport';
import { HomeJourneyHUD } from '../components/home/HomeJourneyHUD';
import { HomePlotDetailDrawer } from '../components/home/HomePlotDetailDrawer';
import {
  buildHomeCorridorPins,
  sampleHomeCameraJourney,
  type HomeCorridorPin,
} from '../components/home/homeJourneyConfig';

export function LocationsPage() {
  usePageMeta({
    title: 'Locations | 3D Geospatial Corridors — Grace SRK Builders & Developers',
    description:
      'Explore all Grace SRK plotted development corridors across Visakhapatnam (Vizag) on our interactive 3D satellite globe with live plot inspection.',
  });

  const navigate = useNavigate();
  const { properties, loading } = useSiteData();
  const locations = useMemo(() => buildHomeCorridorPins(properties), [properties]);
  const mapStageRef = useRef<HTMLElement | null>(null);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [touchOrbitActive, setTouchOrbitActive] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<HomeCorridorPin | null>(null);
  const [highlightedLocationId, setHighlightedLocationId] = useState<string>('');
  const [selectedPlot, setSelectedPlot] = useState<GisPlot | null>(null);
  const [plots, setPlots] = useState<GisPlot[]>([]);
  const [loadingPlots, setLoadingPlots] = useState(false);
  const [returnToVentureTrigger, setReturnToVentureTrigger] = useState(0);
  const [zoomStepTrigger, setZoomStepTrigger] = useState<{
    direction: 'in' | 'out';
    seq: number;
  } | null>(null);
  const [webGLError, setWebGLError] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryState>({
    pose: sampleHomeCameraJourney(1),
    tileLoadPending: 0,
    imageryReady: false,
    loadingStage: 'initializing',
    isInteractingFree: false,
  });

  useEffect(() => {
    if (!locations.length) return;
    setHighlightedLocationId((prev) =>
      prev && locations.some((loc) => loc.id === prev) ? prev : locations[0].id
    );
  }, [locations]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);

    const mqTouch = window.matchMedia('(pointer: coarse)');
    const updateTouch = () =>
      setIsTouchDevice(mqTouch.matches || navigator.maxTouchPoints > 0);
    updateTouch();
    mqTouch.addEventListener('change', updateTouch);

    return () => {
      mq.removeEventListener('change', handler);
      mqTouch.removeEventListener('change', updateTouch);
    };
  }, []);

  const handleSelectLocation = useCallback((loc: HomeCorridorPin | null) => {
    setSelectedPlot(null);
    if (!loc) {
      setSelectedLocation(null);
      return;
    }
    setHighlightedLocationId(loc.id);
    setSelectedLocation(loc);
  }, []);

  const handleFocusOnMap = useCallback((loc: HomeCorridorPin) => {
    setHighlightedLocationId(loc.id);
    setSelectedPlot(null);
    setSelectedLocation(loc);
    mapStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleReturnToVenture = useCallback(() => {
    setSelectedPlot(null);
    setReturnToVentureTrigger((c) => c + 1);
  }, []);

  const handleEnquirePlot = useCallback(
    (plot: GisPlot) => {
      const slug = selectedLocation?.slug || '';
      const params = new URLSearchParams({
        intent: 'plot-enquiry',
      });
      if (slug) params.set('project', slug);
      if (plot.plotNumber) params.set('plot', plot.plotNumber);
      navigate(`/contact?${params.toString()}`);
    },
    [navigate, selectedLocation]
  );

  return (
    <div className="bg-white text-[#050505]">
      {/* Page Header */}
      <section className="border-b border-[#E2E8EF] bg-[#F7F9FB] py-8 sm:py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <span className="h-[2px] w-6 bg-[#20B7D5]" aria-hidden="true" />
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  Interactive 3D Corridors
                </p>
              </div>
              <h1 className="font-heading text-3xl font-bold tracking-[-0.025em] text-[#1C2733] sm:text-4xl">
                Visakhapatnam Project Locations
              </h1>
              <p className="max-w-2xl text-sm text-[#55565A] sm:text-[15px]">
                Click any numbered pin on the 3D satellite globe to fly straight into the site
                layout, inspect live plot boundaries, or explore the corridor cards below.
              </p>
            </div>
            <Link
              to="/projects"
              className="inline-flex w-fit items-center gap-2 rounded-full border border-[#142F80]/20 bg-white px-4 py-2 text-xs font-semibold text-[#142F80] shadow-sm transition hover:border-[#142F80] hover:bg-[#142F80] hover:text-white"
            >
              View All Projects
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Interactive 3D Satellite Locations Stage */}
      <section
        ref={mapStageRef}
        className="relative h-[66vh] min-h-[460px] max-h-[720px] w-full scroll-mt-[74px] overflow-hidden bg-[#000000] sm:scroll-mt-[84px]"
        aria-label="Interactive 3D Visakhapatnam Locations Map"
      >
        {webGLError ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#050505] px-6 text-center text-white">
            <AlertTriangle className="h-10 w-10 text-[#31C6E8]" />
            <h2 className="mt-4 font-display text-2xl font-semibold">
              3D Geospatial Viewport Unavailable
            </h2>
            <p className="mt-2 max-w-md text-sm text-white/70">{webGLError}</p>
            <p className="mt-4 text-xs text-white/55">
              Browse all Visakhapatnam project corridors directly in the list below.
            </p>
          </div>
        ) : (
          <>
            <HomeEarthViewport
              scrollProgress={1}
              mapMode="3d"
              locations={locations}
              selectedLocation={selectedLocation}
              highlightedLocationId={highlightedLocationId}
              selectedPlot={selectedPlot}
              reducedMotion={reducedMotion}
              introActive={false}
              isTouchDevice={isTouchDevice}
              touchOrbitActive={touchOrbitActive}
              onHoverLocation={setHighlightedLocationId}
              onSelectLocation={handleSelectLocation}
              onSelectPlot={setSelectedPlot}
              onPlotsLoaded={setPlots}
              onPlotsLoadingChange={setLoadingPlots}
              onTelemetryChange={setTelemetry}
              onWebGLError={setWebGLError}
              returnToVentureTrigger={returnToVentureTrigger}
              zoomStepTrigger={zoomStepTrigger}
            />

            <HomeJourneyHUD
              visible
              contained
              hideScrollBelow
              scrollProgress={1}
              telemetry={telemetry}
              locations={locations}
              selectedLocation={selectedLocation}
              highlightedLocationId={highlightedLocationId}
              plots={plots}
              loadingPlots={loadingPlots}
              onSelectLocation={handleSelectLocation}
              onBackToLocations={() => {
                setSelectedPlot(null);
                setSelectedLocation(null);
              }}
              onResetView={handleReturnToVenture}
              onJumpToProgress={() => {
                setSelectedPlot(null);
                setSelectedLocation(null);
              }}
              onZoomStep={(direction) =>
                setZoomStepTrigger((prev) => ({ direction, seq: (prev?.seq ?? 0) + 1 }))
              }
              onScrollBelow={() => {}}
              isTouchDevice={isTouchDevice}
              touchOrbitActive={touchOrbitActive}
              onToggleTouchOrbit={() => setTouchOrbitActive((v) => !v)}
            />

            {selectedLocation && (
              <HomePlotDetailDrawer
                contained
                plot={selectedPlot}
                ventureTitle={selectedLocation.ventureTitle}
                ventureSlug={selectedLocation.slug}
                onClose={() => setSelectedPlot(null)}
                onReturnToVenture={handleReturnToVenture}
                onEnquirePlot={handleEnquirePlot}
              />
            )}
          </>
        )}
      </section>

      {/* Corridor Directory Cards */}
      <section className="bg-[#F4F6F8] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#142F80]">
                Regional Directory
              </p>
              <h2 className="mt-1 font-heading text-2xl font-bold tracking-[-0.02em] text-[#1C2733] sm:text-3xl">
                {loading
                  ? 'Loading Active Corridors...'
                  : `${locations.length} Active Corridor${locations.length === 1 ? '' : 's'} Across Vizag`}
              </h2>
            </div>
            <p className="text-xs text-[#55565A] sm:text-sm">
              Select any location below to inspect its boundary and live plot schedule in 3D.
            </p>
          </div>

          {!loading && locations.length === 0 ? (
            <div className="rounded-3xl border border-[#142F80]/10 bg-white p-10 text-center">
              <Compass className="mx-auto h-8 w-8 text-[#142F80]/40" />
              <p className="mt-3 text-sm text-[#55565A]">
                No mapped project locations are currently published.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {locations.map((loc, i) => {
                const matchingProp = properties.find((p) => p.slug === loc.slug);
                const fallbackImgs = [
                  '/images/layout-green-park.jpg',
                  '/images/vizag-corridor-aerial.jpg',
                  '/images/layout-internal-avenue.jpg',
                ];
                const coverImg =
                  matchingProp?.heroImage ||
                  matchingProp?.gallery?.[0]?.src ||
                  fallbackImgs[i % fallbackImgs.length];
                const isSelected = selectedLocation?.id === loc.id;
                return (
                  <article
                    key={loc.id}
                    className={`flex h-full flex-col overflow-hidden rounded-3xl border bg-white transition ${
                      isSelected
                        ? 'border-[#31C6E8] shadow-[0_16px_40px_rgba(20,47,128,0.12)]'
                        : 'border-[#142F80]/10 shadow-sm hover:border-[#142F80]/25 hover:shadow-md'
                    }`}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0F2540]">
                      {coverImg ? (
                        <img
                          src={coverImg}
                          alt={loc.ventureTitle}
                          className="h-full w-full object-cover transition duration-500 hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-white/40">
                          <MapPin className="h-8 w-8" />
                        </div>
                      )}
                      <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-[#050505]/80 px-3 py-1 font-mono text-[11px] font-semibold text-[#31C6E8] backdrop-blur-md">
                        PIN {loc.code}
                      </span>
                      <span className="absolute right-4 top-4 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#142F80]">
                        {loc.availabilityStatus}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-6">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                        {loc.name}
                      </p>
                      <h3 className="mt-1 font-heading text-xl font-bold text-[#1C2733]">
                        {loc.ventureTitle}
                      </h3>
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#55565A]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#20B7D5]" />
                        <span>{loc.subtitle}</span>
                      </p>
                      <p className="mt-3 flex items-center gap-1.5 font-mono text-[11px] text-[#55565A]/80">
                        <Layers className="h-3.5 w-3.5 shrink-0 text-[#142F80]" />
                        <span>
                          {loc.latitude.toFixed(4)}° N, {loc.longitude.toFixed(4)}° E
                        </span>
                      </p>

                      <div className="mt-6 flex items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleFocusOnMap(loc)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#142F80] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1b3da3]"
                        >
                          <Compass className="h-3.5 w-3.5 text-[#31C6E8]" />
                          Focus on 3D Map
                        </button>
                        <Link
                          to={`/properties/${loc.slug}`}
                          className="inline-flex items-center justify-center gap-1 rounded-full border border-[#142F80]/20 px-4 py-2.5 text-xs font-semibold text-[#142F80] transition hover:border-[#142F80] hover:bg-[#F4F6F8]"
                        >
                          Details
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
