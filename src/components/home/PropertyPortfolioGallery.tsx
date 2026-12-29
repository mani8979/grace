import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Compass, Layers, MapPin } from 'lucide-react';
import type { PropertyProject } from '../../data/projects';
import { ResponsivePicture } from '../ResponsivePicture';
import { CloudOfferTag } from '../CloudOfferTag';
import { notifyRouteLeaving, preloadRouteForPath } from '../../utils/routePreload';
import {
  formatPropertyLocation,
  formatPropertyMainLocation,
  formatPropertyTitle,
} from '../../utils/propertyDisplay';

interface PropertyPortfolioGalleryProps {
  properties: PropertyProject[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onExploreLayout?: (project: PropertyProject) => void;
}

interface GallerySlotItem {
  slotId: number;
  offset: number;
  propertyIndex: number;
  property: PropertyProject;
  heroSrc: string;
  secondarySrc: string | null;
  secondaryAlt: string;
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
  const navigate = useNavigate();
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const desktopDeckRef = useRef<HTMLDivElement | null>(null);
  const mobileTrackRef = useRef<HTMLDivElement | null>(null);
  const activeDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    triggered: boolean;
  } | null>(null);
  const suppressClickUntilRef = useRef<number>(0);
  const lastSwipeTsRef = useRef<number>(0);
  const touchSwipeRef = useRef<{ startX: number; startY: number; triggered: boolean } | null>(null);
  const wheelAccumRef = useRef<number>(0);
  const wheelLastTsRef = useRef<number>(0);
  const wheelCooldownUntilRef = useRef<number>(0);
  // Monotonic cursor preserves stable DOM keys across steps so cards glide smoothly from slot to slot
  const [cursor, setCursor] = useState(0);
  const inView = true;

  const count = properties.length;
  const activeIndex = count > 0 ? mod(cursor, count) : 0;

  useEffect(() => {
    if (count > 0) {
      setCursor((prev) => mod(prev, count));
    } else {
      setCursor(0);
    }
  }, [count]);

  const stepCursorBy = useCallback(
    (delta: number) => {
      if (count <= 1 || delta === 0) return;
      setCursor((prev) => prev + delta);
    },
    [count]
  );

  const goTo = useCallback(
    (targetIdx: number) => {
      if (count <= 1) return;
      const clampedTarget = mod(targetIdx, count);
      if (clampedTarget === activeIndex) return;
      let delta = clampedTarget - activeIndex;
      if (delta > count / 2) delta -= count;
      if (delta < -count / 2) delta += count;
      setCursor((prev) => prev + delta);
    },
    [activeIndex, count]
  );

  const handlePrev = useCallback(() => stepCursorBy(-1), [stepCursorBy]);
  const handleNext = useCallback(() => stepCursorBy(1), [stepCursorBy]);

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

