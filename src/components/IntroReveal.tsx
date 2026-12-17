import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import gsap from 'gsap';

const STRIP_COUNT = 64;
const STRIP_INDICES = Array.from({ length: STRIP_COUNT }, (_, i) => i);

const CURTAIN_LAYERS = [
  { z: 6, isTopSheet: true, bg: '#F7F9FB', delay: 0 },
  { z: 5, isTopSheet: false, bg: '#A6CA45', delay: 0.075 },
  { z: 4, isTopSheet: false, bg: '#20B7D5', delay: 0.145 },
  { z: 3, isTopSheet: false, bg: '#1264A0', delay: 0.215 },
  { z: 2, isTopSheet: false, bg: '#164B78', delay: 0.285 },
  { z: 1, isTopSheet: false, bg: '#1C2733', delay: 0.355 },
];

interface IntroContextValue {
  /** True once curtain layers have started sweeping open so Home Hero can trigger its entrance */
  heroReadyToAnimate: boolean;
  /** Increments when the user clicks Replay Intro */
  introRunId: number;
  replayIntro: () => void;
}

const IntroContext = createContext<IntroContextValue | null>(null);

export function useIntroReveal() {
  const ctx = useContext(IntroContext);
  if (!ctx) {
    throw new Error('useIntroReveal must be used inside IntroProvider');
  }
  return ctx;
}

