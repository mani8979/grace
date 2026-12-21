import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Compass,
  ShieldCheck,
  Layers,
  Users,
  FolderOpen,
  Building2,
  Images,
  MapPin,
  ChevronRight,
  X,
  FileText,
  Download,
} from 'lucide-react';
import { usePageMeta } from '../utils/usePageMeta';
import { SectionHeading } from '../components/SectionHeading';
import { ScrollReveal } from '../components/ScrollReveal';
import { CtaBand } from '../components/CtaBand';
import { getExternalImageCrossOrigin } from '../utils/responsiveImage';
import { useSiteData } from '../context/SiteDataContext';
import { ResponsivePicture } from '../components/ResponsivePicture';
import { LightboxModal, LightboxImage } from '../components/LightboxModal';
import { BrochurePreviewModal } from '../components/BrochurePreviewModal';
import { resolveApiUrl } from '../utils/apiBase';
import {
  DEFAULT_ABOUT_CORE_VALUES,
  DEFAULT_ABOUT_FOCUS_CARDS,
  DEFAULT_ALBUM_CATEGORIES,
  DEFAULT_ALBUM_PHOTOS,
  DEFAULT_LEADERSHIP_STATS,
  DEFAULT_WEBSITE_SETTINGS,
  type AlbumIconKey,
  type FocusIconKey,
} from '../../lib/websiteContentDefaults';

const FOCUS_ICON_MAP: Record<FocusIconKey, typeof Compass> = {
  compass: Compass,
  layers: Layers,
  shield: ShieldCheck,
  users: Users,
};

const ALBUM_ICON_MAP: Record<AlbumIconKey, typeof Images> = {
  building: Building2,
  layers: Layers,
  compass: Compass,
  map: MapPin,
};

