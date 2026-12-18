import { useState, useRef, useEffect, useMemo, lazy, Suspense } from 'react';
import { useParams, Link, useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import {
  MapPin,
  MessageCircle,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Compass,
  Maximize2,
  Loader2,
  AlertCircle,
  RefreshCw,
  FileDown,
  Play,
  Images,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Share2,
  Check,
  Tag,
  X,
} from 'lucide-react';
import { BeforeAfterComparisonItem, PropertyProject } from '../data/projects';
import { ResponsivePicture } from '../components/ResponsivePicture';
import { CloudOfferTag } from '../components/CloudOfferTag';
import { resolveAmenityIconComponent } from '../utils/amenityIcons';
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
import { LightboxModal, LightboxImage } from '../components/LightboxModal';
import { BeforeAfterShowcase } from '../components/BeforeAfterShowcase';
import { ScrollReveal } from '../components/ScrollReveal';
import { useWhatsApp } from '../components/WhatsAppWidget';
import {
  buildPlotOfferWhatsAppMessage,
  buildPropertyOfferWhatsAppMessage,
  formatOfferSummary,
} from '../utils/whatsappOfferMessage';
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

const PLOT_REGISTER_BATCH = 10;

const VenturePlotExplorer = lazy(() =>
  import('../gis/components/VenturePlotExplorer').then((m) => ({
    default: m.VenturePlotExplorer,
  }))
);

const SITE_DEVELOPMENT_FALLBACKS: ReadonlyArray<{ src: string; alt: string; caption: string }> = [
  {
    src: '/images/layout-internal-avenue.jpg',
    alt: 'Completed internal residential concrete avenue roads',
    caption: 'Planned Concrete Internal Avenues & Curbing',
  },
  {
    src: '/images/layout-green-park.jpg',
    alt: 'Landscaped open green park and pedestrian stone walkway',
    caption: 'Landscaped Open Space & Avenue Plantation',
  },
  {
    src: '/images/layout-entrance-portal.jpg',
    alt: 'Architectural gated community entrance portal',
    caption: 'Gated Entrance Portal & Demarcated Boundary',
  },
  {
    src: '/images/road-paving-infra.jpg',
    alt: 'Site road grading and drainage execution corridor',
    caption: 'All-Weather Roadway & Drainage Infrastructure',
  },
  {
    src: '/images/site-progress-earthworks.jpg',
    alt: 'Layout levelling and surveyed parcel demarcation work',
    caption: 'Surveyed Plot Parcels & Site Earthworks',
  },
];

const DEFAULT_BEFORE_AFTER_STAGES: ReadonlyArray<BeforeAfterComparisonItem> = [
  {
    beforeImageUrl: '/images/site-progress-earthworks.jpg',
    afterImageUrl: '/images/layout-internal-avenue.jpg',
    beforeLabel: 'Before Development',
    afterLabel: 'After Development',
    caption: 'Initial red-earth sub-base road grading progressed into finished concrete internal avenues with kerbs.',
  },
  {
    beforeImageUrl: '/images/land-surveying.jpg',
    afterImageUrl: '/images/hero-plotted-layout.jpg',
    beforeLabel: 'Before Development',
    afterLabel: 'After Development',
    caption: 'Initial boundary & contour survey transformed into organized demarcated residential plots and avenues.',
  },
  {
    beforeImageUrl: '/images/road-paving-infra.jpg',
    afterImageUrl: '/images/layout-green-park.jpg',
    beforeLabel: 'Before Development',
    afterLabel: 'After Development',
    caption: 'Earthwork preparation completed with landscaped community park spaces and paved walkways.',
  },
];

function resolvePropertyBeforeAfterItems(
  project: PropertyProject
): BeforeAfterComparisonItem[] {
  const custom = (project.beforeAfterComparisons || []).filter(
    (item) => Boolean(item.beforeImageUrl && item.afterImageUrl)
  );
  if (custom.length > 0) return custom;

  let offset = 0;
  if (project.slug.includes('vizag-residential')) offset = 1;
  else if (project.slug.includes('north-vizag')) offset = 2;

  return DEFAULT_BEFORE_AFTER_STAGES.map(
    (_, idx) => DEFAULT_BEFORE_AFTER_STAGES[(idx + offset) % DEFAULT_BEFORE_AFTER_STAGES.length]
  );
}

const VIZAG_CORRIDOR_TILES: ReadonlyArray<{ src: string; label: string }> = [
  { src: '/images/vizag-coast-aerial.jpg', label: 'Visakhapatnam Coastal Belt' },
  { src: '/images/vizag-corridor-aerial.jpg', label: 'Urban Growth Corridors' },
  { src: '/images/vizag-hills-aerial.jpg', label: 'Eastern Ghats Foothills' },
  { src: '/images/hero-plotted-layout.jpg', label: 'Planned Plotted Layouts' },
  { src: '/images/layout-internal-avenue.jpg', label: 'Concrete Avenue Roads' },
  { src: '/images/layout-entrance-portal.jpg', label: 'Gated Entrance Portals' },
  { src: '/images/layout-green-park.jpg', label: 'Landscaped Open Parks' },
  { src: '/images/road-paving-infra.jpg', label: 'All-Weather Roadways' },
  { src: '/images/site-progress-earthworks.jpg', label: 'Site Grading & Earthworks' },
];

/** Normalize an image path/URL to its extensionless basename for cross-CDN deduplication. */
function getAssetBaseKey(url: string): string {
  const filename = url.split('?')[0].split('/').pop() || url;
  return filename.replace(/\.(avif|webp|jpe?g|png)$/i, '').toLowerCase();
}

/** Detect unpopulated placeholder copy such as "Details Coming Soon". */
function isPlaceholderCopy(value?: string | null): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed) return true;
  return /details\s*coming\s*soon|populated\s+per\s+project|pending\s+(project\s+)?confirmation/i.test(
    trimmed
  );
}

/** Graceful architectural double-rule divider anchored in Grace SRK blues. */
function GraceSectionDivider() {
  return (
    <div className="mt-3 flex items-center justify-center gap-2" aria-hidden="true">
      <span className="h-[3px] w-10 rounded-full bg-[#176BA0]" />
      <span className="h-2 w-2 rotate-45 rounded-[2px] bg-[#20B7D5]" />
      <span className="h-[3px] w-10 rounded-full bg-[#173B70]" />
    </div>
  );
}

