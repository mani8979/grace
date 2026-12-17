import { useEffect } from 'react';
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

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onChangeIndex((activeIndex + 1) % images.length);
      if (e.key === 'ArrowLeft')
        onChangeIndex((activeIndex - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, activeIndex, images.length, onClose, onChangeIndex]);

  if (!isOpen || activeIndex === null) return null;
  const current = images[activeIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
      className="fixed inset-0 z-50 bg-[#1C2733]/92 flex flex-col justify-between p-4 sm:p-8"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between text-white max-w-6xl w-full mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-[13px] font-medium text-white/75">
          {activeIndex + 1} / {images.length}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close gallery lightbox"
          className="p-2 text-white/80 hover:text-white border border-white/20 rounded-[2px] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Image Stage */}
      <div
        className="relative max-w-6xl w-full mx-auto my-auto flex items-center justify-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex - 1 + images.length) % images.length)}
            aria-label="Previous image"
            className="hidden sm:inline-flex p-3 bg-[#164B78]/80 hover:bg-[#1264A0] text-white border border-white/20 rounded-[2px] cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <figure className="w-full max-h-[75vh] flex flex-col items-center">
          <ResponsivePicture
            src={current.src}
            alt={current.title}
            sizes="92vw"
            fetchPriority="high"
            className="max-h-[65vh] w-auto max-w-full object-contain border border-white/15"
          />
          <figcaption className="mt-4 text-center max-w-2xl">
            <p className="font-heading text-lg text-white font-semibold">{current.title}</p>
            <p className="text-[13px] text-white/80 mt-1">{current.caption}</p>
            {current.provenance && (
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#20B7D5] mt-2">
                {current.provenance}
              </p>
            )}
          </figcaption>
        </figure>

        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex + 1) % images.length)}
            aria-label="Next image"
            className="hidden sm:inline-flex p-3 bg-[#164B78]/80 hover:bg-[#1264A0] text-white border border-white/20 rounded-[2px] cursor-pointer shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Mobile Prev/Next Controls */}
      {images.length > 1 && (
        <div
          className="flex sm:hidden justify-center gap-4 pt-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex - 1 + images.length) % images.length)}
            className="px-4 py-2 bg-[#164B78] text-white text-[13px] font-medium border border-white/20"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex + 1) % images.length)}
            className="px-4 py-2 bg-[#164B78] text-white text-[13px] font-medium border border-white/20"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
