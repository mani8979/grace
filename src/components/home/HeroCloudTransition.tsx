import { memo, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/all';
import { CLOUD_WIPE_END_P, CLOUD_WIPE_START_P } from './homeJourneyConfig';
import { ResponsivePicture } from '../ResponsivePicture';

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
export const HeroCloudTransition = memo(function HeroCloudTransition({ triggerSelector = '#home' }: HeroCloudTransitionProps) {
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
          { xPercent: -78, yPercent: 44, scale: 0.94, opacity: 0 },
          { xPercent: -8, yPercent: 0, scale: 1.08, opacity: 1, duration: 0.32, ease: 'power1.inOut' },
          0.03
        );
        tlMob.fromTo(
          rightMain,
          { xPercent: 78, yPercent: 46, scale: 0.94, opacity: 0 },
          { xPercent: 8, yPercent: 0, scale: 1.08, opacity: 1, duration: 0.32, ease: 'power1.inOut' },
          0.03
        );

        tlMob.fromTo(
          mergeCore,
          { yPercent: 38, scale: 0.94, opacity: 0 },
          { yPercent: 0, scale: 1.12, opacity: 1, duration: 0.22, ease: 'power1.inOut' },
          0.14
        );

        // Lift UPWARD linearly (locked 1-to-1 to getCloudWipeCutVh -> clouds disappear from bottom FIRST)
        tlMob.fromTo(
          descendGroup,
          { yPercent: 0, scale: 1.0 },
          { yPercent: -102, scale: 1.04, duration: wipeDuration, ease: 'none' },
          CLOUD_WIPE_START_P
        );

        tlMob.to(leftMain, { xPercent: -46, yPercent: -10, duration: splitDuration, ease: 'power1.in' }, splitStart);
        tlMob.to(rightMain, { xPercent: 46, yPercent: -10, duration: splitDuration, ease: 'power1.in' }, splitStart);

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
        {/* Depth Layer (desktop/tablet): Soft trailing warm mist veils (already soft-feathered image) */}
        <div className="scloud-left-depth absolute left-[-10%] top-[4%] hidden w-[82vw] max-w-[1140px] opacity-0 will-change-transform sm:block">
          <ResponsivePicture
            src="/images/valley-mist-warm.webp"
            alt=""
            sizes="(max-width: 1024px) 82vw, 1140px"
            className="h-auto w-full object-contain opacity-95"
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-mist-warm.webp"
            alt=""
            sizes="(max-width: 1024px) 82vw, 1140px"
            className="-mt-[18%] h-auto w-full object-contain opacity-95"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
        </div>
        <div className="scloud-right-depth absolute right-[-10%] top-[4%] hidden w-[82vw] max-w-[1140px] opacity-0 will-change-transform sm:block">
          <ResponsivePicture
            src="/images/valley-mist-warm.webp"
            alt=""
            sizes="(max-width: 1024px) 82vw, 1140px"
            className="h-auto w-full object-contain opacity-95"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-mist-warm.webp"
            alt=""
            sizes="(max-width: 1024px) 82vw, 1140px"
            className="-mt-[18%] h-auto w-full object-contain opacity-95"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
        </div>

        {/* Center merge cushion (seamless continuous cloud blanket on mobile; full layers on sm+) */}
        <div className="scloud-merge-core absolute left-1/2 top-[-2%] h-[104%] w-[260vw] max-w-[1560px] -translate-x-1/2 opacity-0 will-change-transform sm:top-[10%] sm:h-[82%] sm:w-[98vw]">
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute inset-x-0 top-[-6%] h-[58%] w-full object-fill sm:hidden"
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute inset-x-0 top-[14%] h-[58%] w-full object-fill sm:hidden"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute inset-x-0 top-[30%] h-[58%] w-full object-fill sm:hidden"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute left-[-4%] right-[-2%] bottom-[-2%] h-[60%] w-[106%] max-w-none object-fill sm:hidden"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
          {/* Desktop & Tablet (>=640px) */}
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="98vw"
            className="absolute inset-x-0 top-0 hidden h-[58%] w-full object-fill sm:block"
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="98vw"
            className="absolute inset-x-0 bottom-0 hidden h-[62%] w-full object-fill sm:block"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-mist-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute inset-x-[-8%] top-[16%] hidden h-[70%] w-[116%] max-w-none object-fill opacity-95 sm:block"
            decoding="async"
          />
        </div>

        {/* Primary Left Warm Valley Cloud Formation */}
        <div className="scloud-left-main absolute left-[-62vw] top-[-2%] h-[104%] w-[240vw] max-w-[1080px] opacity-0 will-change-transform sm:left-[-8%] sm:top-[2%] sm:h-[88%] sm:w-[76vw] md:w-[68vw]">
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute inset-x-0 top-[-4%] h-[58%] w-full object-fill sm:hidden"
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute inset-x-0 top-[22%] h-[58%] w-full object-fill sm:hidden"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute inset-x-0 bottom-[-2%] h-[60%] w-full object-fill sm:hidden"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
          {/* Desktop & Tablet (>=640px) */}
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="(max-width: 1024px) 76vw, 68vw"
            className="absolute inset-x-0 top-0 hidden h-[58%] w-full object-fill sm:block"
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="(max-width: 1024px) 76vw, 68vw"
            className="absolute inset-x-0 bottom-0 hidden h-[62%] w-full object-fill sm:block"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
        </div>

        {/* Primary Right Warm Valley Cloud Formation */}
        <div className="scloud-right-main absolute right-[-62vw] top-[0%] h-[104%] w-[240vw] max-w-[1080px] opacity-0 will-change-transform sm:right-[-8%] sm:top-[7%] sm:h-[86%] sm:w-[76vw] md:w-[68vw]">
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute inset-x-0 top-[-4%] h-[58%] w-full object-fill sm:hidden"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute inset-x-0 top-[22%] h-[58%] w-full object-fill sm:hidden"
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="100vw"
            className="absolute inset-x-0 bottom-[-2%] h-[60%] w-full object-fill sm:hidden"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
          {/* Desktop & Tablet (>=640px) */}
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="(max-width: 1024px) 76vw, 68vw"
            className="absolute inset-x-0 top-0 hidden h-[60%] w-full object-fill sm:block"
            style={{ transform: 'scaleX(-1)' }}
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-mist-warm.webp"
            alt=""
            sizes="(max-width: 1024px) 76vw, 68vw"
            className="absolute inset-x-0 bottom-[8%] hidden h-[58%] w-full object-fill opacity-95 sm:block"
            style={{ transform: 'scale(-1, -1)' }}
            decoding="async"
          />
          <ResponsivePicture
            src="/images/valley-cloud-warm.webp"
            alt=""
            sizes="(max-width: 1024px) 76vw, 68vw"
            className="absolute inset-x-0 bottom-0 hidden h-[52%] w-full object-fill sm:block"
            style={{ transform: 'scaleY(-1)' }}
            decoding="async"
          />
        </div>
      </div>
    </div>
  );
});