/** Build ordered authentic location highlights combining DB items and project metadata. */
function buildCorridorHighlights(
  project: PropertyProject,
  regionSummary: string
): Array<{ label: string; detail?: string }> {
  const items: Array<{ label: string; detail?: string }> = [];
  const seen = new Set<string>();

  const pushUnique = (label: string, detail?: string) => {
    const key = label.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    items.push({ label: label.trim(), detail: detail?.trim() });
  };

  for (const loc of project.locationConnectivity || []) {
    if (!loc?.label?.trim()) continue;
    const cleanDetail = cleanPublicText(loc.detail);
    pushUnique(loc.label, !isPlaceholderCopy(cleanDetail) ? cleanDetail : undefined);
  }

  const hasRealCustomConnectivity = (project.locationConnectivity || []).some(
    (loc) =>
      Boolean(loc?.label?.trim()) &&
      loc.label.trim() !== 'Primary Market' &&
      !isPlaceholderCopy(loc.detail)
  );
  if (!hasRealCustomConnectivity) {
    pushUnique(
      `${project.location}`,
      regionSummary !== project.location ? regionSummary : undefined
    );

    const cleanStatus = cleanPublicText(project.approvalDetails?.verificationStatus);
    const cleanAuthority = cleanPublicText(project.approvalDetails?.authority);
    if (!isPlaceholderCopy(cleanStatus) || !isPlaceholderCopy(cleanAuthority)) {
      pushUnique(
        !isPlaceholderCopy(cleanStatus) ? cleanStatus : 'Planned Layout Compliance',
        !isPlaceholderCopy(cleanAuthority)
          ? `Framework governed by ${cleanAuthority}`
          : undefined
      );
    } else {
      pushUnique(
        'Planned Layout & Survey Boundary Documentation',
        'Surveyed internal avenues, plot numbering, and layout records verified at the project desk'
      );
    }

    pushUnique(
      'Structured Road Network & Demarcated Frontage',
      'Direct approach access for residential homebuilders and site visitors'
    );
    pushUnique(
      'Visakhapatnam Metropolitan Corridor Positioning',
      'Set within an active residential expansion belt across coastal and suburban corridors'
    );
  }

  return items;
}

