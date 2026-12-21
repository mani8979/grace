import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { notifyRouteLeaving, preloadRouteForPath } from '../../utils/routePreload';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Compass,
  Home,
  Maximize,
  MessageCircle,
  PhoneCall,
  Route,
  Ruler,
  Tag,
  X,
} from 'lucide-react';
import type { GisPlot } from '../../gis/types';
import {
  formatAreaSqYards,
  formatINR,
  formatPricePerSqYard,
  getStatusMeta,
} from '../../gis/utils/formatters';
import { getExternalImageCrossOrigin } from '../../utils/responsiveImage';
import { useOptionalWhatsApp } from '../WhatsAppWidget';
import {
  buildPlotOfferWhatsAppMessage,
  formatDirectWhatsAppHref,
} from '../../utils/whatsappOfferMessage';

interface HomePlotDetailDrawerProps {
  plot: GisPlot | null;
  ventureTitle?: string;
  ventureSlug?: string;
  onClose: () => void;
  onReturnToVenture: () => void;
  onEnquirePlot: (plot: GisPlot) => void;
  onScheduleSiteVisit?: (plot: GisPlot) => void;
  contained?: boolean;
}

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

export function HomePlotDetailDrawer({
  plot,
  ventureTitle = 'GRACE SRK Venture',
  ventureSlug,
  onClose,
  onReturnToVenture,
  onEnquirePlot,
  onScheduleSiteVisit,
  contained = false,
}: HomePlotDetailDrawerProps) {
  const waCtx = useOptionalWhatsApp();
  const [mobileExpanded, setMobileExpanded] = useState(true);

  useEffect(() => {
    setMobileExpanded(true);
  }, [plot?.plotNumber]);

  if (!plot) return null;

  const statusMeta = getStatusMeta(plot.status);
  const isAvailable = String(plot.status).toLowerCase() === 'available';
  const hasOffer = Boolean(
    (plot.offerTag && plot.offerTag.trim()) || (plot.offerDetails && plot.offerDetails.trim())
  );
  const priceLabel =
    plot.priceINR && plot.priceINR > 0
      ? formatINR(plot.priceINR)
      : plot.priceDisplay || 'Price on Request';
  const areaDisplay = formatAreaSqYards(plot.areaSqYards, plot.unit || 'sq. yd.');
  const rawFacing = (plot.facing || 'East').trim();
  const facingLabel = /facing/i.test(rawFacing) ? rawFacing : `${rawFacing} Facing`;
  const roadLabel = plot.roadWidthFt ? `${plot.roadWidthFt} ft` : 'Internal Road';
  const roadDesktopLabel = plot.roadWidthFt ? `${plot.roadWidthFt} ft Road` : 'Internal Road';

  const plotPageUrl =
    typeof window !== 'undefined'
      ? ventureSlug
        ? `${window.location.origin}/properties/${ventureSlug}`
        : window.location.href
      : '';
  const plotOfferWaMsg = hasOffer
    ? buildPlotOfferWhatsAppMessage({
        ventureTitle: ventureTitle || 'Visakhapatnam Layout',
        plotNumber: plot.plotNumber,
        areaLabel: areaDisplay,
        dimensions: plot.dimensions,
        facing: plot.facing,
        offerTag: plot.offerTag,
        offerDetails: plot.offerDetails,
        pageUrl: plotPageUrl,
      })
    : '';
  const plotOfferWaHref = hasOffer
    ? waCtx
      ? waCtx.getDirectWhatsAppHref(plotOfferWaMsg)
      : formatDirectWhatsAppHref(null, plotOfferWaMsg)
    : '';

  const siteVisitHref = `/contact?intent=site-visit${
    ventureSlug ? `&project=${encodeURIComponent(ventureSlug)}` : ''
  }${plot.plotNumber ? `&plot=${encodeURIComponent(plot.plotNumber)}` : ''}`;

  const renderSiteVisitButton = (compact = false) => {
    const cls = `${
      compact ? 'w-full py-2 px-3' : 'w-full py-2 px-4'
    } rounded-xl border border-[#1264A0] bg-white hover:bg-[#F7F9FB] text-[#1264A0] font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer`;
    if (onScheduleSiteVisit) {
      return (
        <button type="button" onClick={() => onScheduleSiteVisit(plot)} className={cls}>
          <Calendar className="w-3.5 h-3.5" />
          Schedule a Site Visit
        </button>
      );
    }
    return (
      <Link to={siteVisitHref} className={cls}>
        <Calendar className="w-3.5 h-3.5" />
        Schedule a Site Visit
      </Link>
    );
  };

  return (
    <>
      {/* Desktop Light Floating Card */}
      <aside
        aria-label={`Plot ${plot.plotNumber} Details`}
        onWheel={(e) => e.stopPropagation()}
        className={`hidden sm:flex flex-col w-[325px] bg-white/98 border border-[#E2E8EF] rounded-2xl shadow-2xl overflow-hidden pointer-events-auto z-30 text-slate-900 ${
          contained
            ? 'absolute right-6 top-36 max-h-[calc(100%-10.25rem)]'
            : 'fixed right-14 top-36 max-h-[calc(100%-10.5rem)]'
        }`}
      >
        <div className="px-4 pt-3.5 pb-3 border-b border-slate-100 bg-gradient-to-br from-[#F7F9FB] via-white to-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-sky-100 text-[#1264A0]">
                  <Home className="w-3 h-3" />
                  Plot Parcel
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.badgeBg} ${statusMeta.badgeText} ${statusMeta.badgeBorder}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {plot.availabilityStatus || statusMeta.label}
                </span>
                {hasOffer && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-amber-300 bg-amber-50 text-amber-900">
                    <Tag className="w-2.5 h-2.5 text-amber-700" />
                    {plot.offerTag || 'Special Offer'}
                  </span>
                )}
              </div>
              {ventureTitle && (
                <p className="text-[11px] font-semibold text-[#1264A0] mb-0.5 truncate max-w-[230px]">
                  {ventureTitle}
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
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3">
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
              {plotOfferWaHref && (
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
                {priceLabel}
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
            <SpecTile icon={Maximize} label="Plot Area" value={areaDisplay} />
            <SpecTile icon={Ruler} label="Dimensions" value={plot.dimensions || 'Verified Layout'} />
            <SpecTile icon={Compass} label="Facing" value={facingLabel} />
            <SpecTile icon={Route} label="Road Width" value={roadDesktopLabel} />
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
            <button
              type="button"
              onClick={onReturnToVenture}
              className="inline-flex items-center gap-1 font-semibold text-[#1264A0] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              Venture View
            </button>
            {ventureSlug && (
              <Link
                to={`/properties/${ventureSlug}`}
                onMouseEnter={() => preloadRouteForPath(`/properties/${ventureSlug}`, { includeGisExplorer: true })}
                onTouchStart={() => preloadRouteForPath(`/properties/${ventureSlug}`, { includeGisExplorer: true })}
                onClick={() => notifyRouteLeaving()}
                className="inline-flex items-center gap-1 font-semibold text-[#1264A0] hover:underline"
              >
                Full Page
                <ArrowUpRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>

        <div className="p-3.5 border-t border-slate-100 bg-white shrink-0">
          {isAvailable ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onEnquirePlot(plot)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1264A0] hover:bg-[#164B78] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow transition cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Enquire About This Plot
              </button>
              {renderSiteVisitButton(false)}
            </div>
          ) : (
            <div className="text-center py-2 px-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-medium">
              Plot {plot.plotNumber} is currently marked {plot.availabilityStatus || statusMeta.label}
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Light Bottom Overlay Card */}
      <div
        aria-label={`Mobile details for Plot ${plot.plotNumber}`}
        onWheel={(e) => e.stopPropagation()}
        className={`sm:hidden inset-x-2 bottom-2.5 z-30 pointer-events-auto text-slate-900 ${
          contained ? 'absolute' : 'fixed'
        }`}
      >
        <div className="bg-white/98 border border-[#E2E8EF] rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                {ventureTitle && (
                  <p className="text-[10px] font-semibold text-[#1264A0] truncate">
                    {ventureTitle}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <h3 className="font-heading text-base font-bold text-slate-900 truncate">
                    Plot {plot.plotNumber}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusMeta.badgeBg} ${statusMeta.badgeText} ${statusMeta.badgeBorder}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                    {plot.availabilityStatus || statusMeta.label}
                  </span>
                  {hasOffer && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-amber-300 bg-amber-50 text-amber-900">
                      <Tag className="w-2.5 h-2.5 text-amber-700" />
                      {plot.offerTag || 'Offer'}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileExpanded((prev) => !prev)}
                  aria-label="Toggle plot sheet"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  {mobileExpanded ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronUp className="w-4 h-4" />
                  )}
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

            <div className="flex items-center justify-between gap-2 mt-1 text-xs">
              <span className="admin-num font-bold text-[#1264A0] truncate">{priceLabel}</span>
              <span className="admin-num text-slate-600 truncate">
                {areaDisplay}
                {plot.dimensions ? ` • ${plot.dimensions}` : ''}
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
                  {plotOfferWaHref && (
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
                <SpecTile icon={Compass} label="Facing" value={facingLabel} compact />
                <SpecTile icon={Route} label="Road" value={roadLabel} compact />
              </div>

              {isAvailable ? (
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => onEnquirePlot(plot)}
                    className="w-full py-2 px-3 rounded-xl bg-[#1264A0] text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    Enquire About This Plot
                  </button>
                  {renderSiteVisitButton(true)}
                </div>
              ) : (
                <div className="text-center py-2 px-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-medium">
                  Plot {plot.plotNumber} is currently marked {plot.availabilityStatus || statusMeta.label}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
