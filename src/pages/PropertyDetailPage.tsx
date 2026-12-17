import { useState, useRef, useEffect, useMemo, lazy, Suspense } from 'react';
import { useParams, Link, useSearchParams, useLocation } from 'react-router-dom';
import {
  MapPin,
  Calendar,
  MessageCircle,
  ShieldCheck,
  ArrowLeft,
  CheckCircle2,
  Compass,
  FileText,
  Maximize2,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { PropertyProject } from '../data/projects';
import { ResponsivePicture } from '../components/ResponsivePicture';
import {
  fetchPropertyGisLayout,
  mapPublicPlotRecordsToGis,
  PublicGisPayload,
  resolveAnchorWithCorridorFallback,
} from '../gis/utils/publicGisAdapter';
import {
  VentureAmenity,
  VenturePark,
  VentureRoad,
} from '../gis/types';
import { useSiteData } from '../context/SiteDataContext';
import { EnquiryForm, EnquiryType } from '../components/EnquiryForm';
import { LightboxModal, LightboxImage } from '../components/LightboxModal';
import { ScrollReveal } from '../components/ScrollReveal';
import { useWhatsApp } from '../components/WhatsAppWidget';
import { usePageMeta } from '../utils/usePageMeta';
import {
  cleanPublicCaption,
  cleanPublicOverview,
  cleanPublicPrice,
  cleanPublicText,
  isPlaceholderPlotRow,
} from '../utils/cleanPublicCopy';
import { resolveApiUrl } from '../utils/apiBase';

const VenturePlotExplorer = lazy(() =>
  import('../gis/components/VenturePlotExplorer').then((m) => ({
    default: m.VenturePlotExplorer,
  }))
);

export function PropertyDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { properties } = useSiteData();
  const cachedProject = properties.find((p) => p.slug === slug) || null;
  const [liveProject, setLiveProject] = useState<PropertyProject | null>(cachedProject);
  const [fetching, setFetching] = useState<boolean>(!cachedProject);
  const { openWhatsApp } = useWhatsApp();

  const mapParam = searchParams.get('map');
  const requestedMapMode: '2d' | 'split' | '3d' | undefined =
    mapParam === '3d' || mapParam === '2d' || mapParam === 'split' ? mapParam : undefined;
  const shouldAutoOpenGis = Boolean(requestedMapMode) || location.hash === '#explore-layout';

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [formType, setFormType] = useState<EnquiryType>('Plot Enquiry');
  const [selectedPlotNo, setSelectedPlotNo] = useState<string>('');
  const [plotFilter, setPlotFilter] = useState<string>('All');
  const [gisExpanded, setGisExpanded] = useState<boolean>(shouldAutoOpenGis);
  const [gisPayload, setGisPayload] = useState<PublicGisPayload | null>(null);
  const [gisLoading, setGisLoading] = useState<boolean>(false);
  const [gisError, setGisError] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement | null>(null);
  const layoutSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setGisExpanded(shouldAutoOpenGis);
    setGisPayload(null);
    setGisError(null);
    setGisLoading(false);
    setSelectedPlotNo('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, shouldAutoOpenGis]);

  useEffect(() => {
    let active = true;
    if (!slug) return;
    setLiveProject(cachedProject);
    setFetching(!cachedProject);
    fetch(resolveApiUrl(`/api/properties/${encodeURIComponent(slug)}`), { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.property) {
          setLiveProject(data.property);
        } else {
          setLiveProject(null);
        }
      })
      .catch(() => {
        if (active && cachedProject) setLiveProject(cachedProject);
      })
      .finally(() => {
        if (active) setFetching(false);
      });
    return () => {
      active = false;
    };
  }, [slug, cachedProject]);

  const project = liveProject || cachedProject;

  const publicGisPlots = useMemo(
    () => mapPublicPlotRecordsToGis(gisPayload?.plots || []),
    [gisPayload]
  );

  const publicVentureAnchor = useMemo(
    () => resolveAnchorWithCorridorFallback(gisPayload?.ventureGeo, project),
    [gisPayload, project]
  );

  useEffect(() => {
    if (!project || !shouldAutoOpenGis) return;
    void loadInteractiveGis(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.slug, shouldAutoOpenGis, requestedMapMode]);

  useEffect(() => {
    if (!shouldAutoOpenGis || !gisExpanded || gisLoading) return;
    const t = setTimeout(() => {
      layoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => clearTimeout(t);
  }, [shouldAutoOpenGis, gisExpanded, gisLoading]);

  const hasInteractiveGisMap = Boolean(
    project?.hasInteractiveLayout ||
      project?.ventureGeo?.enabled ||
      (project?.plots || []).some((p) => p.plotNo !== 'Pending Release')
  );

  const loadInteractiveGis = async (scrollIntoView = false) => {
    if (!project) return;
    setGisExpanded(true);
    if (scrollIntoView) {
      requestAnimationFrame(() => {
        layoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    if (gisPayload && gisPayload.slug === project.slug) return;
    setGisLoading(true);
    setGisError(null);
    try {
      const payload = await fetchPropertyGisLayout(project.slug);
      setGisPayload(payload);
    } catch (err) {
      setGisError(
        err instanceof Error ? err.message : 'Unable to load interactive plot layout.'
      );
    } finally {
      setGisLoading(false);
    }
  };

  usePageMeta({
    title: project
      ? project.seoTitle || `${project.title} | Grace SRK Builders & Developers`
      : 'Property Not Found | Grace SRK Builders & Developers',
    description: project
      ? project.seoDescription || project.shortIntro
      : 'Explore planned plotted developments in Visakhapatnam by Grace SRK Builders & Developers.',
  });

  if (fetching && !project) {
    return (
      <section className="min-h-screen max-w-3xl mx-auto px-4 py-28 text-center space-y-4">
        <Loader2 className="w-7 h-7 animate-spin text-[#1264A0] mx-auto" />
        <p className="text-[14px] text-[#55565A]">Loading property details...</p>
      </section>
    );
  }

  if (!project) {
    return (
      <section className="min-h-screen max-w-3xl mx-auto px-4 py-24 text-center space-y-5">
        <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
          Project Not Found
        </p>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#1C2733]">
          This project page could not be located
        </h1>
        <p className="text-[15px] text-[#55565A]">
          Return to our Visakhapatnam plotted developments directory to explore available
          projects.
        </p>
        <Link
          to="/properties"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#1264A0] text-white text-[14px] font-semibold rounded-[2px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Properties
        </Link>
      </section>
    );
  }

  const lightboxImages: LightboxImage[] = project.gallery.map((g) => ({
    src: g.src,
    title: project.title,
    caption: cleanPublicCaption(g.caption),
    provenance: '',
  }));

  const cleanOverviewParagraphs = cleanPublicOverview(project.overview);
  const cleanHeroCaption = cleanPublicCaption(project.heroImageCaption);
  const cleanPriceDisplay = cleanPublicPrice(project.priceDisplay);
  const cleanRegionSummary =
    cleanPublicText(project.mapIntegration.regionSummary) || `${project.location}`;
  const cleanInfrastructure = project.infrastructureDetails.map((infra) => ({
    title: infra.title,
    specification: cleanPublicText(infra.specification) || 'Specifications available on enquiry.',
  }));
  const realPlotRows = project.plots.filter((p) => !isPlaceholderPlotRow(p.plotNo));
  const plotAvailabilities = Array.from(new Set(realPlotRows.map((p) => p.availability)));
  const visiblePlots =
    plotFilter === 'All'
      ? realPlotRows
      : realPlotRows.filter((p) => p.availability === plotFilter);

  const jumpToSiteVisit = () => {
    setFormType('Site Visit');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const jumpToPlotEnquiry = (plotNo: string) => {
    setSelectedPlotNo(plotNo);
    setFormType('Plot Enquiry');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const jumpToPlotSiteVisit = (plotNo: string) => {
    setSelectedPlotNo(plotNo);
    setFormType('Site Visit');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      {/* Breadcrumb & Header */}
      <section className="bg-white border-b border-[#E2E8EF] py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] text-[#55565A]">
              <Link to="/" className="hover:text-[#1264A0]">
                Home
              </Link>
              <span>/</span>
              <Link to="/properties" className="hover:text-[#1264A0]">
                Properties
              </Link>
              <span>/</span>
              <span className="text-[#1C2733] font-medium truncate max-w-[260px] sm:max-w-md">
                {project.title}
              </span>
            </nav>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-[#1264A0] text-white text-[11px] font-semibold uppercase tracking-[0.1em]">
                {project.status}
              </span>
              <span className="px-3 py-1 bg-[#F7F9FB] border border-[#E2E8EF] text-[#1C2733] text-[11px] font-semibold uppercase tracking-[0.1em]">
                {project.category}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 space-y-3">
              <h1 className="font-heading text-3xl sm:text-4xl lg:text-[40px] font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.14]">
                {project.title}
              </h1>
              <div className="flex items-center gap-2 text-[14px] text-[#55565A]">
                <MapPin className="w-4 h-4 text-[#1264A0]" />
                <span>{project.location}</span>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-2.5">
              <button
                type="button"
                onClick={() => loadInteractiveGis(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#20B7D5]/15 hover:bg-[#20B7D5]/25 border border-[#20B7D5] text-[#164B78] text-[13px] font-semibold rounded-[2px] transition-all cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#1264A0]" />
                Explore Interactive Layout
              </button>
              <button
                type="button"
                onClick={jumpToSiteVisit}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.98] text-white text-[13px] font-semibold rounded-[2px] transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                Request Site Visit
              </button>
              <button
                type="button"
                onClick={() => openWhatsApp(project.whatsappInquiryText, project.title)}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] active:scale-[0.98] text-[13px] font-semibold rounded-[2px] transition-all cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </button>
            </div>
          </div>

          {/* Hero Photograph */}
          <figure className="border border-[#E2E8EF] bg-[#F7F9FB] group">
            <div className="aspect-[16/9] max-h-[520px] w-full overflow-hidden">
              <ResponsivePicture
                src={project.heroImage}
                alt={project.title}
                sizes="(max-width: 1280px) 100vw, 1216px"
                fetchPriority="high"
                decoding="sync"
                className="w-full h-full object-cover editorial-image"
              />
            </div>
            {(cleanHeroCaption || cleanPriceDisplay) && (
              <figcaption className="px-4 py-2.5 text-[12px] text-[#55565A] border-t border-[#E2E8EF] flex flex-wrap justify-between gap-2">
                <span>{cleanHeroCaption}</span>
                {cleanPriceDisplay && (
                  <span className="font-medium text-[#1264A0]">{cleanPriceDisplay}</span>
                )}
              </figcaption>
            )}
          </figure>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E2E8EF] divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8EF] bg-[#F7F9FB]">
            <div className="p-4">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55565A]">
                Plot Dimensions
              </dt>
              <dd className="text-[14px] font-semibold text-[#1C2733] mt-1">
                {project.plotDimensionsSummary}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55565A]">
                Available Sizes
              </dt>
              <dd className="text-[14px] font-semibold text-[#1C2733] mt-1">
                {project.availablePlotSizes}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55565A]">
                Site Extent
              </dt>
              <dd className="text-[14px] font-semibold text-[#1C2733] mt-1">
                {project.totalExtentNote}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55565A]">
                Approval Status
              </dt>
              <dd className="text-[14px] font-semibold text-[#1264A0] mt-1">
                {project.approvalDetails.verificationStatus}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Dedicated Explore Layout Section (full-bleed edge-to-edge layout map with zero surrounding whitespace) */}
      <section
        id="explore-layout"
        ref={layoutSectionRef}
        className={`bg-white border-b border-[#E2E8EF] scroll-mt-20 ${
          gisExpanded ? 'pt-6 pb-0 sm:pt-8 sm:pb-0' : 'py-10'
        }`}
      >
        <div
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${
            gisExpanded ? 'pb-4 sm:pb-5' : 'space-y-5'
          }`}
        >
          <div className="flex flex-wrap items-end justify-between gap-4 pr-12 md:pr-0">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                Explore Layout
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733] mt-0.5">
                Interactive 2D &amp; 3D Plot Explorer
              </h2>
            </div>

            {gisExpanded ? (
              <div className="flex items-center gap-3">
                <p className="hidden md:block text-[13px] text-[#55565A]">
                  Click any plot polygon to inspect area, dimensions, availability, and request details.
                </p>
                <button
                  type="button"
                  onClick={() => setGisExpanded(false)}
                  className="px-3.5 py-2 border border-[#CBD6E2] text-[12px] font-semibold text-[#1C2733] hover:border-[#1264A0] rounded-[2px] cursor-pointer"
                >
                  Collapse Map
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => loadInteractiveGis(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                Explore Interactive Layout
              </button>
            )}
          </div>

          {!gisExpanded && (
            <div className="border border-[#E2E8EF] bg-[#F7F9FB] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="px-2.5 py-1 bg-white border border-[#E2E8EF] text-[#1C2733]">
                    2D Satellite &amp; Street
                  </span>
                  <span className="px-2.5 py-1 bg-white border border-[#E2E8EF] text-[#1C2733]">
                    3D Earth Globe
                  </span>
                  <span className="px-2.5 py-1 bg-white border border-[#E2E8EF] text-[#1C2733]">
                    Split View
                  </span>
                  <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800">
                    Live Plot Availability
                  </span>
                </div>
                <p className="text-[14px] leading-relaxed text-[#55565A]">
                  {hasInteractiveGisMap
                    ? `Inspect individual plot parcels, internal roads, facing orientations, and real-time availability for ${project.title} across synchronized 2D and 3D views.`
                    : `Interactive plot boundaries for ${project.title} are updated directly from the Grace SRK property ledger as phases are released.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => loadInteractiveGis(false)}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] transition-colors cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  Explore Interactive Layout
                </button>
              </div>
            </div>
          )}
        </div>

        {gisExpanded && (
          <div className="w-full">
            {gisLoading ? (
              <div className="h-[72svh] min-h-[480px] sm:h-[620px] bg-slate-950 flex flex-col items-center justify-center text-white gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-[#20B7D5]" />
                <div className="text-center">
                  <p className="text-sm font-semibold">Loading Interactive Plot Layout...</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Retrieving verified plot geometry &amp; availability from database
                  </p>
                </div>
              </div>
            ) : gisError ? (
              <div className="bg-red-50 border-t border-red-200 p-8 text-center space-y-3">
                <AlertCircle className="w-7 h-7 text-red-600 mx-auto" />
                <p className="text-sm font-semibold text-red-900">{gisError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setGisPayload(null);
                    loadInteractiveGis(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1264A0] text-white text-xs font-semibold rounded-[2px] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry Loading Map
                </button>
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="h-[72svh] min-h-[480px] sm:h-[620px] bg-slate-950 flex items-center justify-center text-white text-sm gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-[#20B7D5]" />
                    Initializing 2D / 3D GIS Engine...
                  </div>
                }
              >
                {publicGisPlots.length === 0 && !gisPayload?.ventureGeo?.enabled && (
                  <div className="bg-[#164B78] text-white px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>Regional Location View:</strong> Synchronized 2D &amp; 3D terrain and
                      corridor surroundings for {project.title}.
                    </span>
                  </div>
                )}
                <VenturePlotExplorer
                  ventureName={project.title}
                  initialAnchor={publicVentureAnchor}
                  defaultMode={requestedMapMode || '2d'}
                  rawPlots={publicGisPlots}
                  roads={(gisPayload?.ventureGeo?.roads || []) as VentureRoad[]}
                  parks={(gisPayload?.ventureGeo?.parks || []) as VenturePark[]}
                  amenities={(gisPayload?.ventureGeo?.amenities || []) as VentureAmenity[]}
                  ventureBounds={gisPayload?.ventureGeo?.ventureBounds || null}
                  selectedPlotNumber={selectedPlotNo || null}
                  onSelectPlotNumber={(num) => setSelectedPlotNo(num || '')}
                  onEnquirePlot={(gp) => jumpToPlotEnquiry(gp.plotNumber)}
                  onScheduleSiteVisit={(gp) => jumpToPlotSiteVisit(gp.plotNumber)}
                  heightClass="h-[74svh] min-h-[480px] sm:h-[620px] lg:h-[660px]"
                />
              </Suspense>
            )}
          </div>
        )}
      </section>

      {/* Main Content + Sticky Enquiry Sidebar */}
      <section className="bg-[#F7F9FB] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-10">
              <ScrollReveal>
                <div className="bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-4">
                  <h2 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                    Project Overview
                  </h2>
                  <div className="space-y-4 text-[15px] leading-[1.75] text-[#55565A]">
                    {(cleanOverviewParagraphs.length > 0
                      ? cleanOverviewParagraphs
                      : [project.shortIntro]
                    ).map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </div>
                </div>
              </ScrollReveal>

              <ScrollReveal>
                <div className="bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                      Layout &amp; Master Plan
                    </h2>
                    <span className="px-3 py-1 bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1264A0]">
                      {project.layoutPlan.status}
                    </span>
                  </div>

                  {project.layoutPlan.imageUrl ? (
                    <div className="space-y-3">
                      <div className="border border-[#E2E8EF] bg-[#F7F9FB] overflow-hidden">
                        <ResponsivePicture
                          src={project.layoutPlan.imageUrl}
                          alt={`${project.title} Master Layout Plan`}
                          sizes="(max-width: 1024px) 100vw, 680px"
                          loading="lazy"
                          className="w-full max-h-[460px] object-contain mx-auto"
                        />
                      </div>
                      <p className="text-[13px] text-[#55565A]">{cleanPublicText(project.layoutPlan.caption)}</p>
                    </div>
                  ) : (
                    <div className="bg-[#F7F9FB] border border-dashed border-[#CBD6E2] p-8 text-center space-y-3">
                      <FileText className="w-8 h-8 text-[#1264A0] mx-auto" />
                      <p className="font-heading text-lg font-medium text-[#1C2733]">
                        {cleanPublicText(project.layoutPlan.caption) || 'Layout Plan Available on Request'}
                      </p>
                      <p className="text-[13px] text-[#55565A] max-w-md mx-auto">
                        {cleanPublicText(project.layoutPlan.dimensionsNote) ||
                          'Contact our Visakhapatnam desk to review the full layout drawing and plot dimensions.'}
                      </p>
                    </div>
                  )}
                </div>
              </ScrollReveal>

              {/* Plot Dimensions & Interactive Inventory Filter */}
              <ScrollReveal>
                <div className="bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Maximize2 className="w-4 h-4 text-[#1264A0]" />
                      <h2 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                        Plot Information &amp; Register
                      </h2>
                    </div>

                    {plotAvailabilities.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        {['All', ...plotAvailabilities].map((status) => (
                          <button
                            key={status}
                            type="button"
                            onClick={() => setPlotFilter(status)}
                            className={`px-2.5 py-1 text-[11px] font-semibold border rounded-[2px] cursor-pointer ${
                              plotFilter === status
                                ? 'bg-[#1264A0] text-white border-[#1264A0]'
                                : 'bg-[#F7F9FB] text-[#55565A] border-[#E2E8EF]'
                            }`}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {cleanPublicText(project.plotInventoryNote) && (
                    <p className="text-[13px] text-[#55565A] bg-[#F7F9FB] border-l-2 border-[#20B7D5] px-3.5 py-2.5">
                      {cleanPublicText(project.plotInventoryNote)}
                    </p>
                  )}

                  {visiblePlots.length === 0 ? (
                    <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-6 text-[13.5px] text-[#55565A]">
                      Plot-by-plot dimensions, facing, and pricing details are available directly
                      from our Visakhapatnam desk. Submit an enquiry or request a site visit below.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-[#E2E8EF]">
                      <table className="w-full text-left border-collapse text-[13px]">
                        <thead>
                          <tr className="bg-[#F7F9FB] border-b border-[#E2E8EF] text-[#1C2733]">
                            <th className="py-3 px-3.5 font-semibold">Plot Ref.</th>
                            <th className="py-3 px-3.5 font-semibold">Dimensions</th>
                            <th className="py-3 px-3.5 font-semibold">Area (Sq. Yds.)</th>
                            <th className="py-3 px-3.5 font-semibold">Facing</th>
                            <th className="py-3 px-3.5 font-semibold">Availability</th>
                            <th className="py-3 px-3.5 font-semibold">Pricing</th>
                            <th className="py-3 px-3.5 font-semibold text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8EF]">
                          {visiblePlots.map((row) => (
                            <tr
                              key={row.plotNo}
                              onClick={() => hasInteractiveGisMap && setSelectedPlotNo(row.plotNo)}
                              className={`transition-colors ${
                                hasInteractiveGisMap ? 'cursor-pointer' : ''
                              } ${
                                selectedPlotNo === row.plotNo
                                  ? 'bg-sky-50'
                                  : 'hover:bg-[#F7F9FB]/50'
                              }`}
                            >
                              <td className="py-3 px-3.5 font-medium text-[#1C2733]">{row.plotNo}</td>
                              <td className="py-3 px-3.5 text-[#55565A]">{row.dimensions}</td>
                              <td className="py-3 px-3.5 text-[#55565A]">{row.areaSqYds}</td>
                              <td className="py-3 px-3.5 text-[#55565A]">{row.facing}</td>
                              <td className="py-3 px-3.5 font-medium">
                                <span
                                  className={
                                    row.availability === 'Available'
                                      ? 'text-[#1264A0]'
                                      : row.availability === 'Sold'
                                        ? 'text-red-700'
                                        : row.availability === 'Registered'
                                          ? 'text-blue-700'
                                          : 'text-amber-700'
                                  }
                                >
                                  {row.availability}
                                </span>
                              </td>
                              <td className="py-3 px-3.5 text-[#55565A]">{row.priceNote}</td>
                              <td className="py-3 px-3.5 text-right">
                                {row.availability === 'Available' ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      jumpToPlotEnquiry(row.plotNo);
                                    }}
                                    className="text-[12px] font-semibold text-[#1264A0] hover:underline cursor-pointer"
                                  >
                                    Enquire
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-[#55565A]/70">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </ScrollReveal>

              {/* Amenities & Infrastructure */}
              <ScrollReveal>
                <div className="bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-6">
                  <h2 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                    Amenities &amp; Infrastructure Specifications
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {project.amenities.map((amenity) => (
                      <div
                        key={amenity}
                        className="flex items-start gap-2.5 text-[14px] text-[#1C2733]"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
                        <span>{amenity}</span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-[#E2E8EF] pt-5 divide-y divide-[#E2E8EF]">
                    {cleanInfrastructure.map((infra) => (
                      <div key={infra.title} className="py-3.5 first:pt-0 last:pb-0">
                        <h3 className="font-sans text-[14px] font-semibold text-[#1C2733]">
                          {infra.title}
                        </h3>
                        <p className="text-[13px] text-[#55565A] mt-1 leading-relaxed">
                          {infra.specification}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </ScrollReveal>

              {/* Verified Approval Information */}
              <ScrollReveal>
                <div className="bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-[#1264A0]" />
                    <h2 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                      Approval &amp; Regulatory Information
                    </h2>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F7F9FB] border border-[#E2E8EF] p-4 text-[13px]">
                    <div>
                      <dt className="text-[11px] uppercase tracking-[0.1em] font-semibold text-[#55565A]">
                        Authority
                      </dt>
                      <dd className="text-[#1C2733] font-medium mt-1">
                        {project.approvalDetails.authority}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-[0.1em] font-semibold text-[#55565A]">
                        Verification &amp; Permit Ref.
                      </dt>
                      <dd className="text-[#1264A0] font-semibold mt-1">
                        {project.approvalDetails.approvalNumber ||
                          project.approvalDetails.verificationStatus}
                      </dd>
                    </div>
                  </dl>
                  {cleanPublicText(project.approvalDetails.note) && (
                    <p className="text-[13px] text-[#55565A] leading-relaxed">
                      {cleanPublicText(project.approvalDetails.note)}
                    </p>
                  )}
                </div>
              </ScrollReveal>

              {/* Location Connectivity & Map Integration */}
              <ScrollReveal>
                <div className="bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-5">
                  <div className="flex items-center gap-2.5">
                    <Compass className="w-5 h-5 text-[#1264A0]" />
                    <h2 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                      Location &amp; Map Integration
                    </h2>
                  </div>

                  <div className="divide-y divide-[#E2E8EF] border-y border-[#E2E8EF]">
                    {project.locationConnectivity.map((loc) => (
                      <div
                        key={loc.label}
                        className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1 text-[13px]"
                      >
                        <span className="font-semibold text-[#1C2733]">{loc.label}</span>
                        <span className="text-[#55565A]">{loc.detail}</span>
                      </div>
                    ))}
                  </div>

                  {project.mapIntegration.googleMapsEmbedUrl ? (
                    <div className="aspect-[16/9] border border-[#E2E8EF]">
                      <iframe
                        title={`${project.title} Location Map`}
                        src={project.mapIntegration.googleMapsEmbedUrl}
                        className="w-full h-full border-0"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>
                  ) : hasInteractiveGisMap ||
                    (typeof project.mapIntegration.latitude === 'number' &&
                      typeof project.mapIntegration.longitude === 'number') ? (
                    <div className="bg-[#F7F9FB] border border-[#E2E8EF] border-l-2 border-l-[#20B7D5] p-6 flex flex-wrap items-center justify-between gap-4 text-[13px]">
                      <div className="space-y-1">
                        <p className="font-semibold text-[#1C2733]">
                          Verified 3D Global &amp; Satellite Coordinates Active
                        </p>
                        <p className="text-[#55565A]">
                          Anchor: {publicVentureAnchor.lat.toFixed(6)}° N,{' '}
                          {publicVentureAnchor.lng.toFixed(6)}° E · {cleanRegionSummary}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => loadInteractiveGis(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[#1264A0] hover:bg-[#164B78] text-white text-[12px] font-semibold rounded-[2px] cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#20B7D5]" />
                        <span>Jump to 2D / 3D Map</span>
                      </button>
                    </div>
                  ) : (
                    <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-6 space-y-2 text-[13px]">
                      <p className="font-semibold text-[#1C2733]">
                        Regional Location Overview
                      </p>
                      <p className="text-[#55565A]">
                        {cleanRegionSummary}. Contact our Visakhapatnam desk to
                        request site directions and schedule a guided visit.
                      </p>
                    </div>
                  )}
                </div>
              </ScrollReveal>

              {/* Photo Gallery with Lightbox */}
              <ScrollReveal>
                <div className="bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                      Project Visual Gallery
                    </h2>
                    <span className="text-[12px] text-[#1264A0] font-medium">
                      Click thumbnail to enlarge
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {project.gallery.map((photo, index) => (
                      <button
                        key={photo.src + index}
                        type="button"
                        onClick={() => setLightboxIdx(index)}
                        className="text-left border border-[#E2E8EF] hover:border-[#1264A0] bg-[#F7F9FB] group cursor-pointer transition-colors"
                      >
                        <div className="aspect-[16/10] overflow-hidden">
                          <ResponsivePicture
                            src={photo.src}
                            alt={photo.alt}
                            sizes="(max-width: 640px) 100vw, 240px"
                            loading="lazy"
                            className="w-full h-full object-cover editorial-image"
                          />
                        </div>
                        <p className="p-2.5 text-[11px] text-[#55565A] leading-snug">
                          {cleanPublicCaption(photo.caption)}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </ScrollReveal>
            </div>

            {/* Sticky Project Enquiry & Site Visit Form */}
            <aside ref={formRef} className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
              <div className="bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-5">
                <div className="border-b border-[#E2E8EF] pb-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                    Direct Project Desk
                  </p>
                  <h2 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733] mt-0.5">
                    Enquire About This Layout
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormType('Plot Enquiry')}
                    className={`py-2 px-3 text-[12px] font-semibold border rounded-[2px] cursor-pointer transition-colors ${
                      formType !== 'Site Visit'
                        ? 'bg-[#1264A0] text-white border-[#1264A0]'
                        : 'bg-[#F7F9FB] text-[#55565A] border-[#E2E8EF]'
                    }`}
                  >
                    Plot &amp; Price Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormType('Site Visit')}
                    className={`py-2 px-3 text-[12px] font-semibold border rounded-[2px] cursor-pointer transition-colors ${
                      formType === 'Site Visit'
                        ? 'bg-[#1264A0] text-white border-[#1264A0]'
                        : 'bg-[#F7F9FB] text-[#55565A] border-[#E2E8EF]'
                    }`}
                  >
                    Schedule Site Visit
                  </button>
                </div>

                <EnquiryForm
                  defaultProjectSlug={project.slug}
                  defaultEnquiryType={formType}
                  defaultPlotNumber={selectedPlotNo}
                  compact
                />
              </div>
            </aside>
          </div>
        </div>
      </section>

      <LightboxModal
        images={lightboxImages}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={(next) => setLightboxIdx(next)}
      />
    </div>
  );
}
