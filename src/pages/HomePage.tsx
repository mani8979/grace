import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/all';
import Lenis from 'lenis';
import { AlertTriangle, CalendarCheck, Phone } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { siteConfig } from '../config/siteConfig';
import type { GisPlot } from '../gis/types';
import { usePageMeta } from '../utils/usePageMeta';
import type { EnquiryType } from '../components/EnquiryForm';
import { useWhatsApp } from '../components/WhatsAppWidget';
import { WhatsAppBrandIcon } from '../components/SocialChannelButtons';
import { HomeCinematicIntro } from '../components/home/HomeCinematicIntro';
import { HomeEditorialSections } from '../components/home/HomeEditorialSections';
import { HeroCloudTransition } from '../components/home/HeroCloudTransition';
import { HomeHeroOverlay } from '../components/home/HomeHeroOverlay';
import { HomeJourneyHUD } from '../components/home/HomeJourneyHUD';
import { useNavbarBridge, type HomeNavTarget } from '../components/Navbar';
import { HomePlotDetailDrawer } from '../components/home/HomePlotDetailDrawer';
import {
  CLOUD_WIPE_END_P,
  HERO_SCROLL_PROGRESS,
  buildHomeCorridorPins,
  sampleHomeCameraJourney,
  type HomeCorridorPin,
  type TelemetryState,
} from '../components/home/homeJourneyConfig';

const HomeEarthViewport = lazy(() =>
  import('../components/home/HomeEarthViewport').then((m) => ({ default: m.HomeEarthViewport }))
);

gsap.registerPlugin(ScrollTrigger);

let introPlayedInSession = false;

