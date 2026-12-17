import { useEffect, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Grid3X3, Maximize2 } from 'lucide-react';
import { ResponsivePicture } from './ResponsivePicture';

export interface LightboxImage {
  src: string;
  title: string;
  caption: string;
  provenance?: string;
}

interface LightboxModalProps {
  images: LightboxImage[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
  initialViewMode?: 'single' | 'grid';
}

export function LightboxModal({
  images,
  activeIndex,
  onClose,
  onChangeIndex,
  initialViewMode = 'single',
}: LightboxModalProps) {
  const isOpen = activeIndex !== null && images[activeIndex] !== undefined;
  const [viewMode, setViewMode] = useState<'single' | 'grid'>(initialViewMode);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setViewMode(initialViewMode);
    }
  }, [isOpen, initialViewMode]);

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (viewMode === 'single' && images.length > 1) {
        if (e.key === 'ArrowRight') onChangeIndex((activeIndex + 1) % images.length);
        if (e.key === 'ArrowLeft')
          onChangeIndex((activeIndex - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, activeIndex, images.length, viewMode, onClose, onChangeIndex]);

  if (!isOpen || activeIndex === null) return null;
  const current = images[activeIndex];

  const handlePrev = () => onChangeIndex((activeIndex - 1 + images.length) % images.length);
  const handleNext = () => onChangeIndex((activeIndex + 1) % images.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null || images.length <= 1) {
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const dx = endX - touchStartXRef.current;
    const dy = endY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) handleNext();
      else handlePrev();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${current.title} photo gallery`}
      className="fixed inset-0 z-50 bg-[#0F1B2B]/96 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6 lg:p-8"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-4 text-white max-w-7xl w-full mx-auto pb-3 border-b border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-heading text-[13px] font-semibold tabular-nums rounded-full bg-white/10 px-3 py-1 text-white">
            {viewMode === 'grid'
              ? `${images.length} ${images.length === 1 ? 'Photo' : 'Photos'}`
              : `${activeIndex + 1} / ${images.length}`}
          </span>
          <p className="font-heading text-[14px] sm:text-[15px] font-medium text-white/90 truncate">
            {current.title}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {images.length > 1 && (
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'grid' ? 'single' : 'grid'))}
              aria-label={viewMode === 'grid' ? 'Switch to single image view' : 'View all photos grid'}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-heading font-semibold text-white/90 hover:text-white bg-white/10 hover:bg-[#176BA0] border border-white/15 rounded-lg transition-colors cursor-pointer"
            >
              {viewMode === 'grid' ? (
                <>
                  <Maximize2 className="w-4 h-4" />
                  <span className="hidden sm:inline">Single View</span>
                </>
              ) : (
                <>
                  <Grid3X3 className="w-4 h-4" />
                  <span className="hidden sm:inline">All Photos</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gallery lightbox"
            className="inline-flex items-center justify-center p-2 text-white/90 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {viewMode === 'grid' ? (
        /* Responsive Photo Grid Mode */
        <div
          className="max-w-7xl w-full mx-auto flex-1 overflow-y-auto py-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {images.map((img, idx) => (
              <button
                key={`${img.src}-${idx}`}
                type="button"
                onClick={() => {
                  onChangeIndex(idx);
                  setViewMode('single');
                }}
                className={`group relative flex flex-col w-full overflow-hidden rounded-xl border bg-[#162335] text-left transition-all cursor-pointer ${
                  idx === activeIndex
                    ? 'border-[#20B7D5] ring-2 ring-[#20B7D5]/40'
                    : 'border-white/15 hover:border-white/40'
                }`}
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#0F1B2B]">
                  <img
                    src={img.src}
                    alt={img.caption || `${img.title} photo ${idx + 1}`}
                    loading="eager"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-[12px] text-white/85 bg-[#0F1B2B]/95">
                  <span className="truncate">{img.caption || img.title}</span>
                  <span className="shrink-0 font-heading text-[11px] font-semibold tabular-nums text-[#DDF5FA]">
                    {idx + 1}/{images.length}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* Full-Screen Single Image Stage with Touch Swipe */
        <>
          <div
            className="relative max-w-7xl w-full mx-auto my-auto flex-1 flex items-center justify-center gap-4 py-4 min-h-0"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {images.length > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous image"
                className="hidden sm:inline-flex p-3 bg-[#173B70]/85 hover:bg-[#176BA0] text-white border border-white/20 rounded-full transition-colors cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <figure className="w-full max-h-full flex flex-col items-center justify-center min-h-0">
              <div className="flex items-center justify-center max-h-[68vh] w-full">
                <ResponsivePicture
                  src={current.src}
                  alt={current.caption || current.title}
                  sizes="96vw"
                  fetchPriority="high"
                  className="max-h-[68vh] w-auto max-w-full object-contain rounded-xl border border-white/15 shadow-2xl"
                />
              </div>
              <figcaption className="mt-4 text-center max-w-2xl px-2">
                {current.caption && (
                  <p className="text-[14px] text-white/90 font-sans leading-relaxed">
                    {current.caption}
                  </p>
                )}
                {current.provenance && (
                  <p className="text-[11px] uppercase tracking-[0.12em] text-[#DDF5FA] mt-1.5">
                    {current.provenance}
                  </p>
                )}
              </figcaption>
            </figure>

            {images.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next image"
                className="hidden sm:inline-flex p-3 bg-[#173B70]/85 hover:bg-[#176BA0] text-white border border-white/20 rounded-full transition-colors cursor-pointer shrink-0"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Thumbnail Strip & Mobile Controls */}
          {images.length > 1 && (
            <div
              className="max-w-7xl w-full mx-auto pt-3 border-t border-white/10 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex sm:hidden justify-center gap-3">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#173B70] text-white text-[13px] font-heading font-semibold rounded-lg border border-white/20 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#173B70] text-white text-[13px] font-heading font-semibold rounded-lg border border-white/20 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {images.map((img, idx) => (
                  <button
                    key={`thumb-${img.src}-${idx}`}
                    type="button"
                    onClick={() => onChangeIndex(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    className={`relative h-12 w-16 sm:h-14 sm:w-20 shrink-0 overflow-hidden rounded-lg border transition-all cursor-pointer ${
                      idx === activeIndex
                        ? 'border-[#20B7D5] opacity-100 scale-105'
                        : 'border-white/20 opacity-55 hover:opacity-90'
                    }`}
                  >
                    <img
                      src={img.src}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
