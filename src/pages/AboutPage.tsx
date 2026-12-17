import { useMemo, useState } from 'react';
import {
  Compass,
  ShieldCheck,
  Layers,
  Users,
  FolderOpen,
  Building2,
  Images,
  MapPin,
} from 'lucide-react';
import { usePageMeta } from '../utils/usePageMeta';
import { SectionHeading } from '../components/SectionHeading';
import { ScrollReveal } from '../components/ScrollReveal';
import { CtaBand } from '../components/CtaBand';
import { useSiteData } from '../context/SiteDataContext';
import { ResponsivePicture } from '../components/ResponsivePicture';
import { LightboxModal, LightboxImage } from '../components/LightboxModal';

const coreValues = [
  {
    code: '01',
    title: 'Clarity Before Commitment',
    description:
      'Every buyer deserves clear layout drawings, honest plot measurements, and verified approval status before making a decision.',
  },
  {
    code: '02',
    title: 'Site-First Engineering Discipline',
    description:
      'Careful grading, internal road widths, kerb demarcation, and drainage considerations shape usable, lasting communities.',
  },
  {
    code: '03',
    title: 'Respect for Visakhapatnam’s Context',
    description:
      'We evaluate corridors across Visakhapatnam with attention to real road connectivity, topography, and residential suitability.',
  },
  {
    code: '04',
    title: 'Direct, Accountable Relationships',
    description:
      'Straightforward enquiries, guided site visits, and clear point-of-contact communication from first inspection onward.',
  },
];

type AlbumMainCategoryId = 'all' | 'office' | 'developments' | 'locations';

interface AboutAlbumPhoto {
  id: string;
  src: string;
  title: string;
  caption: string;
  mainCategoryId: Exclude<AlbumMainCategoryId, 'all'>;
  mainCategoryLabel: string;
  subCategory: string;
}

const MAIN_ALBUM_CATEGORIES: ReadonlyArray<{
  id: AlbumMainCategoryId;
  label: string;
  subtitle: string;
  icon: typeof Images;
}> = [
  {
    id: 'all',
    label: 'All Albums',
    subtitle: 'Complete office, site & corridor archive',
    icon: FolderOpen,
  },
  {
    id: 'office',
    label: 'Office Photos',
    subtitle: 'Reception, consultation & planning studio',
    icon: Building2,
  },
  {
    id: 'developments',
    label: 'Development Photos',
    subtitle: 'Roads, portals, parks & site progress',
    icon: Layers,
  },
  {
    id: 'locations',
    label: 'Visakhapatnam Corridors',
    subtitle: 'Coastal & Eastern Ghats regional views',
    icon: MapPin,
  },
];

