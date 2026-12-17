import { useState, useRef, useEffect, useMemo, lazy, Suspense } from 'react';
import { useParams, Link, useSearchParams, useLocation } from 'react-router-dom';
import {
  MapPin,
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
  FileDown,
  Play,
  Images,
  ExternalLink,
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
import {
  isValidGoogleMapsUrl,
  parseYouTubeUrl,
} from '../../lib/propertyMediaValidation';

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
  const [lightboxViewMode, setLightboxViewMode] = useState<'single' | 'grid'>('single');
  const [downloadingBrochure, setDownloadingBrochure] = useState(false);
  const [brochureError, setBrochureError] = useState<string | null>(null);
  const [formType, setFormType] = useState<EnquiryType>('Plot Enquiry');
  const [selectedPlotNo, setSelectedPlotNo] = useState<string>('');
  const [plotFilter, setPlotFilter] = useState<string>('All');
  const [gisExpanded, setGisExpanded] = useState<boolean>(shouldAutoOpenGis);
  const [gisPayload, setGisPayload] = useState<PublicGisPayload | null>(null);
  const [gisLoading, setGisLoading] = useState<boolean>(false);
  const [gisError, setGisError] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement | null>(null);
  const layoutSectionRef = useRef<HTMLElement | null>(null);
  const videoSectionRef = useRef<HTMLElement | null>(null);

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

  // Deduplicated photos: Main Cover Image first, followed by admin-ordered gallery images
  const allPropertyPhotos = (() => {
    const seen = new Set<string>();
    const list: Array<{ src: string; alt: string; caption: string }> = [];
    if (project.heroImage) {
      seen.add(project.heroImage);
      list.push({
        src: project.heroImage,
        alt: `${project.title} — Cover view`,
        caption: cleanPublicCaption(project.heroImageCaption) || project.title,
      });
    }
    for (const g of project.gallery || []) {
      if (!g.src || seen.has(g.src)) continue;
      seen.add(g.src);
      list.push({
        src: g.src,
        alt: g.alt || project.title,
        caption: cleanPublicCaption(g.caption),
      });
    }
    return list;
  })();

  const lightboxImages: LightboxImage[] = allPropertyPhotos.map((photo) => ({
    src: photo.src,
    title: project.title,
    caption: photo.caption,
    provenance: '',
  }));

  const parsedYouTube = parseYouTubeUrl(project.youtubeVideoUrl);
  const validGoogleMapsLink =
    project.mapIntegration.googleMapsLink &&
    isValidGoogleMapsUrl(project.mapIntegration.googleMapsLink)
      ? project.mapIntegration.googleMapsLink
      : null;
  const hasBrochure = Boolean(project.brochureUrl);
  const brochureViewUrl = hasBrochure
    ? resolveApiUrl(`/api/properties/${encodeURIComponent(project.slug)}/brochure`)
    : '';
  const brochureDownloadUrl = hasBrochure
    ? resolveApiUrl(`/api/properties/${encodeURIComponent(project.slug)}/brochure?download=1`)
    : '';

  const openLightbox = (index: number, mode: 'single' | 'grid' = 'single') => {
    setLightboxViewMode(mode);
    setLightboxIdx(index);
  };

  const brochureDownloadFilename = `${(project.title || project.slug || 'Property')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'Property'}-Brochure.pdf`;

  const handleDownloadBrochure = async () => {
    if (!hasBrochure || downloadingBrochure) return;
    setBrochureError(null);
    setDownloadingBrochure(true);
    try {
      const response = await fetch(brochureDownloadUrl);
      if (!response.ok) {
        let serverMsg = '';
        try {
          const errJson = (await response.json()) as { error?: string };
          serverMsg = errJson.error || '';
        } catch {
          // Non-JSON error body
        }
        throw new Error(serverMsg || 'Unable to download the property brochure right now.');
      }
      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('pdf')) {
        throw new Error('The brochure file could not be verified as a PDF document.');
      }
      const blob = await response.blob();
      if (!blob.size) {
        throw new Error('The downloaded brochure file appears to be empty.');
      }
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = brochureDownloadFilename;
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      // Delay revoke so desktop, Android, and iOS download managers finish reading the blob
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
    } catch (err) {
      setBrochureError(
        err instanceof Error
          ? err.message
          : 'Unable to download the brochure. Please try again or preview it in a new tab.'
      );
    } finally {
      setDownloadingBrochure(false);
    }
  };

  const handleWhatsAppEnquiry = () => {
    const pageUrl = typeof window !== 'undefined' ? window.location.href : '';
    const baseMsg =
      project.whatsappInquiryText?.trim() ||
      `Hello Grace SRK Builders & Developers, I would like to enquire about "${project.title}" (${project.location}).`;
    const message = pageUrl && !baseMsg.includes(pageUrl) ? `${baseMsg}\nProperty link: ${pageUrl}` : baseMsg;
    openWhatsApp(message, project.title);
  };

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

  const quickSpecs = [
    { label: 'Plot Dimensions', value: cleanPublicText(project.plotDimensionsSummary), accent: false },
    { label: 'Available Sizes', value: cleanPublicText(project.availablePlotSizes), accent: false },
    { label: 'Site Extent', value: cleanPublicText(project.totalExtentNote), accent: false },
    { label: 'Approval Status', value: cleanPublicText(project.approvalDetails.verificationStatus), accent: true },
  ].filter((item) => Boolean(item.value));

  const jumpToVideo = () => {
    videoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
    <div className="bg-white text-[#202A35]">
      {/* Breadcrumb, Title, Main Cover Image & Action Toolbar */}
      <section className="bg-white border-b border-[#E2E8EF] py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] text-[#55565A]">
              <Link to="/" className="hover:text-[#176BA0] transition-colors">
                Home
              </Link>
              <span>/</span>
              <Link to="/properties" className="hover:text-[#176BA0] transition-colors">
                Properties
              </Link>
              <span>/</span>
              <span className="text-[#202A35] font-medium truncate max-w-[260px] sm:max-w-md">
                {project.title}
              </span>
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full px-3.5 py-1 bg-[#173B70] text-white font-heading text-[12px] font-semibold">
                {project.status}
              </span>
              <span className="rounded-full px-3.5 py-1 bg-[#DDF5FA] text-[#173B70] font-heading text-[12px] font-semibold">
                {project.category}
              </span>
            </div>
          </div>

          {/* Property Title & Location (no action buttons above the image) */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2.5">
              <h1 className="font-heading text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-[-0.025em] text-[#202A35] leading-[1.12]">
                {project.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[15px] text-[#55565A]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#176BA0] shrink-0" />
                  <span>{project.location}</span>
                </span>
                {cleanPriceDisplay && (
                  <>
                    <span className="hidden md:inline text-[#CBD6E2]" aria-hidden="true">|</span>
                    <span className="font-heading text-[14px] font-semibold text-[#173B70] bg-[#DDF5FA]/70 px-3 py-0.5 rounded-full">
                      {cleanPriceDisplay}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Hero Cover Photograph */}
          <figure className="overflow-hidden rounded-2xl border border-[#E2E8EF] bg-[#F5F7FA] shadow-[0_14px_40px_-24px_rgba(23,59,112,0.35)]">
            <div
              onClick={() => openLightbox(0, 'single')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openLightbox(0, 'single');
                }
              }}
              aria-label={`Open full-screen photo view for ${project.title}`}
              className="group relative aspect-[16/9] max-h-[480px] xl:max-h-[540px] w-full overflow-hidden cursor-pointer bg-[#E8EDF2]"
            >
              <ResponsivePicture
                src={project.heroImage}
                alt={project.title}
                sizes="(max-width: 1280px) 100vw, 1280px"
                fetchPriority="high"
                decoding="sync"
                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.018]"
              />
              {allPropertyPhotos.length > 1 && (
                <span className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-[#173B70]/85 px-3.5 py-1.5 font-heading text-[12px] font-semibold tabular-nums text-white backdrop-blur-sm shadow-md">
                  <Images className="w-3.5 h-3.5 text-[#DDF5FA]" />
                  <span>1 / {allPropertyPhotos.length}</span>
                </span>
              )}
            </div>
            {cleanHeroCaption && (
              <figcaption className="px-5 py-2.5 text-[12.5px] text-[#55565A] border-t border-[#E2E8EF] bg-white">
                {cleanHeroCaption}
              </figcaption>
            )}
          </figure>

          {/* 5-Button Responsive Property Action Toolbar — Directly BELOW Main Image */}
          <div
            role="toolbar"
            aria-label="Property actions"
            className="rounded-2xl border border-[#E2E8EF] bg-[#F5F7FA] p-2.5 sm:p-3 shadow-xs"
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-nowrap gap-2.5">
              {/* 1. Download Brochure + Preview PDF (strictly hidden when no brochure is uploaded) */}
              {hasBrochure && (
                <div className="col-span-2 sm:col-span-3 lg:flex-[1.35] flex min-h-[48px] overflow-hidden rounded-xl border border-[#176BA0]/30 bg-white shadow-xs">
                  <button
                    type="button"
                    disabled={downloadingBrochure}
                    onClick={handleDownloadBrochure}
                    title={`Download ${brochureDownloadFilename}`}
                    className="flex-1 min-w-0 inline-flex items-center justify-center gap-2 px-3 sm:px-3.5 py-2.5 font-heading text-[13px] font-semibold text-[#173B70] hover:bg-[#173B70] hover:text-white transition-colors duration-200 cursor-pointer disabled:opacity-70"
                  >
                    {downloadingBrochure ? (
                      <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                    ) : (
                      <FileDown className="w-4 h-4 shrink-0" />
                    )}
                    <span className="whitespace-nowrap">
                      {downloadingBrochure ? 'Downloading...' : 'Download Brochure'}
                    </span>
                  </button>
                  <a
                    href={brochureViewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Preview brochure PDF in new tab"
                    aria-label="Preview brochure PDF in new tab"
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 border-l border-[#E2E8EF] px-3.5 lg:px-3 font-heading text-[12px] font-semibold text-[#176BA0] hover:bg-[#DDF5FA] hover:text-[#173B70] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span className="lg:hidden">Preview</span>
                  </a>
                </div>
              )}

              {/* 2. Location Map */}
              {validGoogleMapsLink ? (
                <a
                  href={validGoogleMapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lg:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-heading text-[13px] font-semibold bg-white border border-[#176BA0]/30 text-[#173B70] hover:bg-[#173B70] hover:text-white hover:border-[#173B70] hover:-translate-y-0.5 shadow-xs transition-all duration-200"
                >
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span className="truncate">Location Map</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Google Maps location link not configured yet"
                  className="lg:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-heading text-[13px] font-semibold bg-white/60 border border-[#E2E8EF] text-[#55565A]/60 cursor-not-allowed"
                >
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span className="truncate">Location Map</span>
                </button>
              )}

              {/* 3. Watch Video (strictly hidden when no valid YouTube URL exists) */}
              {parsedYouTube && (
                <button
                  type="button"
                  onClick={jumpToVideo}
                  className="lg:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-heading text-[13px] font-semibold bg-white border border-[#176BA0]/30 text-[#173B70] hover:bg-[#173B70] hover:text-white hover:border-[#173B70] hover:-translate-y-0.5 shadow-xs transition-all duration-200 cursor-pointer"
                >
                  <Play className="w-4 h-4 shrink-0" />
                  <span className="truncate">Watch Video</span>
                </button>
              )}

              {/* 4. View All Photos */}
              <button
                type="button"
                disabled={allPropertyPhotos.length === 0}
                onClick={() => openLightbox(0, 'grid')}
                className="lg:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-2.5 sm:px-4 py-2.5 font-heading text-[12.5px] sm:text-[13px] font-semibold bg-white border border-[#176BA0]/30 text-[#173B70] hover:bg-[#173B70] hover:text-white hover:border-[#173B70] hover:-translate-y-0.5 shadow-xs transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Images className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">
                  View All Photos{allPropertyPhotos.length > 0 ? <span className="hidden sm:inline"> ({allPropertyPhotos.length})</span> : ''}
                </span>
              </button>

              {/* 5. WhatsApp Enquiry */}
              <button
                type="button"
                onClick={handleWhatsAppEnquiry}
                className={`${
                  !parsedYouTube ? 'col-span-2 sm:col-span-1' : 'col-span-1'
                } lg:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-4 py-2.5 font-heading text-[12.5px] sm:text-[13px] font-semibold bg-[#176BA0] border border-[#176BA0] text-white hover:bg-[#173B70] hover:border-[#173B70] hover:-translate-y-0.5 shadow-sm transition-all duration-200 cursor-pointer`}
              >
                <MessageCircle className="w-4 h-4 shrink-0 text-[#DDF5FA]" />
                <span className="whitespace-nowrap">WhatsApp Enquiry</span>
              </button>
            </div>
          </div>

          {brochureError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{brochureError}</span>
              </div>
              {hasBrochure && (
                <a
                  href={brochureViewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-heading text-[12px] font-semibold text-[#173B70] hover:underline whitespace-nowrap"
                >
                  Try Previewing PDF
                </a>
              )}
            </div>
          )}

          {quickSpecs.length > 0 && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-2xl border border-[#E2E8EF] divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8EF] bg-[#F5F7FA] overflow-hidden">
              {quickSpecs.map((spec) => (
                <div key={spec.label} className="p-4 sm:p-5">
                  <dt className="font-heading text-[12px] font-medium text-[#55565A]">
                    {spec.label}
                  </dt>
                  <dd
                    className={`font-heading text-[15px] font-semibold mt-1 ${
                      spec.accent ? 'text-[#176BA0]' : 'text-[#202A35]'
                    }`}
                  >
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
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
                      <div className="flex flex-wrap gap-2">
                        {validGoogleMapsLink && (
                          <a
                            href={validGoogleMapsLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#176BA0]/40 hover:bg-[#DDF5FA] text-[#173B70] text-[12px] font-heading font-semibold rounded-lg"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#176BA0]" />
                            <span>Open in Google Maps</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => loadInteractiveGis(true)}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-[#176BA0] hover:bg-[#173B70] text-white text-[12px] font-heading font-semibold rounded-lg cursor-pointer"
                        >
                          <Compass className="w-3.5 h-3.5 text-[#DDF5FA]" />
                          <span>Jump to 2D / 3D Map</span>
                        </button>
                      </div>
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

              {/* Property Video Section (rendered ONLY when valid YouTube URL is configured) */}
              {parsedYouTube && (
                <ScrollReveal>
                  <section
                    ref={videoSectionRef}
                    id="property-video"
                    className="rounded-2xl bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-5 shadow-xs scroll-mt-24"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <p className="font-heading text-[12px] font-semibold text-[#176BA0]">
                          Video Walkthrough
                        </p>
                        <h2 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#202A35]">
                          Explore This Property
                        </h2>
                      </div>
                      <a
                        href={parsedYouTube.watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#176BA0]/30 bg-[#F5F7FA] px-3.5 py-1.5 font-heading text-[12px] font-semibold text-[#173B70] hover:bg-[#DDF5FA]"
                      >
                        <Play className="w-3.5 h-3.5 text-[#176BA0]" />
                        <span>Open on YouTube</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#E2E8EF] bg-black shadow-sm">
                      <iframe
                        title={`${project.title} — YouTube Property Video`}
                        src={parsedYouTube.embedUrl}
                        className="w-full h-full border-0"
                        loading="lazy"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                      />
                    </div>
                  </section>
                </ScrollReveal>
              )}

              {/* Photo Gallery with Lightbox */}
              {allPropertyPhotos.length > 0 && (
                <ScrollReveal>
                  <div
                    id="property-gallery"
                    className="rounded-2xl bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-5 shadow-xs scroll-mt-24"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <p className="font-heading text-[12px] font-semibold text-[#176BA0]">
                          Visual Showcase
                        </p>
                        <h2 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#202A35]">
                          Property Photo Gallery
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => openLightbox(0, 'grid')}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#176BA0]/30 bg-[#F5F7FA] px-3.5 py-1.5 font-heading text-[12px] font-semibold text-[#173B70] hover:bg-[#DDF5FA] cursor-pointer"
                      >
                        <Images className="w-3.5 h-3.5 text-[#176BA0]" />
                        <span>View All ({allPropertyPhotos.length})</span>
                      </button>
                    </div>

                    <div className="columns-1 sm:columns-2 gap-4 space-y-4">
                      {allPropertyPhotos.map((photo, index) => (
                        <button
                          key={photo.src + index}
                          type="button"
                          onClick={() => openLightbox(index, 'single')}
                          className="group relative block w-full break-inside-avoid overflow-hidden rounded-xl border border-[#E2E8EF] bg-[#F5F7FA] text-left transition-all hover:border-[#176BA0] hover:shadow-md cursor-pointer"
                        >
                          <div className="overflow-hidden">
                            <ResponsivePicture
                              src={photo.src}
                              alt={photo.alt}
                              sizes="(max-width: 640px) 100vw, 340px"
                              loading="lazy"
                              className="w-full h-auto object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                          </div>
                          {photo.caption && (
                            <p className="px-3.5 py-2.5 text-[12px] text-[#55565A] leading-snug bg-white border-t border-[#E2E8EF]">
                              {photo.caption}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </ScrollReveal>
              )}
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
        initialViewMode={lightboxViewMode}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={(next) => setLightboxIdx(next)}
      />
    </div>
  );
}
