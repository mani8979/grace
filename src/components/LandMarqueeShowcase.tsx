import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { ResponsivePicture } from './ResponsivePicture';

interface LandShowcaseItem {
  code: string;
  title: string;
  subtitle: string;
  tag: string;
  image: string;
  to: string;
}

const LAND_SHOWCASE_ITEMS: LandShowcaseItem[] = [
  {
    code: '01',
    title: 'North Vizag Plotted Development',
    subtitle: 'North Visakhapatnam · Gated Plotted Layout',
    tag: 'Ongoing',
    image: '/images/hero-plotted-layout.jpg',
    to: '/properties/north-vizag-plotted-development',
  },
  {
    code: '02',
    title: 'Vizag Residential Layout',
    subtitle: 'Coastal Visakhapatnam · Residential Plots',
    tag: 'Upcoming',
    image: '/images/vizag-corridor-aerial.jpg',
    to: '/properties/vizag-residential-layout',
  },
  {
    code: '03',
    title: 'Suburban Residential Development',
    subtitle: 'Suburban Visakhapatnam · Planned Layout',
    tag: 'Completed',
    image: '/images/layout-internal-avenue.jpg',
    to: '/properties/suburban-residential-development',
  },
  {
    code: '04',
    title: 'Road Formation & Grading',
    subtitle: 'Sub-Base Earthworks & Kerbs · Vizag Terrain',
    tag: 'Site Progress',
    image: '/images/site-progress-earthworks.jpg',
    to: '/land-development',
  },
  {
    code: '05',
    title: 'Parks & Green Open Spaces',
    subtitle: 'Walkways, Shade & Landscaped Buffers',
    tag: 'Layout Standard',
    image: '/images/layout-green-park.jpg',
    to: '/gallery',
  },
  {
    code: '06',
    title: 'Architectural Entry & Stone',
    subtitle: 'Gated Layout Access & Perimeter Boundaries',
    tag: 'Site Identity',
    image: '/images/layout-entrance-portal.jpg',
    to: '/properties',
  },
];