const ABOUT_ALBUM_PHOTOS: ReadonlyArray<AboutAlbumPhoto> = [
  {
    id: 'about-office-1',
    src: '/images/office-reception.jpg',
    title: 'Corporate Reception & Visitor Desk',
    caption:
      'Welcoming main reception space in natural daylight where visitors check in for layout briefings and site coordination.',
    mainCategoryId: 'office',
    mainCategoryLabel: 'Office Photos',
    subCategory: 'Reception & Lounge',
  },
  {
    id: 'about-office-2',
    src: '/images/office-consultation.jpg',
    title: 'Buyer Consultation & Briefing Room',
    caption:
      'Dedicated conference room for walking plot buyers through master plans, road dimensions, and boundary orientation.',
    mainCategoryId: 'office',
    mainCategoryLabel: 'Office Photos',
    subCategory: 'Client Consultation',
  },
  {
    id: 'about-office-3',
    src: '/images/office-planning-desk.jpg',
    title: 'Engineering & Layout Planning Desk',
    caption:
      'Civil planning workspace equipped with surveyed parcel drawings, contour maps, and internal road blueprints.',
    mainCategoryId: 'office',
    mainCategoryLabel: 'Office Photos',
    subCategory: 'Planning Studio',
  },
  {
    id: 'about-office-4',
    src: '/images/contact-architectural-header.webp',
    title: 'Master Circulation & Plot Study',
    caption:
      'Architectural blueprint study illustrating block geometry, avenue road widths, and residential plot zoning.',
    mainCategoryId: 'office',
    mainCategoryLabel: 'Office Photos',
    subCategory: 'Planning Studio',
  },
  {
    id: 'about-dev-1',
    src: '/images/hero-plotted-layout.jpg',
    title: 'Planned Plotted Layout Panorama',
    caption:
      'Grid-aligned internal roads, corner plot demarcation, and central landscaped open spaces set against hills.',
    mainCategoryId: 'developments',
    mainCategoryLabel: 'Development Photos',
    subCategory: 'Internal Roads & Avenues',
  },
  {
    id: 'about-dev-2',
    src: '/images/layout-internal-avenue.jpg',
    title: 'Concrete Internal Avenue & Kerbs',
    caption:
      'Paved residential carriageways with precast kerbs, plantation strips, and crisp plot boundary pegs.',
    mainCategoryId: 'developments',
    mainCategoryLabel: 'Development Photos',
    subCategory: 'Internal Roads & Avenues',
  },
  {
    id: 'about-dev-3',
    src: '/images/road-paving-infra.jpg',
    title: 'All-Weather Roadway Execution',
    caption:
      'Heavy-duty carriageway laying and surfacing across primary layout entrance avenues.',
    mainCategoryId: 'developments',
    mainCategoryLabel: 'Development Photos',
    subCategory: 'Internal Roads & Avenues',
  },
  {
    id: 'about-dev-4',
    src: '/images/layout-entrance-portal.jpg',
    title: 'Gated Community Entrance Portal',
    caption:
      'Stone and architectural concrete entry gate structure built for structured vehicular and pedestrian access.',
    mainCategoryId: 'developments',
    mainCategoryLabel: 'Development Photos',
    subCategory: 'Parks & Entrance Portals',
  },
  {
    id: 'about-dev-5',
    src: '/images/layout-green-park.jpg',
    title: 'Landscaped Park & Stone Walkway',
    caption:
      'Open green recreation zones featuring turf lawns, mature avenue trees, and shaded pergola seating.',
    mainCategoryId: 'developments',
    mainCategoryLabel: 'Development Photos',
    subCategory: 'Parks & Entrance Portals',
  },
  {
    id: 'about-dev-6',
    src: '/images/site-progress-earthworks.jpg',
    title: 'Site Grading & Sub-Base Works',
    caption:
      'Compacted red-earth sub-base road formation and ground-level survey marking prior to surfacing.',
    mainCategoryId: 'developments',
    mainCategoryLabel: 'Development Photos',
    subCategory: 'Site Earthworks & Surveying',
  },
  {
    id: 'about-dev-7',
    src: '/images/vizag-corridor-aerial.jpg',
    title: 'Suburban Layout Expansion Corridor',
    caption:
      'Developing residential belts positioned near arterial Visakhapatnam road links.',
    mainCategoryId: 'developments',
    mainCategoryLabel: 'Development Photos',
    subCategory: 'Site Earthworks & Surveying',
  },
  {
    id: 'about-loc-1',
    src: '/images/vizag-coast-aerial.jpg',
    title: 'Visakhapatnam Coastline Perspective',
    caption:
      'Aerial view across Rushikonda and Visakhapatnam’s coastal residential corridor.',
    mainCategoryId: 'locations',
    mainCategoryLabel: 'Visakhapatnam Corridors',
    subCategory: 'Coastal & City Growth',
  },
  {
    id: 'about-loc-2',
    src: '/images/vizag-hills-aerial.jpg',
    title: 'Eastern Ghats & City Growth Basin',
    caption:
      'Broad landscape framing Visakhapatnam’s foothills and emerging residential destinations.',
    mainCategoryId: 'locations',
    mainCategoryLabel: 'Visakhapatnam Corridors',
    subCategory: 'Coastal & City Growth',
  },
];