export function PropertyDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { properties } = useSiteData();
  const cachedProject = properties.find((p) => p.slug === slug) || null;
  const [liveProject, setLiveProject] = useState<PropertyProject | null>(cachedProject);
  const [fetching, setFetching] = useState<boolean>(!cachedProject);
  const { openWhatsApp, getDirectWhatsAppHref } = useWhatsApp();

  const mapParam = searchParams.get('map');
  const plotParam = (searchParams.get('plot') || '').trim();
  const requestedMapMode: '2d' | 'split' | '3d' | undefined =
    mapParam === '3d' || mapParam === '2d' || mapParam === 'split' ? mapParam : undefined;
  const shouldAutoScrollToGis =
    Boolean(requestedMapMode) || Boolean(plotParam) || location.hash === '#explore-layout';

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [lightboxCustomImages, setLightboxCustomImages] = useState<LightboxImage[] | null>(null);
  const [downloadingBrochure, setDownloadingBrochure] = useState(false);
  const [brochureError, setBrochureError] = useState<string | null>(null);
  const [brochurePendingNotice, setBrochurePendingNotice] = useState(false);
  const [toolbarNotice, setToolbarNotice] = useState<'brochure' | 'video' | null>(null);
  const [landSharedFeedback, setLandSharedFeedback] = useState<'copied' | 'shared' | null>(null);
  const [selectedPlotNo, setSelectedPlotNo] = useState<string>(plotParam);
  const [plotFilter, setPlotFilter] = useState<string>('All');
  const [plotDisplayLimit, setPlotDisplayLimit] = useState<number>(PLOT_REGISTER_BATCH);
  const [gisPayload, setGisPayload] = useState<PublicGisPayload | null>(null);
  const [gisLoading, setGisLoading] = useState<boolean>(false);
  const [gisError, setGisError] = useState<string | null>(null);
  const layoutSectionRef = useRef<HTMLElement | null>(null);
  const videoSectionRef = useRef<HTMLElement | null>(null);
  const devScrollerRef = useRef<HTMLDivElement | null>(null);
  const plotTableScrollRef = useRef<HTMLDivElement | null>(null);
  const activeGisSlugRef = useRef<string | undefined>(slug);
  const shareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    activeGisSlugRef.current = slug;
    setGisPayload(null);
    setGisError(null);
    setGisLoading(false);
    setSelectedPlotNo(plotParam);
    setPlotFilter('All');
    setPlotDisplayLimit(PLOT_REGISTER_BATCH);
    setBrochurePendingNotice(false);
    setToolbarNotice(null);
    setLandSharedFeedback(null);
    setLightboxIdx(null);
    setLightboxCustomImages(null);
  }, [slug]);

  useEffect(() => {
    setPlotDisplayLimit(PLOT_REGISTER_BATCH);
    if (plotTableScrollRef.current) {
      plotTableScrollRef.current.scrollTop = 0;
    }
  }, [plotFilter]);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!slug) return;
    setLiveProject(cachedProject);
    setFetching(!cachedProject);
    fetch(resolveApiUrl(`/api/properties/${encodeURIComponent(slug)}`), {
      credentials: 'include',
      cache: 'no-store',
    })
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
    if (!project?.slug) return;
    void loadInteractiveGis(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.slug]);

  useEffect(() => {
    if (!shouldAutoScrollToGis || gisLoading) return;
    const t = setTimeout(() => {
      layoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => clearTimeout(t);
  }, [shouldAutoScrollToGis, gisLoading, project?.slug]);

  const hasInteractiveGisMap = Boolean(
    project?.hasInteractiveLayout ||
      project?.ventureGeo?.enabled ||
      (project?.plots || []).some((p) => p.plotNo !== 'Pending Release')
  );

  const loadInteractiveGis = async (scrollIntoView = false) => {
    if (!project) return;
    const targetSlug = project.slug;
    if (scrollIntoView) {
      requestAnimationFrame(() => {
        layoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    if (gisPayload && gisPayload.slug === targetSlug) return;
    setGisLoading(true);
    setGisError(null);
    try {
      const payload = await fetchPropertyGisLayout(targetSlug);
      if (activeGisSlugRef.current !== targetSlug) return;
      setGisPayload(payload);
    } catch (err) {
      if (activeGisSlugRef.current !== targetSlug) return;
      setGisError(
        err instanceof Error ? err.message : 'Unable to load interactive plot layout.'
      );
    } finally {
      if (activeGisSlugRef.current === targetSlug) {
        setGisLoading(false);
      }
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

  const openLightbox = (index: number, customList?: LightboxImage[]) => {
    setLightboxCustomImages(customList ?? null);
    setLightboxIdx(index);
  };

  const developmentShowcaseItems = (() => {
    const items = allPropertyPhotos.map((photo) => ({
      ...photo,
      isCuratedStandard: false,
    }));
    const seenUrls = new Set(items.map((item) => item.src));
    const seenBases = new Set(items.map((item) => getAssetBaseKey(item.src)));
    if (items.length < 5) {
      for (const fallback of SITE_DEVELOPMENT_FALLBACKS) {
        if (items.length >= 5) break;
        const baseKey = getAssetBaseKey(fallback.src);
        if (seenUrls.has(fallback.src) || seenBases.has(baseKey)) continue;
        seenUrls.add(fallback.src);
        seenBases.add(baseKey);
        items.push({
          src: fallback.src,
          alt: `${project.title} — ${fallback.alt}`,
          caption: fallback.caption,
          isCuratedStandard: true,
        });
      }
    }
    return items;
  })();

  const developmentLightboxImages: LightboxImage[] = developmentShowcaseItems.map((item) => ({
    src: item.src,
    title: project.title,
    caption: item.caption,
    provenance: item.isCuratedStandard ? 'Grace SRK Development Standards' : '',
  }));

  const scrollDevelopmentTrack = (direction: -1 | 1) => {
    const el = devScrollerRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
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

  const propertyPageUrl =
    typeof window !== 'undefined' ? window.location.href : '';

  const offerWhatsAppMessage = buildPropertyOfferWhatsAppMessage({
    title: project.title,
    location: project.location,
    offerTag: project.offerTag,
    offerDetails: project.offerDetails,
    pageUrl: propertyPageUrl,
  });

  const offerWhatsAppHref = getDirectWhatsAppHref(offerWhatsAppMessage);

  const handleWhatsAppEnquiry = () => {
    const baseMsg =
      project.whatsappInquiryText?.trim() ||
      `Hello Grace SRK Builders & Developers, I would like to enquire about "${project.title}" (${project.location}).`;
    const activeOfferSummary =
      project.offerTag?.trim() || project.offerDetails?.trim()
        ? formatOfferSummary(project.offerTag, project.offerDetails)
        : '';
    const withOffer =
      activeOfferSummary && !baseMsg.includes(activeOfferSummary)
        ? `${baseMsg}\nActive Offer: ${activeOfferSummary}`
        : baseMsg;
    const message =
      propertyPageUrl && !withOffer.includes(propertyPageUrl)
        ? `${withOffer}\nProperty link: ${propertyPageUrl}`
        : withOffer;
    openWhatsApp(message, project.title);
  };

  const handleToolbarBrochureClick = () => {
    if (hasBrochure) {
      void handleDownloadBrochure();
      return;
    }
    setToolbarNotice((prev) => (prev === 'brochure' ? null : 'brochure'));
  };

  const handleToolbarVideoClick = () => {
    if (parsedYouTube) {
      jumpToVideo();
      return;
    }
    setToolbarNotice((prev) => (prev === 'video' ? null : 'video'));
  };

  const handleShareLand = async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/properties/${project.slug}`;
    const shareTitle = `${project.title} | Grace SRK Builders & Developers`;
    const shareText = `Explore ${project.title} (${project.location}) by Grace SRK Builders & Developers.`;

    const triggerFeedback = (mode: 'copied' | 'shared') => {
      setLandSharedFeedback(mode);
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
      shareTimerRef.current = window.setTimeout(() => {
        setLandSharedFeedback(null);
      }, 2600);
    };

    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        triggerFeedback('shared');
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
        triggerFeedback('copied');
        return;
      }
    } catch {
      // Fallback below
    }

    const input = document.createElement('input');
    input.value = shareUrl;
    input.setAttribute('readonly', '');
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();
    try {
      document.execCommand('copy');
      triggerFeedback('copied');
    } finally {
      document.body.removeChild(input);
    }
  };

  const cleanOverviewParagraphs = cleanPublicOverview(project.overview);
  const cleanHeroCaption = cleanPublicCaption(project.heroImageCaption);
  const cleanPriceDisplay = cleanPublicPrice(project.priceDisplay);
  const cleanRegionSummary =
    cleanPublicText(project.mapIntegration.regionSummary) || `${project.location}`;
  const cleanInfrastructure = project.infrastructureDetails
    .map((infra) => ({
      title: infra.title,
      specification: cleanPublicText(infra.specification),
    }))
    .filter((infra) => !isPlaceholderCopy(infra.specification));
  const realPlotRows = project.plots.filter((p) => !isPlaceholderPlotRow(p.plotNo));
  const plotAvailabilities = Array.from(new Set(realPlotRows.map((p) => p.availability)));
  const visiblePlots =
    plotFilter === 'All'
      ? realPlotRows
      : realPlotRows.filter((p) => p.availability === plotFilter);
  const displayedPlots = visiblePlots.slice(0, plotDisplayLimit);
  const hasMorePlots = visiblePlots.length > displayedPlots.length;
  const selectedTablePlot = selectedPlotNo
    ? realPlotRows.find((r) => r.plotNo === selectedPlotNo) || null
    : null;

  const handlePlotTableScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!hasMorePlots) return;
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 72) {
      setPlotDisplayLimit((prev) => Math.min(prev + PLOT_REGISTER_BATCH, visiblePlots.length));
    }
  };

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
    navigate(
      `/contact?intent=plot-enquiry&project=${encodeURIComponent(project.slug)}&plot=${encodeURIComponent(plotNo)}`
    );
  };

  const jumpToPlotSiteVisit = (plotNo: string) => {
    setSelectedPlotNo(plotNo);
    navigate(
      `/contact?intent=site-visit&project=${encodeURIComponent(project.slug)}&plot=${encodeURIComponent(plotNo)}`
    );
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
              {(project.offerTag || project.offerDetails) && (
                <CloudOfferTag
                  label={(project.offerTag || '').trim() || 'Special Offer'}
                  size="sm"
                />
              )}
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
              onClick={() => openLightbox(0)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openLightbox(0);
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

          {/* 6-Button Responsive Property Action Toolbar — Directly BELOW Main Image */}
          <div
            role="toolbar"
            aria-label="Property actions"
            className="rounded-2xl border border-[#E2E8EF] bg-[#F5F7FA] p-2.5 sm:p-3 shadow-xs"
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:flex-nowrap gap-2.5">
              {/* 1. Download Brochure */}
              {hasBrochure ? (
                <div className="xl:flex-[1.2] flex min-h-[48px] overflow-hidden rounded-xl border border-[#176BA0]/30 bg-white shadow-xs">
                  <button
                    type="button"
                    disabled={downloadingBrochure}
                    onClick={handleToolbarBrochureClick}
                    title={`Download ${brochureDownloadFilename}`}
                    className="flex-1 min-w-0 inline-flex items-center justify-center gap-2 px-3 py-2.5 font-heading text-[12.5px] sm:text-[13px] font-semibold text-[#173B70] hover:bg-[#173B70] hover:text-white transition-colors duration-200 cursor-pointer disabled:opacity-70"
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
                    className="inline-flex shrink-0 items-center justify-center gap-1 border-l border-[#E2E8EF] px-3 font-heading text-[12px] font-semibold text-[#176BA0] hover:bg-[#DDF5FA] hover:text-[#173B70] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleToolbarBrochureClick}
                  className="xl:flex-[1.15] min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-3.5 py-2.5 font-heading text-[12.5px] sm:text-[13px] font-semibold bg-white border border-[#176BA0]/30 text-[#173B70] hover:bg-[#173B70] hover:text-white hover:border-[#173B70] hover:-translate-y-0.5 shadow-xs transition-all duration-200 cursor-pointer"
                >
                  <FileDown className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">Download Brochure</span>
                </button>
              )}

              {/* 2. Location Map */}
              {validGoogleMapsLink ? (
                <a
                  href={validGoogleMapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="xl:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-3.5 py-2.5 font-heading text-[12.5px] sm:text-[13px] font-semibold bg-white border border-[#176BA0]/30 text-[#173B70] hover:bg-[#173B70] hover:text-white hover:border-[#173B70] hover:-translate-y-0.5 shadow-xs transition-all duration-200"
                >
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">Location Map</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => loadInteractiveGis(true)}
                  className="xl:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-3.5 py-2.5 font-heading text-[12.5px] sm:text-[13px] font-semibold bg-white border border-[#176BA0]/30 text-[#173B70] hover:bg-[#173B70] hover:text-white hover:border-[#173B70] hover:-translate-y-0.5 shadow-xs transition-all duration-200 cursor-pointer"
                >
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">Location Map</span>
                </button>
              )}

              {/* 3. Watch Video */}
              <button
                type="button"
                onClick={handleToolbarVideoClick}
                className="xl:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-3.5 py-2.5 font-heading text-[12.5px] sm:text-[13px] font-semibold bg-white border border-[#176BA0]/30 text-[#173B70] hover:bg-[#173B70] hover:text-white hover:border-[#173B70] hover:-translate-y-0.5 shadow-xs transition-all duration-200 cursor-pointer"
              >
                <Play className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Watch Video</span>
              </button>

              {/* 4. View All Photos */}
              <button
                type="button"
                disabled={allPropertyPhotos.length === 0}
                onClick={() => openLightbox(0)}
                className="xl:flex-[1.15] min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-2.5 sm:px-3.5 py-2.5 font-heading text-[12.5px] sm:text-[13px] font-semibold bg-white border border-[#176BA0]/30 text-[#173B70] hover:bg-[#173B70] hover:text-white hover:border-[#173B70] hover:-translate-y-0.5 shadow-xs transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Images className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">
                  View All Photos{allPropertyPhotos.length > 0 ? <span className="hidden sm:inline"> ({allPropertyPhotos.length})</span> : ''}
                </span>
              </button>

              {/* 5. Share Land */}
              <button
                type="button"
                onClick={handleShareLand}
                aria-label={`Share ${project.title}`}
                className={`xl:flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-3.5 py-2.5 font-heading text-[12.5px] sm:text-[13px] font-semibold border transition-all duration-200 cursor-pointer ${
                  landSharedFeedback
                    ? 'bg-[#DDF5FA] border-[#176BA0] text-[#173B70]'
                    : 'bg-white border-[#176BA0]/30 text-[#173B70] hover:bg-[#173B70] hover:text-white hover:border-[#173B70] hover:-translate-y-0.5 shadow-xs'
                }`}
              >
                {landSharedFeedback ? (
                  <Check className="w-4 h-4 shrink-0 text-[#1264A0]" />
                ) : (
                  <Share2 className="w-4 h-4 shrink-0" />
                )}
                <span className="whitespace-nowrap">
                  {landSharedFeedback === 'copied'
                    ? 'Link Copied'
                    : landSharedFeedback === 'shared'
                      ? 'Shared!'
                      : 'Share Land'}
                </span>
              </button>

              {/* 6. WhatsApp Enquiry */}
              <button
                type="button"
                onClick={handleWhatsAppEnquiry}
                className="xl:flex-[1.15] min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-3.5 py-2.5 font-heading text-[12.5px] sm:text-[13px] font-semibold bg-[#176BA0] border border-[#176BA0] text-white hover:bg-[#173B70] hover:border-[#173B70] hover:-translate-y-0.5 shadow-sm transition-all duration-200 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 shrink-0 text-[#DDF5FA]" />
                <span className="whitespace-nowrap">WhatsApp Enquiry</span>
              </button>
            </div>
          </div>

          {toolbarNotice && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#20B7D5]/45 bg-[#DDF5FA]/50 px-4 py-3 text-[13px] text-[#173B70]"
            >
              <span>
                {toolbarNotice === 'brochure' ? (
                  <>
                    The PDF brochure for <strong>{project.title}</strong> is currently being
                    finalized. You can request a copy immediately via WhatsApp or our Contact Desk.
                  </>
                ) : (
                  <>
                    A dedicated YouTube walkthrough for <strong>{project.title}</strong> will be
                    linked here once published. You can explore the 2D / 3D plot layout or site
                    photographs below.
                  </>
                )}
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {toolbarNotice === 'brochure' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleWhatsAppEnquiry}
                      className="font-heading text-[12px] font-semibold text-[#1264A0] hover:underline cursor-pointer"
                    >
                      Request on WhatsApp
                    </button>
                    <Link
                      to={`/contact?intent=plot-enquiry&project=${encodeURIComponent(project.slug)}`}
                      className="font-heading text-[12px] font-semibold text-[#173B70] hover:underline"
                    >
                      Contact Desk
                    </Link>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openLightbox(0)}
                      className="font-heading text-[12px] font-semibold text-[#1264A0] hover:underline cursor-pointer"
                    >
                      View All Photos
                    </button>
                    <button
                      type="button"
                      onClick={() => loadInteractiveGis(true)}
                      className="font-heading text-[12px] font-semibold text-[#173B70] hover:underline cursor-pointer"
                    >
                      Explore 2D / 3D Map
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setToolbarNotice(null)}
                  className="text-[11.5px] font-medium text-[#55565A] hover:text-[#173B70] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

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

          {(project.offerTag || project.offerDetails) && (
            <div
              role="region"
              aria-label="Project Offer Details"
              className="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-[#FFFDF7] to-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
            >
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100/80 px-2.5 py-0.5 font-heading text-[11px] font-bold uppercase tracking-[0.08em] text-amber-900">
                  <Tag className="w-3 h-3 text-amber-700 shrink-0" />
                  <span>{project.offerTag || 'Special Land Offer'}</span>
                </div>
                {project.offerDetails && (
                  <p className="text-[14px] sm:text-[15px] font-medium text-[#202A35] leading-relaxed">
                    {project.offerDetails}
                  </p>
                )}
              </div>
              <a
                href={offerWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-[#173B70] hover:bg-[#176BA0] px-4 py-2.5 font-heading text-[12.5px] font-semibold text-white transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 text-[#DDF5FA]" />
                <span>Enquire About Offer</span>
              </a>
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

      {/* Dedicated Explore Layout Section (loads automatically with balanced left/right side space) */}
      <section
        id="explore-layout"
        ref={layoutSectionRef}
        className="bg-white border-b border-[#E2E8EF] py-8 sm:py-12 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 pr-12 md:pr-0">
            <div>
              <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                Explore Layout
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#173B70] mt-0.5">
                Interactive 2D &amp; 3D Plot Explorer
              </h2>
            </div>

            <p className="text-[13px] text-[#55565A]">
              Click any plot polygon to inspect area, dimensions, availability, and request details.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E2E8EF] bg-white shadow-[0_14px_38px_-24px_rgba(23,59,112,0.28)]">
            {gisLoading || (!gisError && (!gisPayload || gisPayload.slug !== project.slug)) ? (
              <div className="h-[72svh] min-h-[480px] sm:h-[620px] bg-slate-950 flex flex-col items-center justify-center text-white gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-[#20B7D5]" />
                <div className="text-center px-4">
                  <p className="text-sm font-semibold">Loading Interactive Plot Layout...</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Retrieving verified plot geometry &amp; availability from database
                  </p>
                </div>
              </div>
            ) : gisError ? (
              <div className="bg-red-50 p-8 text-center space-y-3">
                <AlertCircle className="w-7 h-7 text-red-600 mx-auto" />
                <p className="text-sm font-semibold text-red-900">{gisError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setGisPayload(null);
                    loadInteractiveGis(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1264A0] text-white text-xs font-semibold rounded-lg cursor-pointer"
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
                  boundaryPolygon={gisPayload?.ventureGeo?.boundaryPolygon || null}
                  referencePoints={(gisPayload?.ventureGeo?.referencePoints || []) as any}
                  calibration={(gisPayload?.ventureGeo?.calibration || null) as any}
                  ventureBounds={gisPayload?.ventureGeo?.ventureBounds || null}
                  selectedPlotNumber={selectedPlotNo || null}
                  onSelectPlotNumber={(num) => {
                    const nextNum = num || '';
                    setSelectedPlotNo(nextNum);
                    if (nextNum) {
                      const matchIdx = visiblePlots.findIndex((p) => p.plotNo === nextNum);
                      if (matchIdx >= plotDisplayLimit) {
                        setPlotDisplayLimit(Math.min(visiblePlots.length, matchIdx + PLOT_REGISTER_BATCH));
                      }
                    }
                  }}
                  onEnquirePlot={(gp) => jumpToPlotEnquiry(gp.plotNumber)}
                  onScheduleSiteVisit={(gp) => jumpToPlotSiteVisit(gp.plotNumber)}
                  heightClass="h-[72svh] min-h-[460px] sm:h-[600px] lg:h-[640px]"
                />
              </Suspense>
            )}
          </div>
        </div>
      </section>

      {/* Transformation: Interactive Before & After Development Comparison */}
      <BeforeAfterShowcase
        projectTitle={project.title}
        items={resolvePropertyBeforeAfterItems(project)}
        onOpenLightbox={openLightbox}
      />

      {/* Full-Width Project Details Band (Direct Desk sidebar removed) */}
      <section className="bg-[#F7F9FB] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <ScrollReveal className="lg:col-span-7 flex">
              <div className="w-full rounded-2xl bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-4 shadow-xs">
                <p className="font-heading text-[12px] font-semibold uppercase tracking-[0.12em] text-[#176BA0]">
                  Project Overview
                </p>
                <h2 className="font-heading text-2xl sm:text-[26px] font-bold tracking-[-0.018em] text-[#173B70]">
                  About {project.title}
                </h2>
                <div className="space-y-4 text-[15px] leading-[1.78] text-[#55565A]">
                  {(cleanOverviewParagraphs.length > 0
                    ? cleanOverviewParagraphs
                    : [project.shortIntro]
                  ).map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </div>
            </ScrollReveal>

            {/* Verified Approval Information */}
            <ScrollReveal className="lg:col-span-5 flex">
              <div className="w-full rounded-2xl bg-white border border-[#E2E8EF] p-6 sm:p-8 flex flex-col justify-between gap-5 shadow-xs">
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#DDF5FA]/70 text-[#173B70]">
                      <ShieldCheck className="w-5 h-5 text-[#1264A0]" />
                    </span>
                    <div>
                      <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.12em] text-[#176BA0]">
                        Regulatory Brief
                      </p>
                      <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-[-0.018em] text-[#173B70]">
                        Approval &amp; Governance
                      </h2>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 gap-3.5 rounded-xl bg-[#F5F7FA] border border-[#E2E8EF] p-4 text-[13px]">
                    <div>
                      <dt className="text-[11px] uppercase tracking-[0.1em] font-semibold text-[#55565A]">
                        Planning Authority
                      </dt>
                      <dd className="text-[#202A35] font-semibold mt-1">
                        {project.approvalDetails.authority}
                      </dd>
                    </div>
                    <div className="border-t border-[#E2E8EF] pt-3">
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
                    <p className="text-[13.5px] text-[#55565A] leading-relaxed">
                      {cleanPublicText(project.approvalDetails.note)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-[#E2E8EF] pt-4">
                  <Link
                    to={`/contact?intent=site-visit&project=${encodeURIComponent(project.slug)}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#176BA0] hover:bg-[#173B70] px-4 py-2.5 font-heading text-[13px] font-semibold text-white transition-colors"
                  >
                    <span>Book Guided Site Visit</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleWhatsAppEnquiry}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#176BA0]/30 bg-white hover:bg-[#DDF5FA] px-4 py-2.5 font-heading text-[13px] font-semibold text-[#173B70] transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#176BA0]" />
                    <span>Ask on WhatsApp</span>
                  </button>
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* Plot Dimensions & Interactive Inventory Filter */}
          <ScrollReveal>
            <div className="rounded-2xl bg-white border border-[#E2E8EF] p-6 sm:p-8 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Maximize2 className="w-4 h-4 text-[#1264A0]" />
                  <h2 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#173B70]">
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
                        className={`px-3 py-1 text-[11px] font-semibold border rounded-full cursor-pointer transition-colors ${
                          plotFilter === status
                            ? 'bg-[#176BA0] text-white border-[#176BA0]'
                            : 'bg-[#F5F7FA] text-[#55565A] border-[#E2E8EF] hover:border-[#176BA0]/40'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {cleanPublicText(project.plotInventoryNote) && (
                <p className="text-[13px] text-[#55565A] bg-[#F7F9FB] border-l-2 border-[#20B7D5] px-3.5 py-2.5 rounded-r-lg">
                  {cleanPublicText(project.plotInventoryNote)}
                </p>
              )}

              {visiblePlots.length === 0 ? (
                <div className="rounded-xl bg-[#F7F9FB] border border-[#E2E8EF] p-6 flex flex-wrap items-center justify-between gap-4 text-[13.5px] text-[#55565A]">
                  <span>
                    Plot-by-plot dimensions, facing, and pricing details are available directly
                    from our Visakhapatnam desk.
                  </span>
                  <Link
                    to={`/contact?intent=plot-enquiry&project=${encodeURIComponent(project.slug)}`}
                    className="inline-flex items-center gap-1.5 font-heading text-[13px] font-semibold text-[#1264A0] hover:text-[#173B70]"
                  >
                    <span>Request Plot Availability</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedTablePlot && (
                    <div
                      role="region"
                      aria-label={`Selected Plot ${selectedTablePlot.plotNo} Details`}
                      className="rounded-xl border border-[#176BA0]/35 bg-[#F5F9FC] p-4 space-y-3 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-heading text-[16px] font-bold text-[#173B70]">
                              Plot {selectedTablePlot.plotNo}
                            </span>
                            <span className="rounded-full bg-white border border-[#D4DDE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#1264A0]">
                              {selectedTablePlot.availability}
                            </span>
                            {(selectedTablePlot.offerTag || selectedTablePlot.offerDetails) && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                                <Tag className="w-3 h-3 text-amber-700" />
                                <span>{selectedTablePlot.offerTag || 'Plot Offer'}</span>
                              </span>
                            )}
                          </div>
                          <p className="text-[12.5px] text-[#55565A]">
                            {selectedTablePlot.dimensions} · {selectedTablePlot.areaSqYds} ·{' '}
                            {selectedTablePlot.facing} Facing · {selectedTablePlot.priceNote}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {selectedTablePlot.availability === 'Available' && (
                            <button
                              type="button"
                              onClick={() => jumpToPlotEnquiry(selectedTablePlot.plotNo)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1264A0] hover:bg-[#173B70] px-3 py-1.5 text-[12px] font-semibold text-white cursor-pointer"
                            >
                              Enquire Plot
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedPlotNo('')}
                            aria-label="Clear selected plot"
                            className="p-1.5 rounded-lg border border-[#D4DDE7] bg-white text-[#55565A] hover:text-[#1C2733] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {(selectedTablePlot.offerTag || selectedTablePlot.offerDetails) && (
                        <div className="rounded-lg border border-amber-300 bg-amber-50/90 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-amber-950">
                          <div>
                            <span className="inline-flex items-center gap-1 font-bold text-amber-900">
                              <Tag className="w-3.5 h-3.5 text-amber-700" />
                              {selectedTablePlot.offerTag || 'Special Offer for This Plot'}:
                            </span>{' '}
                            <span>
                              {selectedTablePlot.offerDetails ||
                                `Special offer available on Plot ${selectedTablePlot.plotNo}.`}
                            </span>
                          </div>
                          <a
                            href={getDirectWhatsAppHref(
                              buildPlotOfferWhatsAppMessage({
                                ventureTitle: project.title,
                                plotNumber: selectedTablePlot.plotNo,
                                areaLabel: selectedTablePlot.areaSqYds,
                                dimensions: selectedTablePlot.dimensions,
                                facing: selectedTablePlot.facing,
                                offerTag: selectedTablePlot.offerTag,
                                offerDetails: selectedTablePlot.offerDetails,
                                pageUrl: propertyPageUrl,
                              })
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#173B70] hover:bg-[#176BA0] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-[#DDF5FA]" />
                            <span>Enquire About Offer</span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="rounded-xl border border-[#E2E8EF] overflow-hidden bg-white">
                    <div
                      ref={plotTableScrollRef}
                      onScroll={handlePlotTableScroll}
                      className={`overflow-x-auto ${
                        visiblePlots.length > PLOT_REGISTER_BATCH ? 'max-h-[420px] overflow-y-auto' : ''
                      }`}
                    >
                      <table className="w-full text-left border-collapse text-[13px]">
                        <thead className="sticky top-0 z-10 bg-[#F5F7FA] shadow-[inset_0_-1px_0_#E2E8EF]">
                          <tr className="text-[#173B70]">
                            <th className="py-3 px-4 font-heading font-semibold">Plot Ref.</th>
                            <th className="py-3 px-4 font-heading font-semibold">Dimensions</th>
                            <th className="py-3 px-4 font-heading font-semibold">Area (Sq. Yds.)</th>
                            <th className="py-3 px-4 font-heading font-semibold">Facing</th>
                            <th className="py-3 px-4 font-heading font-semibold">Availability</th>
                            <th className="py-3 px-4 font-heading font-semibold">Pricing</th>
                            <th className="py-3 px-4 font-heading font-semibold text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8EF]">
                          {displayedPlots.map((row) => (
                            <tr
                              key={row.plotNo}
                              onClick={() => setSelectedPlotNo(row.plotNo)}
                              className={`transition-colors cursor-pointer ${
                                selectedPlotNo === row.plotNo
                                  ? 'bg-sky-50'
                                  : 'hover:bg-[#F7F9FB]/70'
                              }`}
                            >
                              <td className="py-3 px-4 font-semibold text-[#1C2733]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span>{row.plotNo}</span>
                                  {(row.offerTag || row.offerDetails) && (
                                    <span
                                      title={row.offerDetails || row.offerTag}
                                      className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900"
                                    >
                                      <Tag className="w-2.5 h-2.5 text-amber-700" />
                                      <span>{row.offerTag || 'Offer'}</span>
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-[#55565A]">{row.dimensions}</td>
                              <td className="py-3 px-4 text-[#55565A]">{row.areaSqYds}</td>
                              <td className="py-3 px-4 text-[#55565A]">{row.facing}</td>
                              <td className="py-3 px-4 font-medium">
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
                              <td className="py-3 px-4 text-[#55565A]">{row.priceNote}</td>
                              <td className="py-3 px-4 text-right">
                                {row.availability === 'Available' ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      jumpToPlotEnquiry(row.plotNo);
                                    }}
                                    className="font-heading text-[12px] font-semibold text-[#1264A0] hover:text-[#173B70] hover:underline cursor-pointer"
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

                    {visiblePlots.length > PLOT_REGISTER_BATCH && (
                      <div className="border-t border-[#E2E8EF] bg-[#F7F9FB] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#55565A]">
                        <span>
                          Showing{' '}
                          <strong className="text-[#173B70] font-semibold">
                            {displayedPlots.length}
                          </strong>{' '}
                          of{' '}
                          <strong className="text-[#173B70] font-semibold">
                            {visiblePlots.length}
                          </strong>{' '}
                          plots
                          {hasMorePlots ? ' · Scroll inside list to load more plots' : ''}
                        </span>
                        {hasMorePlots && (
                          <button
                            type="button"
                            onClick={() =>
                              setPlotDisplayLimit((prev) =>
                                Math.min(prev + PLOT_REGISTER_BATCH, visiblePlots.length)
                              )
                            }
                            className="font-heading text-[12px] font-semibold text-[#1264A0] hover:text-[#173B70] hover:underline cursor-pointer"
                          >
                            Show next {Math.min(PLOT_REGISTER_BATCH, visiblePlots.length - displayedPlots.length)} plots
                          </button>
                        )}
                      </div>
                    )}
                  </div>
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
                    <h2 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#173B70]">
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
        </div>
      </section>

      {/* Section 1: Centered Card-Grid Amenities (Grace SRK typography & blue visual identity) */}
      <section className="bg-white py-14 sm:py-18 border-t border-[#E2E8EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto">
              <h2 className="font-heading text-3xl sm:text-[34px] font-bold tracking-[-0.02em] text-[#173B70]">
                Amenities
              </h2>
              <GraceSectionDivider />
              <p className="mt-4 text-[14.5px] leading-relaxed text-[#55565A]">
                Essential civic utilities, internal avenues, and community provisions planned for{' '}
                {project.title}.
              </p>
            </div>
          </ScrollReveal>

          {(() => {
            const amenityList =
              Array.isArray(project.amenityItems) && project.amenityItems.length > 0
                ? project.amenityItems
                : project.amenities.length > 0
                ? project.amenities.map((label) => ({ label, icon: 'auto' as const }))
                : [
                    { label: 'Planned Internal Road Network', icon: 'auto' as const },
                    { label: 'Street Lighting Infrastructure', icon: 'auto' as const },
                    { label: 'Demarcated Plot Boundaries', icon: 'auto' as const },
                  ];
            const gridColsClass =
              amenityList.length === 3
                ? 'grid-cols-1 sm:grid-cols-3 max-w-5xl mx-auto'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
            return (
              <div className={`mt-10 grid ${gridColsClass} gap-5`}>
                {amenityList.map((item, idx) => {
                  const displayAmenity = cleanPublicCaption(item.label) || item.label;
                  const { Icon: IconComponent, resolvedKey } = resolveAmenityIconComponent(
                    item.icon,
                    displayAmenity
                  );
                  return (
                    <ScrollReveal key={`${displayAmenity}-${idx}`}>
                      <div
                        data-testid={`public-amenity-card-${idx}`}
                        data-amenity-icon={resolvedKey}
                        className="group h-full min-h-[172px] rounded-2xl bg-white border border-[#E2E8EF] p-7 sm:p-8 flex flex-col items-center justify-center text-center gap-4 shadow-[0_14px_34px_-24px_rgba(23,59,112,0.28)] hover:border-[#176BA0]/45 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-22px_rgba(23,107,160,0.32)] transition-all duration-200"
                      >
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F7FA] border border-[#E2E8EF] text-[#173B70] group-hover:bg-[#DDF5FA]/70 group-hover:border-[#20B7D5]/45 group-hover:text-[#1264A0] transition-colors">
                          <IconComponent className="w-7 h-7 stroke-[1.75]" />
                        </div>
                        <h3 className="font-heading text-[15px] font-semibold text-[#202A35] leading-snug">
                          {displayAmenity}
                        </h3>
                      </div>
                    </ScrollReveal>
                  );
                })}
              </div>
            );
          })()}

          {cleanInfrastructure.length > 0 && (
            <ScrollReveal>
              <div className="mt-10 rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] p-6 sm:p-8">
                <p className="font-heading text-[12px] font-semibold uppercase tracking-[0.12em] text-[#176BA0] mb-4">
                  Engineering &amp; Site Specifications
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {cleanInfrastructure.map((infra) => (
                    <div
                      key={infra.title}
                      className="rounded-xl bg-white border border-[#E2E8EF] p-4 sm:p-5 space-y-1.5"
                    >
                      <h3 className="font-heading text-[14px] font-semibold text-[#173B70]">
                        {infra.title}
                      </h3>
                      <p className="text-[13px] text-[#55565A] leading-relaxed">
                        {infra.specification}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          )}
        </div>
      </section>

      {/* Section 2: Project Development Multi-Card Carousel */}
      <section
        id="property-gallery"
        className="bg-[#F5F7FA] py-14 sm:py-18 border-t border-[#E2E8EF] scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto">
              <h2 className="font-heading text-3xl sm:text-[34px] font-bold tracking-[-0.02em] text-[#173B70]">
                Project Development
              </h2>
              <GraceSectionDivider />
              <p className="mt-4 text-[14.5px] leading-relaxed text-[#55565A]">
                Site formation visuals, internal road infrastructure, and layout execution views for{' '}
                {project.title}.
              </p>
            </div>
          </ScrollReveal>

          <div className="relative mt-10">
            <button
              type="button"
              onClick={() => scrollDevelopmentTrack(-1)}
              aria-label="Previous development photo"
              className="hidden md:flex absolute -left-3 lg:-left-5 top-1/2 -translate-y-1/2 z-10 h-11 w-11 items-center justify-center rounded-full bg-white border border-[#176BA0]/30 text-[#173B70] shadow-md hover:bg-[#176BA0] hover:text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => scrollDevelopmentTrack(1)}
              aria-label="Next development photo"
              className="hidden md:flex absolute -right-3 lg:-right-5 top-1/2 -translate-y-1/2 z-10 h-11 w-11 items-center justify-center rounded-full bg-white border border-[#176BA0]/30 text-[#173B70] shadow-md hover:bg-[#176BA0] hover:text-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div
              ref={devScrollerRef}
              className="flex gap-5 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 no-scrollbar"
            >
              {developmentShowcaseItems.map((photo, index) => (
                <button
                  key={`${photo.src}-${index}`}
                  type="button"
                  onClick={() => openLightbox(index, developmentLightboxImages)}
                  className="group relative shrink-0 snap-start w-[82%] sm:w-[calc(50%-10px)] lg:w-[calc(25%-15px)] overflow-hidden rounded-2xl border border-[#E2E8EF] bg-white text-left shadow-xs hover:border-[#176BA0] hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="relative aspect-[4/4.3] w-full overflow-hidden bg-[#E8EDF2]">
                    <ResponsivePicture
                      src={photo.src}
                      alt={photo.alt}
                      sizes="(max-width: 640px) 82vw, (max-width: 1024px) 48vw, 290px"
                      loading="eager"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#10294E]/85 via-[#10294E]/25 to-transparent"
                      aria-hidden="true"
                    />
                    {photo.caption && (
                      <p className="absolute inset-x-0 bottom-0 px-4 py-3 font-heading text-[12.5px] font-medium text-white leading-snug line-clamp-2">
                        {photo.caption}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <div className="flex md:hidden items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollDevelopmentTrack(-1)}
                  aria-label="Scroll development photos left"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-[#176BA0]/30 text-[#173B70] shadow-xs active:bg-[#176BA0] active:text-white cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollDevelopmentTrack(1)}
                  aria-label="Scroll development photos right"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white border border-[#176BA0]/30 text-[#173B70] shadow-xs active:bg-[#176BA0] active:text-white cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="ml-auto flex items-center gap-3">
                {allPropertyPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openLightbox(0)}
                    className="inline-flex items-center gap-2 rounded-full border border-[#176BA0]/35 bg-white hover:bg-[#173B70] hover:text-white px-4 py-2 font-heading text-[12.5px] font-semibold text-[#173B70] shadow-xs transition-colors cursor-pointer"
                  >
                    <Images className="w-3.5 h-3.5" />
                    <span>View Project Gallery ({allPropertyPhotos.length})</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Location Highlights (Left Connectivity + Right 3x3 Visakhapatnam Visual Grid) */}
      <section className="bg-white py-14 sm:py-18 border-t border-[#E2E8EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto">
              <h2 className="font-heading text-3xl sm:text-[34px] font-bold tracking-[-0.02em] text-[#173B70]">
                Location Highlights
              </h2>
              <GraceSectionDivider />
              <p className="mt-4 text-[14.5px] leading-relaxed text-[#55565A]">
                Corridor advantages and regional connectivity surrounding {project.location}.
              </p>
            </div>
          </ScrollReveal>

          {(() => {
            const highlights = buildCorridorHighlights(project, cleanRegionSummary);
            const corridorTiles =
              project.locationHighlightImages && project.locationHighlightImages.length > 0
                ? project.locationHighlightImages.map((img) => ({
                    src: img.url,
                    label: img.label || project.location,
                  }))
                : VIZAG_CORRIDOR_TILES;
            return (
              <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
                <ScrollReveal className="lg:col-span-5">
                  <div className="space-y-6">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#DDF5FA] text-[#173B70]">
                        <MapPin className="w-4 h-4 text-[#176BA0]" />
                      </span>
                      <h3 className="font-heading text-xl sm:text-[22px] font-bold tracking-[-0.015em] text-[#173B70]">
                        Project Location Highlights
                      </h3>
                    </div>

                    <ul className="space-y-3.5">
                      {highlights.map((item) => (
                        <li
                          key={item.label}
                          className="flex items-start gap-3 text-[14.5px] leading-relaxed text-[#202A35]"
                        >
                          <span
                            className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#20B7D5] ring-4 ring-[#DDF5FA]"
                            aria-hidden="true"
                          />
                          <div>
                            <span className="font-medium text-[#1C2733]">{item.label}</span>
                            {item.detail && (
                              <p className="text-[13px] text-[#55565A] mt-0.5 leading-snug">
                                {item.detail}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>

                    <div className="rounded-2xl bg-[#F5F7FA] border border-[#E2E8EF] p-4 sm:p-5 space-y-3.5">
                      <div className="space-y-1 text-[13px]">
                        <p className="font-heading font-semibold text-[#173B70]">
                          Verified Location &amp; Map Navigation
                        </p>
                        {hasInteractiveGisMap ||
                        (typeof project.mapIntegration.latitude === 'number' &&
                          typeof project.mapIntegration.longitude === 'number') ? (
                          <p className="text-[#55565A]">
                            Anchor: {publicVentureAnchor.lat.toFixed(6)}° N,{' '}
                            {publicVentureAnchor.lng.toFixed(6)}° E · {cleanRegionSummary}
                          </p>
                        ) : (
                          <p className="text-[#55565A]">{cleanRegionSummary}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2.5">
                        {validGoogleMapsLink && (
                          <a
                            href={validGoogleMapsLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#176BA0]/35 hover:bg-[#DDF5FA] px-4 py-2 font-heading text-[12.5px] font-semibold text-[#173B70] transition-colors"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#176BA0]" />
                            <span>Open in Google Maps</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => loadInteractiveGis(true)}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#176BA0] hover:bg-[#173B70] px-4 py-2 font-heading text-[12.5px] font-semibold text-white transition-colors cursor-pointer"
                        >
                          <Compass className="w-3.5 h-3.5 text-[#DDF5FA]" />
                          <span>Explore 2D / 3D Map</span>
                        </button>
                      </div>
                    </div>

                    {project.mapIntegration.googleMapsEmbedUrl && (
                      <div className="aspect-[16/9] overflow-hidden rounded-2xl border border-[#E2E8EF]">
                        <iframe
                          title={`${project.title} Location Map`}
                          src={project.mapIntegration.googleMapsEmbedUrl}
                          className="w-full h-full border-0"
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      </div>
                    )}
                  </div>
                </ScrollReveal>

                <ScrollReveal className="lg:col-span-7">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                    {corridorTiles.map((tile, idx) => (
                      <div
                        key={`${tile.src}-${idx}`}
                        className={`group relative overflow-hidden rounded-2xl border border-[#E2E8EF] bg-[#10294E] shadow-xs ${
                          corridorTiles.length % 2 === 1 && idx === corridorTiles.length - 1
                            ? 'col-span-2 sm:col-span-1 aspect-[16/9] sm:aspect-[4/3]'
                            : 'aspect-[4/3]'
                        }`}
                      >
                        <ResponsivePicture
                          src={tile.src}
                          alt={tile.label || project.title}
                          sizes="(max-width: 640px) 46vw, 240px"
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                        />
                        <div
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#10294E]/85 via-[#10294E]/35 to-transparent"
                          aria-hidden="true"
                        />
                        {tile.label && (
                          <span className="pointer-events-none absolute inset-x-0 bottom-0 px-3 py-2 font-heading text-[11.5px] sm:text-[12px] font-semibold text-white tracking-[-0.01em]">
                            {tile.label}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollReveal>
              </div>
            );
          })()}
        </div>
      </section>

      {/* Section 4: Bottom Download Brochure CTA */}
      <section className="bg-[#F7F9FB] py-12 sm:py-16 border-t border-[#E2E8EF]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="rounded-2xl bg-white border border-[#E2E8EF] p-7 sm:p-10 shadow-[0_16px_42px_-26px_rgba(23,59,112,0.3)] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <p className="font-heading text-[12px] font-semibold uppercase tracking-[0.12em] text-[#176BA0]">
                  Project Documentation
                </p>
                <h2 className="font-heading text-2xl sm:text-[28px] font-bold tracking-[-0.02em] text-[#173B70]">
                  Download {project.title} Brochure
                </h2>
                <p className="text-[14.5px] leading-relaxed text-[#55565A]">
                  {hasBrochure
                    ? 'Save or preview the official PDF brochure containing layout highlights, road widths, and project overview details.'
                    : 'Request or access the official project brochure covering layout highlights, plot sizes, and corridor connectivity details.'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 shrink-0">
                {hasBrochure ? (
                  <>
                    <button
                      type="button"
                      disabled={downloadingBrochure}
                      onClick={handleDownloadBrochure}
                      className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#176BA0] hover:bg-[#173B70] px-7 py-3.5 font-heading text-[14px] font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-70"
                    >
                      {downloadingBrochure ? (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                      ) : (
                        <FileDown className="w-4 h-4 shrink-0 text-[#DDF5FA]" />
                      )}
                      <span>{downloadingBrochure ? 'Downloading Brochure...' : 'Download Brochure'}</span>
                    </button>

                    <a
                      href={brochureViewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#176BA0]/35 bg-[#F5F7FA] hover:bg-[#DDF5FA] px-5 py-3.5 font-heading text-[13.5px] font-semibold text-[#173B70] transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 text-[#176BA0]" />
                      <span>Preview PDF</span>
                    </a>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setBrochurePendingNotice((prev) => !prev)}
                      className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#176BA0] hover:bg-[#173B70] px-7 py-3.5 font-heading text-[14px] font-semibold text-white shadow-sm transition-colors cursor-pointer"
                    >
                      <FileDown className="w-4 h-4 shrink-0 text-[#DDF5FA]" />
                      <span>Download Brochure</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleWhatsAppEnquiry}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#176BA0]/35 bg-[#F5F7FA] hover:bg-[#DDF5FA] px-5 py-3.5 font-heading text-[13.5px] font-semibold text-[#173B70] transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 text-[#176BA0]" />
                      <span>Request on WhatsApp</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {!hasBrochure && brochurePendingNotice && (
              <div
                role="status"
                className="mt-3 rounded-xl border border-[#20B7D5]/40 bg-[#DDF5FA]/50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#173B70]"
              >
                <span>
                  The downloadable PDF brochure for <strong>{project.title}</strong> is currently
                  being finalized. You can request the latest copy immediately via WhatsApp or our
                  Contact Desk.
                </span>
                <Link
                  to={`/contact?intent=plot-enquiry&project=${encodeURIComponent(project.slug)}`}
                  className="inline-flex items-center gap-1.5 font-heading font-semibold text-[#1264A0] hover:underline"
                >
                  <span>Go to Contact Desk</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {brochureError && (
              <div
                role="alert"
                className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-[13px] text-red-800"
              >
                <span>{brochureError}</span>
                {brochureViewUrl && (
                  <a
                    href={brochureViewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-heading font-semibold underline"
                  >
                    Open PDF in New Tab
                  </a>
                )}
              </div>
            )}
          </ScrollReveal>
        </div>
      </section>

      <LightboxModal
        images={lightboxCustomImages ?? lightboxImages}
        activeIndex={lightboxIdx}
        onClose={() => {
          setLightboxIdx(null);
          setLightboxCustomImages(null);
        }}
        onChangeIndex={(next) => setLightboxIdx(next)}
      />
    </div>
  );
}