export function AboutPage() {
  const { settings } = useSiteData();
  const about = settings?.about;
  const aboutDefaults = DEFAULT_WEBSITE_SETTINGS.about;

  const albumCategories =
    about?.albumCategories && about.albumCategories.length > 0
      ? about.albumCategories
      : DEFAULT_ALBUM_CATEGORIES;
  const albumPhotos =
    about?.albumPhotos && about.albumPhotos.length > 0 ? about.albumPhotos : DEFAULT_ALBUM_PHOTOS;
  const oldLands = Array.isArray(about?.oldLands)
    ? about.oldLands
    : aboutDefaults.oldLands;
  const [activeOldLandBrochure, setActiveOldLandBrochure] = useState<{
    title: string;
    pdfUrl: string;
    downloadUrl: string;
    fileName: string;
  } | null>(null);
  const [downloadingOldLandBrochure, setDownloadingOldLandBrochure] = useState(false);
  const [oldLandBrochureError, setOldLandBrochureError] = useState<string | null>(null);

  const handleDownloadOldLandBrochure = async (downloadUrl: string, fileName: string) => {
    if (!downloadUrl || downloadingOldLandBrochure) return;
    setOldLandBrochureError(null);
    setDownloadingOldLandBrochure(true);
    try {
      const response = await fetch(downloadUrl);
      if (!response.ok) throw new Error('Unable to download brochure right now.');
      const blob = await response.blob();
      if (!blob.size) throw new Error('Brochure file appears to be empty.');
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = fileName;
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
    } catch (err) {
      setOldLandBrochureError(
        err instanceof Error ? err.message : 'Unable to download the brochure.'
      );
    } finally {
      setDownloadingOldLandBrochure(false);
    }
  };
  const leadershipStats =
    about?.leadershipStats && about.leadershipStats.length > 0
      ? about.leadershipStats
      : DEFAULT_LEADERSHIP_STATS;
  const focusCards =
    about?.focusCards && about.focusCards.length > 0
      ? about.focusCards
      : DEFAULT_ABOUT_FOCUS_CARDS;
  const activeCoreValues =
    about?.coreValues && about.coreValues.length > 0
      ? about.coreValues
      : DEFAULT_ABOUT_CORE_VALUES;

  const [activeMainCategory, setActiveMainCategory] = useState<string | null>(null);
  const [activeSubCategory, setActiveSubCategory] = useState<string | null>(null);
  const [loadedPhotoIds, setLoadedPhotoIds] = useState<Record<string, boolean>>({});
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const albumPanelRef = useRef<HTMLDivElement | null>(null);

  const selectedAlbumMeta = useMemo(
    () => albumCategories.find((cat) => cat.id === activeMainCategory) ?? null,
    [activeMainCategory, albumCategories]
  );

  const subCategoriesForActiveMain = useMemo(() => {
    if (!selectedAlbumMeta) return [];
    return selectedAlbumMeta.subCategories || [];
  }, [selectedAlbumMeta]);

  const filteredAlbumPhotos = useMemo(() => {
    if (!activeMainCategory) return [];
    const mainLabel = selectedAlbumMeta?.label || activeMainCategory;
    return albumPhotos
      .filter((item) => {
        if (item.mainCategoryId !== activeMainCategory) return false;
        if (subCategoriesForActiveMain.length > 0) {
          return item.subCategory === activeSubCategory;
        }
        return true;
      })
      .map((item) => ({ ...item, mainCategoryLabel: mainLabel }));
  }, [
    activeMainCategory,
    activeSubCategory,
    albumPhotos,
    selectedAlbumMeta,
    subCategoriesForActiveMain.length,
  ]);

  const albumLightboxImages: LightboxImage[] = useMemo(
    () =>
      filteredAlbumPhotos.map((item) => ({
        src: item.src,
        title: item.title,
        caption: item.subCategory
          ? `${item.mainCategoryLabel} · ${item.subCategory} — ${item.caption}`
          : `${item.mainCategoryLabel} — ${item.caption}`,
        provenance: '',
      })),
    [filteredAlbumPhotos]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const cat of albumCategories) {
      map[cat.id] = 0;
    }
    for (const photo of albumPhotos) {
      map[photo.mainCategoryId] = (map[photo.mainCategoryId] || 0) + 1;
    }
    return map;
  }, [albumCategories, albumPhotos]);

  const markPhotoSettled = useCallback((photoId: string) => {
    setLoadedPhotoIds((prev) => (prev[photoId] ? prev : { ...prev, [photoId]: true }));
  }, []);

  const handleSelectMainCategory = (catId: string) => {
    if (activeMainCategory === catId) {
      setActiveMainCategory(null);
      setActiveSubCategory(null);
      setLightboxIdx(null);
      return;
    }
    const meta = albumCategories.find((cat) => cat.id === catId);
    setActiveMainCategory(catId);
    setActiveSubCategory(meta && meta.subCategories.length > 0 ? meta.subCategories[0] : null);
    setLightboxIdx(null);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      requestAnimationFrame(() => {
        albumPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  const loadedInCurrentView = useMemo(
    () => filteredAlbumPhotos.filter((item) => loadedPhotoIds[item.id]).length,
    [filteredAlbumPhotos, loadedPhotoIds]
  );

  usePageMeta({
    title: 'About Us | Grace SRK Builders & Developers — Visakhapatnam',
    description:
      'Learn about Grace SRK Builders & Developers, our vision, mission, core values, and thoughtful approach to plotted developments and land planning in Visakhapatnam.',
  });

  return (
    <div>
      {/* 1. Opening About Grace SRK Intro & Company Matter (above Leadership) */}
      <section className="relative border-b border-[#E2E8EF] bg-white py-8 sm:py-18 lg:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 h-72 w-72 rounded-full bg-[#EAF4FD]/70 blur-3xl"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-4 sm:space-y-5">
              <ScrollReveal eager>
                <div className="space-y-3 sm:space-y-5">
                  <div className="flex items-center gap-2.5 pr-14 sm:gap-3 sm:pr-0">
                    <span className="w-5 sm:w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
                    <p className="text-[10.5px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                      {about?.eyebrow || aboutDefaults.eyebrow || 'About Grace SRK'}
                    </p>
                  </div>

                  <h1 className="font-heading text-[26px] sm:text-4xl lg:text-[42px] font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.14]">
                    {about?.headline ||
                      aboutDefaults.headline ||
                      'Developing Land With Vision and Purpose.'}
                  </h1>

                  <div className="brand-rule-pair w-16 sm:w-20" aria-hidden="true">
                    <span />
                    <span />
                  </div>

                  <div className="space-y-3 sm:space-y-4 text-[13.5px] sm:text-[15.5px] leading-[1.62] sm:leading-[1.78] text-[#2D3748]">
                    <p>{about?.introParagraph || aboutDefaults.introParagraph}</p>
                    <p>{about?.secondaryParagraph || aboutDefaults.secondaryParagraph}</p>
                    <p>
                      From corridor assessment and survey boundary demarcation to paved internal
                      avenues, open spaces, and guided site walkthroughs, Grace SRK Builders &amp;
                      Developers builds residential layouts across Visakhapatnam designed for
                      lasting clarity and everyday livability.
                    </p>
                  </div>
                </div>
              </ScrollReveal>
            </div>

            <div className="lg:col-span-5">
              <ScrollReveal delay={0.08} eager>
                <div className="space-y-5">
                  {/* Official Brand Logo Showcase at Top-Right */}
                  <div className="rounded-2xl border border-[#E2E8EF] bg-white px-4 py-4 sm:px-6 sm:py-6 flex items-center justify-center shadow-xs">
                    <ResponsivePicture
                      src="/brand/logo-stacked.png"
                      alt="Grace SRK Builders & Developers Official Logo"
                      sizes="(max-width: 640px) 180px, 260px"
                      width={1394}
                      height={1211}
                      loading="eager"
                      fetchPriority="high"
                      className="h-24 sm:h-36 w-auto object-contain"
                    />
                  </div>

                  <div className="rounded-2xl border border-[#E2E8EF] bg-[#F7F9FB] p-4 sm:p-7 shadow-xs space-y-3 sm:space-y-4">
                    <div className="border-b border-[#E2E8EF] pb-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                        Grace SRK Pillars
                      </p>
                      <h2 className="mt-1 font-heading text-xl font-bold text-[#1C2733]">
                        Built Around Survey Discipline &amp; Buyer Clarity
                      </h2>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1264A0]/15 bg-white text-[#1264A0]">
                          <MapPin className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-heading text-[14px] font-semibold text-[#1C2733]">
                            Visakhapatnam Corridor Focus
                          </p>
                          <p className="mt-0.5 text-[13px] leading-relaxed text-[#55565A]">
                            Thoughtfully chosen residential parcels across coastal and suburban Vizag
                            growth belts.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1264A0]/15 bg-white text-[#1264A0]">
                          <Compass className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-heading text-[14px] font-semibold text-[#1C2733]">
                            Site-First Layout Engineering
                          </p>
                          <p className="mt-0.5 text-[13px] leading-relaxed text-[#55565A]">
                            Clear internal road widths, survey-verified dimensions, drainage grading,
                            and organized block planning.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1264A0]/15 bg-white text-[#1264A0]">
                          <ShieldCheck className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-heading text-[14px] font-semibold text-[#1C2733]">
                            Factual Documentation &amp; Support
                          </p>
                          <p className="mt-0.5 text-[13px] leading-relaxed text-[#55565A]">
                            Transparent plot availability, accurate dimensions, and direct personal
                            site visits with our Visakhapatnam team.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Leadership / Founder Profile (Clean Light Surface, No Background Image) */}
      <section className="relative border-b border-[#E2E8EF] bg-[#F7F9FB] py-8 sm:py-18 lg:py-20">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-12 items-center">
            {/* Left: Portrait Card */}
            <div className="lg:col-span-5">
              <ScrollReveal clipImage>
                <figure className="mx-auto max-w-md lg:max-w-none overflow-hidden rounded-2xl border border-[#E2E8EF] bg-white shadow-[0_18px_45px_-16px_rgba(11,31,58,0.16)]">
                  <div className="aspect-[3/4] overflow-hidden bg-[#EEF2F6] flex items-center justify-center">
                    <img
                      src={about?.leadershipPortraitImage || aboutDefaults.leadershipPortraitImage}
                      alt="Grace SRK Builders & Developers leadership portrait"
                      width={864}
                      height={1152}
                      crossOrigin={getExternalImageCrossOrigin(about?.leadershipPortraitImage || aboutDefaults.leadershipPortraitImage)}
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <figcaption className="px-5 py-3.5 border-t border-[#E2E8EF] bg-white flex items-center justify-between gap-3">
                    <div>
                      <p className="font-heading text-[15px] font-bold text-[#1C2733]">
                        {about?.leadershipFounderName || aboutDefaults.leadershipFounderName}
                      </p>
                      <p className="text-[12px] text-[#55565A]">
                        {about?.leadershipRoleLabel || aboutDefaults.leadershipRoleLabel}
                      </p>
                    </div>
                    {(() => {
                      const rawBadge = (
                        about?.leadershipBadge ??
                        aboutDefaults.leadershipBadge ??
                        ''
                      ).trim();
                      const cleanBadge = /^sample\s+profile$/i.test(rawBadge) ? '' : rawBadge;
                      if (!cleanBadge) return null;
                      return (
                        <span className="shrink-0 rounded-full border border-[#1264A0]/20 bg-[#F7F9FB] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
                          {cleanBadge}
                        </span>
                      );
                    })()}
                  </figcaption>
                </figure>
              </ScrollReveal>
            </div>

            {/* Right: Editorial Biography & Message */}
            <div className="lg:col-span-7">
              <ScrollReveal delay={0.08}>
                <div className="rounded-2xl border border-[#E2E8EF] bg-white p-4 sm:p-8 lg:p-9 shadow-[0_18px_45px_-18px_rgba(11,31,58,0.14)] space-y-3.5 sm:space-y-5">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <span className="w-5 sm:w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
                    <p className="text-[10.5px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                      {about?.leadershipEyebrow || aboutDefaults.leadershipEyebrow}
                    </p>
                  </div>

                  <div className="space-y-1 sm:space-y-1.5">
                    <h2 className="font-heading text-[24px] sm:text-4xl font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.15]">
                      {about?.leadershipHeading || aboutDefaults.leadershipHeading}
                    </h2>
                    <p className="text-[13px] sm:text-[14px] font-medium text-[#1264A0]">
                      {about?.leadershipOrganization || aboutDefaults.leadershipOrganization}
                    </p>
                  </div>

                  <div className="brand-rule-pair w-16 sm:w-20" aria-hidden="true">
                    <span />
                    <span />
                  </div>

                  <blockquote className="border-l-2 border-[#20B7D5] pl-3.5 sm:pl-4 py-0.5 text-[14px] sm:text-[17px] italic leading-[1.58] sm:leading-[1.65] text-[#1C2733]">
                    &ldquo;{about?.leadershipQuote || aboutDefaults.leadershipQuote}&rdquo;
                  </blockquote>

                  <p className="text-[13.5px] sm:text-[15px] leading-[1.62] sm:leading-[1.75] text-[#2D3748]">
                    {about?.leadershipBioParagraph1 || aboutDefaults.leadershipBioParagraph1}
                  </p>

                  <p className="text-[13.5px] sm:text-[15px] leading-[1.62] sm:leading-[1.75] text-[#2D3748]">
                    {about?.leadershipBioParagraph2 || aboutDefaults.leadershipBioParagraph2}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                    {leadershipStats.map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-[#E2E8EF] bg-white/95 px-4 py-3 shadow-xs"
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
                          {item.label}
                        </p>
                        <p className="mt-1 font-heading text-[15px] font-semibold text-[#1C2733]">
                          {item.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {(about?.leadershipFootnote ?? aboutDefaults.leadershipFootnote) && (
                    <p className="text-[12px] text-[#475569] pt-1">
                      {about?.leadershipFootnote ?? aboutDefaults.leadershipFootnote}
                    </p>
                  )}
                </div>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      {/* Vision & Mission */}
      <section className="bg-white border-b border-[#E2E8EF] py-8 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-8 items-stretch">
            <ScrollReveal delay={0} className="flex">
              <div className="w-full rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] p-5 sm:p-10 space-y-2.5 sm:space-y-4 shadow-sm">
                <p className="text-[10.5px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  Our Vision
                </p>
                <h2 className="font-heading text-[21px] sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733]">
                  {about?.visionTitle || 'Trusted Plotted Foundations Across Visakhapatnam'}
                </h2>
                <p className="text-[13.5px] sm:text-[15px] leading-[1.62] sm:leading-[1.75] text-[#55565A]">
                  {about?.visionText ||
                    'To establish Grace SRK as a dependable, design-conscious name in land development—where organized layouts, enduring infrastructure, and transparent practices give families and property buyers clarity for generations.'}
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.12} className="flex">
              <div className="w-full rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] p-5 sm:p-10 space-y-2.5 sm:space-y-4 shadow-sm">
                <p className="text-[10.5px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  Our Mission
                </p>
                <h2 className="font-heading text-[21px] sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733]">
                  {about?.missionTitle || 'Disciplined Site Planning & Honest Execution'}
                </h2>
                <p className="text-[13.5px] sm:text-[15px] leading-[1.62] sm:leading-[1.75] text-[#55565A]">
                  {about?.missionText ||
                    'To identify promising residential corridors, execute well-structured layout planning with clear internal roads and open spaces, verify statutory documentation diligently, and support every enquiry with responsive, factual guidance.'}
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Business Focus & Approach */}
      <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-8 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-12">
          <SectionHeading
            eyebrow={about?.focusEyebrow || aboutDefaults.focusEyebrow}
            title={about?.focusTitle || aboutDefaults.focusTitle}
            subtitle={about?.focusSubtitle || aboutDefaults.focusSubtitle}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {focusCards.map((item, idx) => {
              const CardIcon = FOCUS_ICON_MAP[item.iconKey] || Compass;
              return (
                <ScrollReveal key={`${item.title}-${idx}`} delay={idx * 0.1} className="flex">
                  <div className="w-full rounded-2xl border border-[#E2E8EF] bg-white p-4 sm:p-6 space-y-2 sm:space-y-3 transition-all hover:border-[#1264A0]/40 hover:shadow-sm">
                    <CardIcon className="w-5 h-5 text-[#1264A0]" />
                    <h3 className="font-heading text-[18px] sm:text-xl font-semibold text-[#1C2733]">{item.title}</h3>
                    <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#55565A]">{item.text}</p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="bg-white border-b border-[#E2E8EF] py-8 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-10 items-start">
            <div className="lg:col-span-5 space-y-4 sm:space-y-6">
              <SectionHeading
                eyebrow={about?.valuesEyebrow || aboutDefaults.valuesEyebrow}
                title={about?.valuesTitle || aboutDefaults.valuesTitle}
                subtitle={about?.valuesSubtitle || aboutDefaults.valuesSubtitle}
              />

              {/* Official Stacked Brand Lockup showcased on pure white */}
              <ScrollReveal delay={0.12}>
                <div className="rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] p-5 sm:p-8 flex justify-center shadow-sm">
                  <ResponsivePicture
                    src="/brand/logo-stacked.png"
                    alt="Grace SRK Builders & Developers Official Stacked Emblem"
                    sizes="260px"
                    width={1394}
                    height={1211}
                    loading="lazy"
                    className="max-h-36 sm:max-h-52 w-auto object-contain"
                  />
                </div>
              </ScrollReveal>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#E2E8EF] rounded-2xl border border-[#E2E8EF] bg-[#F7F9FB] px-4 sm:px-8 shadow-sm">
              {activeCoreValues.map((val, idx) => (
                <ScrollReveal key={`${val.code}-${idx}`} delay={idx * 0.09} y={16}>
                  <div className="py-4 sm:py-6 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-baseline">
                    <span className="sm:col-span-2 text-[12px] sm:text-[13px] font-semibold tracking-[0.12em] text-[#1264A0]">
                      {val.code}
                    </span>
                    <div className="sm:col-span-10 space-y-1 sm:space-y-1.5">
                      <h3 className="font-heading text-[18px] sm:text-xl font-semibold text-[#1C2733]">{val.title}</h3>
                      <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#55565A]">{val.description}</p>
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      <CtaBand
        headline={about?.ctaHeadline || aboutDefaults.ctaHeadline}
        body={about?.ctaBody || aboutDefaults.ctaBody}
      />

      {/* Old Lands Showcase (About Page Only — Photo, Brochure & Location) */}
      {oldLands.length > 0 && (
        <section
          id="about-old-lands"
          className="bg-white border-t border-[#E2E8EF] py-8 sm:py-20 scroll-mt-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-10">
            <ScrollReveal>
              <div className="text-center max-w-2xl mx-auto space-y-2 sm:space-y-3">
                <div className="inline-flex items-center gap-2 text-[10.5px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#20B7D5]" />
                  <span>{about?.oldLandsEyebrow || aboutDefaults.oldLandsEyebrow}</span>
                </div>
                <h2 className="font-heading text-[24px] sm:text-4xl font-bold tracking-[-0.02em] text-[#173B70]">
                  {about?.oldLandsTitle || aboutDefaults.oldLandsTitle}
                </h2>
                <p className="text-[13px] sm:text-[15px] leading-relaxed text-[#55565A]">
                  {about?.oldLandsSubtitle || aboutDefaults.oldLandsSubtitle}
                </p>
              </div>
            </ScrollReveal>

            <div className="flex flex-wrap justify-center gap-6">
              {oldLands.map((item, idx) => {
                const rawBrochure = item.brochureUrl ? resolveApiUrl(item.brochureUrl) : '';
                const proxyViewUrl = item.id && item.brochureUrl
                  ? resolveApiUrl(`/api/about/old-lands/${encodeURIComponent(item.id)}/brochure`)
                  : rawBrochure;
                const proxyDownloadUrl = item.id && item.brochureUrl
                  ? resolveApiUrl(`/api/about/old-lands/${encodeURIComponent(item.id)}/brochure?download=1`)
                  : rawBrochure;
                const safeFileName =
                  item.brochureName ||
                  `${(item.location || `Old-Land-${idx + 1}`).replace(/[^a-zA-Z0-9]+/g, '-')}-Brochure.pdf`;
                return (
                  <article
                    key={item.id || `old-land-${idx}`}
                    className="w-full sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] max-w-[420px] rounded-2xl border border-[#E2E8EF] bg-white shadow-xs overflow-hidden flex flex-col justify-between hover:border-[#176BA0]/50 hover:shadow-md transition-all"
                  >
                    {item.imageUrl && (
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F4F7FB] border-b border-[#E2E8EF]">
                        <ResponsivePicture
                          src={item.imageUrl}
                          alt={item.location || `Old Land ${idx + 1}`}
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 420px"
                          loading="lazy"
                          className="block w-full h-full object-cover object-center"
                        />
                      </div>
                    )}

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      {item.location && (
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAF4FD] text-[#1264A0]">
                            <MapPin className="w-4 h-4" />
                          </span>
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55565A]">
                              Location
                            </p>
                            <p className="font-heading text-[16px] font-bold text-[#173B70] leading-snug">
                              {item.location}
                            </p>
                          </div>
                        </div>
                      )}

                      {rawBrochure && (
                        <div className="pt-3.5 border-t border-[#F0F4F8] flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setOldLandBrochureError(null);
                              setActiveOldLandBrochure({
                                title: item.location || `Old Land Brochure ${idx + 1}`,
                                pdfUrl: proxyViewUrl,
                                downloadUrl: proxyDownloadUrl,
                                fileName: safeFileName,
                              });
                            }}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#12345A] hover:bg-[#164B78] px-3.5 py-2.5 text-[12.5px] font-semibold text-white transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#7DD3FC]" />
                            <span>View Brochure</span>
                          </button>
                          <button
                            type="button"
                            disabled={downloadingOldLandBrochure}
                            onClick={() => void handleDownloadOldLandBrochure(proxyDownloadUrl, safeFileName)}
                            aria-label={`Download brochure for ${item.location || `Old Land ${idx + 1}`}`}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE6F2] bg-[#F7F9FB] hover:border-[#1264A0] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#12345A] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Categorized Album Collection Gallery (Main Category + Sub-Category) */}
      <section
        id="about-gallery"
        className="bg-[#F7F9FB] border-t border-[#E2E8EF] py-8 sm:py-20 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-10">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto space-y-2 sm:space-y-3">
              <div className="inline-flex items-center gap-2 text-[10.5px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                <FolderOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#20B7D5]" />
                <span>{about?.albumEyebrow || aboutDefaults.albumEyebrow}</span>
              </div>
              <h2 className="font-heading text-[24px] sm:text-4xl font-bold tracking-[-0.02em] text-[#173B70]">
                {about?.albumTitle || aboutDefaults.albumTitle}
              </h2>
              <p className="text-[13px] sm:text-[15px] leading-relaxed text-[#55565A]">
                {about?.albumSubtitle || aboutDefaults.albumSubtitle}
              </p>
            </div>
          </ScrollReveal>

          {/* Main Category Album Folder Cards (No Photos Loaded Directly Until Clicked) */}
          <div
            role="tablist"
            aria-label="Main album categories"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
          >
            {albumCategories.map((cat) => {
              const Icon = ALBUM_ICON_MAP[cat.iconKey] || Building2;
              const isSelected = activeMainCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-expanded={isSelected}
                  onClick={() => handleSelectMainCategory(cat.id)}
                  className={`group rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-start gap-3.5 ${
                    isSelected
                      ? 'bg-[#173B70] border-[#173B70] text-white shadow-[0_14px_30px_-18px_rgba(23,59,112,0.55)]'
                      : 'bg-white border-[#E2E8EF] text-[#1C2733] hover:border-[#176BA0]/50 hover:shadow-xs'
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      isSelected
                        ? 'bg-white/15 text-[#DDF5FA]'
                        : 'bg-[#F5F7FA] border border-[#E2E8EF] text-[#176BA0] group-hover:bg-[#DDF5FA]/70'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-heading text-[14.5px] font-bold truncate ${
                          isSelected ? 'text-white' : 'text-[#173B70]'
                        }`}
                      >
                        {cat.label}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 font-heading text-[11px] font-semibold ${
                          isSelected
                            ? 'bg-[#20B7D5]/25 text-[#DDF5FA]'
                            : 'bg-[#F5F7FA] text-[#1264A0] border border-[#E2E8EF]'
                        }`}
                      >
                        {categoryCounts[cat.id] || 0}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-[12px] leading-snug line-clamp-1 ${
                        isSelected ? 'text-white/80' : 'text-[#55565A]'
                      }`}
                    >
                      {cat.subtitle}
                    </p>
                    <div
                      className={`mt-2.5 flex items-center justify-between text-[11px] font-semibold ${
                        isSelected ? 'text-[#DDF5FA]' : 'text-[#176BA0]'
                      }`}
                    >
                      <span>
                        {cat.subCategories.length > 0
                          ? `${cat.subCategories.length} Sub-Albums`
                          : 'Direct Album'}
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        {isSelected ? 'Viewing' : 'Load Album'}
                        <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Initial Closed Prompt OR Expanded Album Panel */}
          {!selectedAlbumMeta ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/80 px-6 py-10 text-center space-y-2.5">
              <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF5FA] text-[#176BA0]">
                <Images className="w-5 h-5" />
              </div>
              <p className="font-heading text-[16px] font-bold text-[#173B70]">
                Select an Album Category Above
              </p>
              <p className="mx-auto max-w-lg text-[13.5px] leading-relaxed text-[#55565A]">
                Choose one of the four albums above to load and view its photographs directly inside
                this section. Albums with sub-albums allow focused browsing by sub-category.
              </p>
            </div>
          ) : (
            <div
              ref={albumPanelRef}
              role="tabpanel"
              aria-label={selectedAlbumMeta.label}
              className="rounded-2xl border border-[#E2E8EF] bg-white p-5 sm:p-6 shadow-xs space-y-5 scroll-mt-24"
            >
              {/* Album Panel Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8EF] pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#173B70]">
                      {selectedAlbumMeta.label}
                    </h3>
                    <span className="rounded-full bg-[#EEF5FA] px-2.5 py-0.5 font-heading text-[11.5px] font-semibold text-[#176BA0]">
                      {subCategoriesForActiveMain.length > 0 && activeSubCategory
                        ? `${activeSubCategory} · ${filteredAlbumPhotos.length} ${
                            filteredAlbumPhotos.length === 1 ? 'Photo' : 'Photos'
                          }`
                        : `${filteredAlbumPhotos.length} Photos`}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#55565A]">
                    {loadedInCurrentView < filteredAlbumPhotos.length
                      ? `Loading album photos (${loadedInCurrentView} / ${filteredAlbumPhotos.length})...`
                      : selectedAlbumMeta.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveMainCategory(null);
                    setActiveSubCategory(null);
                    setLightboxIdx(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8EF] bg-[#F7F9FB] px-3.5 py-1.5 font-heading text-[12px] font-semibold text-[#1C2733] hover:border-[#176BA0] hover:text-[#176BA0] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close Album</span>
                </button>
              </div>

              {/* Sub-Category Strip (Rendered ONLY when selected album has sub-categories, showing ONLY its sub-categories) */}
              {subCategoriesForActiveMain.length > 0 && (
                <div
                  role="group"
                  aria-label="Sub-categories"
                  className="rounded-xl border border-[#E2E8EF] bg-[#F7F9FB] px-4 py-3 flex flex-wrap items-center gap-2"
                >
                  <span className="font-heading text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#55565A] mr-1">
                    Sub-Categories:
                  </span>
                  {subCategoriesForActiveMain.map((sub) => {
                    const isSubSelected = activeSubCategory === sub;
                    const subCount = albumPhotos.filter(
                      (p) => p.mainCategoryId === selectedAlbumMeta.id && p.subCategory === sub
                    ).length;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => {
                          setActiveSubCategory(sub);
                          setLightboxIdx(null);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-heading text-[12.5px] font-semibold border transition-colors cursor-pointer ${
                          isSubSelected
                            ? 'bg-[#176BA0] border-[#176BA0] text-white'
                            : 'bg-white border-[#E2E8EF] text-[#1C2733] hover:border-[#176BA0]/45 hover:text-[#176BA0]'
                        }`}
                      >
                        <span>{sub}</span>
                        <span
                          className={`text-[11px] ${
                            isSubSelected ? 'text-[#DDF5FA]' : 'text-[#55565A]'
                          }`}
                        >
                          ({subCount})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Loaded Album Photo Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredAlbumPhotos.map((item, idx) => {
                  const isLoaded = Boolean(loadedPhotoIds[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="group rounded-2xl border border-[#E2E8EF] bg-white overflow-hidden text-left shadow-xs hover:border-[#176BA0]/55 hover:shadow-md transition-all cursor-pointer flex flex-col"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F4F7FB]">
                        {!isLoaded && (
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 animate-pulse bg-[#E2E8EF]"
                          />
                        )}
                        <ResponsivePicture
                          ref={(node) => {
                            if (node && node.complete && node.naturalWidth > 0 && !isLoaded) {
                              markPhotoSettled(item.id);
                            }
                          }}
                          src={item.src}
                          alt={`${item.title} — ${item.mainCategoryLabel}`}
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
                          loading="eager"
                          onLoad={() => markPhotoSettled(item.id)}
                          onError={() => markPhotoSettled(item.id)}
                          className={`w-full h-full object-contain transition-all duration-500 group-hover:scale-[1.03] ${
                            isLoaded ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                        <span className="absolute top-3 left-3 rounded-full bg-[#173B70]/85 px-3 py-1 font-heading text-[11px] font-semibold text-white backdrop-blur-xs">
                          {item.mainCategoryLabel}
                        </span>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-2">
                        <div className="space-y-1.5">
                          <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.11em] text-[#176BA0]">
                            {item.subCategory || item.mainCategoryLabel}
                          </p>
                          <h4 className="font-heading text-[18px] font-bold text-[#1C2733] leading-snug group-hover:text-[#176BA0] transition-colors">
                            {item.title}
                          </h4>
                          <p className="text-[13.5px] leading-relaxed text-[#55565A]">
                            {item.caption}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      <LightboxModal
        images={albumLightboxImages}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={(next) => setLightboxIdx(next)}
      />

      {activeOldLandBrochure && (
        <BrochurePreviewModal
          open={Boolean(activeOldLandBrochure)}
          onClose={() => {
            setActiveOldLandBrochure(null);
            setOldLandBrochureError(null);
          }}
          title={activeOldLandBrochure.title}
          pdfUrl={activeOldLandBrochure.pdfUrl}
          downloading={downloadingOldLandBrochure}
          error={oldLandBrochureError}
          onDownload={() =>
            void handleDownloadOldLandBrochure(
              activeOldLandBrochure.downloadUrl,
              activeOldLandBrochure.fileName
            )
          }
        />
      )}
    </div>
  );
}
