import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import gsap from 'gsap';
import { SplitText } from 'gsap/all';
import { ensureGsapPlugins, prefersReducedMotion } from '../utils/gsapSetup';

interface LandShowcaseItem {
  code: string;
  title: string;
  subtitle: string;
  tag: string;
  image: string;
  provenance: string;
  to: string;
  tiltClass: string;
}

const LAND_SHOWCASE_ITEMS: LandShowcaseItem[] = [
  {
    code: '01',
    title: 'North Vizag Plotted Development',
    subtitle: 'North Visakhapatnam · Gated Plotted Layout',
    tag: 'Ongoing',
    image: '/images/hero-plotted-layout.jpg',
    provenance: 'Illustrative Visual',
    to: '/properties/north-vizag-plotted-development',
    tiltClass: 'rotate-[-1.5deg] lg:rotate-[-2deg]',
  },
  {
    code: '02',
    title: 'Vizag Residential Layout',
    subtitle: 'Coastal Visakhapatnam · Residential Plots',
    tag: 'Upcoming',
    image: '/images/vizag-corridor-aerial.jpg',
    provenance: 'Illustrative Visual',
    to: '/properties/vizag-residential-layout',
    tiltClass: 'rotate-[1.5deg] lg:rotate-[2deg]',
  },
  {
    code: '03',
    title: 'Suburban Residential Development',
    subtitle: 'Suburban Visakhapatnam · Planned Layout',
    tag: 'Completed',
    image: '/images/layout-internal-avenue.jpg',
    provenance: 'Illustrative Visual',
    to: '/properties/suburban-residential-development',
    tiltClass: 'rotate-[-1.5deg] lg:rotate-[-2deg]',
  },
  {
    code: '04',
    title: 'Road Formation & Grading',
    subtitle: 'Sub-Base Earthworks & Kerbs · Vizag Terrain',
    tag: 'Site Progress',
    image: '/images/site-progress-earthworks.jpg',
    provenance: 'Illustrative Visual',
    to: '/land-development',
    tiltClass: 'rotate-[1.5deg] lg:rotate-[2deg]',
  },
  {
    code: '05',
    title: 'Parks & Green Open Spaces',
    subtitle: 'Walkways, Shade & Landscaped Buffers',
    tag: 'Layout Standard',
    image: '/images/layout-green-park.jpg',
    provenance: 'Illustrative Visual',
    to: '/gallery',
    tiltClass: 'rotate-[-1.5deg] lg:rotate-[-2deg]',
  },
  {
    code: '06',
    title: 'Architectural Entry & Stone',
    subtitle: 'Gated Layout Access & Perimeter Boundaries',
    tag: 'Site Identity',
    image: '/images/layout-entrance-portal.jpg',
    provenance: 'Illustrative Visual',
    to: '/properties',
    tiltClass: 'rotate-[1.5deg] lg:rotate-[2deg]',
  },
];

