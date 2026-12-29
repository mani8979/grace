import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  MapPin,
  MessageCircle,
  Tag,
} from 'lucide-react';
import { useSiteData } from '../../context/SiteDataContext';
import { ResponsivePicture } from '../ResponsivePicture';
import { CloudOfferTag } from '../CloudOfferTag';
import { useWhatsApp } from '../WhatsAppWidget';
import {
  buildPlotOfferWhatsAppMessage,
  buildPropertyOfferWhatsAppMessage,
  formatOfferSummary,
} from '../../utils/whatsappOfferMessage';
import {
  formatPropertyLocation,
  formatPropertyMainLocation,
  formatPropertyTitle,
} from '../../utils/propertyDisplay';

interface PlotOfferItem {
  id: string;
  plotNo: string;
  plotSpecs: string;
  imageUrl?: string | null;
  badgeLabel: string;
  offerBoxHeading: string;
  offerSummary: string;
  to: string;
  whatsappHref: string;
}

interface LandOfferDetails {
  badgeLabel: string;
  cloudCategoryLabel: string;
  boxHeading: string;
  summary: string;
  whatsappHref: string;
}

interface OfferPropertyGroup {
  id: string;
  code: string;
  slug: string;
  title: string;
  shortIntro: string;
  mainLocation: string;
  location: string;
  category: string;
  status: string;
  heroImage: string;
  propertyTo: string;
  layoutTo: string;
  imageBadgeLabel: string;
  cloudCategoryLabel: string;
  cloudSummary: string;
  cloudSubLabel: string;
  landOffer: LandOfferDetails | null;
  plotOffers: PlotOfferItem[];
}

function getOfferLabels(
  rawTag: string,
  defaultHeading: string,
  defaultCloudLabel: string
) {
  const clean = rawTag.trim();
  const isGeneric = !clean || clean.toLowerCase() === 'offer';
  return {
    badgeLabel: clean || 'Offer',
    offerBoxHeading: isGeneric ? defaultHeading : clean,
    cloudCategoryLabel: isGeneric ? defaultCloudLabel : clean,
  };
}

