import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/all';

gsap.registerPlugin(ScrollTrigger);

interface HeroCloudTransitionProps {
  /** CSS selector of the scroll track section driving the transition (e.g. "#home"). */
  triggerSelector?: string;
}

/**
 * GSAP ScrollTrigger cinematic 3D multi-layer cloud transition.
 * Clouds rise from the bottom of the Hero sunrise photo, expand with layered parallax depth,
 * temporarily envelop the screen around p = 0.44–0.56, and part smoothly away to reveal the
 * Visakhapatnam corridor map already positioned underneath — fully reversible on upward scroll.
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
      const farMist = q('.cloud-layer-far');
      const midLeft = q('.cloud-layer-mid-left');
      const midRight = q('.cloud-layer-mid-right');
      const coreBlanket = q('.cloud-layer-core');
      const foreLeft = q('.cloud-layer-fore-left');
      const foreRight = q('.cloud-layer-fore-right');

      // Initial resting states (completely clear over original Hero sunrise photo)
      gsap.set([farMist, midLeft, midRight, coreBlanket, foreLeft, foreRight], {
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
          .fromTo(coreBlanket, { opacity: 0 }, { opacity: 0.96, duration: 0.34, ease: 'power1.inOut' }, 0.08)
          .to(coreBlanket, { opacity: 0, duration: 0.24, ease: 'power1.inOut' }, 0.44)
          .set({}, {}, 1.0);
        return;
      }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: triggerEl,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      });

      // Layer 1: Distant horizon mist bank rises gently from bottom edge
      tl.fromTo(
        farMist,
        { yPercent: 95, xPercent: -6, scale: 1.15, opacity: 0 },
        { yPercent: 14, xPercent: 2, scale: 1.48, opacity: 0.88, duration: 0.32, ease: 'power1.out' },
        0.04
      ).to(
        farMist,
        { yPercent: -28, xPercent: 10, scale: 1.88, opacity: 0, duration: 0.2, ease: 'power2.in' },
        0.44
      );

      // Layer 2: Midground sculpted white/slate-grey cumulus billowing from bottom-left
      tl.fromTo(
        midLeft,
        { yPercent: 118, xPercent: -16, scale: 0.96, opacity: 0 },
        { yPercent: 8, xPercent: -4, scale: 1.5, opacity: 1, duration: 0.29, ease: 'power2.out' },
        0.06
      ).to(
        midLeft,
        { yPercent: -48, xPercent: -58, scale: 2.2, opacity: 0, duration: 0.21, ease: 'power2.inOut' },
        0.44
      );

      // Layer 3: Midground mirrored cumulus counter-billowing from bottom-right
      tl.fromTo(
        midRight,
        { yPercent: 122, xPercent: 18, scale: 0.98, scaleX: -0.98, opacity: 0 },
        { yPercent: 10, xPercent: 5, scale: 1.54, scaleX: -1.54, opacity: 1, duration: 0.28, ease: 'power2.out' },
        0.08
      ).to(
        midRight,
        { yPercent: -52, xPercent: 60, scale: 2.25, scaleX: -2.25, opacity: 0, duration: 0.21, ease: 'power2.inOut' },
        0.45
      );

      // Layer 4: Luminous sculptural cloud core covering peak moment (0.39–0.47) then parting cleanly by 0.67
      tl.fromTo(
        coreBlanket,
        { yPercent: 58, scale: 1.08, opacity: 0 },
        { yPercent: 0, scale: 1.24, opacity: 1, duration: 0.19, ease: 'power2.inOut' },
        0.2
      ).to(
        coreBlanket,
        { yPercent: -26, scale: 1.5, opacity: 0, duration: 0.2, ease: 'power2.inOut' },
        0.47
      );

      // Layer 5 & 6: Close foreground cloud puffs rushing past the camera lens for 3D depth
      tl.fromTo(
        foreLeft,
        { yPercent: 125, xPercent: -10, scale: 0.88, opacity: 0 },
        { yPercent: 18, xPercent: -24, scale: 1.65, opacity: 0.92, duration: 0.18, ease: 'power1.out' },
        0.19
      ).to(
        foreLeft,
        { yPercent: -70, xPercent: -54, scale: 2.45, opacity: 0, duration: 0.2, ease: 'power2.in' },
        0.43
      );

      tl.fromTo(
        foreRight,
        { yPercent: 130, xPercent: 14, scale: 0.92, scaleX: -0.92, opacity: 0 },
        { yPercent: 14, xPercent: 22, scale: 1.72, scaleX: -1.72, opacity: 0.9, duration: 0.17, ease: 'power1.out' },
        0.21
      ).to(
        foreRight,
        { yPercent: -74, xPercent: 58, scale: 2.55, scaleX: -2.55, opacity: 0, duration: 0.21, ease: 'power2.in' },
        0.44
      );

      // Lock total timeline duration to exactly 1.0 so timestamps map 1-to-1 to scrollProgress
      tl.set({}, {}, 1.0);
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
      {/* Layer 4 (under mid-front puffs): full luminous white/soft-grey cloud canopy core */}
      <div
        className="cloud-layer-core absolute -inset-x-[12%] -inset-y-[18%] opacity-0 will-change-transform"
        style={{
          background:
            'radial-gradient(ellipse 88% 72% at 50% 56%, rgba(248,250,253,0.98) 0%, rgba(232,238,246,0.96) 44%, rgba(206,216,229,0.94) 76%, rgba(196,208,224,0.88) 100%)',
        }}
      >
        <img
          src="/images/cumulus-veil.webp"
          alt=""
          className="h-full w-full scale-125 object-cover opacity-75"
          decoding="async"
        />
      </div>

      {/* Layer 1: Far horizon mist shelf */}
      <img
        src="/images/cumulus-veil.webp"
        alt=""
        className="cloud-layer-far absolute bottom-[-8%] left-[-12%] h-auto w-[124%] max-w-none object-contain opacity-0 blur-[2px] will-change-transform"
        decoding="async"
      />

      {/* Layer 2: Mid-left billowing white & soft-grey cumulus bank */}
      <img
        src="/images/cumulus-bank.webp"
        alt=""
        className="cloud-layer-mid-left absolute bottom-[-10%] left-[-26%] h-auto w-[108%] min-w-[680px] max-w-none object-contain opacity-0 will-change-transform sm:w-[92%]"
        decoding="async"
      />

      {/* Layer 3: Mid-right mirrored billowing cumulus bank */}
      <img
        src="/images/cumulus-bank.webp"
        alt=""
        className="cloud-layer-mid-right absolute bottom-[-12%] right-[-26%] h-auto w-[110%] min-w-[680px] max-w-none object-contain opacity-0 will-change-transform sm:w-[94%]"
        decoding="async"
      />

      {/* Layer 5: Close foreground left cloud puff rushing past camera */}
      <img
        src="/images/cumulus-bank.webp"
        alt=""
        className="cloud-layer-fore-left absolute bottom-[-18%] left-[-22%] h-auto w-[116%] min-w-[720px] max-w-none object-contain opacity-0 blur-[4px] will-change-transform sm:w-[96%]"
        decoding="async"
      />

      {/* Layer 6: Close foreground right mist veil rushing past camera */}
      <img
        src="/images/cumulus-veil.webp"
        alt=""
        className="cloud-layer-fore-right absolute bottom-[-16%] right-[-20%] h-auto w-[120%] min-w-[760px] max-w-none object-contain opacity-0 blur-[6px] will-change-transform sm:w-[100%]"
        decoding="async"
      />
    </div>
  );
}