export function LandMarqueeShowcase() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackWrapperRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    ensureGsapPlugins();
    const sectionEl = sectionRef.current;
    const wrapperEl = trackWrapperRef.current;
    const trackEl = trackRef.current;
    if (!sectionEl || !wrapperEl || !trackEl || prefersReducedMotion()) return;

    const mm = gsap.matchMedia();

    const ctx = gsap.context(() => {
      // SplitText headline reveal on scroll entry
      const split1 = SplitText.create('.land-title-top', { type: 'chars' });
      const split2 = SplitText.create('.land-title-bottom', { type: 'chars' });

      gsap.from(split1.chars, {
        yPercent: 130,
        opacity: 0,
        stagger: 0.025,
        duration: 0.65,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: sectionEl,
          start: 'top 78%',
          once: true,
        },
      });

      gsap.to('.land-title-badge', {
        clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)',
        duration: 0.85,
        ease: 'circ.out',
        scrollTrigger: {
          trigger: sectionEl,
          start: 'top 74%',
          once: true,
        },
      });

      gsap.from(split2.chars, {
        yPercent: 130,
        opacity: 0,
        stagger: 0.02,
        duration: 0.65,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: sectionEl,
          start: 'top 70%',
          once: true,
        },
      });

      const getDistance = (rightPad: number) => {
        const wrapperRect = wrapperEl.getBoundingClientRect();
        const padLeft = parseFloat(getComputedStyle(wrapperEl).paddingLeft) || 0;
        const trackOriginX = wrapperRect.left + padLeft;
        const distance = trackOriginX + trackEl.scrollWidth - window.innerWidth + rightPad;
        return Math.max(distance, 0);
      };

      // Desktop (>= 1024px): title slides left & fades while 6 lands glide right-to-left
      mm.add('(min-width: 1024px)', () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionEl,
            start: 'top top',
            end: () => `+=${Math.max(getDistance(80) + 320, 960)}`,
            scrub: 1,
            pin: true,
            invalidateOnRefresh: true,
          },
        });

        tl.to(
          trackEl,
          {
            x: () => -getDistance(80),
            ease: 'none',
            duration: 1,
          },
          0
        ).to(
          '.land-title-col',
          {
            xPercent: -30,
            opacity: 0,
            ease: 'power1.inOut',
            duration: 0.35,
          },
          0
        );
      });

      // Mobile & Tablet (< 1024px): pinned right-to-left horizontal glide beneath header
      mm.add('(max-width: 1023px)', () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionEl,
            start: 'top top',
            end: () => `+=${Math.max(getDistance(20) + 220, 820)}`,
            scrub: 0.85,
            pin: true,
            invalidateOnRefresh: true,
          },
        });

        tl.to(trackEl, {
          x: () => -getDistance(20),
          ease: 'none',
          duration: 1,
        });
      });
    }, sectionRef);

    return () => {
      mm.revert();
      ctx.revert();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="Six Land Developments and Layout Showcase"
      className="bg-white border-b border-[#E2E8EF] h-svh lg:h-dvh min-h-[600px] overflow-hidden relative flex items-center"
    >
      <div className="w-full h-full flex flex-col lg:flex-row justify-center lg:items-center relative py-6 sm:py-10 lg:py-0 gap-5 sm:gap-7 lg:gap-0">
        {/* Title Block (Above track on mobile/tablet; left column on desktop) */}
        <div className="land-title-col lg:w-[44%] w-full shrink-0 px-4 sm:px-6 lg:pl-12 lg:pr-6 flex flex-col justify-center gap-2.5 sm:gap-3.5 lg:gap-4 z-10">
          <div className="flex items-center gap-3">
            <span className="w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
            <p className="text-[11px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
              Visakhapatnam Land Showcase
            </p>
          </div>

          <div className="overflow-hidden">
            <h2 className="land-title-top font-heading text-3xl sm:text-4xl xl:text-[50px] font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.08]">
              Six Planned
            </h2>
          </div>

          <div
            style={{ clipPath: 'polygon(0 0, 0 0, 0 100%, 0% 100%)' }}
            className="land-title-badge inline-block self-start bg-[#1264A0] text-white px-4 sm:px-5 py-1.5 sm:py-2 border-l-4 border-[#20B7D5] -rotate-[1.5deg]"
          >
            <span className="font-heading text-xl sm:text-3xl xl:text-[34px] font-semibold tracking-[-0.015em] whitespace-nowrap">
              Land Horizons
            </span>
          </div>

          <div className="overflow-hidden">
            <p className="land-title-bottom font-heading text-3xl sm:text-4xl xl:text-[48px] font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.08]">
              Across Vizag
            </p>
          </div>

          <p className="text-[13px] sm:text-[14px] text-[#55565A] max-w-sm leading-relaxed">
            Scroll to glide through all six land development views—from coastal growth corridors to
            paved layout avenues.
          </p>
        </div>

        {/* Right-to-Left Pinned Track Across Mobile, Tablet & Desktop */}
        <div
          ref={trackWrapperRef}
          className="w-full lg:w-[56%] lg:h-full flex items-center overflow-visible px-4 sm:px-6 lg:px-0 relative z-20"
        >
          <div
            ref={trackRef}
            className="flex flex-row flex-nowrap items-center gap-5 sm:gap-7 lg:gap-10 w-max pr-6 lg:pr-16"
          >
            {LAND_SHOWCASE_ITEMS.map((item) => (
              <Link
                key={item.code}
                to={item.to}
                className={`group relative w-[82vw] sm:w-[66vw] md:w-[52vw] lg:w-[40vw] xl:w-[36vw] h-[300px] sm:h-[360px] lg:h-[62vh] shrink-0 border border-[#E2E8EF] bg-[#F7F9FB] overflow-hidden transition-transform duration-500 ease-out hover:rotate-0 hover:border-[#1264A0] shadow-[0_12px_32px_rgba(22,75,120,0.08)] ${item.tiltClass}`}
              >
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                />

                {/* Top Badge Strip */}
                <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 flex items-center justify-between gap-2 z-10">
                  <span className="px-2.5 sm:px-3 py-1 bg-white/95 border border-[#E2E8EF] text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
                    {item.code} · {item.tag}
                  </span>
                  <span className="px-2 sm:px-2.5 py-1 bg-[#164B78]/90 text-white text-[9px] sm:text-[10px] font-medium uppercase tracking-[0.1em]">
                    {item.provenance}
                  </span>
                </div>

                {/* Bottom Architectural Caption Overlay */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#164B78]/95 via-[#164B78]/78 to-transparent p-4 sm:p-6 pt-14 text-white">
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-[#20B7D5] font-semibold">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.subtitle}</span>
                  </div>
                  <div className="mt-1.5 flex items-end justify-between gap-3">
                    <h3 className="font-heading text-xl sm:text-2xl lg:text-[26px] font-semibold tracking-[-0.015em] text-white leading-tight">
                      {item.title}
                    </h3>
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-3.5 sm:py-2 bg-white text-[#164B78] group-hover:bg-[#20B7D5] group-hover:text-white text-[11px] sm:text-[12px] font-semibold rounded-[2px] transition-colors shrink-0">
                      <span>Explore</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
