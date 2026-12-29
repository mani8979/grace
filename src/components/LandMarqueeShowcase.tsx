import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Layers, MapPin } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { ResponsivePicture } from './ResponsivePicture';
import { CloudOfferTag } from './CloudOfferTag';
import { hasPropertyOrPlotOffer, sortPropertiesOfferFirst } from '../../lib/propertyOrder';
import { notifyRouteLeaving, preloadRouteForPath } from '../utils/routePreload';
import {
  formatPropertyLocation,
  formatPropertyMainLocation,
  formatPropertyTitle,
} from '../utils/propertyDisplay';

interface LandShowcaseItem {
  id: string;
  code: string;
  mainLocation: string;
  locationLabel: string;
  category: string;
  title: string;
  subtitle: string;
  tag: string;
  offerTag: string;
  hasOffer: boolean;
  image: string;
  to: string;
}

const COUNT_WORDS: Record<number, string> = {
  1: 'One',
  2: 'Two',
  3: 'Three',
  4: 'Four',
  5: 'Five',
  6: 'Six',
  7: 'Seven',
  8: 'Eight',
  9: 'Nine',
  10: 'Ten',
  11: 'Eleven',
  12: 'Twelve',
};

function formatCountLabel(count: number): { title: string; lower: string } {
  const label = COUNT_WORDS[count] ?? String(count);
  return { title: label, lower: label.toLowerCase() };
}

