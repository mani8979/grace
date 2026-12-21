import { useEffect, type RefObject, type UIEventHandler } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Maximize2, MessageCircle, RefreshCw, Search, Tag, X } from 'lucide-react';
import type { PlotRecord } from '../data/projects';
import { cleanPublicText } from '../utils/cleanPublicCopy';
import { buildPlotOfferWhatsAppMessage } from '../utils/whatsappOfferMessage';

interface PlotFilterControlsProps {
  plotSearchQuery: string;
  onSearchChange: (value: string) => void;
  plotFilter: string;
  onFilterChange: (value: string) => void;
  plotAvailabilities: string[];
  inputTestId?: string;
}

/** Shared search input and availability filter pills for Plot Information & Register. */
export function PlotFilterControls({
  plotSearchQuery,
  onSearchChange,
  plotFilter,
  onFilterChange,
  plotAvailabilities,
  inputTestId = 'plot-number-search',
}: PlotFilterControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto lg:justify-end">
      <div className="relative w-full sm:w-56">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#708198]" />
        <input
          type="text"
          inputMode="search"
          value={plotSearchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search plot number..."
          aria-label="Search plot number"
          data-testid={inputTestId}
          className="w-full rounded-full border border-[#D4DDE7] bg-[#F7F9FB] pl-8 pr-8 py-1.5 text-[12.5px] text-[#1C2733] placeholder:text-[#708198] focus:border-[#176BA0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#176BA0]/15 transition-all"
        />
        {plotSearchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear plot number search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#708198] hover:text-[#173B70] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {plotAvailabilities.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {['All', ...plotAvailabilities].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => onFilterChange(status)}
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
  );
}

interface SelectedPlotDetailBannerProps {
  plot: PlotRecord;
  ventureTitle: string;
  propertyPageUrl: string;
  getDirectWhatsAppHref: (customMessage?: string) => string;
  onEnquirePlot: (plotNo: string) => void;
  onClear: () => void;
}

/** Detail card displayed above the plot table when a plot row is selected. */
export function SelectedPlotDetailBanner({
  plot,
  ventureTitle,
  propertyPageUrl,
  getDirectWhatsAppHref,
  onEnquirePlot,
  onClear,
}: SelectedPlotDetailBannerProps) {
  return (
    <div
      role="region"
      aria-label={`Selected Plot ${plot.plotNo} Details`}
      className="rounded-xl border border-[#176BA0]/35 bg-[#F5F9FC] p-4 space-y-3 shadow-xs shrink-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-heading text-[16px] font-bold text-[#173B70]">
              Plot {plot.plotNo}
            </span>
            <span className="rounded-full bg-white border border-[#D4DDE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#1264A0]">
              {plot.availability}
            </span>
            {(plot.offerTag || plot.offerDetails) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                <Tag className="w-3 h-3 text-amber-700" />
                <span>{plot.offerTag || 'Plot Offer'}</span>
              </span>
            )}
          </div>
          <p className="text-[12.5px] text-[#55565A]">
            {plot.dimensions} · {plot.areaSqYds} · {plot.facing} Facing · {plot.priceNote}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {plot.availability === 'Available' && (
            <button
              type="button"
              onClick={() => onEnquirePlot(plot.plotNo)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1264A0] hover:bg-[#173B70] px-3 py-1.5 text-[12px] font-semibold text-white cursor-pointer"
            >
              Enquire Plot
            </button>
          )}
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear selected plot"
            className="p-1.5 rounded-lg border border-[#D4DDE7] bg-white text-[#55565A] hover:text-[#1C2733] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {(plot.offerTag || plot.offerDetails) && (
        <div className="rounded-lg border border-amber-300 bg-amber-50/90 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-amber-950">
          <div>
            <span className="inline-flex items-center gap-1 font-bold text-amber-900">
              <Tag className="w-3.5 h-3.5 text-amber-700" />
              {plot.offerTag || 'Special Offer for This Plot'}:
            </span>{' '}
            <span>
              {plot.offerDetails || `Special offer available on Plot ${plot.plotNo}.`}
            </span>
          </div>
          <a
            href={getDirectWhatsAppHref(
              buildPlotOfferWhatsAppMessage({
                ventureTitle,
                plotNumber: plot.plotNo,
                areaLabel: plot.areaSqYds,
                dimensions: plot.dimensions,
                facing: plot.facing,
                offerTag: plot.offerTag,
                offerDetails: plot.offerDetails,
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
  );
}

interface PlotRegisterTableProps {
  plots: PlotRecord[];
  selectedPlotNo: string;
  onSelectPlot: (plotNo: string) => void;
  onEnquirePlot: (plotNo: string) => void;
  scrollRef?: RefObject<HTMLDivElement | null>;
  onScroll?: UIEventHandler<HTMLDivElement>;
  scrollClassName?: string;
}

function getAvailabilityTextCls(availability: PlotRecord['availability']): string {
  switch (availability) {
    case 'Available':
      return 'text-[#1264A0]';
    case 'Sold':
      return 'text-red-700';
    case 'Registered':
      return 'text-blue-700';
    default:
      return 'text-amber-700';
  }
}

function getAvailabilityBadgeCls(availability: PlotRecord['availability']): string {
  switch (availability) {
    case 'Available':
      return 'text-[#1264A0] bg-[#DDF5FA]/50 border-[#1264A0]/20';
    case 'Sold':
      return 'text-red-700 bg-red-50 border-red-200';
    case 'Registered':
      return 'text-blue-700 bg-blue-50 border-blue-200';
    default:
      return 'text-amber-700 bg-amber-50 border-amber-200';
  }
}

/** Shared tabular register displaying plots cleanly across mobile cards and desktop table. */
export function PlotRegisterTable({
  plots,
  selectedPlotNo,
  onSelectPlot,
  onEnquirePlot,
  scrollRef,
  onScroll,
  scrollClassName = 'overflow-x-hidden md:overflow-x-auto',
}: PlotRegisterTableProps) {
  return (
    <div ref={scrollRef} onScroll={onScroll} className={scrollClassName}>
      {/* Mobile stacked layout: displays all plot attributes cleanly with zero side scroll */}
      <div className="md:hidden divide-y divide-[#E2E8EF]">
        {plots.map((row) => {
          const isSelected = selectedPlotNo === row.plotNo;
          return (
            <div
              key={row.plotNo}
              data-testid="plot-register-mobile-card"
              onClick={() => onSelectPlot(row.plotNo)}
              className={`p-3.5 space-y-2.5 transition-colors cursor-pointer ${
                isSelected ? 'bg-sky-50' : 'hover:bg-[#F7F9FB]/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="font-heading text-[14px] font-bold text-[#173B70]">
                    Plot {row.plotNo}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold border ${getAvailabilityBadgeCls(
                      row.availability
                    )}`}
                  >
                    {row.availability}
                  </span>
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

                {row.availability === 'Available' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEnquirePlot(row.plotNo);
                    }}
                    className="shrink-0 rounded-lg bg-[#1264A0] hover:bg-[#173B70] px-2.5 py-1 font-heading text-[11.5px] font-semibold text-white transition-colors cursor-pointer"
                  >
                    Enquire
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                <div className="min-w-0">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#708198]">
                    Dimensions
                  </span>
                  <span className="block text-[#1C2733] font-medium break-words">
                    {row.dimensions || '—'}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#708198]">
                    Area (Sq. Yds.)
                  </span>
                  <span className="block text-[#1C2733] font-medium break-words">
                    {row.areaSqYds || '—'}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#708198]">
                    Facing
                  </span>
                  <span className="block text-[#1C2733] font-medium break-words">
                    {row.facing || '—'}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#708198]">
                    Pricing
                  </span>
                  <span className="block text-[#1C2733] font-medium break-words">
                    {row.priceNote || '—'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tablet / Desktop table */}
      <table className="hidden md:table w-full text-left border-collapse text-[13px]">
        <thead className="sticky top-0 z-10 bg-[#F5F7FA] shadow-[inset_0_-1px_0_#E2E8EF]">
          <tr className="text-[#173B70]">
            <th className="py-3 px-3 lg:px-4 font-heading font-semibold">Plot No.</th>
            <th className="py-3 px-3 lg:px-4 font-heading font-semibold">Dimensions</th>
            <th className="py-3 px-3 lg:px-4 font-heading font-semibold">Area (Sq. Yds.)</th>
            <th className="py-3 px-3 lg:px-4 font-heading font-semibold">Facing</th>
            <th className="py-3 px-3 lg:px-4 font-heading font-semibold">Availability</th>
            <th className="py-3 px-3 lg:px-4 font-heading font-semibold">Pricing</th>
            <th className="py-3 px-3 lg:px-4 font-heading font-semibold text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2E8EF]">
          {plots.map((row) => (
            <tr
              key={row.plotNo}
              onClick={() => onSelectPlot(row.plotNo)}
              className={`transition-colors cursor-pointer ${
                selectedPlotNo === row.plotNo ? 'bg-sky-50' : 'hover:bg-[#F7F9FB]/70'
              }`}
            >
              <td className="py-3 px-3 lg:px-4 font-semibold text-[#1C2733]">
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
              <td className="py-3 px-3 lg:px-4 text-[#55565A]">{row.dimensions}</td>
              <td className="py-3 px-3 lg:px-4 text-[#55565A]">{row.areaSqYds}</td>
              <td className="py-3 px-3 lg:px-4 text-[#55565A]">{row.facing}</td>
              <td className="py-3 px-3 lg:px-4 font-medium">
                <span className={getAvailabilityTextCls(row.availability)}>
                  {row.availability}
                </span>
              </td>
              <td className="py-3 px-3 lg:px-4 text-[#55565A]">{row.priceNote}</td>
              <td className="py-3 px-3 lg:px-4 text-right">
                {row.availability === 'Available' ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEnquirePlot(row.plotNo);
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
  );
}

interface PlotRegisterModalProps {
  open: boolean;
  projectTitle: string;
  projectSlug: string;
  propertyPageUrl: string;
  totalPlotsCount: number;
  plotInventoryNote?: string;
  visiblePlots: PlotRecord[];
  plotAvailabilities: string[];
  plotSearchQuery: string;
  onSearchChange: (value: string) => void;
  plotFilter: string;
  onFilterChange: (value: string) => void;
  selectedPlotNo: string;
  selectedTablePlot: PlotRecord | null;
  onSelectPlot: (plotNo: string) => void;
  onEnquirePlot: (plotNo: string) => void;
  getDirectWhatsAppHref: (customMessage?: string) => string;
  onClose: () => void;
}

/** Full-screen popup displaying the complete Plot Information & Register table with an X close control. */
export function PlotRegisterModal({
  open,
  projectTitle,
  projectSlug,
  propertyPageUrl,
  totalPlotsCount,
  plotInventoryNote,
  visiblePlots,
  plotAvailabilities,
  plotSearchQuery,
  onSearchChange,
  plotFilter,
  onFilterChange,
  selectedPlotNo,
  selectedTablePlot,
  onSelectPlot,
  onEnquirePlot,
  getDirectWhatsAppHref,
  onClose,
}: PlotRegisterModalProps) {
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const cleanNote = cleanPublicText(plotInventoryNote);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${projectTitle} — Plot Information & Register`}
      data-testid="plot-register-modal"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/75 p-2 sm:p-5 lg:p-6 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative flex h-[92dvh] sm:h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-[#E2E8EF]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header with Clear X Return Button */}
        <div className="flex items-center justify-between gap-3 bg-[#173B70] px-4 py-3 sm:px-6 sm:py-3.5 text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 text-[#DDF5FA]">
              <Maximize2 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#DDF5FA]/90 truncate">
                {projectTitle} · {totalPlotsCount} {totalPlotsCount === 1 ? 'Plot' : 'Plots'}
              </p>
              <h3 className="font-heading text-[16px] sm:text-[19px] font-bold text-white truncate">
                Plot Information &amp; Register
              </h3>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-plot-register-modal"
            onClick={onClose}
            aria-label="Close plot register popup"
            title="Close popup"
            className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & Search Toolbar */}
        {totalPlotsCount > 0 && (
          <div className="border-b border-[#E2E8EF] bg-[#F7F9FB] px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <PlotFilterControls
              plotSearchQuery={plotSearchQuery}
              onSearchChange={onSearchChange}
              plotFilter={plotFilter}
              onFilterChange={onFilterChange}
              plotAvailabilities={plotAvailabilities}
              inputTestId="modal-plot-number-search"
            />
            <span className="text-[12px] font-medium text-[#55565A]">
              Showing <strong className="text-[#173B70]">{visiblePlots.length}</strong> of{' '}
              <strong className="text-[#173B70]">{totalPlotsCount}</strong> plots
            </span>
          </div>
        )}

        {/* Popup Main Content */}
        <div className="flex-1 min-h-0 flex flex-col gap-3 p-3 sm:p-5 overflow-hidden bg-white">
          {cleanNote && (
            <p className="text-[13px] text-[#55565A] bg-[#F7F9FB] border-l-2 border-[#20B7D5] px-3.5 py-2.5 rounded-r-lg shrink-0">
              {cleanNote}
            </p>
          )}

          {totalPlotsCount === 0 ? (
            <div className="rounded-xl bg-[#F7F9FB] border border-[#E2E8EF] p-6 flex flex-wrap items-center justify-between gap-4 text-[13.5px] text-[#55565A]">
              <span>
                Plot-by-plot dimensions, facing, and pricing details are available directly from
                our Visakhapatnam desk.
              </span>
              <Link
                to={`/contact?intent=plot-enquiry&project=${encodeURIComponent(projectSlug)}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 font-heading text-[13px] font-semibold text-[#1264A0] hover:text-[#173B70]"
              >
                <span>Request Plot Availability</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : visiblePlots.length === 0 ? (
            <div className="rounded-xl bg-[#F7F9FB] border border-[#E2E8EF] p-6 flex flex-wrap items-center justify-between gap-4 text-[13.5px] text-[#55565A]">
              <span>
                No plots match{' '}
                {plotSearchQuery.trim() ? (
                  <>
                    plot number <strong className="text-[#173B70]">"{plotSearchQuery.trim()}"</strong>
                  </>
                ) : (
                  'your selected filter'
                )}
                .
              </span>
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onFilterChange('All');
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#176BA0]/35 bg-white hover:bg-[#173B70] hover:text-white px-4 py-1.5 font-heading text-[12.5px] font-semibold text-[#173B70] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Show All Plots</span>
              </button>
            </div>
          ) : (
            <>
              {selectedTablePlot && (
                <SelectedPlotDetailBanner
                  plot={selectedTablePlot}
                  ventureTitle={projectTitle}
                  propertyPageUrl={propertyPageUrl}
                  getDirectWhatsAppHref={getDirectWhatsAppHref}
                  onEnquirePlot={onEnquirePlot}
                  onClear={() => onSelectPlot('')}
                />
              )}

              <div className="flex-1 min-h-0 rounded-xl border border-[#E2E8EF] overflow-hidden bg-white flex flex-col">
                <PlotRegisterTable
                  plots={visiblePlots}
                  selectedPlotNo={selectedPlotNo}
                  onSelectPlot={onSelectPlot}
                  onEnquirePlot={onEnquirePlot}
                  scrollClassName="flex-1 min-h-0 overflow-y-auto overflow-x-hidden md:overflow-auto overscroll-contain"
                />
              </div>
            </>
          )}
        </div>

        {/* Footer Return Bar */}
        <div className="border-t border-[#E2E8EF] bg-[#F7F9FB] px-4 py-2.5 sm:px-6 flex items-center justify-between gap-3 text-[12px] text-[#55565A] shrink-0">
          <span>
            {totalPlotsCount > 0
              ? `Displaying all ${visiblePlots.length} matching plots · Click any row for plot summary`
              : 'Press Esc or click × to return to the property page'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DDE7] bg-white hover:bg-[#EEF4FA] px-3 py-1 font-heading text-[12px] font-semibold text-[#173B70] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        </div>
      </div>
    </div>
  );
}