function PlotOfferCard({
  plot,
  propertyTitle,
  propertyHeroImage,
  multiPlotCarousel,
  onCheckSuppressClick,
}: {
  plot: PlotOfferItem;
  propertyTitle: string;
  propertyHeroImage: string;
  multiPlotCarousel: boolean;
  onCheckSuppressClick: (e: React.MouseEvent) => void;
}) {
  const hasCustomPlotImage = Boolean(plot.imageUrl && plot.imageUrl !== propertyHeroImage);

  return (
    <div
      data-offer-card="plot"
      onClickCapture={onCheckSuppressClick}
      className={`rounded-2xl border border-[#D4E3F1] bg-white p-4 shadow-2xs transition-colors ${
        multiPlotCarousel ? 'w-[84%] shrink-0 snap-center sm:w-[78%] lg:w-full' : 'w-full'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-heading text-lg font-bold text-[#172B42]">Plot {plot.plotNo}</h4>
        <CloudOfferTag label={plot.badgeLabel} size="sm" />
      </div>

      {hasCustomPlotImage && (
        <Link
          to={plot.to}
          draggable={false}
          className="mt-2.5 block aspect-[16/7] overflow-hidden rounded-xl bg-slate-100"
        >
          <ResponsivePicture
            src={plot.imageUrl!}
            alt={`Plot ${plot.plotNo} at ${propertyTitle}`}
            sizes="(max-width: 1024px) 84vw, 420px"
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </Link>
      )}

      {plot.plotSpecs && (
        <p className="mt-1.5 text-[12px] font-medium text-[#55565A]">{plot.plotSpecs}</p>
      )}

      <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 space-y-0.5">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-amber-900">
          <Tag className="h-3 w-3 shrink-0 text-amber-700" />
          <span>{plot.offerBoxHeading}</span>
        </div>
        <p className="text-[13.5px] font-semibold text-[#172B42]">{plot.offerSummary}</p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link
          to={plot.to}
          draggable={false}
          style={{ color: '#FFFFFF' }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1264A0] hover:bg-[#164B78] px-3 py-2 text-[12px] font-semibold text-white transition"
        >
          <span>View Plot</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <a
          href={plot.whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#1264A0]/30 bg-[#F4F9FD] hover:bg-[#164B78] hover:text-white px-3 py-2 text-[12px] font-semibold text-[#164B78] transition"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span>Enquire Offer</span>
        </a>
      </div>
    </div>
  );
}

function OfferPlotsSidePanel({
  group,
  onCheckSuppressClick,
}: {
  group: OfferPropertyGroup;
  onCheckSuppressClick: (e: React.MouseEvent) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const hasMultiPlots = group.plotOffers.length > 1;
  const [scrollState, setScrollState] = useState({
    hasVerticalOverflow: false,
    canScrollUp: false,
    canScrollDown: false,
    hasHorizontalOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
  });

  const syncScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    if (isDesktop) {
      const maxY = Math.max(0, el.scrollHeight - el.clientHeight);
      const hasVerticalOverflow = maxY > 6;
      setScrollState({
        hasVerticalOverflow,
        canScrollUp: hasVerticalOverflow && el.scrollTop > 4,
        canScrollDown: hasVerticalOverflow && el.scrollTop < maxY - 4,
        hasHorizontalOverflow: false,
        canScrollLeft: false,
        canScrollRight: false,
      });
    } else {
      const maxX = Math.max(0, el.scrollWidth - el.clientWidth);
      const hasHorizontalOverflow = maxX > 8;
      setScrollState({
        hasVerticalOverflow: false,
        canScrollUp: false,
        canScrollDown: false,
        hasHorizontalOverflow,
        canScrollLeft: hasHorizontalOverflow && el.scrollLeft > 4,
        canScrollRight: hasHorizontalOverflow && el.scrollLeft < maxX - 4,
      });
    }
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    syncScrollState();
    let rafId = 0;
    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncScrollState();
      });
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleSync) : null;
    ro?.observe(el);
    el.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      el.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [group.plotOffers.length, syncScrollState]);

  const scrollPlotsBy = (dir: -1 | 1, axis: 'y' | 'x') => {
    const el = scrollerRef.current;
    if (!el) return;
    if (axis === 'y') {
      el.scrollBy({ top: dir * 210, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: dir * Math.max(240, Math.round(el.clientWidth * 0.82)), behavior: 'smooth' });
    }
  };

  return (
    <div
      data-offer-plots-side={group.slug}
      className="flex flex-col justify-between gap-4 border-t border-[#DDE8F3] bg-[#F7FBFF] p-5 sm:p-6 lg:col-span-5 lg:border-t-0 lg:border-l"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#1264A0]">
            <Layers className="h-3.5 w-3.5 shrink-0 text-[#20B7D5]" />
            <span>Special Plot Offers</span>
          </span>

          <div className="flex items-center gap-1.5">
            {scrollState.hasVerticalOverflow && (
              <div className="hidden items-center gap-1 lg:inline-flex">
                <button
                  type="button"
                  onClick={() => scrollPlotsBy(-1, 'y')}
                  disabled={!scrollState.canScrollUp}
                  aria-label="Scroll plot offers up"
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-[#BAE6FD] bg-white text-[#1264A0] transition hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollPlotsBy(1, 'y')}
                  disabled={!scrollState.canScrollDown}
                  aria-label="Scroll plot offers down"
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-[#BAE6FD] bg-white text-[#1264A0] transition hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {scrollState.hasHorizontalOverflow && (
              <div className="inline-flex items-center gap-1 lg:hidden">
                <button
                  type="button"
                  onClick={() => scrollPlotsBy(-1, 'x')}
                  disabled={!scrollState.canScrollLeft}
                  aria-label="Scroll plot offers left"
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-[#BAE6FD] bg-white text-[#1264A0] transition hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollPlotsBy(1, 'x')}
                  disabled={!scrollState.canScrollRight}
                  aria-label="Scroll plot offers right"
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-[#BAE6FD] bg-white text-[#1264A0] transition hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <span className="rounded-full border border-[#BAE6FD] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#1264A0]">
              {group.plotOffers.length} {group.plotOffers.length === 1 ? 'Plot' : 'Plots'}
            </span>
          </div>
        </div>

        <div className="relative mt-3.5">
          <div
            ref={scrollerRef}
            data-offer-plots-scroller={hasMultiPlots ? 'true' : 'false'}
            data-lenis-prevent={scrollState.hasVerticalOverflow ? '' : undefined}
            data-lenis-prevent-wheel={scrollState.hasVerticalOverflow ? '' : undefined}
            data-lenis-prevent-touch={scrollState.hasVerticalOverflow ? '' : undefined}
            className={
              hasMultiPlots
                ? 'offer-plots-scroll flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 lg:block lg:max-h-[450px] lg:space-y-3 lg:overflow-y-auto lg:overflow-x-visible lg:pr-1.5 lg:pb-1'
                : 'space-y-3'
            }
            style={{
              WebkitOverflowScrolling: 'touch',
              touchAction: hasMultiPlots ? 'pan-x pan-y' : undefined,
              overscrollBehavior: scrollState.hasVerticalOverflow ? 'contain' : 'auto',
              overscrollBehaviorX: hasMultiPlots ? 'contain' : undefined,
            }}
          >
            {group.plotOffers.map((pl) => (
              <PlotOfferCard
                key={pl.id}
                plot={pl}
                propertyTitle={group.title}
                propertyHeroImage={group.heroImage}
                multiPlotCarousel={hasMultiPlots}
                onCheckSuppressClick={onCheckSuppressClick}
              />
            ))}
          </div>

          {scrollState.canScrollDown && (
            <button
              type="button"
              onClick={() => scrollPlotsBy(1, 'y')}
              className="mt-2 hidden w-full items-center justify-center gap-1.5 rounded-xl border border-[#BAE6FD] bg-white/95 py-1.5 text-[11px] font-semibold text-[#1264A0] shadow-2xs transition hover:bg-[#1264A0] hover:text-white lg:flex cursor-pointer"
            >
              <span>Scroll down for more plots</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[#D4E3F1] bg-white/80 px-4 py-3 flex items-center justify-between gap-3">
        <p className="text-[11.5px] font-medium leading-snug text-[#475569]">
          Click <span className="font-semibold text-[#1264A0]">View Plot</span> to highlight that
          plot on the interactive {group.title} layout.
        </p>
        <Link
          to={group.layoutTo}
          draggable={false}
          className="shrink-0 text-[11.5px] font-semibold text-[#1264A0] hover:text-[#164B78] inline-flex items-center gap-1"
        >
          <span>Full Map</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}

/**
 * Dedicated post-globe homepage section highlighting offers grouped 1:1 per property:
 * - Same-property land & plot offers ALWAYS live together in ONE single unified card (desktop & mobile).
 * - Land-level offers and the Land Offer cloud never mention plot numbers.
 * - Single-plot offers on properties without a land offer still display alongside their parent property.
 * - Horizontal sideways swipe/drag + touchpad wheel + bottom < 1/N > controls operate uniformly.
 */
export function OfferLandsSection() {
  const { properties } = useSiteData();
  const { getDirectWhatsAppHref } = useWhatsApp();

  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const pointerDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startScrollLeft: number;
    dragged: boolean;
  } | null>(null);
  const suppressClickUntilRef = useRef<number>(0);

  const propertyGroups: OfferPropertyGroup[] = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://grace-indol.vercel.app';
    const groups: OfferPropertyGroup[] = [];

    properties.forEach((property, idx) => {
      const code = String(idx + 1).padStart(2, '0');
      const location = formatPropertyLocation(property);
      const mainLocation = formatPropertyMainLocation(property);
      const displayTitle = formatPropertyTitle(property);
      const category = property.category || 'Plotted Development';
      const status = property.developmentStatus || property.status || 'Planned Layout';
      const fallbackImg =
        property.gallery?.find((g) => g.src)?.src || '/images/hero-plotted-layout.jpg';
      const propertyImg = property.heroImage || fallbackImg;
      const propertyTo = property.slug ? `/properties/${property.slug}` : '/properties';
      const layoutTo = property.slug ? `/properties/${property.slug}#explore-layout` : '/properties';
      const propertyUrl = property.slug
        ? `${origin}/properties/${property.slug}`
        : `${origin}/properties`;

      const hasLandOffer = Boolean(
        (property.offerTag || '').trim() || (property.offerDetails || '').trim()
      );

      let landOffer: LandOfferDetails | null = null;
      if (hasLandOffer) {
        const { badgeLabel, offerBoxHeading, cloudCategoryLabel } = getOfferLabels(
          property.offerTag || '',
          'Project Offer',
          'Active Land Offer'
        );
        const summary = formatOfferSummary(property.offerTag, property.offerDetails);
        const waMsg = buildPropertyOfferWhatsAppMessage({
          title: property.title,
          location,
          offerTag: property.offerTag || badgeLabel,
          offerDetails: (property.offerDetails || '').trim() || summary,
          pageUrl: propertyUrl,
        });

        landOffer = {
          badgeLabel,
          cloudCategoryLabel,
          boxHeading: offerBoxHeading,
          summary,
          whatsappHref: getDirectWhatsAppHref(waMsg),
        };
      }

      const plotOffers: PlotOfferItem[] = [];
      for (const pl of property.plots || []) {
        const hasPlotOffer = Boolean(
          (pl.offerTag || '').trim() || (pl.offerDetails || '').trim()
        );
        if (!hasPlotOffer || !pl.plotNo || pl.plotNo === 'Pending Release') continue;

        const { badgeLabel, offerBoxHeading } = getOfferLabels(
          pl.offerTag || '',
          'Plot Offer',
          'Active Plot Offer'
        );
        const plotOfferSummary = formatOfferSummary(pl.offerTag, pl.offerDetails);
        const areaLabel =
          pl.areaSqYds && pl.areaSqYds !== 'Details Coming Soon' ? pl.areaSqYds : '';
        const plotSpecs = [
          areaLabel,
          pl.dimensions && pl.dimensions !== 'Details Coming Soon' ? pl.dimensions : '',
          pl.facing && pl.facing !== 'Details Coming Soon' ? `${pl.facing} Facing` : '',
          pl.priceNote && pl.priceNote !== 'Details Coming Soon' ? pl.priceNote : '',
        ]
          .filter(Boolean)
          .join(' · ');

        const plotPath = property.slug
          ? `/properties/${property.slug}?plot=${encodeURIComponent(pl.plotNo)}#explore-layout`
          : '/properties';
        const plotFullUrl = `${origin}${plotPath}`;
        const plotWaMsg = buildPlotOfferWhatsAppMessage({
          ventureTitle: property.title,
          plotNumber: pl.plotNo,
          areaLabel,
          dimensions: pl.dimensions,
          facing: pl.facing,
          offerTag: pl.offerTag || badgeLabel,
          offerDetails: (pl.offerDetails || '').trim() || plotOfferSummary,
          pageUrl: plotFullUrl,
        });

        plotOffers.push({
          id: `plot-${property.id || property.slug || idx}-${pl.plotNo}`,
          plotNo: pl.plotNo,
          plotSpecs,
          imageUrl: pl.imageUrl || null,
          badgeLabel,
          offerBoxHeading,
          offerSummary: plotOfferSummary,
          to: plotPath,
          whatsappHref: getDirectWhatsAppHref(plotWaMsg),
        });
      }

      if (!landOffer && plotOffers.length === 0) return;

      // Cloud summary stays strictly plot-number-free whenever a Land Offer is active,
      // and showcases the plot offer when only plot(s) on this property carry an offer.
      const firstPlot = plotOffers[0];
      const cloudCategoryLabel = landOffer
        ? landOffer.cloudCategoryLabel
        : plotOffers.length === 1
          ? getOfferLabels(firstPlot.badgeLabel, 'Plot Offer', 'Active Plot Offer').cloudCategoryLabel
          : 'Active Plot Offers';
      const cloudSummary = landOffer
        ? landOffer.summary
        : plotOffers.length === 1
          ? firstPlot.offerSummary
          : `${plotOffers.length} Plots with Special Offers`;
      const cloudSubLabel = landOffer
        ? `${code} · ${mainLocation} — ${displayTitle}`
        : plotOffers.length === 1
          ? `Plot ${firstPlot.plotNo} · ${mainLocation} — ${displayTitle}`
          : `${code} · ${mainLocation} — ${displayTitle}`;

      const imageBadgeLabel = landOffer
        ? landOffer.badgeLabel
        : plotOffers.length === 1
          ? firstPlot.badgeLabel
          : 'Plot Offers';

      groups.push({
        id: `group-${property.id || property.slug || idx}`,
        code,
        slug: property.slug,
        title: displayTitle,
        shortIntro:
          (property.shortIntro || property.description || '').trim() ||
          'Explore plot offers and layout infrastructure for this Visakhapatnam development.',
        mainLocation,
        location,
        category,
        status,
        heroImage: propertyImg,
        propertyTo,
        layoutTo,
        imageBadgeLabel,
        cloudCategoryLabel,
        cloudSummary,
        cloudSubLabel,
        landOffer,
        plotOffers,
      });
    });

    return groups;
  }, [properties, getDirectWhatsAppHref]);

  const count = propertyGroups.length;
  const [activeIdx, setActiveIdx] = useState(0);
  const activeIdxRef = useRef(0);
  activeIdxRef.current = activeIdx;

  useEffect(() => {
    cardRefs.current.length = count;
    setActiveIdx((prev) => (count === 0 ? 0 : Math.min(prev, count - 1)));
  }, [count]);

  const scrollToGroupIndex = useCallback(
    (idx: number) => {
      if (count <= 1) return;
      const clamped = (idx + count) % count;
      activeIdxRef.current = clamped;
      setActiveIdx(clamped);

      const track = trackRef.current;
      const card = cardRefs.current[clamped];
      if (!track || !card) return;
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      if (maxScroll <= 4) return;
      const left = Math.max(0, Math.min(maxScroll, card.offsetLeft - track.offsetLeft));
      track.scrollTo({ left, behavior: 'smooth' });
    },
    [count]
  );

  // Sync active index while scrolling sideways (mobile touch, touchpad 2-finger, or drag)
  useEffect(() => {
    const track = trackRef.current;
    if (!track || count <= 1) return;

    let rafId = 0;
    const syncFromTrack = () => {
      rafId = 0;
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      if (maxScroll <= 8) return;
      const center = track.scrollLeft + track.clientWidth / 2;
      let closestIdx = 0;
      let closestDist = Number.POSITIVE_INFINITY;
      cardRefs.current.forEach((node, idx) => {
        if (!node) return;
        const nodeCenter = node.offsetLeft - track.offsetLeft + node.offsetWidth / 2;
        const dist = Math.abs(nodeCenter - center);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = idx;
        }
      });
      setActiveIdx((p) => (p === closestIdx ? p : closestIdx));
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncFromTrack);
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      track.removeEventListener('scroll', onScroll);
    };
  }, [count]);

  // Translate Shift+Wheel vertical wheel to smooth horizontal scroll on laptops
  useEffect(() => {
    const track = trackRef.current;
    if (!track || count <= 1) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.shiftKey || Math.abs(e.deltaY) < 1.5) return;
      if (track.scrollWidth <= track.clientWidth + 4) return;
      e.preventDefault();
      track.scrollBy({ left: e.deltaY, behavior: 'smooth' });
    };
    track.addEventListener('wheel', onWheel, { passive: false });
    return () => track.removeEventListener('wheel', onWheel);
  }, [count]);

  // Mouse / pen drag horizontal scrolling on touchscreen laptops & desktops
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = pointerDragRef.current;
      const track = trackRef.current;
      if (!drag || drag.pointerId !== e.pointerId || !track) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.dragged && Math.abs(dy) > 22 && Math.abs(dy) > Math.abs(dx) * 1.35) {
        pointerDragRef.current = null;
        return;
      }
      if (Math.abs(dx) > 6) {
        drag.dragged = true;
        track.scrollLeft = drag.startScrollLeft - dx;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const drag = pointerDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      if (drag.dragged) {
        suppressClickUntilRef.current = Date.now() + 350;
      }
      pointerDragRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    // Touch devices pan natively via overflow-x-auto + touchAction: 'pan-x pan-y'
    if (e.pointerType === 'touch') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement | null)?.closest('button, [data-offer-plots-scroller="true"]')) return;
    const track = trackRef.current;
    if (!track || track.scrollWidth <= track.clientWidth + 4) return;
    pointerDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: track.scrollLeft,
      dragged: false,
    };
  };

  const handleSuppressClickAfterSwipe = useCallback((e: React.MouseEvent) => {
    if (Date.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  if (count === 0) return null;

  const activeGroup = propertyGroups[activeIdx] || propertyGroups[0];
  const hasAnyLandOffer = propertyGroups.some((g) => Boolean(g.landOffer));
  const hasAnyPlotOffer = propertyGroups.some((g) => g.plotOffers.length > 0);

  const sectionHeadingAccent =
    hasAnyLandOffer && hasAnyPlotOffer
      ? 'Lands & Plots Showcase'
      : hasAnyPlotOffer
        ? 'Plot Offers Showcase'
        : count === 1
          ? 'Land Highlight'
          : 'Lands Showcase';

  return (
    <section
      id="offer-lands"
      aria-label="Offer Lands and Plots"
      className="relative overflow-hidden border-b border-[#DDE8F3] bg-gradient-to-b from-[#EAF4FD] via-[#F5FAFF] to-white py-14 sm:py-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[780px] -translate-x-1/2 rounded-full bg-[#BAE6FD]/35 blur-3xl"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        {/* Section Heading + Sculpted Offer Cloud */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center justify-center gap-2.5">
            <span className="h-[2px] w-6 bg-[#20B7D5]" aria-hidden="true" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1264A0] sm:text-[12px]">
              Special Offers · Grace SRK Developments
            </span>
            <span className="h-[2px] w-6 bg-[#20B7D5]" aria-hidden="true" />
          </div>

          <h2 className="mt-2 font-heading text-3xl font-bold tracking-[-0.025em] text-[#172B42] sm:text-4xl lg:text-[42px]">
            Offer <span className="text-[#1264A0]">{sectionHeadingAccent}</span>
          </h2>

          {/* Sculpted Organic SVG Cloud Heading With Offer Text Inside (No arrows/counter inside cloud) */}
          <div
            role="region"
            aria-label="Active Offer Cloud"
            className="offer-cloud-float relative mx-auto mt-5 w-full max-w-[560px]"
          >
            <div className="relative mx-auto w-full px-6 pt-12 pb-8 sm:px-12 sm:pt-14 sm:pb-10">
              <svg
                viewBox="0 0 600 240"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_18px_36px_rgba(18,100,160,0.16)]"
              >
                <defs>
                  <linearGradient id="offerSectionCloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="68%" stopColor="#F5FAFF" />
                    <stop offset="100%" stopColor="#E6F3FE" />
                  </linearGradient>
                </defs>
                <path
                  d="M118 206 C64 206 24 176 24 134 C24 98 52 71 92 67 C106 32 146 12 192 16 C220 4 256 2 292 14 C324 2 372 4 402 22 C442 18 480 42 488 74 C538 78 576 106 576 142 C576 180 536 206 476 206 C446 214 404 214 374 206 C334 216 276 216 236 206 C198 216 150 214 118 206 Z"
                  fill="url(#offerSectionCloudGrad)"
                  stroke="#BAE6FD"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                />
              </svg>

              <div className="relative z-10 flex flex-col items-center gap-2 text-center">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-amber-900 shadow-2xs">
                    <Tag className="h-3 w-3 shrink-0 text-amber-700" />
                    <span>{activeGroup.cloudCategoryLabel}</span>
                  </span>
                </div>

                <p
                  data-testid="offer-section-cloud-text"
                  className="font-heading text-lg font-bold leading-snug text-[#172B42] sm:text-xl"
                >
                  {activeGroup.cloudSummary}
                </p>

                <p className="text-[12px] font-semibold text-[#1264A0]">
                  {activeGroup.cloudSubLabel}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Single Responsive Showcase Track:
            - Same-property land & plot offers ALWAYS live together in ONE unified card.
            - Horizontal sideways swipe/drag/wheel track when multiple offer properties exist. */}
        <div
          ref={trackRef}
          data-offer-track="true"
          onPointerDown={handleTrackPointerDown}
          onDragStart={(e) => e.preventDefault()}
          className={
            count === 1
              ? 'mx-auto mt-6 max-w-6xl'
              : 'mt-6 -mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-4 pb-3 pt-1 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
          }
          style={
            count > 1
              ? {
                  WebkitOverflowScrolling: 'touch',
                  touchAction: 'pan-x pan-y',
                  overscrollBehaviorX: 'contain',
                }
              : undefined
          }
        >
          {propertyGroups.map((group, idx) => {
            const cardWidthClass =
              count > 1 ? 'w-[90vw] max-w-[1120px] shrink-0 snap-center sm:w-[88vw] lg:w-full' : 'w-full';

            // Property with Plot Offers (alongside optional Land Offer) -> One unified card
            if (group.plotOffers.length > 0) {
              return (
                <div
                  key={group.id}
                  ref={(node) => {
                    cardRefs.current[idx] = node;
                  }}
                  data-offer-group={group.slug}
                  onClickCapture={handleSuppressClickAfterSwipe}
                  className={`${cardWidthClass} grid grid-cols-1 overflow-hidden rounded-3xl border border-[#D4E3F1] bg-white shadow-[0_18px_48px_rgba(18,100,160,0.09)] lg:grid-cols-12`}
                >
                  {/* Left / Top: Land / Map Showcase (shown once, never duplicated) */}
                  <div
                    data-offer-card={group.landOffer ? 'land' : 'land-with-plots'}
                    className="flex flex-col justify-between lg:col-span-7"
                  >
                    <Link
                      to={group.propertyTo}
                      draggable={false}
                      className="group relative aspect-[16/9] w-full overflow-hidden bg-slate-100 sm:aspect-auto sm:h-[260px]"
                    >
                      <ResponsivePicture
                        src={group.heroImage}
                        alt={group.title}
                        sizes="(max-width: 1024px) 92vw, 660px"
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
                        <span className="rounded-full border border-white/60 bg-white/95 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1264A0] shadow-sm">
                          {group.code} · {group.status}
                        </span>
                        <CloudOfferTag label={group.imageBadgeLabel} size="sm" />
                      </div>
                    </Link>

                    <div className="flex flex-1 flex-col justify-between gap-4 p-5 sm:p-7">
                      <div className="space-y-3">
                        <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
                          {group.category}
                        </span>

                        <h3 className="flex items-center gap-2 font-heading text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#172B42] leading-snug">
                          <MapPin className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-[#1264A0]" />
                          <span>{group.mainLocation}</span>
                        </h3>

                        <div>
                          <span className="inline-flex items-center gap-2 rounded-xl border border-[#176BA0]/25 border-l-4 border-l-[#20B7D5] bg-[#F4F9FD] px-3 py-1.5 font-heading text-[14.5px] sm:text-[16px] font-bold text-[#172B42]">
                            <Layers className="h-3.5 w-3.5 shrink-0 text-[#1264A0]" />
                            <span>{group.title}</span>
                          </span>
                        </div>

                        {group.location &&
                          group.location.toLowerCase() !== group.mainLocation.toLowerCase() && (
                            <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#55565A]">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#176BA0]" />
                              <span>{group.location}</span>
                            </p>
                          )}

                        {group.landOffer ? (
                          <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-4 space-y-1">
                            <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-amber-900">
                              <Tag className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                              <span>{group.landOffer.boxHeading}</span>
                            </div>
                            <p className="text-[15px] font-semibold text-[#172B42]">
                              {group.landOffer.summary}
                            </p>
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-[#D4E3F1] bg-[#F4F9FD] px-4 py-3">
                            <p className="text-[13.5px] font-medium leading-relaxed text-[#334155]">
                              {group.shortIntro}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          to={group.landOffer ? group.propertyTo : group.layoutTo}
                          draggable={false}
                          style={{ color: '#FFFFFF' }}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1264A0] hover:bg-[#164B78] px-4 py-2.5 font-heading text-[13px] font-semibold text-white transition"
                        >
                          <span>
                            {group.landOffer ? 'Explore Offer Land' : 'Explore Land & Layout'}
                          </span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                        {group.landOffer && (
                          <a
                            href={group.landOffer.whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1264A0]/30 bg-[#F4F9FD] hover:bg-[#164B78] hover:text-white px-4 py-2.5 font-heading text-[13px] font-semibold text-[#164B78] transition"
                          >
                            <MessageCircle className="h-4 w-4" />
                            <span>Enquire Land Offer</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right / Bottom Inside Same Card: Special Plot Offers */}
                  <OfferPlotsSidePanel
                    group={group}
                    onCheckSuppressClick={handleSuppressClickAfterSwipe}
                  />
                </div>
              );
            }

            // Property with ONLY a Land Offer (zero plot offers)
            const landOffer = group.landOffer!;
            return (
              <div
                key={group.id}
                ref={(node) => {
                  cardRefs.current[idx] = node;
                }}
                data-offer-group={group.slug}
                data-offer-card="land"
                onClickCapture={handleSuppressClickAfterSwipe}
                className={`${cardWidthClass} grid grid-cols-1 overflow-hidden rounded-3xl border border-[#D4E3F1] bg-white shadow-[0_18px_48px_rgba(18,100,160,0.09)] md:grid-cols-12`}
              >
                <Link
                  to={group.propertyTo}
                  draggable={false}
                  className="group relative aspect-[16/10] overflow-hidden bg-slate-100 md:col-span-6 md:aspect-auto md:min-h-[300px]"
                >
                  <ResponsivePicture
                    src={group.heroImage}
                    alt={group.title}
                    sizes="(max-width: 768px) 92vw, 520px"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
                    <span className="rounded-full border border-white/60 bg-white/95 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1264A0] shadow-sm">
                      {group.code} · {group.status}
                    </span>
                    <CloudOfferTag label={landOffer.badgeLabel} size="sm" />
                  </div>
                </Link>

                <div className="flex flex-col justify-between gap-5 p-6 sm:p-8 md:col-span-6">
                  <div className="space-y-3">
                    <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
                      {group.category}
                    </span>

                    <h3 className="flex items-center gap-2 font-heading text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#172B42] leading-snug">
                      <MapPin className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-[#1264A0]" />
                      <span>{group.mainLocation}</span>
                    </h3>

                    <div>
                      <span className="inline-flex items-center gap-2 rounded-xl border border-[#176BA0]/25 border-l-4 border-l-[#20B7D5] bg-[#F4F9FD] px-3 py-1.5 font-heading text-[14.5px] sm:text-[16px] font-bold text-[#172B42]">
                        <Layers className="h-3.5 w-3.5 shrink-0 text-[#1264A0]" />
                        <span>{group.title}</span>
                      </span>
                    </div>

                    {group.location &&
                      group.location.toLowerCase() !== group.mainLocation.toLowerCase() && (
                        <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#55565A]">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#176BA0]" />
                          <span>{group.location}</span>
                        </p>
                      )}

                    <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-4 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-amber-900">
                        <Tag className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                        <span>{landOffer.boxHeading}</span>
                      </div>
                      <p className="text-[15px] font-semibold text-[#172B42]">
                        {landOffer.summary}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to={group.propertyTo}
                      draggable={false}
                      style={{ color: '#FFFFFF' }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1264A0] hover:bg-[#164B78] px-4 py-2.5 font-heading text-[13px] font-semibold text-white transition"
                    >
                      <span>Explore Offer Land</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <a
                      href={landOffer.whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1264A0]/30 bg-[#F4F9FD] hover:bg-[#164B78] hover:text-white px-4 py-2.5 font-heading text-[13px] font-semibold text-[#164B78] transition"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Enquire Offer</span>
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Navigation Pager (1/1 when single offer property; 1/N sideways carousel when multiple) */}
        <div
          data-testid="offer-bottom-pager"
          role="group"
          aria-label="Offer navigation controls"
          className="mt-7 flex items-center justify-center gap-3"
        >
          <button
            type="button"
            disabled={count <= 1}
            onClick={() => scrollToGroupIndex(activeIdxRef.current - 1)}
            aria-label="Previous offer"
            className="flex h-10 w-10 touch-manipulation items-center justify-center rounded-full border border-[#BAE6FD] bg-white text-[#1264A0] shadow-xs transition hover:border-[#1264A0] hover:bg-[#1264A0] hover:text-white disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white disabled:hover:text-[#1264A0] disabled:hover:border-[#BAE6FD] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span
            data-testid="offer-bottom-counter"
            className="min-w-[2.8rem] text-center font-mono text-[13px] font-semibold text-[#164B78]"
          >
            {activeIdx + 1}/{count}
          </span>
          <button
            type="button"
            disabled={count <= 1}
            onClick={() => scrollToGroupIndex(activeIdxRef.current + 1)}
            aria-label="Next offer"
            className="flex h-10 w-10 touch-manipulation items-center justify-center rounded-full border border-[#1264A0] bg-[#1264A0] text-white shadow-xs transition hover:border-[#164B78] hover:bg-[#164B78] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-[#1264A0] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