export function LandMarqueeShowcase() {
  const { properties, settings, loading } = useSiteData();
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const homeCms = settings?.home;

  const items: LandShowcaseItem[] = useMemo(
    () =>
      sortPropertiesOfferFirst(properties).map((property, idx) => {
        const locationLabel = formatPropertyLocation(property);
        const mainLocation = formatPropertyMainLocation(property);
        const titleLabel = formatPropertyTitle(property);
        const subtitle = [locationLabel, property.category].filter(Boolean).join(' · ');
        const tag = property.developmentStatus || property.status || 'Planned Layout';
        const fallbackImg =
          property.gallery?.find((g) => g.src)?.src || '/images/hero-plotted-layout.jpg';
        const hasLandOffer = Boolean(
          (property.offerTag || '').trim() || (property.offerDetails || '').trim()
        );
        const plotOfferCount = (property.plots || []).filter((pl) =>
          Boolean((pl.offerTag || '').trim() || (pl.offerDetails || '').trim())
        ).length;
        const offerTag = hasLandOffer
          ? (property.offerTag || '').trim() || 'Offer'
          : plotOfferCount > 0
            ? `${plotOfferCount} Plot ${plotOfferCount === 1 ? 'Offer' : 'Offers'}`
            : '';
        const hasOffer = hasPropertyOrPlotOffer(property) || Boolean(offerTag);
        return {
          id: property.id || property.slug || `land-${idx}`,
          code: String(idx + 1).padStart(2, '0'),
          mainLocation,
          locationLabel,
          category: property.category || '',
          title: titleLabel,
          subtitle,
          tag,
          offerTag,
          hasOffer,
          image: property.heroImage || fallbackImg,
          to: property.slug ? `/properties/${property.slug}` : '/properties',
        };
      }),
    [properties]
  );

  const count = items.length;
  const { title: countTitle, lower: countLower } = formatCountLabel(count);
  const isInitialLoading = loading && count === 0;

  const headingFirstLine = isInitialLoading
    ? 'Planned'
    : count === 0
      ? 'Upcoming'
      : `${countTitle} Planned`;
  const highlightSingular = homeCms?.showcaseHighlightSingular || 'Land Horizon';
  const highlightPlural = homeCms?.showcaseHighlightPlural || 'Land Horizons';
  const headingHighlight = count === 1 ? highlightSingular : highlightPlural;
  const headingSuffix = homeCms?.showcaseSuffix || 'Across Vizag';
  const showcaseEyebrow = homeCms?.showcaseEyebrow || 'Visakhapatnam Land Showcase';
  const headingDescription = isInitialLoading
    ? 'Loading our planned residential layouts and plotted developments across Visakhapatnam.'
    : count === 0
      ? 'Explore plotted residential layouts and upcoming land developments across Visakhapatnam growth corridors.'
      : count === 1
        ? 'Explore our planned land development in Visakhapatnam—from coastal growth corridor connectivity to residential layout details.'
        : `Scroll to glide through all ${countLower} planned land developments—from coastal growth corridors to plotted residential avenues.`;

  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  useEffect(() => {
    cardRefs.current.length = count;
    setActiveIndex((prev) => (count === 0 ? 0 : Math.min(prev, count - 1)));
  }, [count]);

  const syncScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || count === 0) {
      setCanScrollPrev(false);
      setCanScrollNext(false);
      return;
    }

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const nextPrev = el.scrollLeft > 8;
    const nextNext = el.scrollLeft < maxScroll - 8;
    setCanScrollPrev((p) => (p === nextPrev ? p : nextPrev));
    setCanScrollNext((p) => (p === nextNext ? p : nextNext));

    if (maxScroll <= 8) return;

    // Interpolate target x from first card to last card so even rightmost cards track accurately
    const firstCard = cardRefs.current[0];
    const lastCard = cardRefs.current[count - 1];
    const firstLeft = firstCard ? firstCard.offsetLeft : el.offsetLeft;
    const lastLeft = lastCard ? lastCard.offsetLeft : el.offsetLeft + maxScroll;
    const scrollRatio = Math.max(0, Math.min(1, el.scrollLeft / maxScroll));
    const targetLeft = firstLeft + scrollRatio * Math.max(0, lastLeft - firstLeft);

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
  }, [count]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    let rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      syncScrollState();
    });
    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncScrollState();
      });
    };
    el.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [syncScrollState]);

  const scrollToIndex = useCallback(
    (idx: number) => {
      if (count === 0) return;
      const clamped = Math.max(0, Math.min(count - 1, idx));
      const el = scrollerRef.current;
      const targetCard = cardRefs.current[clamped];
      if (!el || !targetCard) return;

      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const targetLeft = Math.max(0, Math.min(maxScroll, targetCard.offsetLeft - el.offsetLeft));
      el.scrollTo({
        left: targetLeft,
        behavior: 'smooth',
      });
      setActiveIndex(clamped);
    },
    [count]
  );

  const handleStep = (dir: -1 | 1) => {
    scrollToIndex(activeIndex + dir);
  };

  return (
    <section
      aria-label={`${headingFirstLine} ${headingHighlight} Across Vizag`}
      className="relative bg-white pt-10 pb-8 sm:pt-20 sm:pb-24 lg:pt-22 lg:pb-24"
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 sm:gap-8 sm:px-6 lg:flex-row lg:items-center lg:gap-10 lg:px-10">
        {/* Side Headings Column (clean layout preserved without clutter on top) */}
        <div className="flex w-full shrink-0 flex-col justify-center gap-2.5 sm:gap-3.5 lg:w-[34%] lg:pr-4 xl:w-[32%]">
          <div className="flex items-center gap-2.5 pr-14 sm:gap-3 sm:pr-0">
            <span className="h-[2px] w-5 shrink-0 bg-[#20B7D5] sm:w-6" aria-hidden="true" />
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#1264A0] sm:text-[12px]">
              {showcaseEyebrow}
            </p>
          </div>

          <div className="flex flex-col items-start gap-1.5 sm:gap-2">
            <h2 className="font-heading text-[24px] font-bold leading-[1.08] tracking-[-0.025em] text-[#1C2733] sm:text-4xl xl:text-[46px]">
              {headingFirstLine}
            </h2>
            <span
              style={{ color: '#FFFFFF' }}
              className="inline-block rounded-lg border-l-4 border-[#20B7D5] bg-[#1264A0] px-3.5 py-1 font-heading text-[19px] font-semibold tracking-[-0.015em] text-white shadow-sm sm:px-5 sm:py-2 sm:text-3xl xl:text-[34px]"
            >
              {headingHighlight}
            </span>
            <p className="font-heading text-[24px] font-bold leading-[1.08] tracking-[-0.025em] text-[#1C2733] sm:text-4xl xl:text-[44px]">
              {headingSuffix}
            </p>
          </div>

          <p className="max-w-sm text-[12.5px] leading-relaxed text-[#55565A] sm:text-[14px]">
            {headingDescription}
          </p>

          {/* Compact Scrollable Side Index + Desktop Arrows */}
          {count > 0 && (
            <div className="mt-0.5 flex flex-col gap-3 sm:mt-2">
              <div
                className="flex gap-1.5 overflow-x-auto pb-1 sm:gap-2 lg:flex-wrap lg:overflow-visible"
                style={{ scrollbarWidth: 'none' }}
                aria-label="Jump to land showcase item"
              >
                {items.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollToIndex(idx)}
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold tracking-wide transition cursor-pointer sm:px-3 sm:py-1.5 sm:text-[11px] ${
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
                  disabled={activeIndex <= 0 && !canScrollPrev}
                  aria-label="Previous land showcase card"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#1264A0]/25 bg-white text-[#1264A0] shadow-sm transition hover:border-[#1264A0] hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-[#1264A0]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  disabled={activeIndex >= count - 1 && !canScrollNext}
                  aria-label="Next land showcase card"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#1264A0]/25 bg-white text-[#1264A0] shadow-sm transition hover:border-[#1264A0] hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-[#1264A0]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="ml-1 font-mono text-xs font-medium tracking-wider text-[#55565A]">
                  {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Native Smooth Horizontal Scroll Track (Swipe on Mobile, Arrows or Scroll on Laptop) */}
        <div className="relative min-w-0 flex-1">
          {isInitialLoading ? (
            <div className="flex gap-3.5 overflow-hidden pb-3 pt-1 sm:gap-6">
              {[0, 1].map((skeletonIdx) => (
                <div
                  key={skeletonIdx}
                  className="h-[250px] w-[78vw] shrink-0 animate-pulse rounded-3xl border border-[#E2E8EF] bg-[#F7F9FB] sm:h-[380px] sm:w-[62vw] md:w-[46vw] lg:h-[440px] lg:w-[420px] xl:h-[470px] xl:w-[440px]"
                />
              ))}
            </div>
          ) : count === 0 ? (
            <div className="flex h-[220px] flex-col items-center justify-center gap-4 rounded-3xl border border-[#E2E8EF] bg-[#F7F9FB] p-6 text-center sm:h-[280px] sm:p-8">
              <p className="font-heading text-lg font-semibold text-[#1C2733] sm:text-xl">
                No plotted developments published yet
              </p>
              <Link
                to="/properties"
                className="inline-flex items-center gap-2 rounded-full bg-[#1264A0] px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#164B78]"
              >
                <span>View Properties Page</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div
              ref={scrollerRef}
              onDragStart={(e) => e.preventDefault()}
              className="-mx-2.5 flex snap-x snap-mandatory gap-3.5 overflow-x-auto scroll-smooth px-2.5 py-4 sm:-mx-3 sm:gap-6 sm:px-3 sm:py-7 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              style={{
                WebkitOverflowScrolling: 'touch',
                touchAction: 'pan-x pan-y',
                overscrollBehaviorX: 'contain',
              }}
            >
              {items.map((item, idx) => (
                <Link
                  key={item.id}
                  ref={(node) => {
                    cardRefs.current[idx] = node;
                  }}
                  to={item.to}
                  onMouseEnter={() => preloadRouteForPath(item.to, { includeGisExplorer: true })}
                  onFocus={() => preloadRouteForPath(item.to, { includeGisExplorer: true })}
                  onTouchStart={() => preloadRouteForPath(item.to, { includeGisExplorer: true })}
                  onClick={() => notifyRouteLeaving()}
                  data-offer-card={item.hasOffer ? 'true' : 'false'}
                  className={`group relative h-[250px] w-[78vw] shrink-0 snap-start overflow-hidden rounded-3xl transition-all duration-300 sm:h-[380px] sm:w-[62vw] md:w-[46vw] lg:h-[440px] lg:w-[420px] xl:h-[470px] xl:w-[440px] ${
                    item.hasOffer
                      ? 'border-[2.5px] border-[#F59E0B] bg-[#FFFDF5] ring-2 ring-[#FDE047]/80 ring-offset-2 ring-offset-white shadow-[0_0_28px_rgba(251,191,36,0.52),0_14px_34px_rgba(217,119,6,0.28)] hover:border-[#FDE047] hover:shadow-[0_0_40px_rgba(253,224,71,0.78),0_18px_42px_rgba(217,119,6,0.36)]'
                      : 'border border-[#E2E8EF] bg-[#F7F9FB] shadow-[0_12px_32px_rgba(22,75,120,0.08)] hover:border-[#1264A0]/50 hover:shadow-[0_18px_42px_rgba(22,75,120,0.14)]'
                  }`}
                >
                  <ResponsivePicture
                    src={item.image}
                    alt={item.title}
                    sizes="(max-width: 640px) 78vw, (max-width: 1024px) 46vw, 440px"
                    cloudinaryWidths={[400, 680, 1024]}
                    loading="lazy"
                    defaultWidth={1280}
                    defaultHeight={720}
                    className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05] ${
                      item.hasOffer ? 'brightness-[1.06] contrast-[1.03] saturate-[1.06]' : ''
                    }`}
                  />

                  {item.hasOffer && (
                    <>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(circle_at_top_right,rgba(254,240,138,0.28),transparent_58%)]"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-[5] rounded-[21px] border border-[#FEF08A]/75 shadow-[inset_0_0_24px_rgba(253,224,71,0.28)]"
                      />
                    </>
                  )}

                  {/* Top Badge Strip */}
                  <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.11em] shadow-sm sm:px-3 sm:py-1 sm:text-[11px] sm:tracking-[0.12em] ${
                        item.hasOffer
                          ? 'border-[#FCD34D] bg-[#FFFBEB]/95 text-[#92400E]'
                          : 'border-[#E2E8EF] bg-white/95 text-[#1264A0]'
                      }`}
                    >
                      {item.code} · {item.tag}
                    </span>
                    {item.offerTag && (
                      <CloudOfferTag label={item.offerTag} size="sm" className="max-w-[54%]" />
                    )}
                  </div>

                  {/* Bottom Architectural Caption Overlay — 1. Main Location -> 2. Land -> 3. Full Location in small */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D2B49]/96 via-[#164B78]/88 to-transparent p-3.5 pt-14 text-white sm:p-6 sm:pt-18">
                    <div className="flex items-center gap-1.5 text-white">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#31C6E8] sm:h-4 sm:w-4" />
                      <h3
                        style={{ color: '#FFFFFF' }}
                        className="truncate font-heading text-[17px] font-bold leading-snug tracking-[-0.015em] text-white sm:text-2xl"
                      >
                        {item.mainLocation}
                      </h3>
                    </div>
                    <div className="mt-1.5 flex items-end justify-between gap-2.5 sm:mt-2 sm:gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="inline-flex max-w-full items-center gap-1.5 rounded-lg border-l-[3px] border-l-[#31C6E8] bg-white/15 px-2.5 py-0.5 backdrop-blur-xs sm:py-1">
                          <Layers className="h-3 w-3 shrink-0 text-[#7DD3FC] sm:h-3.5 sm:w-3.5" />
                          <span className="truncate font-heading text-[12px] font-bold text-white sm:text-[14px]">
                            {item.title}
                          </span>
                        </div>
                        {item.locationLabel &&
                          item.locationLabel.toLowerCase() !== item.mainLocation.toLowerCase() && (
                            <p className="truncate font-sans text-[10.5px] text-white/85 sm:text-[11.5px]">
                              {item.locationLabel}
                            </p>
                          )}
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1 text-[10.5px] font-semibold text-[#164B78] shadow-sm transition-colors group-hover:bg-[#31C6E8] group-hover:text-white sm:px-4 sm:py-2 sm:text-[12px]">
                        <span>Explore</span>
                        <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 sm:h-3.5 sm:w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