export function HomePage() {
  usePageMeta({
    title: 'Grace SRK Builders & Developers | Residential Plots & 3D Geospatial Experience',
    description:
      'Explore thoughtfully planned residential plots and land developments across Visakhapatnam (Vizag), Andhra Pradesh through Grace SRK interactive 3D Earth & layout maps.',
  });

  const navigate = useNavigate();
  const { properties, settings } = useSiteData();
  const { openWhatsApp } = useWhatsApp();
  const { setHomeNav } = useNavbarBridge();
  const [searchParams, setSearchParams] = useSearchParams();
  const locations = useMemo(() => buildHomeCorridorPins(properties), [properties]);

  const sectionParam = searchParams.get('section');
  const replayParam = searchParams.get('replayIntro');
  const initialSkipForSection = sectionParam === 'locations';

  const journeyTrackRef = useRef<HTMLElement | null>(null);
  const viewportStageRef = useRef<HTMLDivElement | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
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
  const [mobileEnquiryType, setMobileEnquiryType] = useState<EnquiryType>('Plot Enquiry');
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

  // Defer heavy Cesium 3D globe initialization until intro finishes (idle/interaction)
  // so initial Hero paint, FCP, and LCP are never blocked by WebGL shaders or ArcGIS tiles.
  useEffect(() => {
    if (earthMounted || introActive) return;

    const mountNow = () => setEarthMounted(true);
    window.addEventListener('wheel', mountNow, { passive: true, once: true });
    window.addEventListener('touchstart', mountNow, { passive: true, once: true });

    let idleId: number | undefined;
    let timerId: number | undefined;
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(mountNow, { timeout: 1200 });
    } else {
      timerId = window.setTimeout(mountNow, 650);
    }

    return () => {
      window.removeEventListener('wheel', mountNow);
      window.removeEventListener('touchstart', mountNow);
      if (idleId !== undefined && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [earthMounted, introActive]);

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

  const measureScrollMetrics = useCallback(() => {
    const track = journeyTrackRef.current;
    if (!track) return;
    const viewH = viewportStageRef.current?.clientHeight || window.innerHeight;
    const maxJourneyY = Math.max(1, track.offsetHeight - viewH);
    scrollMetricsRef.current = { viewH, maxJourneyY };
    lastSyncScrollYRef.current = -1;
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

  // Lenis Smooth Scroll + GSAP ScrollTrigger Bidirectional Synchronization
  useEffect(() => {
    const lenis = new Lenis({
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

    const handleNativeScroll = () => syncScrollLayout();
    const handleResize = () => {
      measureScrollMetrics();
      syncScrollLayout();
    };
    const refreshTrigger = () => {
      measureScrollMetrics();
      ScrollTrigger.refresh();
      syncScrollLayout();
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            measureScrollMetrics();
            syncScrollLayout();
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
    document.fonts?.ready?.then(refreshTrigger);
    measureScrollMetrics();
    syncScrollLayout();

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', handleNativeScroll);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('grace:scroll-trigger-refresh', refreshTrigger);
      window.removeEventListener('load', refreshTrigger);
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, measureScrollMetrics, syncScrollLayout]);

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

  const handleEnquirePlot = useCallback(
    (plot: GisPlot) => {
      const params = new URLSearchParams({
        intent: 'plot-enquiry',
      });
      if (selectedLocation?.slug) params.set('project', selectedLocation.slug);
      if (plot.plotNumber) params.set('plot', plot.plotNumber);
      navigate(`/contact?${params.toString()}`);
    },
    [navigate, selectedLocation]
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
      const timer = window.setTimeout(() => {
        scrollToProgress(1);
        setSearchParams({}, { replace: true });
      }, 80);
      return () => window.clearTimeout(timer);
    }
    if (replayParam === '1') {
      handleReplayIntro();
      setSearchParams({}, { replace: true });
    }
  }, [sectionParam, replayParam, scrollToProgress, handleReplayIntro, setSearchParams]);

  const showHUD =
    !introActive &&
    !isLightSection &&
    !webGLError &&
    scrollProgress >= CLOUD_WIPE_END_P + 0.01;

  const tagline = settings?.brand?.tagline || 'Building Better Tomorrow';
  const contactPhone = settings?.contact?.phone || siteConfig.contact.phone;
  const contactPhoneHref = contactPhone ? `tel:${contactPhone.replace(/[^+\d]/g, '')}` : null;
  const whatsappDefault =
    settings?.contact?.whatsappDefaultMessage || siteConfig.whatsapp.defaultMessage;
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
        className="relative h-[410vh] w-full bg-[#000000]"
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
              )}

              {/* Scene 2: Single Full-Screen Sunrise Aerial Landscape Hero */}
              <HomeHeroOverlay
                scrollProgress={scrollProgress}
                heroVisibility={heroVisibility}
                heroImageUrl="/images/hero-sunrise-clouds.jpg"
                tagline={tagline}
                cloudsActive={!introActive}
                onScrollToExplore={() => scrollToProgress(1.0)}
              />

              {/* Scroll-controlled Left + Right converging clouds merging then descending downward */}
              {!introActive && <HeroCloudTransition triggerSelector="#home" />}

              <HomeJourneyHUD
                visible={showHUD}
                contained
                topPaddingClass="pt-[76px] sm:pt-24"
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
                  scrollToElement('showcase');
                }}
                isTouchDevice={isTouchDevice}
                touchOrbitActive={touchOrbitActive}
                onToggleTouchOrbit={() => setTouchOrbitActive((v) => !v)}
              />

              {showHUD && selectedLocation && (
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
        </div>
      </section>

      {/* Preserved Visakhapatnam Land Showcase + Minimal Footer */}
      <HomeEditorialSections defaultEnquiryType={mobileEnquiryType} />

      {/* Sticky Mobile Action Bar (appears when Showcase rises after Globe view; disappears back at Globe) */}
      <div
        aria-label="Mobile quick actions"
        aria-hidden={!isMobileActionBarVisible}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-[#D4DDE7] bg-white/95 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(22,75,120,0.14)] backdrop-blur-md transition-all duration-300 ease-out md:hidden ${
          isMobileActionBarVisible
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          {contactPhoneHref ? (
            <a
              href={contactPhoneHref}
              tabIndex={isMobileActionBarVisible ? 0 : -1}
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#1264A0]/30 bg-[#F7F9FB] px-2.5 py-2 font-sans text-[12.5px] font-semibold text-[#164B78] transition-colors active:scale-[0.98]"
            >
              <Phone className="h-4 w-4 shrink-0 text-[#1264A0]" />
              <span>Call</span>
            </a>
          ) : (
            <button
              type="button"
              tabIndex={isMobileActionBarVisible ? 0 : -1}
              onClick={() => {
                setMobileEnquiryType('Plot Enquiry');
                scrollToElement('contact');
              }}
              className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#1264A0]/30 bg-[#F7F9FB] px-2.5 py-2 font-sans text-[12.5px] font-semibold text-[#164B78] transition-colors active:scale-[0.98]"
            >
              <Phone className="h-4 w-4 shrink-0 text-[#1264A0]" />
              <span>Call</span>
            </button>
          )}

          <button
            type="button"
            tabIndex={isMobileActionBarVisible ? 0 : -1}
            onClick={() => openWhatsApp(whatsappDefault, 'Mobile Showcase Sticky Bar')}
            className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#25D366]/45 bg-[#F2FBF5] px-2.5 py-2 font-sans text-[12.5px] font-semibold text-[#125C2E] transition-colors active:scale-[0.98]"
          >
            <WhatsAppBrandIcon className="h-[18px] w-[18px] shrink-0" />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            tabIndex={isMobileActionBarVisible ? 0 : -1}
            onClick={() => {
              setMobileEnquiryType('Site Visit');
              scrollToElement('contact-enquiry-card');
            }}
            className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1264A0] px-2.5 py-2 font-sans text-[12.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#164B78] active:scale-[0.98]"
          >
            <CalendarCheck className="h-4 w-4 shrink-0" />
            <span>Book Visit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
