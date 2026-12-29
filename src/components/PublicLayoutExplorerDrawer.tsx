import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  Loader2,
  AlertCircle,
  Compass,
  ExternalLink,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';
import { PropertyProject } from '../data/projects';
import {
  fetchPropertyGisLayout,
  mapPublicPlotRecordsToGis,
  PublicGisPayload,
  resolveAnchorWithCorridorFallback,
} from '../gis/utils/publicGisAdapter';
import { GeoAnchor, VentureAmenity, VenturePark, VentureRoad } from '../gis/types';
import { EnquiryForm, EnquiryType } from './EnquiryForm';
import {
  formatPropertyLocation,
  formatPropertyMainLocation,
  formatPropertyTitle,
} from '../utils/propertyDisplay';

const VenturePlotExplorer = lazy(() =>
  import('../gis/components/VenturePlotExplorer').then((m) => ({
    default: m.VenturePlotExplorer,
  }))
);

interface PublicLayoutExplorerDrawerProps {
  project: PropertyProject | null;
  onClose: () => void;
  defaultMapMode?: '2d' | 'split' | '3d';
  allowGlobal3DPreview?: boolean;
}

export function PublicLayoutExplorerDrawer({
  project,
  onClose,
  defaultMapMode,
  allowGlobal3DPreview = false,
}: PublicLayoutExplorerDrawerProps) {
  const [gisData, setGisData] = useState<PublicGisPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedPlotNo, setSelectedPlotNo] = useState<string | null>(null);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryType, setEnquiryType] = useState<EnquiryType>('Plot Enquiry');

  useEffect(() => {
    if (!project) {
      setGisData(null);
      setError(null);
      setSelectedPlotNo(null);
      setEnquiryOpen(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setSelectedPlotNo(null);
    setEnquiryOpen(false);

    fetchPropertyGisLayout(project.slug)
      .then((payload) => {
        if (!cancelled) setGisData(payload);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Unable to load interactive plot layout.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [project?.slug, reloadKey]);

  useEffect(() => {
    if (!project) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (enquiryOpen) {
          setEnquiryOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [project, enquiryOpen, onClose]);

  const gisPlots = useMemo(
    () => mapPublicPlotRecordsToGis(gisData?.plots || []),
    [gisData]
  );

  const anchor = useMemo<GeoAnchor>(
    () => resolveAnchorWithCorridorFallback(gisData?.ventureGeo, project),
    [gisData, project]
  );

  if (!project) return null;

  const openPlotAction = (plotNo: string, type: EnquiryType) => {
    setSelectedPlotNo(plotNo);
    setEnquiryType(type);
    setEnquiryOpen(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Interactive Layout Explorer for ${project.title}`}
      className="fixed inset-0 z-[70] flex flex-col bg-[#081726]/90 backdrop-blur-xs p-0 sm:p-3 lg:p-5 overflow-hidden"
    >
      <div className="mx-auto flex h-full w-full max-w-[1440px] flex-col overflow-hidden rounded-none sm:rounded-xl border-0 sm:border sm:border-white/15 bg-slate-950 shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0D2136] px-3 py-2 sm:px-4 sm:py-2.5 text-white shrink-0">
          <div className="min-w-0">
            <p className="hidden sm:block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#20B7D5]">
              Interactive Property Layout · {project.status}
            </p>
            <h2 className="font-heading text-sm sm:text-lg font-bold tracking-[-0.015em] text-white truncate">
              {formatPropertyMainLocation(project)}
              <span className="ml-2 font-sans text-[12px] sm:text-[13px] font-semibold text-[#7DD3FC]">
                · {formatPropertyTitle(project)}
              </span>
              <span className="hidden sm:inline ml-2 font-sans text-[12px] font-normal text-slate-300">
                ({formatPropertyLocation(project)})
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to={
                defaultMapMode === '3d'
                  ? `/properties/${project.slug}?map=3d#explore-layout`
                  : `/properties/${project.slug}`
              }
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] sm:text-[12px] font-semibold text-white hover:bg-white/20 transition"
            >
              <span className="sm:hidden">Details</span>
              <span className="hidden sm:inline">Full Project Page</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#20B7D5]" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Interactive Layout Explorer"
              className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] sm:text-[12px] font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Explorer Body */}
        <div className="relative flex-1 min-h-0 flex overflow-hidden bg-slate-950">
          <div className="relative flex-1 min-w-0 min-h-0 flex flex-col">
            {loading ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-slate-950 text-white p-6 text-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#20B7D5]" />
                <div>
                  <p className="text-sm font-semibold">Loading Live Venture Geometry...</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Fetching verified plot boundaries &amp; availability for {project.title}
                  </p>
                </div>
              </div>
            ) : error ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center bg-white">
                <AlertCircle className="w-8 h-8 text-red-600" />
                <div className="max-w-md space-y-1">
                  <h3 className="font-heading text-lg font-semibold text-[#1C2733]">
                    Unable to Load Layout Data
                  </h3>
                  <p className="text-[13px] text-[#55565A]">{error}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1264A0] text-white text-[13px] font-semibold rounded-[2px] cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry
                </button>
              </div>
            ) : gisPlots.length === 0 && !gisData?.ventureGeo?.enabled && !allowGlobal3DPreview ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center bg-white">
                <Compass className="w-9 h-9 text-[#1264A0]" />
                <div className="max-w-lg space-y-2">
                  <h3 className="font-heading text-xl font-bold tracking-[-0.015em] text-[#1C2733]">
                    Layout Preview &amp; Project Brief
                  </h3>
                  <p className="text-[14px] leading-relaxed text-[#55565A]">
                    Plot-level details for <strong>{project.title}</strong> are available from our
                    Visakhapatnam desk. Request the project brief or schedule a site inspection.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => openPlotAction('', 'Plot Enquiry')}
                    className="px-5 py-2.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] cursor-pointer"
                  >
                    Enquire About This Project
                  </button>
                  <button
                    type="button"
                    onClick={() => openPlotAction('', 'Site Visit')}
                    className="px-5 py-2.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] text-[13px] font-semibold rounded-[2px] cursor-pointer"
                  >
                    Schedule a Site Visit
                  </button>
                </div>
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="flex flex-1 items-center justify-center gap-2 bg-slate-950 text-white text-sm">
                    <Loader2 className="w-5 h-5 animate-spin text-[#20B7D5]" />
                    Initializing 2D / 3D GIS Engine...
                  </div>
                }
              >
                {gisPlots.length === 0 && !gisData?.ventureGeo?.enabled && (
                  <div className="bg-[#164B78] text-white px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 border-b border-[#20B7D5]/30">
                    <span>
                      <strong>3D Regional View:</strong> Exploring surroundings and corridor access
                      for {project.title}.
                    </span>
                    <button
                      type="button"
                      onClick={() => openPlotAction('', 'Plot Enquiry')}
                      className="px-2.5 py-1 bg-[#20B7D5] text-[#0D2136] font-semibold rounded-[2px] cursor-pointer"
                    >
                      Request Layout Brief
                    </button>
                  </div>
                )}
                <VenturePlotExplorer
                  ventureName={project.title}
                  initialAnchor={anchor}
                  defaultMode={defaultMapMode}
                  rawPlots={gisPlots}
                  roads={(gisData?.ventureGeo?.roads || []) as VentureRoad[]}
                  parks={(gisData?.ventureGeo?.parks || []) as VenturePark[]}
                  amenities={(gisData?.ventureGeo?.amenities || []) as VentureAmenity[]}
                  ventureBounds={gisData?.ventureGeo?.ventureBounds || null}
                  selectedPlotNumber={selectedPlotNo}
                  onSelectPlotNumber={(num) => setSelectedPlotNo(num)}
                  onEnquirePlot={(gp) => openPlotAction(gp.plotNumber, 'Plot Enquiry')}
                  onScheduleSiteVisit={(gp) => openPlotAction(gp.plotNumber, 'Site Visit')}
                  heightClass="h-full min-h-[380px]"
                />
              </Suspense>
            )}
          </div>

          {/* Slide-Over Pre-Filled Enquiry / Site Visit Panel */}
          {enquiryOpen && (
            <aside
              aria-label="Plot Enquiry Form Panel"
              className="w-full sm:w-[400px] lg:w-[430px] border-l border-[#E2E8EF] bg-white overflow-y-auto p-5 sm:p-6 shrink-0 z-40 absolute inset-0 sm:static"
            >
              <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-[#E2E8EF]">
                <div>
                  <button
                    type="button"
                    onClick={() => setEnquiryOpen(false)}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1264A0] hover:underline mb-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Map View
                  </button>
                  <h3 className="font-heading text-lg font-semibold text-[#1C2733]">
                    {selectedPlotNo
                      ? `${enquiryType} — Plot ${selectedPlotNo}`
                      : `${enquiryType} — ${project.title}`}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEnquiryOpen(false)}
                  aria-label="Close plot enquiry drawer"
                  className="p-1.5 text-[#55565A] hover:text-[#1C2733] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <EnquiryForm
                defaultProjectSlug={project.slug}
                defaultPlotNumber={selectedPlotNo || ''}
                defaultEnquiryType={enquiryType}
                compact
              />
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