export function AboutPage() {
  const { settings } = useSiteData();
  const about = settings?.about;
  const [activeMainCategory, setActiveMainCategory] = useState<AlbumMainCategoryId>('all');
  const [activeSubCategory, setActiveSubCategory] = useState<string>('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const subCategoriesForActiveMain = useMemo(() => {
    const matching =
      activeMainCategory === 'all'
        ? ABOUT_ALBUM_PHOTOS
        : ABOUT_ALBUM_PHOTOS.filter((item) => item.mainCategoryId === activeMainCategory);
    return ['All', ...Array.from(new Set(matching.map((item) => item.subCategory)))];
  }, [activeMainCategory]);

  const filteredAlbumPhotos = useMemo(() => {
    return ABOUT_ALBUM_PHOTOS.filter((item) => {
      const mainMatch =
        activeMainCategory === 'all' || item.mainCategoryId === activeMainCategory;
      const subMatch = activeSubCategory === 'All' || item.subCategory === activeSubCategory;
      return mainMatch && subMatch;
    });
  }, [activeMainCategory, activeSubCategory]);

  const albumLightboxImages: LightboxImage[] = useMemo(
    () =>
      filteredAlbumPhotos.map((item) => ({
        src: item.src,
        title: item.title,
        caption: `${item.mainCategoryLabel} · ${item.subCategory} — ${item.caption}`,
        provenance: '',
      })),
    [filteredAlbumPhotos]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<AlbumMainCategoryId, number> = {
      all: ABOUT_ALBUM_PHOTOS.length,
      office: 0,
      developments: 0,
      locations: 0,
    };
    for (const photo of ABOUT_ALBUM_PHOTOS) {
      map[photo.mainCategoryId] += 1;
    }
    return map;
  }, []);

  const handleSelectMainCategory = (catId: AlbumMainCategoryId) => {
    setActiveMainCategory(catId);
    setActiveSubCategory('All');
    setLightboxIdx(null);
  };

  usePageMeta({
    title: 'About Us | Grace SRK Builders & Developers — Visakhapatnam',
    description:
      'Learn about Grace SRK Builders & Developers, our vision, mission, core values, and thoughtful approach to plotted developments and land planning in Visakhapatnam.',
  });

  return (
    <div>
      {/* Leadership / Founder Profile */}
      <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-12 sm:py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left: Portrait Card */}
            <div className="lg:col-span-5">
              <ScrollReveal clipImage>
                <figure className="mx-auto max-w-md lg:max-w-none overflow-hidden rounded-2xl border border-[#E2E8EF] bg-white shadow-sm">
                  <div className="aspect-[3/4] overflow-hidden bg-[#EEF2F6]">
                    <img
                      src="/images/about-leadership-portrait.jpg"
                      alt="Grace SRK Builders & Developers leadership portrait"
                      width={864}
                      height={1152}
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <figcaption className="px-5 py-3.5 border-t border-[#E2E8EF] bg-white flex items-center justify-between gap-3">
                    <div>
                      <p className="font-heading text-[15px] font-bold text-[#1C2733]">
                        Founder Name
                      </p>
                      <p className="text-[12px] text-[#55565A]">
                        Founder &amp; Managing Director
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-[#1264A0]/20 bg-[#F7F9FB] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
                      Sample Profile
                    </span>
                  </figcaption>
                </figure>
              </ScrollReveal>
            </div>

            {/* Right: Editorial Biography & Message */}
            <div className="lg:col-span-7 space-y-6">
              <ScrollReveal delay={0.08}>
                <div className="space-y-5">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
                    <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                      Leadership &amp; Perspective
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.15]">
                      Founder &amp; Managing Director
                    </h1>
                    <p className="text-[14px] font-medium text-[#1264A0]">
                      Grace SRK Builders &amp; Developers · Visakhapatnam
                    </p>
                  </div>

                  <div className="brand-rule-pair w-20" aria-hidden="true">
                    <span />
                    <span />
                  </div>

                  <blockquote className="border-l-2 border-[#20B7D5] pl-4 py-0.5 text-[16px] sm:text-[17px] italic leading-[1.65] text-[#1C2733]">
                    &ldquo;Real estate is never just about land parcels—it is about earning trust
                    through careful planning, honest communication, and lasting value for every
                    family.&rdquo;
                  </blockquote>

                  <p className="text-[15px] leading-[1.75] text-[#55565A]">
                    This is placeholder biography text prepared for previewing the leadership
                    layout. Replace this paragraph with the founder&apos;s background, journey into
                    real estate and plotted land development, and hands-on role guiding projects
                    across Visakhapatnam.
                  </p>

                  <p className="text-[15px] leading-[1.75] text-[#55565A]">
                    Dedicated to disciplined site evaluation, transparent documentation practices,
                    and well-organized residential infrastructure, our leadership focuses on
                    long-term relationships with landowners, homebuilders, and plot buyers—from
                    initial corridor assessment through on-site walkthroughs and final handover.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                    {[
                      { label: 'Focus Area', value: 'Plotted Layouts' },
                      { label: 'Approach', value: 'Site-First Planning' },
                      { label: 'Primary Market', value: 'Visakhapatnam' },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-[#E2E8EF] bg-white px-4 py-3 shadow-xs"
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

                  <p className="text-[12px] text-[#55565A]/80 pt-1">
                    Placeholder profile copy shown for design preview — update with the final name
                    and verified biography when ready.
                  </p>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      {/* Vision & Mission */}
      <section className="bg-white border-b border-[#E2E8EF] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
            <ScrollReveal delay={0} className="flex">
              <div className="w-full rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] p-8 sm:p-10 space-y-4 shadow-sm">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  Our Vision
                </p>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733]">
                  {about?.visionTitle || 'Trusted Plotted Foundations Across Visakhapatnam'}
                </h2>
                <p className="text-[15px] leading-[1.75] text-[#55565A]">
                  {about?.visionText ||
                    'To establish Grace SRK as a dependable, design-conscious name in land development—where organized layouts, enduring infrastructure, and transparent practices give families and property buyers clarity for generations.'}
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.12} className="flex">
              <div className="w-full rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] p-8 sm:p-10 space-y-4 shadow-sm">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  Our Mission
                </p>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733]">
                  {about?.missionTitle || 'Disciplined Site Planning & Honest Execution'}
                </h2>
                <p className="text-[15px] leading-[1.75] text-[#55565A]">
                  {about?.missionText ||
                    'To identify promising residential corridors, execute well-structured layout planning with clear internal roads and open spaces, verify statutory documentation diligently, and support every enquiry with responsive, factual guidance.'}
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Business Focus & Approach */}
      <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <SectionHeading
            eyebrow="Business Focus"
            title="Focused Exclusively on Land & Planned Layouts."
            subtitle="Every site decision is shaped around how residents will eventually build, move, and live within the layout."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Compass,
                title: 'Corridor Evaluation',
                text: 'Studying road links, neighborhood development, and site topography in Visakhapatnam.',
              },
              {
                icon: Layers,
                title: 'Layout Geometry',
                text: 'Efficient plot proportions, usable dimensions, and clean avenue circulation.',
              },
              {
                icon: ShieldCheck,
                title: 'Documentation Clarity',
                text: 'Publishing verified approvals and clear site boundaries rather than vague assertions.',
              },
              {
                icon: Users,
                title: 'Customer Guidance',
                text: 'On-site layout walkthroughs and responsive enquiry coordination for plot buyers.',
              },
            ].map((item, idx) => (
              <ScrollReveal key={item.title} delay={idx * 0.1} className="flex">
                <div className="w-full rounded-2xl border border-[#E2E8EF] bg-white p-6 space-y-3 transition-all hover:border-[#1264A0]/40 hover:shadow-sm">
                  <item.icon className="w-5 h-5 text-[#1264A0]" />
                  <h3 className="font-heading text-xl font-semibold text-[#1C2733]">{item.title}</h3>
                  <p className="text-[14px] leading-relaxed text-[#55565A]">{item.text}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="bg-white border-b border-[#E2E8EF] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-6">
              <SectionHeading
                eyebrow="Principles"
                title="Core Values & Customer Commitment"
                subtitle="Why discerning plot buyers consider Grace SRK when evaluating land in Vizag."
              />

              {/* Official Stacked Brand Lockup showcased on pure white */}
              <ScrollReveal delay={0.12}>
                <div className="rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] p-8 flex justify-center shadow-sm">
                  <ResponsivePicture
                    src="/brand/logo-stacked.png"
                    alt="Grace SRK Builders & Developers Official Stacked Emblem"
                    sizes="260px"
                    width={1394}
                    height={1211}
                    loading="lazy"
                    className="max-h-52 w-auto object-contain"
                  />
                </div>
              </ScrollReveal>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#E2E8EF] rounded-2xl border border-[#E2E8EF] bg-[#F7F9FB] px-6 sm:px-8 shadow-sm">
              {coreValues.map((val, idx) => (
                <ScrollReveal key={val.code} delay={idx * 0.09} y={16}>
                  <div className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-3 items-baseline">
                    <span className="sm:col-span-2 text-[13px] font-semibold tracking-[0.12em] text-[#1264A0]">
                      {val.code}
                    </span>
                    <div className="sm:col-span-10 space-y-1.5">
                      <h3 className="font-heading text-xl font-semibold text-[#1C2733]">{val.title}</h3>
                      <p className="text-[14px] leading-relaxed text-[#55565A]">{val.description}</p>
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      <CtaBand />

      {/* Categorized Album Collection Gallery (Main Category + Sub-Category) */}
      <section
        id="about-gallery"
        className="bg-[#F7F9FB] border-t border-[#E2E8EF] py-16 sm:py-20 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                <FolderOpen className="w-4 h-4 text-[#20B7D5]" />
                <span>Photo Albums</span>
              </div>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#173B70]">
                Office &amp; Development Album Collection
              </h2>
              <p className="text-[15px] leading-relaxed text-[#55565A]">
                Explore organized photo albums spanning our Visakhapatnam workspace, planned layout
                infrastructure, and regional corridors by main category and sub-category.
              </p>
            </div>
          </ScrollReveal>

          {/* Main Category Album Folder Cards */}
          <div
            role="tablist"
            aria-label="Main album categories"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
          >
            {MAIN_ALBUM_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isSelected = activeMainCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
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
                        {categoryCounts[cat.id]}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-[12px] leading-snug line-clamp-1 ${
                        isSelected ? 'text-white/80' : 'text-[#55565A]'
                      }`}
                    >
                      {cat.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sub-Category Filter Strip */}
          <div className="rounded-2xl border border-[#E2E8EF] bg-white px-4 py-3.5 sm:px-5 flex flex-wrap items-center gap-2">
            <span className="font-heading text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#55565A] mr-1">
              Sub-Category:
            </span>
            {subCategoriesForActiveMain.map((sub) => {
              const isSubSelected = activeSubCategory === sub;
              const subCount =
                sub === 'All'
                  ? categoryCounts[activeMainCategory]
                  : ABOUT_ALBUM_PHOTOS.filter(
                      (p) =>
                        (activeMainCategory === 'all' || p.mainCategoryId === activeMainCategory) &&
                        p.subCategory === sub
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
                      : 'bg-[#F5F7FA] border-[#E2E8EF] text-[#1C2733] hover:border-[#176BA0]/45 hover:text-[#176BA0]'
                  }`}
                >
                  <span>{sub === 'All' ? `All (${subCount})` : sub}</span>
                  {sub !== 'All' && (
                    <span
                      className={`text-[11px] ${
                        isSubSelected ? 'text-[#DDF5FA]' : 'text-[#55565A]'
                      }`}
                    >
                      ({subCount})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Album Photo Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAlbumPhotos.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="group rounded-2xl border border-[#E2E8EF] bg-white overflow-hidden text-left shadow-xs hover:border-[#176BA0]/55 hover:shadow-md transition-all cursor-pointer flex flex-col"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E8EDF2]">
                  <ResponsivePicture
                    src={item.src}
                    alt={`${item.title} — ${item.mainCategoryLabel}`}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-[#173B70]/85 px-3 py-1 font-heading text-[11px] font-semibold text-white backdrop-blur-xs">
                    {item.mainCategoryLabel}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-2">
                  <div className="space-y-1.5">
                    <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.11em] text-[#176BA0]">
                      {item.subCategory}
                    </p>
                    <h3 className="font-heading text-[18px] font-bold text-[#1C2733] leading-snug group-hover:text-[#176BA0] transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-[13.5px] leading-relaxed text-[#55565A]">
                      {item.caption}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      <LightboxModal
        images={albumLightboxImages}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={(next) => setLightboxIdx(next)}
      />
    </div>
  );
}
