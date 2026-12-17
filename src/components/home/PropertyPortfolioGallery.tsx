import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Compass, MapPin } from 'lucide-react';
import type { PropertyProject } from '../../data/projects';

interface PropertyPortfolioGalleryProps {
  properties: PropertyProject[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onExploreLayout?: (project: PropertyProject) => void;
}

interface GallerySlotItem {
  key: string;
  offset: -2 | -1 | 0 | 1 | 2;
  propertyIndex: number;
  property: PropertyProject;
  imageSrc: string;
  imageAlt: string;
  isSecondaryGalleryView: boolean;
}

function getConfiguredStartingPrice(property: PropertyProject): string | null {
  const raw = property.priceDisplay?.trim();
  if (!raw) return null;
  if (/coming\s*soon|pending|tbd|on\s*request|not\s*specified|n\/a/i.test(raw)) {
    return null;
  }
  return raw;
}

function getAvailabilityBadge(property: PropertyProject): {
  label: string;
  dotClass: string;
  pillClass: string;
} {
  const status = property.availabilityStatus || (property.status === 'Sold Out' ? 'Sold Out' : 'Available');
  if (status === 'Sold Out' || status === 'Unavailable') {
    return {
      label: status,
      dotClass: 'bg-[#55565A]',
      pillClass: 'border-[#D4DDE7] bg-[#F4F6F8] text-[#55565A]',
    };
  }
  if (status === 'Limited Availability') {
    return {
      label: status,
      dotClass: 'bg-[#1264A0]',
      pillClass: 'border-[#1264A0]/25 bg-[#EBF3FA] text-[#164B78]',
    };
  }
  return {
    label: status,
    dotClass: 'bg-[#20B7D5]',
    pillClass: 'border-[#20B7D5]/35 bg-[#EFFAFC] text-[#164B78]',
  };
}

function getStatusPillClass(status: PropertyProject['status']): string {
  switch (status) {
    case 'Ongoing':
      return 'bg-[#1264A0] text-white';
    case 'Upcoming':
      return 'bg-[#164B78] text-white';
    case 'Completed':
      return 'bg-white/95 text-[#164B78] border border-white/60';
    default:
      return 'bg-[#55565A] text-white';
  }
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function pickSecondaryImage(
  property: PropertyProject,
  avoidSrcs: string[] = []
): { src: string; alt: string } {
  const candidates = (property.gallery || []).filter(
    (g) => g.src && g.src !== property.heroImage && !avoidSrcs.includes(g.src)
  );
  if (candidates.length > 0) {
    const picked = candidates[0];
    return { src: picked.src, alt: picked.alt || `${property.title} view` };
  }
  const fallback = (property.gallery || []).find((g) => g.src && g.src !== property.heroImage);
  if (fallback) {
    return { src: fallback.src, alt: fallback.alt || `${property.title} view` };
  }
  return { src: property.heroImage, alt: property.title };
}

/**
 * Architectural overlapping horizontal property gallery powered strictly by live MongoDB records.
 * - Desktop / Laptop (1024px+): Iconic 5-card cascading fan centered around one prominent white portfolio card.
 * - Tablet (768px): Clean 3-card overlapping composition (-1, 0, +1).
 * - Mobile (<768px): Native horizontal snap-swipe carousel with zero page overflow.
 */
export function PropertyPortfolioGallery({
  properties,
  loading,
  error,
  onRetry,
  onExploreLayout,
}: PropertyPortfolioGalleryProps) {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const mobileTrackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [inView, setInView] = useState(false);

  const count = properties.length;

  useEffect(() => {
    if (count > 0 && activeIndex >= count) {
      setActiveIndex(0);
    }
  }, [count, activeIndex]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [loading, count]);

  const goTo = useCallback(
    (nextIdx: number) => {
      if (count <= 1) return;
      setActiveIndex(mod(nextIdx, count));
    },
    [count]
  );

  const handlePrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);
  const handleNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (count <= 1) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      }
    },
    [count, handlePrev, handleNext]
  );

  // Sync mobile active index indicator while finger-swiping
  const handleMobileScroll = useCallback(() => {
    const track = mobileTrackRef.current;
    if (!track || count === 0) return;
    const cards = Array.from(track.querySelectorAll<HTMLElement>('[data-mobile-card]'));
    if (!cards.length) return;
    const trackCenter = track.scrollLeft + track.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Number.POSITIVE_INFINITY;
    cards.forEach((card, idx) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const dist = Math.abs(cardCenter - trackCenter);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });
    if (closestIdx !== activeIndex) {
      setActiveIndex(closestIdx);
    }
  }, [activeIndex, count]);

  const scrollMobileTo = useCallback((idx: number) => {
    const track = mobileTrackRef.current;
    if (!track) return;
    const card = track.querySelectorAll<HTMLElement>('[data-mobile-card]')[idx];
    if (!card) return;
    const targetLeft = card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2;
    track.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    setActiveIndex(idx);
  }, []);

  // Build real-data desktop overlapping slots (-2, -1, 0, +1, +2)
  const desktopSlots = useMemo<GallerySlotItem[]>(() => {
    if (count === 0) return [];
    const active = properties[activeIndex];
    const items: GallerySlotItem[] = [
      {
        key: `center-${active.id}`,
        offset: 0,
        propertyIndex: activeIndex,
        property: active,
        imageSrc: active.heroImage,
        imageAlt: active.title,
        isSecondaryGalleryView: false,
      },
    ];

    if (count === 2) {
      const otherIdx = mod(activeIndex + 1, count);
      const other = properties[otherIdx];
      items.push({
        key: `right1-${other.id}`,
        offset: 1,
        propertyIndex: otherIdx,
        property: other,
        imageSrc: other.heroImage,
        imageAlt: other.title,
        isSecondaryGalleryView: false,
      });
      return items;
    }

    if (count >= 3) {
      const left1Idx = mod(activeIndex - 1, count);
      const right1Idx = mod(activeIndex + 1, count);
      const left1 = properties[left1Idx];
      const right1 = properties[right1Idx];

      items.push({
        key: `left1-${left1.id}`,
        offset: -1,
        propertyIndex: left1Idx,
        property: left1,
        imageSrc: left1.heroImage,
        imageAlt: left1.title,
        isSecondaryGalleryView: false,
      });
      items.push({
        key: `right1-${right1.id}`,
        offset: 1,
        propertyIndex: right1Idx,
        property: right1,
        imageSrc: right1.heroImage,
        imageAlt: right1.title,
        isSecondaryGalleryView: false,
      });

      if (count >= 5) {
        const left2Idx = mod(activeIndex - 2, count);
        const right2Idx = mod(activeIndex + 2, count);
        const left2 = properties[left2Idx];
        const right2 = properties[right2Idx];
        items.push({
          key: `left2-${left2.id}`,
          offset: -2,
          propertyIndex: left2Idx,
          property: left2,
          imageSrc: left2.heroImage,
          imageAlt: left2.title,
          isSecondaryGalleryView: false,
        });
        items.push({
          key: `right2-${right2.id}`,
          offset: 2,
          propertyIndex: right2Idx,
          property: right2,
          imageSrc: right2.heroImage,
          imageAlt: right2.title,
          isSecondaryGalleryView: false,
        });
      } else {
        // When 3–4 live properties exist, flank outer depth slots with distinct real secondary gallery views
        // of the adjacent live MongoDB properties (zero invented or placeholder property records).
        const usedCenterHero = [active.heroImage, left1.heroImage, right1.heroImage];
        const leftAlt = pickSecondaryImage(left1, usedCenterHero);
        const rightAlt = pickSecondaryImage(right1, [...usedCenterHero, leftAlt.src]);
        items.push({
          key: `left2-alt-${left1.id}`,
          offset: -2,
          propertyIndex: left1Idx,
          property: left1,
          imageSrc: leftAlt.src,
          imageAlt: leftAlt.alt,
          isSecondaryGalleryView: true,
        });
        items.push({
          key: `right2-alt-${right1.id}`,
          offset: 2,
          propertyIndex: right1Idx,
          property: right1,
          imageSrc: rightAlt.src,
          imageAlt: rightAlt.alt,
          isSecondaryGalleryView: true,
        });
      }
    }

    return items;
  }, [properties, activeIndex, count]);

  if (loading) {
    return (
      <div className="relative flex items-center justify-center py-8" aria-busy="true">
        <div className="hidden h-[250px] w-[180px] -mr-8 rounded-2xl border border-white/15 bg-white/10 animate-pulse lg:block" />
        <div className="hidden h-[330px] w-[240px] -mr-10 rounded-2xl border border-white/20 bg-white/15 animate-pulse md:block" />
        <div className="z-10 h-[490px] w-full max-w-[420px] rounded-2xl border border-white/80 bg-white/95 shadow-[0_32px_90px_-18px_rgba(8,15,28,0.62)] animate-pulse" />
        <div className="hidden h-[330px] w-[240px] -ml-10 rounded-2xl border border-white/20 bg-white/15 animate-pulse md:block" />
        <div className="hidden h-[250px] w-[180px] -ml-8 rounded-2xl border border-white/15 bg-white/10 animate-pulse lg:block" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-white/80 bg-white p-10 text-center shadow-[0_28px_72px_-20px_rgba(8,15,28,0.55)] space-y-3">
        <AlertCircle className="mx-auto h-6 w-6 text-[#1264A0]" />
        <h3 className="font-heading text-xl font-semibold text-[#1C2733]">
          Unable to load properties right now
        </h3>
        <p className="mx-auto max-w-md text-sm text-[#55565A]">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 inline-flex cursor-pointer items-center justify-center rounded-full bg-[#1264A0] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#164B78]"
        >
          Retry Loading
        </button>
      </div>
    );
  }

  if (count === 0) {
    return (
      <div className="rounded-2xl border border-white/80 bg-white p-10 text-center shadow-[0_28px_72px_-20px_rgba(8,15,28,0.55)]">
        <h3 className="font-heading text-xl font-semibold text-[#1C2733]">
          New Visakhapatnam Developments Publishing Soon
        </h3>
        <p className="mt-2 text-sm text-[#55565A]">
          Submit an enquiry below to receive upcoming launch updates directly.
        </p>
      </div>
    );
  }

  const activeProperty = properties[activeIndex];
  const progressPct = count > 1 ? ((activeIndex + 1) / count) * 100 : 100;

  return (
    <div
      ref={sectionRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      role="region"
      aria-roledescription="carousel"
      aria-label="Grace SRK Properties Portfolio Gallery"
      className={`relative outline-none focus-visible:ring-2 focus-visible:ring-[#20B7D5] focus-visible:ring-offset-4 focus-visible:ring-offset-[#2A3544] rounded-2xl transition-all duration-[800ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transform-none motion-reduce:opacity-100 motion-reduce:transition-none ${
        inView ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
      }`}
    >
      {/* DESKTOP & TABLET: Layered Overlapping Architectural Portfolio Gallery */}
      <div className="relative hidden min-h-[500px] items-center justify-center overflow-x-clip py-4 md:flex lg:min-h-[545px] xl:min-h-[575px]">
        {desktopSlots.map((slot) => {
          const isCenter = slot.offset === 0;
          const isOuter = Math.abs(slot.offset) === 2;

          if (isCenter) {
            const prop = slot.property;
            const startingPrice = getConfiguredStartingPrice(prop);
            const availability = getAvailabilityBadge(prop);
            const totalPlots = prop.plotStats?.totalCount ?? prop.totalPlots ?? 0;
            const availablePlots = prop.plotStats?.availableCount ?? 0;

            return (
              <article
                key={slot.key}
                style={{
                  transform: 'translate3d(0, 0, 0) scale(1)',
                  zIndex: 30,
                }}
                className="group relative w-[360px] shrink-0 overflow-hidden rounded-2xl border border-white/95 bg-white shadow-[0_32px_90px_-18px_rgba(8,15,28,0.62)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:w-[390px] xl:w-[420px]"
              >
                {/* Top Editorial Info Panel (crisp white architectural frame) */}
                <div className="space-y-3 p-6 pb-5 xl:p-7 xl:pb-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-sans text-[11px] font-bold tabular-nums text-[#164B78]">
                        {String(activeIndex + 1).padStart(2, '0')}
                      </span>
                      <span className="h-[2px] w-4 shrink-0 bg-[#20B7D5]" aria-hidden="true" />
                      <span className="truncate font-sans text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
                        {prop.category}
                      </span>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-sans text-[10.5px] font-semibold ${availability.pillClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${availability.dotClass}`} />
                      {availability.label}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-heading text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-[#1C2733] xl:text-[25px]">
                      <Link
                        to={`/properties/${prop.slug}`}
                        className="transition-colors hover:text-[#1264A0]"
                      >
                        {prop.title}
                      </Link>
                    </h3>
                    <p className="mt-1.5 flex items-center gap-1.5 font-sans text-[12.5px] font-medium text-[#55565A]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1264A0]" />
                      <span className="truncate">{prop.location}</span>
                    </p>
                  </div>

                  <p className="line-clamp-2 font-sans text-[13px] leading-[1.6] text-[#55565A]">
                    {prop.shortIntro}
                  </p>

                  {(startingPrice || totalPlots > 0) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF1F6] pt-2.5 text-[12px]">
                      {startingPrice ? (
                        <span className="font-sans font-semibold text-[#164B78]">
                          From {startingPrice}
                        </span>
                      ) : (
                        <span className="font-sans text-[#55565A]">
                          {totalPlots > 0 ? `${availablePlots} of ${totalPlots} plots available` : ''}
                        </span>
                      )}
                      {startingPrice && totalPlots > 0 && (
                        <span className="font-sans text-[#55565A]">
                          {availablePlots}/{totalPlots} plots open
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Prominent Property Photo Frame */}
                <div className="px-3 pb-3">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#E8EDF2]">
                    <img
                      src={prop.heroImage}
                      alt={prop.title}
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.045] motion-reduce:transition-none"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D1C30]/75 via-[#0D1C30]/10 to-transparent"
                      aria-hidden="true"
                    />
                    <span
                      className={`absolute top-3 left-3 rounded-full px-2.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-[0.1em] ${getStatusPillClass(prop.status)}`}
                    >
                      {prop.status}
                    </span>

                    <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
                      {onExploreLayout ? (
                        <button
                          type="button"
                          onClick={() => onExploreLayout(prop)}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/35 bg-[#0D1C30]/55 px-2.5 py-2 font-sans text-[11px] font-semibold text-white backdrop-blur-sm transition hover:bg-[#0D1C30]/80"
                        >
                          <Compass className="h-3.5 w-3.5 text-[#7DD3FC]" />
                          <span>Layout</span>
                        </button>
                      ) : (
                        <span className="truncate font-sans text-[11.5px] font-medium text-white/90">
                          {prop.corridorFilter}
                        </span>
                      )}
                      <Link
                        to={`/properties/${prop.slug}`}
                        className="group/btn inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-4 py-2 font-sans text-[12px] font-semibold text-[#164B78] shadow-sm transition-colors hover:bg-[#1264A0] hover:text-white"
                      >
                        <span>View Property</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          }

          // Flanking overlapping architectural photo cards (tucked cleanly behind center card)
          const translateX =
            slot.offset === -1
              ? '-translate-x-[235px] lg:-translate-x-[285px] xl:-translate-x-[320px]'
              : slot.offset === 1
              ? 'translate-x-[235px] lg:translate-x-[285px] xl:translate-x-[320px]'
              : slot.offset === -2
              ? 'lg:-translate-x-[405px] xl:-translate-x-[500px]'
              : 'lg:translate-x-[405px] xl:translate-x-[500px]';

          return (
            <button
              key={slot.key}
              type="button"
              onClick={() => goTo(slot.propertyIndex)}
              aria-label={`View ${slot.property.title} in center showcase`}
              className={`group absolute cursor-pointer overflow-hidden rounded-2xl border border-white/25 bg-[#1B2532] text-left transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 motion-reduce:transition-none ${translateX} ${
                isOuter
                  ? 'z-10 hidden h-[240px] w-[180px] opacity-85 shadow-[0_22px_54px_-18px_rgba(8,15,28,0.65)] hover:opacity-100 lg:block xl:h-[275px] xl:w-[200px]'
                  : 'z-20 h-[300px] w-[205px] opacity-95 shadow-[0_26px_64px_-20px_rgba(8,15,28,0.72)] hover:opacity-100 lg:h-[335px] lg:w-[245px] xl:h-[375px] xl:w-[265px]'
              }`}
            >
              <img
                src={slot.imageSrc}
                alt={slot.imageAlt}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06] motion-reduce:transition-none"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D1C30]/72 via-[#0D1C30]/10 to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-100"
                aria-hidden="true"
              />
              {!slot.isSecondaryGalleryView && (
                <div
                  className={`absolute bottom-3.5 text-white ${
                    slot.offset > 0
                      ? 'left-12 right-3.5 text-right'
                      : 'left-3.5 right-12 text-left'
                  }`}
                >
                  <p className="truncate font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7DD3FC]">
                    {slot.property.category}
                  </p>
                  <p className="mt-0.5 line-clamp-1 font-heading text-[13px] font-semibold leading-snug text-white">
                    {slot.property.title}
                  </p>
                  <p className="truncate font-sans text-[11px] text-white/80">
                    {slot.property.location}
                  </p>
                </div>
              )}
              {slot.isSecondaryGalleryView && (
                <div
                  className={`absolute bottom-3 text-white/90 ${
                    slot.offset > 0
                      ? 'left-10 right-3 text-right'
                      : 'left-3 right-10 text-left'
                  }`}
                >
                  <p className="truncate font-sans text-[10px] font-medium uppercase tracking-[0.1em]">
                    Gallery View
                  </p>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Desktop / Tablet Controls & Progress Bar */}
      <div className="mt-8 hidden items-center justify-between gap-6 md:flex">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrev}
            disabled={count <= 1}
            aria-label="Previous property"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/35 bg-white/[0.06] text-white backdrop-blur-sm transition-all hover:border-[#20B7D5] hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:border-white/15 disabled:text-white/35"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={count <= 1}
            aria-label="Next property"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/35 bg-white/[0.06] text-white backdrop-blur-sm transition-all hover:border-[#20B7D5] hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:border-white/15 disabled:text-white/35"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <span className="ml-2 font-sans text-[12px] font-medium text-white/80">
            {activeProperty.title}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            {properties.map((p, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  aria-label={`Select ${p.title}`}
                  aria-current={isActive ? 'true' : undefined}
                  className={`h-1.5 cursor-pointer rounded-full transition-all duration-300 ${
                    isActive
                      ? 'w-7 bg-[#20B7D5]'
                      : 'w-2 bg-white/30 hover:bg-white/60'
                  }`}
                />
              );
            })}
          </div>
          <div className="h-[2px] w-20 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#20B7D5] via-[#7DD3FC] to-white transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="font-sans text-[12px] font-semibold tabular-nums text-white/90">
            {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
          </span>
          <p className="hidden max-w-[220px] border-l border-white/15 pl-4 text-right font-sans text-[11.5px] leading-[1.4] text-white/65 xl:block">
            Thoughtfully planned spaces defined by clarity and lasting value.
          </p>
        </div>
      </div>

      {/* MOBILE (<768px): Native Horizontal Scroll-Snap Swipe Carousel (no arrows required) */}
      <div className="md:hidden">
        <div
          ref={mobileTrackRef}
          onScroll={handleMobileScroll}
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 pt-1"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {properties.map((prop, idx) => {
            const isActive = idx === activeIndex;
            const startingPrice = getConfiguredStartingPrice(prop);
            const availability = getAvailabilityBadge(prop);
            const totalPlots = prop.plotStats?.totalCount ?? prop.totalPlots ?? 0;
            const availablePlots = prop.plotStats?.availableCount ?? 0;

            return (
              <article
                key={prop.id}
                data-mobile-card
                className={`flex w-[84vw] max-w-[330px] shrink-0 snap-center flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-300 ${
                  isActive
                    ? 'border-[#1264A0]/35 shadow-[0_18px_40px_-20px_rgba(22,75,120,0.22)]'
                    : 'border-[#E2E8EF] shadow-sm opacity-90'
                }`}
              >
                <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-[#E8EDF2]">
                  <img
                    src={prop.heroImage}
                    alt={prop.title}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    className="h-full w-full object-cover"
                  />
                  <span
                    className={`absolute top-3 left-3 rounded-full px-2.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-[0.1em] ${getStatusPillClass(prop.status)}`}
                  >
                    {prop.status}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2.5 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
                      {prop.category}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-sans text-[10px] font-semibold ${availability.pillClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${availability.dotClass}`} />
                      {availability.label}
                    </span>
                  </div>

                  <h3 className="font-heading text-[19px] font-bold leading-[1.25] tracking-[-0.015em] text-[#1C2733]">
                    {prop.title}
                  </h3>

                  <p className="flex items-center gap-1.5 font-sans text-[12.5px] font-medium text-[#55565A]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1264A0]" />
                    <span className="truncate">{prop.location}</span>
                  </p>

                  {(startingPrice || totalPlots > 0) && (
                    <p className="font-sans text-[12px] font-semibold text-[#164B78]">
                      {startingPrice
                        ? `From ${startingPrice}`
                        : `${availablePlots} of ${totalPlots} plots available`}
                    </p>
                  )}

                  <div className="mt-auto flex flex-col gap-2 pt-3">
                    {onExploreLayout && (
                      <button
                        type="button"
                        onClick={() => onExploreLayout(prop)}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#20B7D5]/60 bg-[#F7F9FB] px-4 py-2 font-sans text-[12.5px] font-semibold text-[#164B78] transition hover:border-[#1264A0] hover:bg-[#EBF3FA]"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#1264A0]" />
                        <span>Explore Layout</span>
                      </button>
                    )}
                    <Link
                      to={`/properties/${prop.slug}`}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1264A0] px-4 py-2.5 font-sans text-[13px] font-semibold text-white transition hover:bg-[#164B78]"
                    >
                      <span>View Property</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Mobile Progress Indicator */}
        <div className="mt-4 flex items-center justify-between gap-4 px-1">
          <div className="flex items-center gap-1.5">
            {properties.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => scrollMobileTo(idx)}
                aria-label={`Jump to ${p.title}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === activeIndex ? 'w-6 bg-[#20B7D5]' : 'w-2 bg-white/30'
                }`}
              />
            ))}
          </div>
          <span className="font-sans text-[11.5px] font-semibold tabular-nums text-white/85">
            {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')} · Swipe
          </span>
        </div>
      </div>
    </div>
  );
}
