import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import type Lenis from 'lenis';
import { AlertTriangle } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import type { GisPlot } from '../gis/types';
import { usePageMeta } from '../utils/usePageMeta';
import { notifyRouteLeaving } from '../utils/routePreload';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { MobileQuickActionBar } from '../components/MobileQuickActionBar';
import { HomeCinematicIntro } from '../components/home/HomeCinematicIntro';
import { HomeEditorialSections } from '../components/home/HomeEditorialSections';
import { HomeHeroOverlay } from '../components/home/HomeHeroOverlay';
import { HomeJourneyHUD } from '../components/home/HomeJourneyHUD';
import { useNavbarBridge, type HomeNavTarget } from '../components/Navbar';
import {
  CLOUD_WIPE_END_P,
  HERO_SCROLL_PROGRESS,
  buildHomeCorridorPins,
  sampleHomeCameraJourney,
  type HomeCorridorPin,
  type TelemetryState,
} from '../components/home/homeJourneyConfig';

const HeroCloudTransition = lazyWithRetry(() =>
  import('../components/home/HeroCloudTransition').then((m) => ({
    default: m.HeroCloudTransition,
  }))
);
const HomeEarthViewport = lazyWithRetry(() =>
  import('../components/home/HomeEarthViewport').then((m) => ({ default: m.HomeEarthViewport }))
);
const HomePlotDetailDrawer = lazyWithRetry(() =>
  import('../components/home/HomePlotDetailDrawer').then((m) => ({ default: m.HomePlotDetailDrawer }))
);

let introPlayedInSession = false;

