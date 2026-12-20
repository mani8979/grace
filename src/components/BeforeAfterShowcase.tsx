import React, { useCallback, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BeforeAfterComparisonItem } from '../data/projects';
import { ResponsivePicture } from './ResponsivePicture';
import { ScrollReveal } from './ScrollReveal';
import type { LightboxImage } from './LightboxModal';

interface BeforeAfterShowcaseProps {
  projectTitle: string;
  items: BeforeAfterComparisonItem[];
  onOpenLightbox?: (index: number, images: LightboxImage[]) => void;
}

export function BeforeAfterShowcase({
  projectTitle,
  items,
  onOpenLightbox,
}: BeforeAfterShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [splitPercent, setSplitPercent] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const sliderTrackRef = useRef<HTMLDivElement | null>(null);

  const safeIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;
  const current = items[safeIndex];

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = sliderTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.min(95, Math.max(5, ratio));
    setSplitPercent(Number(clamped.toFixed(1)));
  }, []);

  if (!current) return null;

  const handleStepSlide = (direction: -1 | 1) => {
    if (items.length <= 1) return;
    setActiveIndex((prev) => (prev + direction + items.length) % items.length);
    setSplitPercent(50);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSplitPercent((prev) => Math.max(5, prev - 5));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSplitPercent((prev) => Math.min(95, prev + 5));
    }
  };

  const openPairInLightbox = (initialSideIndex: 0 | 1) => {
    if (!onOpenLightbox) return;
    const pairImages: LightboxImage[] = [
      {
        src: current.beforeImageUrl,
        title: `${projectTitle} — ${current.beforeLabel || 'Before Development'}`,
        caption: current.caption || 'Initial stage prior to finished development works',
        provenance: '',
      },
      {
        src: current.afterImageUrl,
        title: `${projectTitle} — ${current.afterLabel || 'After Development'}`,
        caption: current.caption || 'Developed layout infrastructure and finished setting',
        provenance: '',
      },
    ];
    onOpenLightbox(initialSideIndex, pairImages);
  };

  return (
    <section
      id="before-after"
      className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-8 sm:py-16 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-8">
        <ScrollReveal>
          <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
            <div className="space-y-1.5 sm:space-y-2.5 max-w-2xl">
              <span className="inline-flex items-center rounded-md border border-[#DEC9A4] bg-[#FAF6EE] px-2.5 py-0.5 sm:py-1 font-heading text-[10px] sm:text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#9A723B]">
                Transformation
              </span>
              <h2 className="font-heading text-[22px] sm:text-[32px] font-bold tracking-[-0.02em] text-[#173B70] leading-[1.15]">
                Before &amp; After Development
              </h2>
              <p className="text-[13px] sm:text-[14.5px] leading-relaxed text-[#55565A]">
                See the transformation of our project from its initial stage to completion.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleStepSlide(-1)}
                disabled={items.length <= 1}
                aria-label="Previous transformation comparison"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D4DCE6] bg-white text-[#1C2733] shadow-xs hover:border-[#176BA0] hover:text-[#173B70] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStepSlide(1)}
                disabled={items.length <= 1}
                aria-label="Next transformation comparison"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D4DCE6] bg-white text-[#1C2733] shadow-xs hover:border-[#176BA0] hover:text-[#173B70] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Interactive Split Comparison Slider */}
          <div className="lg:col-span-6">
            <div
              ref={sliderTrackRef}
              role="slider"
              tabIndex={0}
              aria-label={`Interactive before and after comparison slider for ${projectTitle}`}
              aria-valuemin={5}
              aria-valuemax={95}
              aria-valuenow={Math.round(splitPercent)}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleSliderKeyDown}
              style={{ touchAction: isDragging ? 'none' : 'pan-y' }}
              className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-[#E2E8EF] bg-[#E8EDF2] shadow-[0_14px_34px_-24px_rgba(23,59,112,0.28)] select-none cursor-ew-resize focus:outline-none focus-visible:ring-2 focus-visible:ring-[#176BA0]"
            >
              {/* After layer (base full frame) */}
              <ResponsivePicture
                key={`after-${current.afterImageUrl}`}
                src={current.afterImageUrl}
                alt={`${projectTitle} — ${current.afterLabel || 'After Development'}`}
                sizes="(max-width: 1024px) 100vw, 600px"
                loading="eager"
                draggable={false}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />

              {/* Before layer clipped accurately on horizontal split without distorting dimensions */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
              >
                <ResponsivePicture
                  key={`before-${current.beforeImageUrl}`}
                  src={current.beforeImageUrl}
                  alt={`${projectTitle} — ${current.beforeLabel || 'Before Development'}`}
                  sizes="(max-width: 1024px) 100vw, 600px"
                  loading="eager"
                  draggable={false}
                  className="pointer-events-none h-full w-full object-cover"
                />
              </div>

              {/* Floating Before / After Pills */}
              <span className="pointer-events-none absolute top-3.5 left-3.5 z-10 rounded-md bg-[#202A35]/78 px-3 py-1 font-heading text-[12px] font-semibold text-white backdrop-blur-xs">
                Before
              </span>
              <span className="pointer-events-none absolute top-3.5 right-3.5 z-10 rounded-md bg-[#202A35]/78 px-3 py-1 font-heading text-[12px] font-semibold text-white backdrop-blur-xs">
                After
              </span>

              {/* Vertical Split Divider + Circular Handle */}
              <div
                className="pointer-events-none absolute inset-y-0 z-20 -translate-x-1/2 flex items-center justify-center"
                style={{ left: `${splitPercent}%` }}
                aria-hidden="true"
              >
                <div className="h-full w-[2px] bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)]" />
                <div className="absolute flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-[#E2E8EF] bg-white text-[#1C2733] shadow-[0_4px_14px_rgba(15,23,42,0.3)]">
                  <ChevronLeft className="w-3.5 h-3.5 -mr-0.5" />
                  <ChevronRight className="w-3.5 h-3.5 -ml-0.5" />
                </div>
              </div>
            </div>

            {/* Pagination Dots Under Interactive Comparison */}
            {items.length > 1 && (
              <div
                className="mt-4 flex items-center justify-center gap-2"
                role="tablist"
                aria-label="Before and after transformation slides"
              >
                {items.map((item, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={`${item.beforeImageUrl}-${item.afterImageUrl}-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`View transformation comparison ${idx + 1}`}
                      onClick={() => {
                        setActiveIndex(idx);
                        setSplitPercent(50);
                      }}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        isActive
                          ? 'w-2.5 bg-[#173B70]'
                          : 'w-2 bg-[#CBD5E1] hover:bg-[#94A3B8]'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Side-by-Side Before Development & After Development Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#E2E8EF] bg-white p-3 sm:p-4 shadow-xs space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {/* Left Pane: Before Development */}
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => openPairInLightbox(0)}
                    className="group relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#F4F7FB] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#176BA0]"
                  >
                    <ResponsivePicture
                      src={current.beforeImageUrl}
                      alt={`${projectTitle} — ${current.beforeLabel || 'Before Development'}`}
                      sizes="(max-width: 1024px) 48vw, 300px"
                      loading="eager"
                      className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </button>
                  <div className="pt-3 px-0.5 space-y-1.5">
                    <h3 className="font-heading text-[14.5px] sm:text-[15.5px] font-bold text-[#1C2733] leading-snug">
                      {current.beforeLabel || 'Before Development'}
                    </h3>
                    <span className="inline-block rounded-md bg-[#E5E7EB] px-2.5 py-0.5 font-heading text-[11px] font-semibold text-[#4B5563]">
                      Before
                    </span>
                  </div>
                </div>

                {/* Right Pane: After Development */}
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => openPairInLightbox(1)}
                    className="group relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#F4F7FB] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#176BA0]"
                  >
                    <ResponsivePicture
                      src={current.afterImageUrl}
                      alt={`${projectTitle} — ${current.afterLabel || 'After Development'}`}
                      sizes="(max-width: 1024px) 48vw, 300px"
                      loading="eager"
                      className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </button>
                  <div className="pt-3 px-0.5 space-y-1.5">
                    <h3 className="font-heading text-[14.5px] sm:text-[15.5px] font-bold text-[#1C2733] leading-snug">
                      {current.afterLabel || 'After Development'}
                    </h3>
                    <span className="inline-block rounded-md bg-[#16A34A] px-2.5 py-0.5 font-heading text-[11px] font-semibold text-white">
                      After
                    </span>
                  </div>
                </div>
              </div>

              {current.caption && (
                <p className="border-t border-[#E2E8EF] pt-2.5 text-[12.5px] leading-relaxed text-[#55565A]">
                  {current.caption}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