  // Horizontal touchpad / Shift+Wheel side scrolling for touch laptops & desktop trackpads
  useEffect(() => {
    const deck = desktopDeckRef.current;
    if (!deck || count <= 1) return;

    const handleWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      const isHorizontalIntent =
        (absX > 1.5 && absX >= absY * 1.05) || (e.shiftKey && absY > 1.5);
      if (!isHorizontalIntent) return;

      e.preventDefault();
      const now = Date.now();
      if (now < wheelCooldownUntilRef.current) {
        wheelLastTsRef.current = now;
        return;
      }

      if (now - wheelLastTsRef.current > 180) {
        wheelAccumRef.current = 0;
      }
      wheelLastTsRef.current = now;

      const scale = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 240 : 1;
      const rawDelta = absX >= absY ? e.deltaX : e.deltaY;
      wheelAccumRef.current += rawDelta * scale;

      if (Math.abs(wheelAccumRef.current) >= 32) {
        stepCursorBy(wheelAccumRef.current > 0 ? 1 : -1);
        wheelAccumRef.current = 0;
        wheelCooldownUntilRef.current = now + 360;
      }
    };

    deck.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      deck.removeEventListener('wheel', handleWheel);
    };
  }, [count, loading, error, stepCursorBy]);

  const triggerSwipe = useCallback(
    (delta: number) => {
      const now = Date.now();
      if (now - lastSwipeTsRef.current < 240) return;
      lastSwipeTsRef.current = now;
      suppressClickUntilRef.current = now + 450;
      stepCursorBy(delta);
    },
    [stepCursorBy]
  );

  // Touchscreen swipe & mouse/pen horizontal drag on desktop/tablet carousel deck
  useEffect(() => {
    const handleWindowPointerMove = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId || drag.triggered) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(dx) * 1.35) {
        // User is scrolling vertically; release horizontal tracking
        activeDragRef.current = null;
        return;
      }

      if (Math.abs(dx) >= 36 && Math.abs(dx) >= Math.abs(dy) * 1.1) {
        drag.triggered = true;
        triggerSwipe(dx < 0 ? 1 : -1);
      }
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;

      if (!drag.triggered) {
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        if (Math.abs(dx) >= 30 && Math.abs(dx) >= Math.abs(dy) * 1.1) {
          triggerSwipe(dx < 0 ? 1 : -1);
        } else if (Math.abs(dx) > 12) {
          suppressClickUntilRef.current = Date.now() + 250;
        }
      }
      activeDragRef.current = null;
    };

    const handleWindowPointerCancel = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (drag && drag.pointerId === e.pointerId) {
        activeDragRef.current = null;
      }
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerCancel);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerCancel);
    };
  }, [triggerSwipe]);

  const handleDeckTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (count <= 1 || e.touches.length !== 1) return;
      const touch = e.touches[0];
      touchSwipeRef.current = {
        startX: touch.clientX,
        startY: touch.clientY,
        triggered: false,
      };
    },
    [count]
  );

  const handleDeckTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const state = touchSwipeRef.current;
      if (!state || state.triggered || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - state.startX;
      const dy = touch.clientY - state.startY;
      if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(dx) * 1.35) {
        touchSwipeRef.current = null;
        return;
      }
      if (Math.abs(dx) >= 36 && Math.abs(dx) >= Math.abs(dy) * 1.1) {
        state.triggered = true;
        triggerSwipe(dx < 0 ? 1 : -1);
      }
    },
    [triggerSwipe]
  );

  const handleDeckTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const state = touchSwipeRef.current;
      if (!state) return;
      if (!state.triggered && e.changedTouches.length > 0) {
        const touch = e.changedTouches[0];
        const dx = touch.clientX - state.startX;
        const dy = touch.clientY - state.startY;
        if (Math.abs(dx) >= 30 && Math.abs(dx) >= Math.abs(dy) * 1.1) {
          triggerSwipe(dx < 0 ? 1 : -1);
        }
      }
      touchSwipeRef.current = null;
    },
    [triggerSwipe]
  );

  const handleDeckPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (count <= 1) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activeDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        triggered: false,
      };
    },
    [count]
  );

  const handleDeckClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (Date.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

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
      goTo(closestIdx);
    }
  }, [activeIndex, count, goTo]);

  const scrollMobileTo = useCallback(
    (idx: number) => {
      const track = mobileTrackRef.current;
      if (!track) return;
      const card = track.querySelectorAll<HTMLElement>('[data-mobile-card]')[idx];
      if (!card) return;
      const targetLeft = card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2;
      track.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
      goTo(idx);
    },
    [goTo]
  );

  // Build continuous virtual deck slots around monotonic `cursor` for smooth slot-to-slot sliding
  const desktopSlots = useMemo<GallerySlotItem[]>(() => {
    if (count === 0) return [];
    const offsets =
      count === 1
        ? [0]
        : count === 2
        ? [-2, -1, 0, 1, 2]
        : [-3, -2, -1, 0, 1, 2, 3];

    return offsets.map((offset) => {
      const slotId = cursor + offset;
      const propertyIndex = mod(slotId, count);
      const prop = properties[propertyIndex];
      const secondary = count < 5 ? pickSecondaryImage(prop, [prop.heroImage]) : null;
      return {
        slotId,
        offset,
        propertyIndex,
        property: prop,
        heroSrc: prop.heroImage,
        secondarySrc: secondary && secondary.src !== prop.heroImage ? secondary.src : null,
        secondaryAlt: secondary ? secondary.alt : prop.title,
      };
    });
  }, [properties, cursor, count]);

  if (loading) {
    return (
      <div className="relative flex min-h-[540px] sm:min-h-[615px] items-center justify-center py-8" aria-busy="true">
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
  const activeMainLocation = formatPropertyMainLocation(activeProperty);
  const activeTitle = formatPropertyTitle(activeProperty);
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
      {/* DESKTOP & TABLET: Layered Overlapping Architectural Portfolio Gallery with Continuous Physical Glide */}
      <div
        ref={desktopDeckRef}
        onPointerDown={handleDeckPointerDown}
        onTouchStart={handleDeckTouchStart}
        onTouchMove={handleDeckTouchMove}
        onTouchEnd={handleDeckTouchEnd}
        onTouchCancel={() => {
          touchSwipeRef.current = null;
        }}
        onClickCapture={handleDeckClickCapture}
        onDragStart={(e) => e.preventDefault()}
        style={{ touchAction: 'pan-y', overscrollBehaviorX: 'contain' }}
        className="relative hidden h-[520px] select-none items-center justify-center overflow-x-clip py-4 md:flex lg:h-[565px] xl:h-[590px]"
      >
        {desktopSlots.map((slot) => {
          const isCenter = slot.offset === 0;
          const isOuterWing = Math.abs(slot.offset) >= 2;
          const isSecondaryGalleryView = Boolean(slot.secondarySrc) && isOuterWing;
          const prop = slot.property;
          const displayLocation = formatPropertyLocation(prop);
          const displayMainLocation = formatPropertyMainLocation(prop);
          const displayTitle = formatPropertyTitle(prop);
          const startingPrice = getConfiguredStartingPrice(prop);
          const availability = getAvailabilityBadge(prop);
          const totalPlots = prop.plotStats?.totalCount ?? prop.totalPlots ?? 0;
          const availablePlots = prop.plotStats?.availableCount ?? 0;
          const plotOfferCount = (prop.plots || []).filter((pl) =>
            Boolean((pl.offerTag || '').trim() || (pl.offerDetails || '').trim())
          ).length;
          const offerBadge =
            (prop.offerTag || '').trim() ||
            (prop.offerDetails?.trim()
              ? 'Special Offer'
              : plotOfferCount > 0
                ? `${plotOfferCount} Plot ${plotOfferCount === 1 ? 'Offer' : 'Offers'}`
                : '');
          const hasOffer = Boolean(offerBadge);

          return (
            <article
              key={slot.slotId}
              data-offset={slot.offset}
              data-slot-card="true"
              data-offer-card={hasOffer ? 'true' : 'false'}
              onClick={
                isCenter
                  ? (e) => {
                      if ((e.target as HTMLElement).closest('a, button')) return;
                      notifyRouteLeaving();
                      navigate(`/properties/${prop.slug}`);
                    }
                  : undefined
              }
              className={`gallery-deck-card group overflow-hidden rounded-2xl ${
                hasOffer
                  ? isCenter
                    ? 'cursor-pointer border-[2.5px] border-[#FBBF24] bg-white ring-2 ring-[#FDE047]/75 shadow-[0_0_36px_rgba(251,191,36,0.55),0_32px_90px_-18px_rgba(8,15,28,0.62)]'
                    : 'cursor-pointer border-2 border-[#F59E0B]/85 bg-[#1B2532] ring-1 ring-[#FDE047]/55 shadow-[0_0_24px_rgba(251,191,36,0.4),0_26px_64px_-20px_rgba(8,15,28,0.72)]'
                  : isCenter
                    ? 'cursor-pointer border border-white/95 bg-white shadow-[0_32px_90px_-18px_rgba(8,15,28,0.62)]'
                    : 'cursor-pointer border border-white/25 bg-[#1B2532] shadow-[0_26px_64px_-20px_rgba(8,15,28,0.72)]'
              }`}
            >
              {/* Top Editorial Info Panel (smoothly reveals when card settles into center slot 0) */}
              <div
                className={`relative z-10 space-y-2 p-5 pb-3 transition-all duration-300 ease-out xl:p-6 xl:pb-3.5 ${
                  isCenter
                    ? 'pointer-events-auto translate-y-0 opacity-100 delay-150'
                    : 'pointer-events-none -translate-y-2 opacity-0'
                }`}
                aria-hidden={!isCenter}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="font-sans text-[11px] font-bold tabular-nums text-[#164B78]">
                      {String(slot.propertyIndex + 1).padStart(2, '0')}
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

                <div className="space-y-1.5">
                  <h3 className="flex items-center gap-1.5 font-heading text-[19px] font-bold leading-[1.2] tracking-[-0.02em] text-[#173B70] lg:text-[20px] xl:text-[22px]">
                    <MapPin className="h-4 w-4 shrink-0 text-[#1264A0] xl:h-[18px] xl:w-[18px]" />
                    <Link
                      to={`/properties/${prop.slug}`}
                      tabIndex={isCenter ? 0 : -1}
                      className="truncate transition-colors hover:text-[#1264A0]"
                    >
                      {displayMainLocation}
                    </Link>
                  </h3>
                  <div>
                    <Link
                      to={`/properties/${prop.slug}`}
                      tabIndex={-1}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#176BA0]/20 border-l-[3px] border-l-[#20B7D5] bg-[#F4F9FD] px-2.5 py-1 font-heading text-[12.5px] font-bold text-[#1C2733] transition-colors hover:bg-[#EAF4FD] xl:text-[13.5px]"
                    >
                      <Layers className="h-3.5 w-3.5 shrink-0 text-[#1264A0]" />
                      <span className="truncate">{displayTitle}</span>
                    </Link>
                  </div>
                  {displayLocation &&
                    displayLocation.toLowerCase() !== displayMainLocation.toLowerCase() && (
                      <p className="flex items-center gap-1 font-sans text-[11px] font-medium text-[#55565A] xl:text-[11.5px]">
                        <MapPin className="h-3 w-3 shrink-0 text-[#176BA0]" />
                        <span className="truncate">{displayLocation}</span>
                      </p>
                    )}
                </div>

                <p className="line-clamp-1 font-sans text-[12px] leading-[1.45] text-[#55565A] xl:text-[12.5px]">
                  {prop.shortIntro}
                </p>

                {(startingPrice || totalPlots > 0) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF1F6] pt-1.5 text-[11.5px] xl:pt-2 xl:text-[12px]">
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

              {/* Dynamic Property Photo Frame: full-bleed in flanks, settling seamlessly into bottom editorial cutout in center */}
              <div
                className={`gallery-deck-photo absolute overflow-hidden ${
                  isCenter
                    ? 'inset-x-3 bottom-3 top-[47%] rounded-xl bg-[#E8EEF5] lg:top-[45%] xl:top-[44%]'
                    : 'inset-0 rounded-2xl bg-[#E8EDF2]'
                }`}
              >
                {isCenter && (
                  <ResponsivePicture
                    src={slot.heroSrc}
                    alt=""
                    aria-hidden="true"
                    sizes="(max-width: 1024px) 60vw, 520px"
                    className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-xl"
                  />
                )}
                <ResponsivePicture
                  src={slot.heroSrc}
                  alt={prop.title}
                  sizes="(max-width: 1024px) 60vw, 520px"
                  loading={isCenter ? 'eager' : 'lazy'}
                  fetchPriority={isCenter ? 'high' : 'auto'}
                  className={`relative z-10 h-full w-full ${isCenter ? 'object-contain' : 'object-cover'} transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none ${
                    hasOffer ? 'brightness-[1.06] contrast-[1.03] saturate-[1.05]' : ''
                  }`}
                />
                {slot.secondarySrc && (
                  <ResponsivePicture
                    src={slot.secondarySrc}
                    alt={slot.secondaryAlt}
                    sizes="(max-width: 1024px) 50vw, 420px"
                    loading="lazy"
                    className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-out group-hover:scale-[1.045] ${
                      isOuterWing ? 'opacity-100' : 'pointer-events-none opacity-0'
                    }`}
                  />
                )}
                <div
                  className="pointer-events-none absolute inset-0 z-[15] bg-gradient-to-t from-[#0D1C30]/85 via-[#0D1C30]/20 to-transparent"
                  aria-hidden="true"
                />

                {/* Center View Badges & Action Buttons */}
                <div
                  className={`absolute inset-0 z-20 transition-opacity duration-300 ${
                    isCenter ? 'pointer-events-auto opacity-100 delay-150' : 'pointer-events-none opacity-0'
                  }`}
                >
                  <span
                    className={`absolute top-3 left-3 z-20 rounded-full px-2.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-[0.1em] ${getStatusPillClass(prop.status)}`}
                  >
                    {prop.status}
                  </span>
                  {offerBadge && (
                    <div className="absolute top-2.5 right-2.5 z-20 max-w-[58%]">
                      <CloudOfferTag label={offerBadge} size="sm" />
                    </div>
                  )}

                  <div className="absolute inset-x-3 bottom-3 z-20 flex items-center justify-between gap-2">
                    {onExploreLayout ? (
                      <button
                        type="button"
                        tabIndex={isCenter ? 0 : -1}
                        onClick={() => onExploreLayout(prop)}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/45 bg-[#0D1C30]/80 px-3 py-2 font-sans text-[11.5px] font-semibold text-white shadow-sm backdrop-blur-sm transition hover:bg-[#1264A0]"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#7DD3FC]" />
                        <span>Layout</span>
                      </button>
                    ) : (
                      <Link
                        to={`/properties/${prop.slug}#explore-layout`}
                        tabIndex={isCenter ? 0 : -1}
                        onMouseEnter={() => preloadRouteForPath(`/properties/${prop.slug}`, { includeGisExplorer: true })}
                        onTouchStart={() => preloadRouteForPath(`/properties/${prop.slug}`, { includeGisExplorer: true })}
                        onClick={() => notifyRouteLeaving()}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/45 bg-[#0D1C30]/80 px-3 py-2 font-sans text-[11.5px] font-semibold text-white shadow-sm backdrop-blur-sm transition hover:bg-[#1264A0]"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#7DD3FC]" />
                        <span>Layout</span>
                      </Link>
                    )}
                    <Link
                      to={`/properties/${prop.slug}`}
                      tabIndex={isCenter ? 0 : -1}
                      onMouseEnter={() => preloadRouteForPath(`/properties/${prop.slug}`, { includeGisExplorer: true })}
                      onTouchStart={() => preloadRouteForPath(`/properties/${prop.slug}`, { includeGisExplorer: true })}
                      onClick={() => notifyRouteLeaving()}
                      className="group/btn inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-4 py-2 font-sans text-[12px] font-semibold text-[#164B78] shadow-sm transition-colors hover:bg-[#1264A0] hover:text-white"
                    >
                      <span>View Property</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                    </Link>
                  </div>
                </div>

                {/* Flanking Card Caption Overlay (when offset !== 0) */}
                {!isCenter && !isSecondaryGalleryView && (
                  <div
                    className={`pointer-events-none absolute bottom-3.5 z-20 text-white transition-opacity duration-300 ${
                      slot.offset > 0
                        ? 'left-12 right-3.5 text-right'
                        : 'left-3.5 right-12 text-left'
                    }`}
                  >
                    <p className="truncate font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7DD3FC]">
                      {prop.category}
                    </p>
                    <p className="mt-0.5 line-clamp-1 font-heading text-[13.5px] font-semibold leading-snug text-white">
                      {displayMainLocation}
                    </p>
                    <p className="truncate font-sans text-[11px] font-medium text-[#BAE6FD]">
                      {displayTitle}
                    </p>
                  </div>
                )}

                {!isCenter && isSecondaryGalleryView && (
                  <div
                    className={`pointer-events-none absolute bottom-3 z-20 text-white/90 ${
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
              </div>

              {/* Full-card click target when resting in a flanking deck slot */}
              {!isCenter && (
                <button
                  type="button"
                  onClick={() => stepCursorBy(slot.offset)}
                  aria-label={`View ${prop.title} in center showcase`}
                  className="absolute inset-0 z-20 cursor-pointer bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20B7D5]"
                />
              )}
            </article>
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
          <span className="ml-2 font-sans text-[12px] font-medium text-white/85">
            {activeMainLocation} · {activeTitle}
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
        </div>
      </div>

      {/* MOBILE (<768px): Native Horizontal Scroll-Snap Swipe Carousel (no arrows required) */}
      <div className="md:hidden">
        <div
          ref={mobileTrackRef}
          onScroll={handleMobileScroll}
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 py-4"
          style={{
            WebkitOverflowScrolling: 'touch',
            touchAction: 'pan-x pan-y',
            overscrollBehaviorX: 'contain',
          }}
        >
          {properties.map((prop, idx) => {
            const isActive = idx === activeIndex;
            const displayLocation = formatPropertyLocation(prop);
            const displayMainLocation = formatPropertyMainLocation(prop);
            const displayTitle = formatPropertyTitle(prop);
            const startingPrice = getConfiguredStartingPrice(prop);
            const availability = getAvailabilityBadge(prop);
            const totalPlots = prop.plotStats?.totalCount ?? prop.totalPlots ?? 0;
            const availablePlots = prop.plotStats?.availableCount ?? 0;
            const plotOfferCount = (prop.plots || []).filter((pl) =>
              Boolean((pl.offerTag || '').trim() || (pl.offerDetails || '').trim())
            ).length;
            const offerBadge =
              (prop.offerTag || '').trim() ||
              (prop.offerDetails?.trim()
                ? 'Special Offer'
                : plotOfferCount > 0
                  ? `${plotOfferCount} Plot ${plotOfferCount === 1 ? 'Offer' : 'Offers'}`
                  : '');
            const hasOffer = Boolean(offerBadge);

            return (
              <article
                key={prop.id}
                data-mobile-card
                data-offer-card={hasOffer ? 'true' : 'false'}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('a, button')) return;
                  navigate(`/properties/${prop.slug}`);
                }}
                className={`flex w-[84vw] max-w-[330px] shrink-0 cursor-pointer snap-center flex-col overflow-hidden rounded-2xl bg-white transition-all duration-300 ${
                  hasOffer
                    ? 'border-[2.5px] border-[#F59E0B] ring-2 ring-[#FDE047]/70 shadow-[0_0_24px_rgba(251,191,36,0.48),0_18px_40px_-20px_rgba(217,119,6,0.28)]'
                    : isActive
                      ? 'border border-[#1264A0]/35 shadow-[0_18px_40px_-20px_rgba(22,75,120,0.22)]'
                      : 'border border-[#E2E8EF] shadow-sm opacity-90'
                }`}
              >
                <div className="relative aspect-[16/9] shrink-0 overflow-hidden bg-[#E8EEF5] flex items-center justify-center">
                  <ResponsivePicture
                    src={prop.heroImage}
                    alt=""
                    aria-hidden="true"
                    sizes="(max-width: 640px) 84vw, 330px"
                    className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-md"
                  />
                  <ResponsivePicture
                    src={prop.heroImage}
                    alt={prop.title}
                    sizes="(max-width: 640px) 84vw, 330px"
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    fetchPriority={idx === 0 ? 'high' : 'auto'}
                    className={`relative z-10 h-full w-full object-contain ${
                      hasOffer ? 'brightness-[1.06] contrast-[1.03] saturate-[1.05]' : ''
                    }`}
                  />
                  <span
                    className={`absolute top-3 left-3 z-20 rounded-full px-2.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-[0.1em] ${getStatusPillClass(prop.status)}`}
                  >
                    {prop.status}
                  </span>
                  {offerBadge && (
                    <div className="absolute top-2.5 right-2.5 z-20 max-w-[58%]">
                      <CloudOfferTag label={offerBadge} size="sm" />
                    </div>
                  )}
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

                  <h3 className="flex items-center gap-1.5 font-heading text-[18px] font-bold leading-[1.25] tracking-[-0.015em] text-[#173B70]">
                    <MapPin className="h-4 w-4 shrink-0 text-[#1264A0]" />
                    <Link
                      to={`/properties/${prop.slug}`}
                      className="truncate transition-colors hover:text-[#1264A0]"
                    >
                      {displayMainLocation}
                    </Link>
                  </h3>

                  <div>
                    <Link
                      to={`/properties/${prop.slug}`}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#176BA0]/20 border-l-[3px] border-l-[#20B7D5] bg-[#F4F9FD] px-2.5 py-1 font-heading text-[13px] font-bold text-[#1C2733]"
                    >
                      <Layers className="h-3.5 w-3.5 shrink-0 text-[#1264A0]" />
                      <span className="truncate">{displayTitle}</span>
                    </Link>
                  </div>

                  {displayLocation &&
                    displayLocation.toLowerCase() !== displayMainLocation.toLowerCase() && (
                      <p className="flex items-center gap-1 font-sans text-[11.5px] font-medium text-[#55565A]">
                        <MapPin className="h-3 w-3 shrink-0 text-[#176BA0]" />
                        <span className="truncate">{displayLocation}</span>
                      </p>
                    )}

                  {(startingPrice || totalPlots > 0) && (
                    <p className="font-sans text-[12px] font-semibold text-[#164B78]">
                      {startingPrice
                        ? `From ${startingPrice}`
                        : `${availablePlots} of ${totalPlots} plots available`}
                    </p>
                  )}

                  <div className="mt-auto flex flex-col gap-2 pt-3">
                    {onExploreLayout ? (
                      <button
                        type="button"
                        onClick={() => onExploreLayout(prop)}
                        className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#20B7D5]/60 bg-[#F7F9FB] px-4 py-2.5 font-sans text-[12.5px] font-semibold text-[#164B78] transition hover:border-[#1264A0] hover:bg-[#EBF3FA]"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#1264A0]" />
                        <span>Explore Layout</span>
                      </button>
                    ) : (
                      <Link
                        to={`/properties/${prop.slug}#explore-layout`}
                        onMouseEnter={() => preloadRouteForPath(`/properties/${prop.slug}`, { includeGisExplorer: true })}
                        onTouchStart={() => preloadRouteForPath(`/properties/${prop.slug}`, { includeGisExplorer: true })}
                        onClick={() => notifyRouteLeaving()}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#20B7D5]/60 bg-[#F7F9FB] px-4 py-2.5 font-sans text-[12.5px] font-semibold text-[#164B78] transition hover:border-[#1264A0] hover:bg-[#EBF3FA]"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#1264A0]" />
                        <span>Explore Layout</span>
                      </Link>
                    )}
                    <Link
                      to={`/properties/${prop.slug}`}
                      onMouseEnter={() => preloadRouteForPath(`/properties/${prop.slug}`, { includeGisExplorer: true })}
                      onTouchStart={() => preloadRouteForPath(`/properties/${prop.slug}`, { includeGisExplorer: true })}
                      onClick={() => notifyRouteLeaving()}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#1264A0] px-4 py-2.5 font-sans text-[13px] font-semibold text-white transition hover:bg-[#164B78]"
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