export function HomePage() {
  usePageMeta({
    title: 'Grace SRK Builders & Developers | Residential Plots & 3D Geospatial Experience',
    description:
      'Explore thoughtfully planned residential plots and land developments across Visakhapatnam (Vizag), Andhra Pradesh through Grace SRK interactive 3D Earth & layout maps.',
  });

  const navigate = useNavigate();
  const { properties, settings } = useSiteData();
  const { setHomeNav } = useNavbarBridge();
  const [searchParams, setSearchParams] = useSearchParams();
  const earthPinLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of settings?.home?.earthPinLabels || []) {
      if (item?.propertyId && item?.label?.trim()) {
        map[String(item.propertyId)] = item.label.trim();
      }
    }
    return map;
  }, [settings?.home?.earthPinLabels]);
  const locations = useMemo(
    () => buildHomeCorridorPins(properties, earthPinLabelMap),
    [properties, earthPinLabelMap]
  );
  const earthCopy = useMemo(
    () => ({
      badgeLabel: settings?.home?.earthBadgeLabel,
      locationsLabel: settings?.home?.earthLocationsLabel,
      hintText: settings?.home?.earthHintText,
      loadButtonPrefix: settings?.home?.earthLoadButtonPrefix,
      backButtonLabel: settings?.home?.earthBackButtonLabel,
      detailsButtonLabel: settings?.home?.earthDetailsButtonLabel,
      exploreBelowLabel: settings?.home?.earthExploreBelowLabel,
    }),
    [settings?.home]
  );

  const sectionParam = searchParams.get('section');
  const replayParam = searchParams.get('replayIntro');
  const initialSkipForSection = sectionParam === 'locations';

  const journeyTrackRef = useRef<HTMLElement | null>(null);
  const viewportStageRef = useRef<HTMLDivElement | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const scrollTriggerRefreshRef = useRef<(() => void) | null>(null);
  const scrollMetricsRef = useRef<{ viewH: number; maxJourneyY: number }>({
    viewH: 900,
    maxJourneyY: 1,
  });
  const lastSyncScrollYRef = useRef<number>(-1);
  const lastStageTransformRef = useRef<string>('');
  const lastStageVisibilityRef = useRef<string>('');

  const [reducedMotion, setReducedMotion] = useState(false);
  const [introKey, setIntroKey] = useState(0);
  const [introActive, setIntroActive] = useState(
    () => !introPlayedInSession && !initialSkipForSection
  );
  const [earthMounted, setEarthMounted] = useState(() => initialSkipForSection);

  const [scrollProgress, setScrollProgress] = useState(HERO_SCROLL_PROGRESS);
  const [isStageOffscreen, setIsStageOffscreen] = useState(false);
  const [isLightSection, setIsLightSection] = useState(false);
  const [showMobileActionBar, setShowMobileActionBar] = useState(false);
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

  // Defer heavy Cesium 3D globe initialization strictly until real scroll/navigation intent
  // so initial Hero paint, FCP, LCP, TBT, and initial bundle weight remain fast without blocking.
  useEffect(() => {
    if (earthMounted) return;

    if (window.scrollY > 2) {
      setEarthMounted(true);
      return;
    }

    const mountNow = () => setEarthMounted(true);
    const onScroll = () => {
      if (window.scrollY > 2) mountNow();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'End' || e.key === ' ') {
        mountNow();
      }
    };

    window.addEventListener('wheel', mountNow, { passive: true, once: true });
    window.addEventListener('touchstart', mountNow, { passive: true, once: true });
    window.addEventListener('touchmove', mountNow, { passive: true, once: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });

    return () => {
      window.removeEventListener('wheel', mountNow);
      window.removeEventListener('touchstart', mountNow);
      window.removeEventListener('touchmove', mountNow);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [earthMounted]);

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
    let rafId = 0;
    if (introActive || touchOrbitActive) {
      if (introActive) {
        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';
      }
      lenisRef.current?.stop();
    } else {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      lenisRef.current?.start();
      rafId = window.requestAnimationFrame(() => {
        scrollTriggerRefreshRef.current?.();
      });
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [introActive, touchOrbitActive]);

  useEffect(() => {
    if (!touchOrbitActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTouchOrbitActive(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [touchOrbitActive]);

  const measureScrollMetrics = useCallback((): boolean => {
    const track = journeyTrackRef.current;
    if (!track) return false;
    const viewH = viewportStageRef.current?.clientHeight || window.innerHeight;
    const maxJourneyY = Math.max(1, track.offsetHeight - viewH);
    const prev = scrollMetricsRef.current;
    if (prev.viewH === viewH && prev.maxJourneyY === maxJourneyY) {
      return false;
    }
    scrollMetricsRef.current = { viewH, maxJourneyY };
    lastSyncScrollYRef.current = -1;
    return true;
  }, []);

  const syncScrollLayout = useCallback((explicitY?: number) => {
    if (!journeyTrackRef.current) return;
    const { viewH, maxJourneyY } = scrollMetricsRef.current;
    const y = typeof explicitY === 'number' ? explicitY : window.scrollY;
    if (lastSyncScrollYRef.current >= 0 && Math.abs(y - lastSyncScrollYRef.current) < 0.25) {
      return;
    }
    lastSyncScrollYRef.current = y;

    const progress = Math.max(0, Math.min(1, y / maxJourneyY));
    if (progress > 0.004) {
      setEarthMounted((prev) => (prev ? prev : true));
    }
    setScrollProgress((prev) => (Math.abs(prev - progress) < 0.0004 ? prev : progress));
    if (progress < 0.82) {
      setTouchOrbitActive((prev) => (prev ? false : prev));
    }

    const stage = viewportStageRef.current;
    if (stage) {
      const exitOffset = Math.min(0, maxJourneyY - y);
      const offScreen = y >= maxJourneyY + viewH + 16;
      const nextTransform = exitOffset < 0 ? `translate3d(0, ${exitOffset}px, 0)` : 'none';
      const nextVisibility = offScreen ? 'hidden' : 'visible';
      if (lastStageTransformRef.current !== nextTransform) {
        stage.style.transform = nextTransform;
        lastStageTransformRef.current = nextTransform;
      }
      if (lastStageVisibilityRef.current !== nextVisibility) {
        stage.style.visibility = nextVisibility;
        lastStageVisibilityRef.current = nextVisibility;
      }
      setIsStageOffscreen((prev) => (prev === offScreen ? prev : offScreen));
    }

    const inEditorial = y > maxJourneyY + viewH * 0.45;
    const inShowcaseBelowGlobe = y > maxJourneyY + viewH * 0.22;
    setIsLightSection((prev) => (prev === inEditorial ? prev : inEditorial));
    setShowMobileActionBar((prev) => (prev === inShowcaseBelowGlobe ? prev : inShowcaseBelowGlobe));
    setActiveSection((prev) => (prev === 'home' ? prev : 'home'));
  }, []);

  const [scrollEngineReady, setScrollEngineReady] = useState(
    () => introPlayedInSession || initialSkipForSection
  );

  // Activate smooth-scroll engine once initial intro completes (or immediately if skipped)
  useEffect(() => {
    if (!introActive && !scrollEngineReady) {
      setScrollEngineReady(true);
    }
  }, [introActive, scrollEngineReady]);

  // Warm scroll engine chunks shortly after first paint so transition & scrolling stay seamless
  useEffect(() => {
    if (!introActive) return;
    const warmTimer = window.setTimeout(() => {
      void import('lenis');
      void import('../utils/gsapSetup').then((m) => m.ensureGsapPlugins());
      void import('../components/home/HeroCloudTransition');
    }, 350);
    return () => window.clearTimeout(warmTimer);
  }, [introActive]);

  // Lenis Smooth Scroll + GSAP ScrollTrigger Bidirectional Synchronization
  useEffect(() => {
    if (!scrollEngineReady) return;

    let cancelled = false;
    let cleanup: (() => void) | null = null;

    void Promise.all([
      import('lenis'),
      import('gsap/ScrollTrigger'),
      import('../utils/gsapSetup'),
    ]).then(([{ default: LenisCtor }, { ScrollTrigger }, { ensureGsapPlugins }]) => {
      if (cancelled) return;
      ensureGsapPlugins();
      scrollTriggerRefreshRef.current = () => ScrollTrigger.refresh();

      const lenis = new LenisCtor({
        duration: reducedMotion ? 0.35 : 1.55,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 0.9,
        touchMultiplier: 1.4,
        anchors: true,
      });
      lenisRef.current = lenis;
      if (introActive) lenis.stop();

      lenis.on('scroll', (ev: { scroll?: number }) => {
        ScrollTrigger.update();
        syncScrollLayout(typeof ev?.scroll === 'number' ? ev.scroll : undefined);
      });

      const tick = (time: number) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      let refreshRaf = 0;
      let obsStageH = scrollMetricsRef.current.viewH;
      let obsTrackH = obsStageH + scrollMetricsRef.current.maxJourneyY;
      const handleNativeScroll = () => syncScrollLayout();
      const handleResize = () => {
        if (refreshRaf) return;
        refreshRaf = window.requestAnimationFrame(() => {
          refreshRaf = 0;
          measureScrollMetrics();
          syncScrollLayout();
        });
      };
      const refreshTrigger = () => {
        if (refreshRaf) return;
        refreshRaf = window.requestAnimationFrame(() => {
          refreshRaf = 0;
          if (measureScrollMetrics()) {
            ScrollTrigger.refresh();
          }
          syncScrollLayout();
        });
      };

      const resizeObserver =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver((entries) => {
              for (const entry of entries) {
                if (entry.target === viewportStageRef.current && entry.contentRect.height > 0) {
                  obsStageH = entry.contentRect.height;
                } else if (entry.target === journeyTrackRef.current && entry.contentRect.height > 0) {
                  obsTrackH = entry.contentRect.height;
                }
              }
              if (refreshRaf) return;
              refreshRaf = window.requestAnimationFrame(() => {
                refreshRaf = 0;
                const nextMax = Math.max(1, obsTrackH - obsStageH);
                const prev = scrollMetricsRef.current;
                if (prev.viewH !== obsStageH || prev.maxJourneyY !== nextMax) {
                  scrollMetricsRef.current = { viewH: obsStageH, maxJourneyY: nextMax };
                  lastSyncScrollYRef.current = -1;
                }
                syncScrollLayout();
              });
            })
          : null;
      if (resizeObserver) {
        if (journeyTrackRef.current) resizeObserver.observe(journeyTrackRef.current);
        if (viewportStageRef.current) resizeObserver.observe(viewportStageRef.current);
      }

      window.addEventListener('scroll', handleNativeScroll, { passive: true });
      window.addEventListener('resize', handleResize, { passive: true });
      window.addEventListener('grace:scroll-trigger-refresh', refreshTrigger);
      window.addEventListener('load', refreshTrigger);
      const onRouteLeaving = () => lenis.stop();
      window.addEventListener('grace:route-leaving', onRouteLeaving);
      document.fonts?.ready?.then(refreshTrigger);
      const initialMeasureRaf = window.requestAnimationFrame(() => {
        measureScrollMetrics();
        syncScrollLayout();
      });

      cleanup = () => {
        scrollTriggerRefreshRef.current = null;
        window.cancelAnimationFrame(initialMeasureRaf);
        if (refreshRaf) window.cancelAnimationFrame(refreshRaf);
        resizeObserver?.disconnect();
        window.removeEventListener('scroll', handleNativeScroll);
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('grace:scroll-trigger-refresh', refreshTrigger);
        window.removeEventListener('load', refreshTrigger);
        window.removeEventListener('grace:route-leaving', onRouteLeaving);
        gsap.ticker.remove(tick);
        lenis.stop();
        lenis.destroy();
        lenisRef.current = null;
      };
    });

    return () => {
      cancelled = true;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollEngineReady, reducedMotion, measureScrollMetrics, syncScrollLayout]);

  const scrollToProgress = useCallback(
    (targetProgress: number) => {
      const track = journeyTrackRef.current;
      if (!track) return;
      setEarthMounted(true);
      const maxJourneyY = Math.max(0, track.offsetHeight - window.innerHeight);
      const targetY = Math.max(0, Math.min(1, targetProgress)) * maxJourneyY;
      setSelectedPlot(null);
      if (targetProgress < 0.9) {
        setSelectedLocation(null);
      }
      if (lenisRef.current) {
        lenisRef.current.scrollTo(targetY, {
          duration: reducedMotion ? 0.3 : 1.85,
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
    setIntroActive(true);
    setIntroKey((k) => k + 1);
  }, []);

  const handleReturnToVenture = useCallback(() => {
    setSelectedPlot(null);
    setReturnToVentureTrigger((c) => c + 1);
  }, []);

  const openPlotContactIntent = useCallback(
    (plot: GisPlot, intent: 'plot-enquiry' | 'site-visit') => {
      const params = new URLSearchParams({ intent });
      if (selectedLocation?.slug) params.set('project', selectedLocation.slug);
      if (plot.plotNumber) params.set('plot', plot.plotNumber);
      notifyRouteLeaving();
      navigate(`/contact?${params.toString()}`);
    },
    [navigate, selectedLocation]
  );

  const handleEnquirePlot = useCallback(
    (plot: GisPlot) => openPlotContactIntent(plot, 'plot-enquiry'),
    [openPlotContactIntent]
  );

  const handleScheduleSiteVisit = useCallback(
    (plot: GisPlot) => openPlotContactIntent(plot, 'site-visit'),
    [openPlotContactIntent]
  );

  const heroVisibility = useMemo(
    () => sampleHomeCameraJourney(scrollProgress).heroVisibility,
    [scrollProgress]
  );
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
      setEarthMounted(true);
      const raf = window.requestAnimationFrame(() => {
        const track = journeyTrackRef.current;
        const viewH = viewportStageRef.current?.clientHeight || window.innerHeight;
        const targetY = track ? Math.max(0, track.offsetHeight - viewH) : 0;
        measureScrollMetrics();
        window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
        lenisRef.current?.scrollTo(targetY, { immediate: true });
        syncScrollLayout(targetY);
        setSearchParams({}, { replace: true });
      });
      return () => window.cancelAnimationFrame(raf);
    }
    if (replayParam === '1') {
      handleReplayIntro();
      setSearchParams({}, { replace: true });
    }
  }, [sectionParam, replayParam, measureScrollMetrics, syncScrollLayout, handleReplayIntro, setSearchParams]);

  const showHUD =
    !introActive &&
    !isLightSection &&
    !webGLError &&
    scrollProgress >= CLOUD_WIPE_END_P + 0.01;

  const tagline = settings?.brand?.tagline || 'Building Better Tomorrow';
  const heroImageUrl = settings?.home?.heroBgImage || '/images/hero-sunrise-clouds.jpg';
  const heroScrollLabel = settings?.home?.heroScrollLabel || 'Scroll to Explore';
  const isMobileActionBarVisible = showMobileActionBar && !introActive && !webGLError;

  return (
    <div className="home-cinematic-shell min-h-screen bg-[#000000] text-white">
      {/* Scene 1: Pure Black Screen + Soft Radial White Glow + Original Colored Logo */}
      {introActive && (
        <HomeCinematicIntro
          key={introKey}
          reducedMotion={reducedMotion}
          onRevealHero={() => {
            introPlayedInSession = true;
          }}
          onComplete={() => {
            introPlayedInSession = true;
            setIntroActive(false);
          }}
        />
      )}

      {/* Cloud Immersion Scroll Transition Directly to Visakhapatnam Lands */}
      <section
        id="home"
        ref={journeyTrackRef}
        className="relative h-[240vh] w-full bg-[#000000] sm:h-[340vh] lg:h-[410vh]"
        aria-label="Sunrise Horizon Through Clouds to Visakhapatnam Lands"
      >
        <div
          ref={viewportStageRef}
          className="pointer-events-none fixed inset-0 z-0 h-screen h-[100dvh] w-full overflow-hidden opacity-100"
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
                onClick={() => scrollToElement('showcase')}
                className="mt-6 rounded-full bg-[#142F80] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
              >
                Explore Vizag Showcase
              </button>
            </div>
          ) : (
            <>
              {earthMounted && (
                <AppErrorBoundary compact fallbackTitle="3D Earth Preview Paused">
                  <Suspense fallback={null}>
                    <HomeEarthViewport
                      scrollProgress={scrollProgress}
                      mapMode="3d"
                      locations={locations}
                      selectedLocation={selectedLocation}
                      highlightedLocationId={highlightedLocationId}
                      selectedPlot={selectedPlot}
                      reducedMotion={reducedMotion}
                      introActive={introActive}
                      isStageActive={!introActive && !isStageOffscreen}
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
                  </Suspense>
                </AppErrorBoundary>
              )}

              {/* Scene 2: Single Full-Screen Sunrise Aerial Landscape Hero */}
              <HomeHeroOverlay
                scrollProgress={scrollProgress}
                heroVisibility={heroVisibility}
                heroImageUrl={heroImageUrl}
                tagline={tagline}
                scrollLabel={heroScrollLabel}
                cloudsActive={!introActive}
                onScrollToExplore={() => scrollToProgress(1.0)}
              />

              {/* Scroll-controlled Left + Right converging clouds merging then descending downward */}
              {!introActive && (
                <Suspense fallback={null}>
                  <HeroCloudTransition triggerSelector="#home" />
                </Suspense>
              )}

              <HomeJourneyHUD
                visible={showHUD}
                contained
                topPaddingClass="pt-[76px] sm:pt-24"
                scrollProgress={scrollProgress}
                telemetry={telemetry}
                locations={locations}
                earthCopy={earthCopy}
                statusColors={selectedLocation?.project?.ventureGeo?.statusColors || null}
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
                  scrollToElement('showcase');
                }}
                isTouchDevice={isTouchDevice}
                touchOrbitActive={touchOrbitActive}
                onToggleTouchOrbit={() => setTouchOrbitActive((v) => !v)}
              />

              {showHUD && selectedLocation && (
                <Suspense fallback={null}>
                  <HomePlotDetailDrawer
                    contained
                    plot={selectedPlot}
                    ventureTitle={selectedLocation.ventureTitle}
                    ventureSlug={selectedLocation.slug}
                    onClose={() => setSelectedPlot(null)}
                    onReturnToVenture={handleReturnToVenture}
                    onEnquirePlot={handleEnquirePlot}
                    onScheduleSiteVisit={handleScheduleSiteVisit}
                  />
                </Suspense>
              )}
            </>
          )}
        </div>
      </section>

      {/* Preserved Visakhapatnam Land Showcase + Office Location + Minimal Footer */}
      <HomeEditorialSections />

      {/* Sticky Mobile Action Bar (appears when Showcase rises after Globe view; hidden over cloud scroll animation) */}
      <MobileQuickActionBar
        visible={isMobileActionBarVisible}
        onCallFallback={() => scrollToElement('contact')}
      />
    </div>
  );
}
