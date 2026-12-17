import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/all';
import { CLOUD_WIPE_END_P, CLOUD_WIPE_START_P } from './homeJourneyConfig';

gsap.registerPlugin(ScrollTrigger);

interface HeroCloudTransitionProps {
  /** CSS selector of the scroll track section driving the transition (e.g. "#home"). */
  triggerSelector?: string;
}

/**
 * Scroll-controlled sunlit valley cloud transition (GSAP ScrollTrigger, scrub: true).
 * Matches the Hero's warm peach-cream valley mist seamlessly:
 *   0.00–0.05 : Clear Hero with gentle ambient lower valley mist moving softly on load.
 *   0.05–0.36 : Valley clouds swell & rise diagonally UP from bottom-left & bottom-right toward center.
 *   0.22–0.40 : Formations overlap & linger merged across viewport.
 *   0.40–0.74 : Merged cloud mass lifts upward (locked 1-to-1 to getCloudWipeCutVh), while splitting
 *               outward to reveal Total Visakhapatnam cleanly from bottom up.
 *   0.74–1.00 : Completely clear (opacity 0). Scrolling upward reverses smoothly.
 */
export function HeroCloudTransition({ triggerSelector = '#home' }: HeroCloudTransitionProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const triggerEl = document.querySelector(triggerSelector);
    if (!root || !triggerEl) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root);
      const leftMain = q('.scloud-left-main');
      const rightMain = q('.scloud-right-main');
      const leftDepth = q('.scloud-left-depth');
      const rightDepth = q('.scloud-right-depth');
      const mergeCore = q('.scloud-merge-core');
      const descendGroup = q('.scloud-descend-group');

      gsap.set([leftMain, rightMain, leftDepth, rightDepth, mergeCore, descendGroup], {
        force3D: true,
        transformOrigin: 'center center',
      });

      if (reduceMotion) {
        const tlReduced = gsap.timeline({
          scrollTrigger: {
            trigger: triggerEl,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
          },
        });
        tlReduced
          .fromTo(mergeCore, { opacity: 0 }, { opacity: 0.9, duration: 0.25, ease: 'power1.inOut' }, 0.2)
          .to(mergeCore, { opacity: 0, duration: 0.22, ease: 'power1.inOut' }, 0.48)
          .set({}, {}, 1.0);
        return;
      }

      const mm = gsap.matchMedia();
      const wipeDuration = CLOUD_WIPE_END_P - CLOUD_WIPE_START_P;
      const splitStart = CLOUD_WIPE_START_P + 0.04;
      const splitDuration = Math.max(0.24, wipeDuration - 0.02);
      const fadeStart = CLOUD_WIPE_END_P - 0.03;

      // Desktop & Tablet (>= 640px): Preserve verified wide diagonal sweep
      mm.add('(min-width: 640px)', () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: triggerEl,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
            invalidateOnRefresh: true,
          },
        });

        // Stage 1 & 2: Light valley clouds swell & rise diagonally from bottom-left/bottom-right UP to center
        tl.fromTo(
          leftMain,
          { xPercent: -72, yPercent: 56, scale: 0.86, opacity: 0 },
          { xPercent: -4, yPercent: 0, scale: 1.2, opacity: 1, duration: 0.31, ease: 'power1.out' },
          0.05
        );
        tl.fromTo(
          rightMain,
          { xPercent: 72, yPercent: 60, scale: 0.86, opacity: 0 },
          { xPercent: 4, yPercent: 2, scale: 1.2, opacity: 1, duration: 0.31, ease: 'power1.out' },
          0.05
        );

        // Slower diagonal mist depth layers (desktop/tablet)
        tl.fromTo(
          leftDepth,
          { xPercent: -82, yPercent: 48, scale: 0.92, opacity: 0 },
          { xPercent: -10, yPercent: 0, scale: 1.24, opacity: 0.92, duration: 0.33, ease: 'none' },
          0.04
        );
        tl.fromTo(
          rightDepth,
          { xPercent: 82, yPercent: 52, scale: 0.92, opacity: 0 },
          { xPercent: 10, yPercent: 0, scale: 1.24, opacity: 0.92, duration: 0.33, ease: 'none' },
          0.04
        );

        // Stage 3: Soft warm-to-white valley merge cushion binds left & right seamlessly into one formation
        tl.fromTo(
          mergeCore,
          { yPercent: 34, scale: 0.86, opacity: 0 },
          { yPercent: 0, scale: 1.18, opacity: 1, duration: 0.16, ease: 'power1.inOut' },
          0.22
        );

        // Stage 4: Merged cloud formation lifts UPWARD linearly (disappearing from bottom FIRST -> ZERO Hero peek)
        tl.fromTo(
          descendGroup,
          { yPercent: 0, scale: 1.0 },
          { yPercent: -102, scale: 1.06, duration: wipeDuration, ease: 'none' },
          CLOUD_WIPE_START_P
        );

        // Simultaneously clear from bottom center and sweep outward toward upper-left & upper-right edges
        tl.to(leftMain, { xPercent: -52, yPercent: -14, duration: splitDuration, ease: 'power1.in' }, splitStart);
        tl.to(rightMain, { xPercent: 52, yPercent: -16, duration: splitDuration, ease: 'power1.in' }, splitStart);
        tl.to(leftDepth, { xPercent: -48, yPercent: -12, duration: splitDuration, ease: 'power1.in' }, splitStart);
        tl.to(rightDepth, { xPercent: 48, yPercent: -12, duration: splitDuration, ease: 'power1.in' }, splitStart);

        // Gentle fade out strictly as the clouds lift away off the top edge
        tl.to(
          [leftMain, rightMain, mergeCore, leftDepth, rightDepth],
          { opacity: 0, duration: 0.06, ease: 'power1.in' },
          fadeStart
        );

        // Lock total timeline duration to 1.0 exactly so timestamps match scrollProgress 1-to-1
        tl.set({}, {}, 1.0);
      });

      // Portrait Mobile (< 640px): Natural-aspect wide cloud banks rising gracefully bottom-up & side-in
      mm.add('(max-width: 639px)', () => {
        const tlMob = gsap.timeline({
          scrollTrigger: {
            trigger: triggerEl,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
            invalidateOnRefresh: true,
          },
        });

        tlMob.fromTo(
          leftMain,
          { xPercent: -82, yPercent: 56, scale: 0.94, opacity: 0 },
          { xPercent: -12, yPercent: 0, scale: 1.08, opacity: 1, duration: 0.31, ease: 'power1.inOut' },
          0.05
        );
        tlMob.fromTo(
          rightMain,
          { xPercent: 82, yPercent: 58, scale: 0.94, opacity: 0 },
          { xPercent: 12, yPercent: 2, scale: 1.08, opacity: 1, duration: 0.31, ease: 'power1.inOut' },
          0.05
        );

        tlMob.fromTo(
          mergeCore,
          { yPercent: 48, scale: 0.92, opacity: 0 },
          { yPercent: 0, scale: 1.12, opacity: 1, duration: 0.18, ease: 'power1.inOut' },
          0.18
        );

        // Lift UPWARD linearly (locked 1-to-1 to getCloudWipeCutVh -> clouds disappear from bottom FIRST)
        tlMob.fromTo(
          descendGroup,
          { yPercent: 0, scale: 1.0 },
          { yPercent: -102, scale: 1.04, duration: wipeDuration, ease: 'none' },
          CLOUD_WIPE_START_P
        );

        tlMob.to(leftMain, { xPercent: -48, yPercent: -12, duration: splitDuration, ease: 'power1.in' }, splitStart);
        tlMob.to(rightMain, { xPercent: 48, yPercent: -12, duration: splitDuration, ease: 'power1.in' }, splitStart);

        tlMob.to(
          [leftMain, rightMain, mergeCore],
          { opacity: 0, duration: 0.06, ease: 'power1.in' },
          fadeStart
        );

        tlMob.set({}, {}, 1.0);
      });
    }, root);

    return () => {
      ctx.revert();
    };
  }, [triggerSelector]);

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 z-[15] overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Unified descending stage — carries merged warm valley clouds down and outward off screen */}
      <div className="scloud-descend-group absolute inset-x-0 top-[-14vh] h-[130vh] will-change-transform">
        {/* Depth Layer (desktop/tablet): Soft trailing warm mist veils */}
        <div className="scloud-left-depth absolute left-[-10%] top-[4%] hidden w-[82vw] max-w-[1140px] opacity-0 will-change-transform sm:block">
          <img
            src="/images/valley-mist-warm.webp"
            alt=""
            className="h-auto w-full object-contain blur-[2px]"
            decoding="async"
          />
          <img
            src="/images/valley-mist-warm.webp"
            alt=""
            className="-mt-[18%] h-auto w-full object-contain blur-[2px]"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
        </div>
        <div className="scloud-right-depth absolute right-[-10%] top-[4%] hidden w-[82vw] max-w-[1140px] opacity-0 will-change-transform sm:block">
          <img
            src="/images/valley-mist-warm.webp"
            alt=""
            className="h-auto w-full object-contain blur-[2px]"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-mist-warm.webp"
            alt=""
            className="-mt-[18%] h-auto w-full object-contain blur-[2px]"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
        </div>

        {/* Center merge cushion (natural-aspect overlapping clouds on mobile; verified fill on sm+) */}
        <div className="scloud-merge-core absolute left-1/2 top-[0%] h-[102%] w-[210vw] max-w-[1560px] -translate-x-1/2 opacity-0 will-change-transform sm:top-[10%] sm:h-[82%] sm:w-[98vw]">
          {/* Mobile (<640px): 5 unstretched natural-aspect warm cumulus banks */}
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-0 h-auto w-full sm:hidden"
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-[19%] h-auto w-full sm:hidden"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-[38%] h-auto w-full sm:hidden"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-[57%] h-auto w-full sm:hidden"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 bottom-[-2%] h-auto w-full sm:hidden"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          {/* Desktop & Tablet (>=640px) */}
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-0 hidden h-[58%] w-full object-fill sm:block"
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 bottom-0 hidden h-[62%] w-full object-fill sm:block"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-mist-warm.webp"
            alt=""
            className="absolute inset-x-[-8%] top-[16%] hidden h-[70%] w-[116%] max-w-none object-fill opacity-95 sm:block"
            decoding="async"
          />
        </div>

        {/* Primary Left Warm Valley Cloud Formation */}
        <div className="scloud-left-main absolute left-[-32vw] top-[-2%] h-[104%] w-[195vw] max-w-[1080px] opacity-0 will-change-transform sm:left-[-8%] sm:top-[2%] sm:h-[88%] sm:w-[76vw] md:w-[68vw]">
          {/* Mobile (<640px): 5 unstretched natural-aspect warm cumulus banks */}
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-0 h-auto w-full sm:hidden"
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-[18%] h-auto w-full sm:hidden"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-[38%] h-auto w-full sm:hidden"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-[56%] h-auto w-full sm:hidden"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 bottom-[-2%] h-auto w-full sm:hidden"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          {/* Desktop & Tablet (>=640px) */}
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-0 hidden h-[58%] w-full object-fill sm:block"
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 bottom-0 hidden h-[62%] w-full object-fill sm:block"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
        </div>

        {/* Primary Right Warm Valley Cloud Formation (asymmetric mix for organic realism) */}
        <div className="scloud-right-main absolute right-[-32vw] top-[0%] h-[104%] w-[195vw] max-w-[1080px] opacity-0 will-change-transform sm:right-[-8%] sm:top-[7%] sm:h-[86%] sm:w-[76vw] md:w-[68vw]">
          {/* Mobile (<640px): 5 unstretched natural-aspect warm cumulus banks */}
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-0 h-auto w-full sm:hidden"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-[20%] h-auto w-full sm:hidden"
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-[40%] h-auto w-full sm:hidden"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-[58%] h-auto w-full sm:hidden"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 bottom-[-2%] h-auto w-full sm:hidden"
            decoding="async"
          />
          {/* Desktop & Tablet (>=640px) */}
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 top-0 hidden h-[60%] w-full object-fill sm:block"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-mist-warm.webp"
            alt=""
            className="absolute inset-x-0 bottom-[8%] hidden h-[58%] w-full object-fill opacity-95 sm:block"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
          <img
            src="/images/valley-cloud-warm.webp"
            alt=""
            className="absolute inset-x-0 bottom-0 hidden h-[52%] w-full object-fill sm:block"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
        </div>
      </div>
    </div>
  );
}
