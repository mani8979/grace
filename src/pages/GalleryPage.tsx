import { useEffect, useMemo, useRef, useState } from 'react';
import { galleryCategories, galleryItems, GalleryCategory } from '../data/gallery';
import { LightboxModal, LightboxImage } from '../components/LightboxModal';
import { CtaBand } from '../components/CtaBand';
import { usePageMeta } from '../utils/usePageMeta';
import { prefersReducedMotion } from '../utils/motionPrefs';
import { ResponsivePicture } from '../components/ResponsivePicture';
import { useSiteData } from '../context/SiteDataContext';

export function GalleryPage() {
  usePageMeta({
    title: 'Gallery | Land Developments & Visakhapatnam Locations — Grace SRK',
    description:
      'Browse visual photography of plotted layouts, internal avenue roads, site earthworks, surveying, and Visakhapatnam coastal landscapes.',
  });

  const { settings } = useSiteData();
  const pagesCms = settings?.pages;
  const [activeCategory, setActiveCategory] = useState<GalleryCategory>('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const visibleItems = useMemo(() => {
    if (activeCategory === 'All') return galleryItems;
    return galleryItems.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  useEffect(() => {
    const el = gridRef.current;
    if (!el || prefersReducedMotion()) return;

    let cancelled = false;
    let cleanup: (() => void) | null = null;

    void Promise.all([import('gsap'), import('../utils/gsapSetup')]).then(
      ([{ default: gsap }, { ensureGsapPlugins }]) => {
        if (cancelled) return;
        ensureGsapPlugins();
        const ctx = gsap.context(() => {
          gsap.fromTo(
            el.children,
            { opacity: 0, y: 16 },
            {
              opacity: 1,
              y: 0,
              duration: 0.45,
              stagger: 0.05,
              ease: 'power2.out',
              clearProps: 'transform',
            }
          );
        }, gridRef);
        cleanup = () => ctx.revert();
      }
    );

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [visibleItems]);

  const lightboxImages: LightboxImage[] = visibleItems.map((item) => ({
    src: item.src,
    title: item.title,
    caption: item.caption,
    provenance: item.isIllustrative ? '' : item.provenance,
  }));

  return (
    <div>
      {/* Header */}
      <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-12 sm:py-16 min-h-[330px] sm:min-h-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="flex items-center gap-3">
            <span className="w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
              {pagesCms?.galleryEyebrow || 'Visual Archive'}
            </p>
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.14]">
            {pagesCms?.galleryTitle || 'Land, Infrastructure & Location Gallery'}
          </h1>
          <p className="text-[16px] leading-relaxed text-[#55565A] max-w-2xl">
            {pagesCms?.gallerySubtitle ||
              'Explore Visakhapatnam growth corridors, civil infrastructure progress, and planned residential layout views across our development practice.'}
          </p>
        </div>
      </section>

      {/* Category Filter Tabs */}
      <section className="bg-white border-b border-[#E2E8EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap gap-2">
          {galleryCategories.map((cat) => {
            const active = cat === activeCategory;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setLightboxIdx(null);
                }}
                className={`min-h-[44px] sm:min-h-0 px-3.5 py-2 text-[13px] font-medium border rounded-[2px] transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1264A0] text-white border-[#1264A0]'
                    : 'bg-[#F7F9FB] text-[#55565A] border-[#E2E8EF] hover:border-[#1264A0] hover:text-[#1264A0]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Gallery Grid */}
      <section className="bg-[#F7F9FB] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div ref={gridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleItems.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="text-left bg-white border border-[#E2E8EF] hover:border-[#1264A0]/50 group cursor-pointer flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="aspect-[16/10] overflow-hidden bg-[#F4F7FB]">
                    <ResponsivePicture
                      src={item.src}
                      alt={item.title}
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
                      loading="lazy"
                      className="w-full h-full object-contain editorial-image"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.1em]">
                      <span className="text-[#1264A0]">{item.category}</span>
                    </div>
                    <h2 className="font-heading text-xl font-semibold text-[#1C2733]">
                      {item.title}
                    </h2>
                    <p className="text-[13px] text-[#55565A] leading-relaxed">{item.caption}</p>
                  </div>
                </div>
                {!item.isIllustrative && item.provenance && (
                  <div className="px-5 py-2.5 bg-[#F7F9FB] border-t border-[#E2E8EF] text-[11px] text-[#55565A]">
                    {item.provenance}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

      <LightboxModal
        images={lightboxImages}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={(next) => setLightboxIdx(next)}
      />

      <CtaBand />
    </div>
  );
}
