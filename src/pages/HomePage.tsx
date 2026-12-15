import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/all';
import Lenis from 'lenis';
import { AlertTriangle } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import type { GisPlot } from '../gis/types';
import { usePageMeta } from '../utils/usePageMeta';
import { HomeCinematicIntro } from '../components/home/HomeCinematicIntro';
import { HomeEarthViewport, type TelemetryState } from '../components/home/HomeEarthViewport';
import { HomeEditorialSections } from '../components/home/HomeEditorialSections';
import { HomeHeroOverlay } from '../components/home/HomeHeroOverlay';
import { HomeJourneyHUD } from '../components/home/HomeJourneyHUD';
import { useNavbarBridge, type HomeNavTarget } from '../components/Navbar';
import { HomePlotDetailDrawer } from '../components/home/HomePlotDetailDrawer';
import {
  HERO_SCROLL_PROGRESS,
  buildHomeCorridorPins,
  sampleHomeCameraJourney,
  type HomeCorridorPin,
} from '../components/home/homeJourneyConfig';

gsap.registerPlugin(ScrollTrigger);

let introPlayedInSession = false;

export function HomePage() {
  usePageMeta({
    title: 'Grace SRK Builders & Developers | Residential Plots & 3D Geospatial Experience',
    description:
      'Explore thoughtfully planned residential plots and land developments across Visakhapatnam (Vizag), Andhra Pradesh through Grace SRK interactive 3D Earth & layout maps.',
  });

  const { properties, settings } = useSiteData();
  const { setHomeNav } = useNavbarBridge();
  const [searchParams, setSearchParams] = useSearchParams();
  const locations = useMemo(() => buildHomeCorridorPins(properties), [properties]);

  const sectionParam = searchParams.get('section');
  const replayParam = searchParams.get('replayIntro');
  const initialSkipForSection = sectionParam === 'locations';

  const journeyTrackRef = useRef<HTMLElement | null>(null);
  const viewportStageRef = useRef<HTMLDivElement | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [introKey, setIntroKey] = useState(0);
  const [introActive, setIntroActive] = useState(
    () => !introPlayedInSession && !initialSkipForSection
  );
  const [heroRevealed, setHeroRevealed] = useState(
    () => introPlayedInSession || initialSkipForSection
  );

  const [scrollProgress, setScrollProgress] = useState(HERO_SCROLL_PROGRESS);
  const [isLightSection, setIsLightSection] = useState(false);
  const [activeSection, setActiveSection] = useState('home');

  const [highlightedLocationId, setHighlightedLocationId] = useState<string>('');
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  });
  const [touchOrbitActive, setTouchOrbitActive] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<HomeCorridorPin | null>(null);
  const [plots, setPlots] = useState<GisPlot[]>([]);
  const [loadingPlots, setLoadingPlots] = useState(false);
  const [selectedPlot, setSelectedPlot] = useState<GisPlot | null>(null);
  const [enquireContext, setEnquireContext] = useState<{
    plotNumber: string;
    propertyTitle: string;
    propertyId?: string;
  } | null>(null);

  const [returnToVentureTrigger, setReturnToVentureTrigger] = useState(0);
  const [zoomStepTrigger, setZoomStepTrigger] = useState<{
    direction: 'in' | 'out';
    seq: number;
  } | null>(null);

  const [webGLError, setWebGLError] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryState>({
    pose: sampleHomeCameraJourney(HERO_SCROLL_PROGRESS),
    tileLoadPending: 0,
    imageryReady: false,
    loadingStage: 'initializing',
    isInteractingFree: false,
  });

  // Sync default highlighted pin once MongoDB properties finish loading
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

  useEffect(() => {
    if (introActive) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      lenisRef.current?.stop();
    } else {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      lenisRef.current?.start();
      ScrollTrigger.refresh();
    }
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [introActive]);

  const syncScrollLayout = useCallback(() => {
    const track = journeyTrackRef.current;
    if (!track) return;
    const viewH = viewportStageRef.current?.clientHeight || window.innerHeight;
    const maxJourneyY = Math.max(1, track.offsetHeight - viewH);
    const y = window.scrollY;
    const progress = Math.max(0, Math.min(1, y / maxJourneyY));
    setScrollProgress(progress);
    if (progress < 0.76) {
      setTouchOrbitActive(false);
    }

    if (viewportStageRef.current) {
      const exitOffset = Math.min(0, maxJourneyY - y);
      const offScreen = y >= maxJourneyY + viewH + 16;
      viewportStageRef.current.style.transform = `translate3d(0, ${exitOffset}px, 0)`;
      viewportStageRef.current.style.visibility = offScreen ? 'hidden' : 'visible';
    }

    const inEditorial = y > maxJourneyY + viewH * 0.45;
    setIsLightSection(inEditorial);

    if (!inEditorial) {
      setActiveSection(progress >= 0.78 ? 'locations' : 'home');
    } else {
      const sections: HomeNavTarget[] = ['contact', 'projects', 'showcase', 'about'];
      for (const id of sections) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 180) {
          setActiveSection(id);
          break;
        }
      }
    }
  }, []);

  // Lenis Smooth Scroll + GSAP ScrollTrigger Bidirectional Synchronization
  useEffect(() => {
    const lenis = new Lenis({
      duration: reducedMotion ? 0.35 : 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      anchors: true,
    });
    lenisRef.current = lenis;
    if (introActive) lenis.stop();

    lenis.on('scroll', () => {
      ScrollTrigger.update();
      syncScrollLayout();
    });

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const st = ScrollTrigger.create({
      trigger: journeyTrackRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: () => {
        syncScrollLayout();
      },
    });

    window.addEventListener('scroll', syncScrollLayout, { passive: true });
    window.addEventListener('resize', syncScrollLayout);
    syncScrollLayout();

    return () => {
      window.removeEventListener('scroll', syncScrollLayout);
      window.removeEventListener('resize', syncScrollLayout);
      st.kill();
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, syncScrollLayout]);

  const scrollToProgress = useCallback(
    (targetProgress: number) => {
      const track = journeyTrackRef.current;
      if (!track) return;
      const maxJourneyY = Math.max(0, track.offsetHeight - window.innerHeight);
      const targetY = Math.max(0, Math.min(1, targetProgress)) * maxJourneyY;
      setSelectedPlot(null);
      if (targetProgress < 0.9) {
        setSelectedLocation(null);
      }
      if (lenisRef.current) {
        lenisRef.current.scrollTo(targetY, {
          duration: reducedMotion ? 0.3 : 1.55,
        });
      } else {
        window.scrollTo({ top: targetY, behavior: 'smooth' });
      }
    },
    [reducedMotion]
  );

  const handleSelectLocation = useCallback((loc: HomeCorridorPin | null) => {
    setSelectedPlot(null);
    if (!loc) {
      setSelectedLocation(null);
      return;
    }

    setHighlightedLocationId(loc.id);
    setSelectedLocation(loc);

    const track = journeyTrackRef.current;
    if (track) {
      const maxJourneyY = Math.max(0, track.offsetHeight - window.innerHeight);
      if (Math.abs(window.scrollY - maxJourneyY) > 12) {
        window.scrollTo({ top: maxJourneyY, behavior: 'instant' as ScrollBehavior });
        lenisRef.current?.scrollTo(maxJourneyY, { immediate: true });
        setScrollProgress(1);
      }
    }
  }, []);

  const handleBackToLocations = useCallback(() => {
    setSelectedPlot(null);
    setSelectedLocation(null);
  }, []);

  const scrollToElement = useCallback(
    (id: string) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (lenisRef.current) {
        lenisRef.current.scrollTo(el, { duration: reducedMotion ? 0.25 : 1.15 });
      } else {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [reducedMotion]
  );

  const handleNavigate = useCallback(
    (target: HomeNavTarget) => {
      if (target === 'home') {
        setSelectedLocation(null);
        scrollToProgress(0);
        return;
      }
      if (target === 'venture' || target === 'locations') {
        setSelectedLocation(null);
        scrollToProgress(1);
        return;
      }
      scrollToElement(target);
    },
    [scrollToElement, scrollToProgress]
  );

  const handleReplayIntro = useCallback(() => {
    setSelectedPlot(null);
    setSelectedLocation(null);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    lenisRef.current?.scrollTo(0, { immediate: true });
    setScrollProgress(0);
    setHeroRevealed(false);
    setIntroActive(true);
    setIntroKey((k) => k + 1);
  }, []);

  const handleReturnToVenture = useCallback(() => {
    setSelectedPlot(null);
    setReturnToVentureTrigger((c) => c + 1);
  }, []);

  const handleEnquirePlot = useCallback(
    (plot: GisPlot) => {
      setEnquireContext({
        plotNumber: plot.plotNumber,
        propertyTitle: selectedLocation?.ventureTitle || 'Grace SRK Development',
        propertyId: selectedLocation?.id,
      });
      scrollToElement('contact');
    },
    [selectedLocation, scrollToElement]
  );

  const handleOpenVentureMap = useCallback(
    (locationId?: string) => {
      if (locationId && locations.length) {
        const targetLoc = locations.find((l) => l.id === locationId) ?? locations[0];
        setHighlightedLocationId(targetLoc.id);
        setSelectedPlot(null);
        const track = journeyTrackRef.current;
        if (track && lenisRef.current) {
          const maxJourneyY = Math.max(0, track.offsetHeight - window.innerHeight);
          lenisRef.current.scrollTo(maxJourneyY, {
            duration: reducedMotion ? 0.25 : 1.25,
            onComplete: () => {
              setSelectedLocation(targetLoc);
            },
          });
        } else {
          setSelectedLocation(targetLoc);
        }
        return;
      }
      setSelectedLocation(null);
      scrollToProgress(1);
    },
    [locations, reducedMotion, scrollToProgress]
  );

  const pose = telemetry.pose;
  const showNavbar = !introActive;

  useEffect(() => {
    setHomeNav({
      visible: showNavbar,
      isLightSection,
      activeSection,
      onNavigate: handleNavigate,
      onReplayIntro: handleReplayIntro,
    });
  }, [setHomeNav, showNavbar, isLightSection, activeSection, handleNavigate, handleReplayIntro]);

  useEffect(() => {
    if (sectionParam === 'locations') {
      introPlayedInSession = true;
      setIntroActive(false);
      setHeroRevealed(true);
      const timer = window.setTimeout(() => {
        const track = journeyTrackRef.current;
        if (track) {
          const maxJourneyY = Math.max(0, track.offsetHeight - window.innerHeight);
          window.scrollTo({ top: maxJourneyY, behavior: 'instant' as ScrollBehavior });
          lenisRef.current?.scrollTo(maxJourneyY, { immediate: true });
          syncScrollLayout();
        }
        setSearchParams({}, { replace: true });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    if (replayParam === '1') {
      handleReplayIntro();
      setSearchParams({}, { replace: true });
    }
  }, [sectionParam, replayParam, handleReplayIntro, syncScrollLayout, setSearchParams]);

  const showHUD =
    !introActive &&
    !isLightSection &&
    !webGLError &&
    pose.heroVisibility < 0.25 &&
    scrollProgress >= 0.11;

  const tagline = settings?.brand?.tagline || 'Building Better Tomorrow';

  return (
    <div className="home-cinematic-shell min-h-screen bg-[#000000] text-white">
      {/* Scene 1: Pure Black Screen + Soft Radial White Glow + Original Colored Logo */}
      {introActive && (
        <HomeCinematicIntro
          key={introKey}
          reducedMotion={reducedMotion}
          onRevealHero={() => {
            introPlayedInSession = true;
            setHeroRevealed(true);
          }}
          onComplete={() => {
            introPlayedInSession = true;
            setHeroRevealed(true);
            setIntroActive(false);
          }}
        />
      )}

      {/* Primary Continuous Geographical Scroll Journey Track */}
      <section
        id="home"
        ref={journeyTrackRef}
        className="relative h-[680vh] w-full bg-[#000000]"
        aria-label="Sunrise Landscape to Global Earth to GRACE SRK Venture Journey"
      >
        <div
          ref={viewportStageRef}
          className={`pointer-events-none fixed inset-0 z-0 h-screen h-[100dvh] w-full overflow-hidden will-change-transform ${
            heroRevealed || !introActive ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {webGLError ? (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[#050505] px-6 text-center">
              <AlertTriangle className="h-10 w-10 text-[#31C6E8]" />
              <h2 className="mt-4 font-display text-3xl font-semibold text-white">
                3D Geospatial Viewport Unavailable
              </h2>
              <p className="mt-2 max-w-md text-sm text-white/70">{webGLError}</p>
              <button
                type="button"
                onClick={() => scrollToElement('about')}
                className="mt-6 rounded-full bg-[#142F80] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
              >
                Continue to Company Overview
              </button>
            </div>
          ) : (
            <>
              <HomeEarthViewport
                scrollProgress={scrollProgress}
                mapMode="3d"
                locations={locations}
                selectedLocation={selectedLocation}
                highlightedLocationId={highlightedLocationId}
                selectedPlot={selectedPlot}
                reducedMotion={reducedMotion}
                introActive={introActive}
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

              {/* Scene 2: Single Full-Screen Sunrise Aerial Landscape Hero */}
              {(heroRevealed || !introActive) && (
                <HomeHeroOverlay
                  scrollProgress={scrollProgress}
                  heroVisibility={pose.heroVisibility}
                  heroImageUrl="/images/hero-landscape.jpg"
                  tagline={tagline}
                  onScrollToExplore={() => scrollToProgress(0.28)}
                />
              )}

              {!introActive && scrollProgress >= 0.14 && !telemetry.imageryReady && (
                <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-[#050505]/40 backdrop-blur-sm">
                  <div className="flex items-center gap-3 rounded-full border border-white/15 bg-[#050505]/85 px-5 py-2.5 text-xs tracking-wider text-white">
                    <span className="h-2.5 w-2.5 animate-ping rounded-full bg-[#31C6E8]" />
                    Loading Global Experience…
                  </div>
                </div>
              )}

              <HomeJourneyHUD
                visible={showHUD}
                scrollProgress={scrollProgress}
                telemetry={telemetry}
                locations={locations}
                selectedLocation={selectedLocation}
                highlightedLocationId={highlightedLocationId}
                plots={plots}
                loadingPlots={loadingPlots}
                onSelectLocation={handleSelectLocation}
                onBackToLocations={handleBackToLocations}
                onResetView={handleReturnToVenture}
                onJumpToProgress={scrollToProgress}
                onZoomStep={(direction) =>
                  setZoomStepTrigger((prev) => ({ direction, seq: (prev?.seq ?? 0) + 1 }))
                }
                onScrollBelow={() => {
                  setTouchOrbitActive(false);
                  scrollToElement('about');
                }}
                isTouchDevice={isTouchDevice}
                touchOrbitActive={touchOrbitActive}
                onToggleTouchOrbit={() => setTouchOrbitActive((v) => !v)}
              />

              {showHUD && selectedLocation && (
                <HomePlotDetailDrawer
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
        </div>
      </section>

      {/* Scene 4 + Preserved Visakhapatnam Land Showcase */}
      <HomeEditorialSections
        locations={locations}
        enquireContext={enquireContext}
        onOpenVentureMap={handleOpenVentureMap}
      />
    </div>
  );
}
