import { useState } from 'react';
import {
  X,
  Compass,
  Maximize,
  Ruler,
  Route,
  PhoneCall,
  Calendar,
  ChevronUp,
  ChevronDown,
  Home,
  Edit3,
  Trash2,
  Tag,
  MessageCircle,
} from 'lucide-react';
import { GisPlot } from '../types';
import { useOptionalWhatsApp } from '../../components/WhatsAppWidget';
import {
  buildPlotOfferWhatsAppMessage,
  formatDirectWhatsAppHref,
} from '../../utils/whatsappOfferMessage';
import {
  formatINR,
  formatAreaSqYards,
  formatPricePerSqYard,
  getStatusMeta,
} from '../utils/formatters';
import { getExternalImageCrossOrigin } from '../../utils/responsiveImage';

function SpecTile({
  icon: Icon,
  label,
  value,
  compact = false,
}: {
  icon: typeof Compass;
  label: string;
  value: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border border-slate-200/80 bg-white ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
      }`}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
        <Icon className="w-3.5 h-3.5 text-[#1264A0] shrink-0" />
        <span>{label}</span>
      </div>
      <div className="admin-num text-xs sm:text-sm font-bold text-slate-900 mt-1 truncate">
        {value}
      </div>
    </div>
  );
}

export function PlotDetailsPanel({
  plot,
  ventureName,
  onClose,
  onOpenEnquiry,
  onScheduleSiteVisit,
  onFocusPlot,
  isAdmin = false,
  onAdminEditPlot,
  onAdminDeletePlot,
  hideMobile = false,
}: {
  plot: GisPlot | null;
  ventureName?: string;
  onClose: () => void;
  onOpenEnquiry?: (plot: GisPlot) => void;
  onScheduleSiteVisit?: (plot: GisPlot) => void;
  onFocusPlot?: (plot: GisPlot) => void;
  isAdmin?: boolean;
  onAdminEditPlot?: (plot: GisPlot) => void;
  onAdminDeletePlot?: (plot: GisPlot) => void;
  hideMobile?: boolean;
}) {
  const [mobileExpanded, setMobileExpanded] = useState(true);
  const whatsappCtx = useOptionalWhatsApp();

  if (!plot) return null;

  const statusMeta = getStatusMeta(plot.status);
  const isAvailable = String(plot.status).toLowerCase() === 'available';
  const hasOffer = Boolean(
    (plot.offerTag && plot.offerTag.trim()) || (plot.offerDetails && plot.offerDetails.trim())
  );
  const plotOfferWaMsg = hasOffer
    ? buildPlotOfferWhatsAppMessage({
        ventureTitle: ventureName,
        plotNumber: plot.plotNumber,
        areaLabel: formatAreaSqYards(plot.areaSqYards, plot.unit),
        dimensions: plot.dimensions,
        facing: plot.facing,
        offerTag: plot.offerTag,
        offerDetails: plot.offerDetails,
        pageUrl: typeof window !== 'undefined' ? window.location.href : '',
      })
    : '';
  const plotOfferWaHref = hasOffer
    ? whatsappCtx
      ? whatsappCtx.getDirectWhatsAppHref(plotOfferWaMsg)
      : formatDirectWhatsAppHref(null, plotOfferWaMsg)
    : '';

  return (
    <>
      <aside
        aria-label={`Details for Plot ${plot.plotNumber}`}
        onWheel={(e) => e.stopPropagation()}
        className="hidden lg:flex flex-col w-[325px] max-h-full bg-white/98 border border-[#E2E8EF] rounded-2xl shadow-2xl overflow-hidden pointer-events-auto"
      >
        <div className="px-4 pt-3.5 pb-3 border-b border-slate-100 bg-gradient-to-br from-[#F7F9FB] via-white to-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-sky-100 text-[#1264A0]">
                  <Home className="w-3 h-3" />
                  Plot Parcel
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.badgeBg} ${statusMeta.badgeText} ${statusMeta.badgeBorder}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
                {(plot.offerTag || plot.offerDetails) && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-amber-300 bg-amber-50 text-amber-900">
                    <Tag className="w-2.5 h-2.5 text-amber-700" />
                    {plot.offerTag || 'Special Offer'}
                  </span>
                )}
              </div>
              {ventureName && (
                <p className="text-[11px] font-semibold text-[#1264A0] mb-0.5 truncate max-w-[230px]">
                  {ventureName}
                </p>
              )}
              <h3 className="font-heading text-xl font-bold text-slate-900 tracking-tight">
                Plot {plot.plotNumber}
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close plot details"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          data-testid="plot-details-scroll"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3"
        >
          {hasOffer && (
            <div className="rounded-xl border border-amber-300 bg-amber-50/90 px-3.5 py-2.5 space-y-2">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-900">
                  <Tag className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>{plot.offerTag || 'Special Offer for This Plot'}</span>
                </div>
                {plot.offerDetails && (
                  <p className="text-[12px] text-amber-950/90 leading-relaxed">{plot.offerDetails}</p>
                )}
              </div>
              {!isAdmin && plotOfferWaHref && (
                <a
                  href={plotOfferWaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#173B70] hover:bg-[#176BA0] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#DDF5FA]" />
                  <span>Enquire About Offer</span>
                </a>
              )}
            </div>
          )}

          <div className="rounded-xl bg-[#164B78] text-white p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                Listed Price
              </div>
              <div className="admin-num text-xl font-bold tracking-tight mt-0.5">
                {plot.priceDisplay || formatINR(plot.priceINR)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-sky-200/80">Rate</div>
              <div className="admin-num text-xs font-semibold text-sky-100 mt-0.5">
                {formatPricePerSqYard(plot.priceINR, plot.areaSqYards)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <SpecTile
              icon={Maximize}
              label="Plot Area"
              value={formatAreaSqYards(plot.areaSqYards, plot.unit)}
            />
            <SpecTile icon={Ruler} label="Dimensions" value={plot.dimensions || '—'} />
            <SpecTile icon={Compass} label="Facing" value={`${plot.facing} Facing`} />
            <SpecTile icon={Route} label="Road Width" value={`${plot.roadWidthFt || 20} ft Road`} />
          </div>

          {plot.imageUrl && (
            <div className="rounded-xl overflow-hidden border border-[#E2E8EF] bg-[#F7F9FB]">
              <img
                src={plot.imageUrl}
                alt={`Plot ${plot.plotNumber}`}
                crossOrigin={getExternalImageCrossOrigin(plot.imageUrl)}
                className="w-full h-32 object-cover"
              />
            </div>
          )}

          {plot.description && (
            <div className="rounded-lg bg-[#F7F9FB] border border-[#E2E8EF] px-3 py-2 text-[11px] text-slate-600">
              {plot.description}
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
            <span>Status: {statusMeta.label}</span>
            <button
              type="button"
              onClick={() => onFocusPlot?.(plot)}
              className="font-semibold text-[#1264A0] hover:underline cursor-pointer"
            >
              Zoom to Plot
            </button>
          </div>
        </div>

        <div className="p-3.5 border-t border-slate-100 bg-white shrink-0">
          {isAdmin ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onAdminEditPlot?.(plot)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#1264A0] hover:bg-[#164B78] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow transition cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Plot {plot.plotNumber}
              </button>
              {onAdminDeletePlot && (
                <button
                  type="button"
                  onClick={() => onAdminDeletePlot(plot)}
                  title={`Delete Plot ${plot.plotNumber}`}
                  aria-label={`Delete Plot ${plot.plotNumber}`}
                  className="py-2.5 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          ) : isAvailable ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onOpenEnquiry?.(plot)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1264A0] hover:bg-[#164B78] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow transition cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Enquire About This Plot
              </button>
              {onScheduleSiteVisit && (
                <button
                  type="button"
                  onClick={() => onScheduleSiteVisit(plot)}
                  className="w-full py-2 px-4 rounded-xl border border-[#1264A0] bg-white hover:bg-[#F7F9FB] text-[#1264A0] font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Schedule a Site Visit
                </button>
              )}
            </div>
          ) : (
            <div className="text-center py-2 px-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-medium">
              Plot {plot.plotNumber} is currently marked {statusMeta.label}
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Overlay Card */}
      {!hideMobile && (
      <div
        aria-label={`Mobile details for Plot ${plot.plotNumber}`}
        onWheel={(e) => e.stopPropagation()}
        className="lg:hidden absolute inset-x-2 bottom-2.5 z-30 pointer-events-auto"
      >
        <div className="bg-white/98 border border-[#E2E8EF] rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                {ventureName && (
                  <p className="text-[10px] font-semibold text-[#1264A0] truncate">{ventureName}</p>
                )}
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <h3 className="font-heading text-base font-bold text-slate-900 truncate">
                    Plot {plot.plotNumber}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusMeta.badgeBg} ${statusMeta.badgeText} ${statusMeta.badgeBorder}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                    {statusMeta.label}
                  </span>
                  {(plot.offerTag || plot.offerDetails) && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-amber-300 bg-amber-50 text-amber-900">
                      <Tag className="w-2.5 h-2.5 text-amber-700" />
                      {plot.offerTag || 'Offer'}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMobileExpanded((prev) => !prev)}
                  aria-label="Toggle plot sheet"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  {mobileExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close plot details"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between mt-1 text-xs">
              <span className="admin-num font-bold text-[#1264A0]">
                {plot.priceDisplay || formatINR(plot.priceINR)}
              </span>
              <span className="admin-num text-slate-600">
                {formatAreaSqYards(plot.areaSqYards, plot.unit)} • {plot.dimensions}
              </span>
            </div>
          </div>

          {mobileExpanded && (
            <div className="px-3.5 py-2.5 space-y-2">
              {hasOffer && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-950 space-y-1.5">
                  <div>
                    <span className="inline-flex items-center gap-1 font-bold text-amber-900">
                      <Tag className="w-3 h-3 text-amber-700" />
                      {plot.offerTag || 'Plot Offer'}:
                    </span>{' '}
                    <span>{plot.offerDetails || 'Exclusive offer on this plot'}</span>
                  </div>
                  {!isAdmin && plotOfferWaHref && (
                    <a
                      href={plotOfferWaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#173B70] hover:bg-[#176BA0] px-2.5 py-1 text-[10.5px] font-semibold text-white transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-3 h-3 text-[#DDF5FA]" />
                      <span>Enquire About Offer</span>
                    </a>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <SpecTile icon={Compass} label="Facing" value={`${plot.facing} Facing`} compact />
                <SpecTile icon={Route} label="Road" value={`${plot.roadWidthFt || 20} ft`} compact />
              </div>

              {isAdmin ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAdminEditPlot?.(plot)}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#1264A0] text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Plot {plot.plotNumber}
                  </button>
                  {onAdminDeletePlot && (
                    <button
                      type="button"
                      onClick={() => onAdminDeletePlot(plot)}
                      aria-label={`Delete Plot ${plot.plotNumber}`}
                      className="py-2 px-3 rounded-xl border border-red-200 bg-red-50 text-red-700 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              ) : isAvailable ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenEnquiry?.(plot)}
                    className="w-full py-2 px-3 rounded-xl bg-[#1264A0] text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    Enquire About This Plot
                  </button>
                  {onScheduleSiteVisit && (
                    <button
                      type="button"
                      onClick={() => onScheduleSiteVisit(plot)}
                      className="w-full py-2 px-3 rounded-xl border border-[#1264A0] bg-white text-[#1264A0] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      Schedule a Site Visit
                    </button>
                  )}
                </div>
              ) : (
                <div className="text-center py-2 px-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-medium">
                  Plot {plot.plotNumber} is currently marked {statusMeta.label}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}
    </>
  );
}
