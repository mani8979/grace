import { useEffect, useRef } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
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
}

export function LightboxModal({
  images,
  activeIndex,
  onClose,
  onChangeIndex,
}: LightboxModalProps) {
  const isOpen = activeIndex !== null && images[activeIndex] !== undefined;
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (images.length > 1) {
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
  }, [isOpen, activeIndex, images.length, onClose, onChangeIndex]);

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
            {activeIndex + 1} / {images.length}
          </span>
          <p className="font-heading text-[14px] sm:text-[15px] font-medium text-white/90 truncate">
            {current.title}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gallery lightbox"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-2 text-white/90 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg transition-colors cursor-pointer sm:min-h-0 sm:min-w-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Full-Screen Single Image Stage with Touch Swipe */}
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

        <figure className="w-full flex flex-col items-center justify-center min-h-0">
          <div className="w-full max-w-[min(90vw,900px)] h-[44svh] sm:h-[56vh] lg:h-[62vh] overflow-hidden rounded-xl border border-white/15 bg-[#09121F] shadow-2xl flex items-center justify-center">
            <ResponsivePicture
              key={current.src}
              src={current.src}
              alt={current.caption || current.title}
              sizes="(max-width: 640px) 92vw, 900px"
              fetchPriority="high"
              loading="eager"
              decoding="sync"
              className="h-full w-full object-contain"
            />
          </div>
          <figcaption className="mt-4 min-h-[44px] flex flex-col items-center justify-start text-center max-w-2xl px-2">
            {current.caption && (
              <p className="text-[14px] text-white/90 font-sans leading-relaxed line-clamp-2">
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
              className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 bg-[#173B70] text-white text-[13px] font-heading font-semibold rounded-lg border border-white/20 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 bg-[#173B70] text-white text-[13px] font-heading font-semibold rounded-lg border border-white/20 cursor-pointer"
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
                <ResponsivePicture
                  src={img.src}
                  alt=""
                  sizes="80px"
                  loading="eager"
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
