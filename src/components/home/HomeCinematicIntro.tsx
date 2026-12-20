import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ResponsivePicture } from '../ResponsivePicture';
import { HomeLogoBloomBackdrop } from './HomeLogoBloomBackdrop';

interface HomeCinematicIntroProps {
  onRevealHero: () => void;
  onComplete: () => void;
  reducedMotion: boolean;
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

  const onRevealHeroRef = useRef(onRevealHero);
  onRevealHeroRef.current = onRevealHero;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    skippedOrDoneRef.current = false;

    if (!containerRef.current) return;

    safetyTimerRef.current = window.setTimeout(() => {
      if (skippedOrDoneRef.current) return;
      skippedOrDoneRef.current = true;
      onRevealHeroRef.current();
      onCompleteRef.current();
    }, reducedMotion ? 1400 : 2800);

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
        tl.set(glowLayerRef.current, { opacity: 0.85, scale: 1, transformOrigin: 'center center' })
          .set(logoWrapRef.current, { opacity: 1, scale: 1, transformOrigin: 'center center' })
          .call(
            () => {
              if (!skippedOrDoneRef.current) onRevealHeroRef.current();
            },
            undefined,
            0.35
          )
          .to(
            containerRef.current,
            {
              opacity: 0,
              duration: 0.35,
              ease: 'power2.out',
            },
            0.35
          );
        return;
      }

      // Immediately visible brand frame so FCP/LCP happen on first paint without stalling,
      // then cross-dissolve smoothly into the Sunrise Hero (~1.55s total).
      tl.set(logoWrapRef.current, {
        opacity: 1,
        scale: 0.94,
        transformOrigin: 'center center',
      })
        .set(glowLayerRef.current, {
          opacity: 0.85,
          scale: 0.94,
          transformOrigin: 'center center',
        })
        .to(
          glowLayerRef.current,
          {
            opacity: 1,
            scale: 1,
            duration: 0.45,
            ease: 'power2.out',
          },
          0
        )
        .to(
          logoWrapRef.current,
          {
            opacity: 1,
            scale: 1.0,
            duration: 0.45,
            ease: 'power2.out',
          },
          0
        )
        .to(
          logoWrapRef.current,
          {
            scale: 0.86,
            opacity: 0,
            duration: 0.6,
            ease: 'power2.inOut',
          },
          0.85
        )
        .to(
          glowLayerRef.current,
          {
            opacity: 0,
            scale: 0.85,
            duration: 0.55,
            ease: 'power2.inOut',
          },
          0.85
        )
        .call(
          () => {
            if (!skippedOrDoneRef.current) onRevealHeroRef.current();
          },
          undefined,
          0.85
        )
        .to(
          containerRef.current,
          {
            opacity: 0,
            duration: 0.7,
            ease: 'power2.inOut',
          },
          0.85
        );
    }, containerRef);

    return () => {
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
        duration: 0.2,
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
      role="region"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-visible bg-[#000000] select-none"
      aria-label="GRACE SRK Builders & Developers Introduction"
    >
      <div
        ref={glowLayerRef}
        style={{ opacity: 0.85, transformOrigin: 'center center' }}
        className="pointer-events-none absolute inset-0"
      >
        <HomeLogoBloomBackdrop intensity={1} />
      </div>

      <div
        ref={logoWrapRef}
        style={{ opacity: 1, transformOrigin: 'center center' }}
        className="relative z-10 flex items-center justify-center overflow-visible px-6 sm:px-8"
      >
        <ResponsivePicture
          src="/brand/grace-srk-logo-transparent.png"
          alt="GRACE SRK Builders & Developers"
          sizes="(max-width: 640px) 86vw, 560px"
          width={960}
          height={633}
          fetchPriority="high"
          decoding="sync"
          draggable={false}
          className="h-auto max-h-[50vh] w-[min(86vw,560px)] max-w-full object-contain drop-shadow-[0_14px_48px_rgba(20,120,255,0.28)]"
        />
      </div>

      <button
        type="button"
        onClick={handleSkip}
        className="fixed bottom-8 right-6 z-20 min-h-[44px] rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.2em] text-white/85 backdrop-blur-md transition-colors hover:border-white/45 hover:bg-white/15 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:right-8"
      >
        Skip Intro
      </button>
    </div>
  );
}