export function LandMarqueeShowcase() {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);

  const syncScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const nextPrev = el.scrollLeft > 8;
    const nextNext = el.scrollLeft < maxScroll - 8;
    setCanScrollPrev((p) => (p === nextPrev ? p : nextPrev));
    setCanScrollNext((p) => (p === nextNext ? p : nextNext));

    // Track nearest snapped card using offsetLeft relative to scroller (no forced card rects)
    const targetLeft = el.scrollLeft + el.offsetLeft;
    let closestIdx = 0;
    let closestDist = Number.POSITIVE_INFINITY;
    cardRefs.current.forEach((card, idx) => {
      if (!card) return;
      const dist = Math.abs(card.offsetLeft - targetLeft);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });
    setActiveIndex((p) => (p === closestIdx ? p : closestIdx));
  }, []);

  useEffect(() => {
    syncScrollState();
    const el = scrollerRef.current;
    if (!el) return;
    let rafId = 0;
    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncScrollState();
      });
    };
    el.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [syncScrollState]);

  const scrollToIndex = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(LAND_SHOWCASE_ITEMS.length - 1, idx));
    const el = scrollerRef.current;
    const targetCard = cardRefs.current[clamped];
    if (!el || !targetCard) return;

    const targetLeft = Math.max(0, targetCard.offsetLeft - el.offsetLeft);
    el.scrollTo({
      left: targetLeft,
      behavior: 'smooth',
    });
    setActiveIndex(clamped);
  }, []);

  const handleStep = (dir: -1 | 1) => {
    scrollToIndex(activeIndex + dir);
  };

  return (
    <section
      aria-label="Six Land Developments and Layout Showcase"
      className="relative bg-white pt-14 pb-40 sm:pt-20 sm:pb-44 lg:pt-20 lg:pb-36"
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:gap-10 lg:px-10">
        {/* Side Headings Column (always visible; never disappears or traps scroll) */}
        <div className="flex w-full shrink-0 flex-col justify-center gap-3.5 lg:w-[34%] lg:pr-4 xl:w-[32%]">
          <div className="flex items-center gap-3">
            <span className="h-[2px] w-6 bg-[#20B7D5]" aria-hidden="true" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0] sm:text-[12px]">
              Visakhapatnam Land Showcase
            </p>
          </div>

          <div className="flex flex-col items-start gap-2">
            <h2 className="font-heading text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-[#1C2733] sm:text-4xl xl:text-[46px]">
              Six Planned
            </h2>
            <span
              style={{ color: '#FFFFFF' }}
              className="inline-block rounded-lg border-l-4 border-[#20B7D5] bg-[#1264A0] px-4 py-1.5 font-heading text-2xl font-semibold tracking-[-0.015em] text-white shadow-sm sm:px-5 sm:py-2 sm:text-3xl xl:text-[34px]"
            >
              Land Horizons
            </span>
            <p className="font-heading text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-[#1C2733] sm:text-4xl xl:text-[44px]">
              Across Vizag
            </p>
          </div>

          <p className="max-w-sm text-[13px] leading-relaxed text-[#55565A] sm:text-[14px]">
            Scroll to glide through all six land development views—from coastal growth corridors to
            paved layout avenues.
          </p>

          {/* Compact Scrollable Side Index + Desktop Arrows */}
          <div className="mt-2 flex flex-col gap-3">
            <div
              className="flex gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible"
              style={{ scrollbarWidth: 'none' }}
              aria-label="Jump to land showcase item"
            >
              {LAND_SHOWCASE_ITEMS.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => scrollToIndex(idx)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold tracking-wide transition ${
                      isActive
                        ? 'border-[#1264A0] bg-[#1264A0] text-white shadow-sm'
                        : 'border-[#E2E8EF] bg-[#F7F9FB] text-[#55565A] hover:border-[#1264A0]/40 hover:text-[#1264A0]'
                    }`}
                  >
                    {item.code}
                  </button>
                );
              })}
            </div>

            {/* Laptop / Desktop Arrow Navigation */}
            <div className="hidden items-center gap-3 pt-1 lg:flex">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                disabled={!canScrollPrev}
                aria-label="Previous land showcase card"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#1264A0]/25 bg-white text-[#1264A0] shadow-sm transition hover:border-[#1264A0] hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-[#1264A0]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={!canScrollNext}
                aria-label="Next land showcase card"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#1264A0]/25 bg-white text-[#1264A0] shadow-sm transition hover:border-[#1264A0] hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-[#1264A0]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <span className="ml-1 font-mono text-xs font-medium tracking-wider text-[#55565A]">
                {String(activeIndex + 1).padStart(2, '0')} / {String(LAND_SHOWCASE_ITEMS.length).padStart(2, '0')}
              </span>
            </div>
          </div>
        </div>

        {/* Native Smooth Horizontal Scroll Track (Swipe on Mobile, Arrows or Scroll on Laptop) */}
        <div className="relative min-w-0 flex-1">
          <div
            ref={scrollerRef}
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-3 pt-1 sm:gap-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{
              WebkitOverflowScrolling: 'touch',
              touchAction: 'pan-x pan-y',
            }}
          >
            {LAND_SHOWCASE_ITEMS.map((item, idx) => (
              <Link
                key={item.code}
                ref={(node) => {
                  cardRefs.current[idx] = node;
                }}
                to={item.to}
                className="group relative h-[320px] w-[84vw] shrink-0 snap-start overflow-hidden rounded-3xl border border-[#E2E8EF] bg-[#F7F9FB] shadow-[0_12px_32px_rgba(22,75,120,0.08)] transition-all duration-300 hover:border-[#1264A0]/50 hover:shadow-[0_18px_42px_rgba(22,75,120,0.14)] sm:h-[380px] sm:w-[62vw] md:w-[46vw] lg:h-[440px] lg:w-[420px] xl:h-[470px] xl:w-[440px]"
              >
                <ResponsivePicture
                  src={item.image}
                  alt={item.title}
                  sizes="(max-width: 640px) 84vw, (max-width: 1024px) 46vw, 440px"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                />

                {/* Top Badge Strip */}
                <div className="absolute inset-x-3.5 top-3.5 z-10 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
                  <span className="rounded-full border border-[#E2E8EF] bg-white/95 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1264A0] shadow-sm sm:text-[11px]">
                    {item.code} · {item.tag}
                  </span>
                </div>

                {/* Bottom Architectural Caption Overlay */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D2B49]/95 via-[#164B78]/82 to-transparent p-4 pt-16 text-white sm:p-6">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#31C6E8] sm:text-[11px]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.subtitle}</span>
                  </div>
                  <div className="mt-1.5 flex items-end justify-between gap-3">
                    <h3
                      style={{ color: '#FFFFFF' }}
                      className="font-heading text-xl font-semibold leading-tight tracking-[-0.015em] text-white sm:text-2xl"
                    >
                      {item.title}
                    </h3>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#164B78] shadow-sm transition-colors group-hover:bg-[#31C6E8] group-hover:text-white sm:px-4 sm:py-2 sm:text-[12px]">
                      <span>Explore</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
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
