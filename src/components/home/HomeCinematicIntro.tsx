import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { HomeLogoBloomBackdrop } from './HomeLogoBloomBackdrop';

interface HomeCinematicIntroProps {
  onRevealHero: () => void;
  onComplete: () => void;
  reducedMotion: boolean;
}

function preloadImage(src: string, timeoutMs = 1500): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(finish, finish);
      } else {
        finish();
      }
    };
    img.onerror = finish;
    img.src = src;
  });
}

export function HomeCinematicIntro({
  onRevealHero,
  onComplete,
  reducedMotion,
}: HomeCinematicIntroProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const glowLayerRef = useRef<HTMLDivElement | null>(null);
  const logoWrapRef = useRef<HTMLDivElement | null>(null);
  const ctxRef = useRef<gsap.Context | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const safetyTimerRef = useRef<number | undefined>(undefined);
  const skippedOrDoneRef = useRef(false);
  const [canSkip, setCanSkip] = useState(false);

  const onRevealHeroRef = useRef(onRevealHero);
  onRevealHeroRef.current = onRevealHero;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let cancelled = false;
    skippedOrDoneRef.current = false;

    const showSkipTimer = window.setTimeout(() => {
      if (!cancelled) setCanSkip(true);
    }, 550);

    Promise.all([
      preloadImage('/brand/logo-stacked-color.png', 1500),
      preloadImage('/images/hero-landscape.jpg', 1500),
    ]).then(() => {
      if (cancelled || skippedOrDoneRef.current || !containerRef.current) return;

      safetyTimerRef.current = window.setTimeout(() => {
        if (skippedOrDoneRef.current) return;
        skippedOrDoneRef.current = true;
        onRevealHeroRef.current();
        onCompleteRef.current();
      }, 9500);

      ctxRef.current = gsap.context(() => {
        const tl = gsap.timeline({
          onComplete: () => {
            if (skippedOrDoneRef.current) return;
            skippedOrDoneRef.current = true;
            window.clearTimeout(safetyTimerRef.current);
            onRevealHeroRef.current();
            onCompleteRef.current();
          },
        });
        tlRef.current = tl;

        if (reducedMotion) {
          tl.set(glowLayerRef.current, { opacity: 0.8, scale: 1, transformOrigin: 'center center' })
            .set(logoWrapRef.current, { opacity: 1, scale: 1, transformOrigin: 'center center' })
            .call(
              () => {
                if (!skippedOrDoneRef.current) onRevealHeroRef.current();
              },
              undefined,
              0.7
            )
            .to(
              containerRef.current,
              {
                opacity: 0,
                duration: 0.5,
                ease: 'power2.out',
              },
              0.7
            );
          return;
        }

        tl.set(logoWrapRef.current, {
          opacity: 0,
          scale: 0.65,
          transformOrigin: 'center center',
        })
          .set(glowLayerRef.current, {
            opacity: 0,
            scale: 0.85,
            transformOrigin: 'center center',
          })
          .to(
            glowLayerRef.current,
            {
              opacity: 1,
              scale: 1,
              duration: 1.0,
              ease: 'power2.out',
            },
            0
          )
          .to(
            logoWrapRef.current,
            {
              opacity: 1,
              scale: 1.0,
              duration: 0.95,
              ease: 'power2.out',
            },
            0.15
          )
          .to(
            logoWrapRef.current,
            {
              scale: 0.65,
              opacity: 0,
              duration: 1.4,
              ease: 'power2.inOut',
            },
            3.3
          )
          .to(
            glowLayerRef.current,
            {
              opacity: 0,
              scale: 0.72,
              duration: 1.35,
              ease: 'power2.inOut',
            },
            3.3
          )
          .call(
            () => {
              if (!skippedOrDoneRef.current) onRevealHeroRef.current();
            },
            undefined,
            4.3
          )
          .to(
            containerRef.current,
            {
              opacity: 0,
              duration: 1.6,
              ease: 'power2.inOut',
            },
            4.3
          );
      }, containerRef);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(showSkipTimer);
      window.clearTimeout(safetyTimerRef.current);
      ctxRef.current?.revert();
      ctxRef.current = null;
      tlRef.current = null;
    };
  }, [reducedMotion]);

  const handleSkip = () => {
    if (skippedOrDoneRef.current) return;
    skippedOrDoneRef.current = true;
    window.clearTimeout(safetyTimerRef.current);

    tlRef.current?.kill();
    tlRef.current = null;
    ctxRef.current?.kill();
    ctxRef.current = null;

    onRevealHeroRef.current();

    if (glowLayerRef.current && logoWrapRef.current) {
      gsap.killTweensOf([glowLayerRef.current, logoWrapRef.current, containerRef.current]);
      gsap.set([glowLayerRef.current, logoWrapRef.current], {
        opacity: 0,
        visibility: 'hidden',
      });
    }

    if (containerRef.current && !reducedMotion) {
      gsap.to(containerRef.current, {
        opacity: 0,
        duration: 0.25,
        ease: 'power2.out',
        onComplete: () => {
          onCompleteRef.current();
        },
      });
    } else {
      onCompleteRef.current();
    }
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-visible bg-[#000000] select-none"
      aria-label="GRACE SRK Builders & Developers Introduction"
    >
      <div
        ref={glowLayerRef}
        style={{ opacity: 0, transformOrigin: 'center center' }}
        className="pointer-events-none absolute inset-0"
      >
        <HomeLogoBloomBackdrop intensity={1} />
      </div>

      <div
        ref={logoWrapRef}
        style={{ opacity: 0, transformOrigin: 'center center' }}
        className="relative z-10 flex items-center justify-center overflow-visible px-6 sm:px-8"
      >
        <div className="flex items-center justify-center rounded-2xl bg-white px-7 py-5 shadow-[0_0_70px_rgba(255,255,255,0.28)] ring-1 ring-white/95 sm:rounded-3xl sm:px-10 sm:py-7">
          <img
            src="/brand/logo-stacked-color.png"
            alt="GRACE SRK Builders & Developers"
            draggable={false}
            className="h-auto max-h-[42vh] w-[min(66vw,340px)] max-w-full object-contain"
          />
        </div>
      </div>

      {canSkip && (
        <button
          type="button"
          onClick={handleSkip}
          className="fixed bottom-8 right-6 z-20 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-white/75 backdrop-blur-md transition-colors hover:border-white/40 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:right-8"
        >
          Skip Intro
        </button>
      )}
    </div>
  );
}