export function IntroProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const initialIsHome = location.pathname === '/';

  const [isVisible, setIsVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return initialIsHome && !reduced;
  });
  const [heroReadyToAnimate, setHeroReadyToAnimate] = useState<boolean>(() => !initialIsHome);
  const [introRunId, setIntroRunId] = useState<number>(0);

  const preloaderRef = useRef<HTMLDivElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const stripRefs = useRef<(HTMLDivElement | null)[]>([]);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const captionRef = useRef<HTMLParagraphElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  const skipIntro = useCallback(() => {
    const tl = timelineRef.current;
    if (tl) {
      tl.kill();
    }
    setHeroReadyToAnimate(true);
    setIsVisible(false);
    document.documentElement.style.overflow = '';
  }, []);

  const replayIntro = useCallback(() => {
    if (typeof window !== 'undefined') {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        setHeroReadyToAnimate(true);
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setHeroReadyToAnimate(false);
    setIsVisible(true);
    setIntroRunId((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!isVisible) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setHeroReadyToAnimate(true);
      setIsVisible(false);
      return;
    }

    document.documentElement.style.overflow = 'hidden';
    let cancelled = false;
    let tickerFn: (() => void) | null = null;

    const preloadAssets = () =>
      new Promise<void>((resolve) => {
        const img = new Image();
        img.src = '/brand/responsive/logo-stacked-cutout-640w.webp';
        const doneImg = img.complete
          ? Promise.resolve()
          : new Promise<void>((res) => {
              img.onload = () => res();
              img.onerror = () => res();
            });
        const doneFonts = document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve();
        const timeout = new Promise<void>((res) => setTimeout(res, 1100));
        Promise.race([Promise.all([doneImg, doneFonts]), timeout]).then(() => resolve());
      });

    const ctx = gsap.context(() => {
      const boxEl = boxRef.current;
      const ribbonEl = ribbonRef.current;
      if (!boxEl || !ribbonEl) return;

      const pose = {
        alpha: 0,
        scale: 0.64,
        tilt: -74,
        rise: 0.06,
        bend: 1.8,
        fold: 0.95,
        wave: 0.34,
        phase: 0,
        shine: 0,
      };

      const drawLogoRibbon = () => {
        const width = boxEl.offsetWidth;
        if (!width) return;
        const stripWidth = width / STRIP_COUNT;
        const angles: number[] = [];
        const centers: { x: number; z: number }[] = [];
        let x = 0;
        let z = 0;

        for (let i = 0; i < STRIP_COUNT; i++) {
          const along = (i + 0.5) / STRIP_COUNT;
          const crease = gsap.utils.clamp(0, 1, (along - 0.22) / 0.18);
          const angle =
            pose.bend * (along - 0.5) +
            pose.fold * crease * crease * (3 - 2 * crease) +
            pose.wave * Math.sin(2 * Math.PI * (1.95 * along - pose.phase));
          angles.push(angle);
          centers.push({
            x: x + (Math.cos(angle) * stripWidth) / 2,
            z: z + (Math.sin(angle) * stripWidth) / 2,
          });
          x += Math.cos(angle) * stripWidth;
          z += Math.sin(angle) * stripWidth;
        }

        const shiftX = (width - x) / 2;
        const middleZ = centers[STRIP_COUNT / 2].z;
        const baseTransform = `translateY(${pose.rise * width}px) rotateX(${pose.tilt}deg) scale3d(${pose.scale}, ${pose.scale}, ${pose.alpha < 1 ? 0.001 : 1})`;

        stripRefs.current.forEach((stripEl, i) => {
          if (!stripEl) return;
          const facing = Math.cos(angles[i]);
          const moveX = centers[i].x + shiftX - width / 2;
          stripEl.style.transform = `${baseTransform} translate3d(${moveX}px, 0, ${
            centers[i].z - middleZ
          }px) rotateY(${-angles[i]}rad) translateX(${width / 2 - (i + 0.5) * stripWidth}px)`;
          stripEl.style.setProperty(
            '--light',
            String(Math.max(0.24, facing < 0 ? -facing : 1 - 0.45 * (1 - facing)))
          );
          stripEl.classList.toggle('is-flipped', facing < 0);
        });

        const order = [...STRIP_INDICES].sort((a, b) => centers[a].z - centers[b].z);
        order.forEach((stripIndex, zOrder) => {
          const stripEl = stripRefs.current[stripIndex];
          if (stripEl) stripEl.style.zIndex = String(zOrder);
        });

        ribbonEl.style.opacity = String(pose.alpha);
        ribbonEl.style.setProperty('--shine', String(pose.shine));
      };

      tickerFn = drawLogoRibbon;

      // Reset panels to initial covered state cleanly (important for Replay)
      panelRefs.current.forEach((p) => {
        if (p) gsap.set(p, { yPercent: 0 });
      });
      if (captionRef.current) {
        gsap.set(captionRef.current, { opacity: 0, y: 10 });
      }

      const tl = gsap.timeline({
        paused: true,
        onComplete: () => {
          if (tickerFn) gsap.ticker.remove(tickerFn);
          document.documentElement.style.overflow = '';
          setIsVisible(false);
        },
      });
      timelineRef.current = tl;

      // Phase 1: 3D 64-strip ribbon unfold + diagonal architectural sheen
      tl.call(() => gsap.ticker.add(drawLogoRibbon), undefined, 0.08)
        .to(pose, { alpha: 1, duration: 0.24, ease: 'none' }, 0.08)
        .to(pose, { scale: 1, duration: 0.85, ease: 'back.out(2.3)' }, 0.08)
        .to(pose, { tilt: 0, duration: 0.85, ease: 'back.out(2.0)' }, 0.08)
        .to(pose, { rise: 0, duration: 0.85, ease: 'power3.out' }, 0.08)
        .to(pose, { phase: 0.55, duration: 1.75, ease: 'none' }, 0.08)
        .to(pose, { shine: 1, duration: 0.95, ease: 'power1.inOut' }, 0.15)
        .to(pose, { fold: 0, duration: 0.65, ease: 'sine.inOut' }, 0.34)
        .to(pose, { bend: -1.15, duration: 0.65, ease: 'sine.inOut' }, 0.34)
        .to(pose, { wave: 0, duration: 1.55, ease: 'elastic.out(1, 0.45)' }, 0.34)
        .to(pose, { bend: 0, duration: 0.38, ease: 'sine.inOut' }, 0.98)
        .to(
          captionRef.current,
          { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' },
          0.95
        )
        .call(() => {
          if (tickerFn) gsap.ticker.remove(tickerFn);
        }, undefined, 2.05);

      // Phase 2: Stacked curved-bottom Grace SRK palette curtain sweep
      CURTAIN_LAYERS.forEach((layer, index) => {
        const panelEl = panelRefs.current[index];
        if (!panelEl) return;
        tl.to(
          panelEl,
          {
            yPercent: -104,
            duration: 0.92 + index * 0.02,
            ease: 'power3.inOut',
          },
          2.05 + layer.delay
        );
      });

      // Trigger Hero masked typography reveal right as final curtains clear the viewport
      tl.call(() => setHeroReadyToAnimate(true), undefined, 2.55);

      preloadAssets().then(() => {
        if (!cancelled) {
          drawLogoRibbon();
          tl.play();
        }
      });
    }, preloaderRef);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') skipIntro();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
      if (tickerFn) gsap.ticker.remove(tickerFn);
      document.documentElement.style.overflow = '';
      ctx.revert();
    };
  }, [isVisible, introRunId, skipIntro]);

  return (
    <IntroContext.Provider value={{ heroReadyToAnimate, introRunId, replayIntro }}>
      {isVisible && (
        <div
          ref={preloaderRef}
          className="fixed inset-0 z-[100] select-none"
          aria-label="Grace SRK Builders and Developers introduction"
          role="region"
        >
          {CURTAIN_LAYERS.map((layer, idx) => (
            <div
              key={layer.z}
              ref={(el) => {
                panelRefs.current[idx] = el;
              }}
              style={{
                zIndex: layer.z,
                backgroundColor: layer.isTopSheet ? undefined : layer.bg,
              }}
              className={`gsrk-curve-bottom absolute top-0 left-0 w-full h-[calc(100%+clamp(46px,9.8vw,150px))] ${
                layer.isTopSheet
                  ? 'gsrk-sheet-grid grid place-items-center pb-[clamp(46px,9.8vw,150px)]'
                  : ''
              }`}
            >
              {layer.isTopSheet && (
                <div className="flex flex-col items-center justify-center gap-6 px-4">
                  <div ref={boxRef} className="gsrk-ribbon-box">
                    <div ref={ribbonRef} className="gsrk-ribbon">
                      {STRIP_INDICES.map((stripIdx) => (
                        <div
                          key={stripIdx}
                          ref={(el) => {
                            stripRefs.current[stripIdx] = el;
                          }}
                          style={{ '--i': stripIdx } as React.CSSProperties}
                          className="gsrk-strip"
                        >
                          <div className="gsrk-ink" />
                          <div className="gsrk-shine" />
                          <div className="gsrk-back" />
                        </div>
                      ))}
                    </div>
                  </div>

                  <p
                    ref={captionRef}
                    className="text-[11px] sm:text-[12px] font-semibold uppercase tracking-[0.22em] text-[#164B78]/85 text-center opacity-0"
                  >
                    Visakhapatnam · Plotted Land Developments
                  </p>
                </div>
              )}
            </div>
          ))}

          {/* Unobtrusive Skip button */}
          <button
            type="button"
            onClick={skipIntro}
            className="fixed bottom-6 right-6 z-[110] px-3.5 py-1.5 bg-white/90 hover:bg-white text-[#164B78] border border-[#1264A0]/25 text-[11px] font-semibold uppercase tracking-[0.14em] rounded-[2px] shadow-sm transition-colors cursor-pointer"
          >
            Skip Intro
          </button>
        </div>
      )}

      {children}
    </IntroContext.Provider>
  );
}
