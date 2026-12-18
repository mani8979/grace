import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Compass,
  MapPin,
  Maximize2,
  Navigation,
  Tag,
  MessageCircle,
  X,
} from 'lucide-react';
import type { GisPlot } from '../../gis/types';
import { formatAreaSqYards, formatINR } from '../../gis/utils/formatters';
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
  contained?: boolean;
}

const STATUS_BADGE: Record<
  string,
  { label: string; bg: string; dot: string }
> = {
  available: {
    label: 'Available',
    bg: 'bg-[#00C853]/15 border-[#00C853]/40 text-[#4ADE80]',
    dot: 'bg-[#00C853]',
  },
  booked: {
    label: 'Booked',
    bg: 'bg-[#FFD600]/15 border-[#FFD600]/40 text-[#FDE047]',
    dot: 'bg-[#FFD600]',
  },
  sold: {
    label: 'Sold',
    bg: 'bg-[#F44336]/15 border-[#F44336]/40 text-[#F87171]',
    dot: 'bg-[#F44336]',
  },
  registered: {
    label: 'Registered',
    bg: 'bg-[#2196F3]/15 border-[#2196F3]/40 text-[#60A5FA]',
    dot: 'bg-[#2196F3]',
  },
  reserved: {
    label: 'Reserved',
    bg: 'bg-[#FF9800]/15 border-[#FF9800]/40 text-[#FB923C]',
    dot: 'bg-[#FF9800]',
  },
  blocked: {
    label: 'Blocked',
    bg: 'bg-white/10 border-white/25 text-white/75',
    dot: 'bg-slate-400',
  },
};

export function HomePlotDetailDrawer({
  plot,
  ventureTitle = 'GRACE SRK Venture',
  ventureSlug,
  onClose,
  onReturnToVenture,
  onEnquirePlot,
  contained = false,
}: HomePlotDetailDrawerProps) {
  const waCtx = useOptionalWhatsApp();

  if (!plot) return null;

  const badge = STATUS_BADGE[plot.status] || STATUS_BADGE.available;
  const centroidLng = plot.anchorCentroid?.[0] ?? plot.centroid?.[0] ?? null;
  const centroidLat = plot.anchorCentroid?.[1] ?? plot.centroid?.[1] ?? null;
  const priceLabel =
    plot.priceINR && plot.priceINR > 0
      ? formatINR(plot.priceINR)
      : plot.priceDisplay || 'Price on Request';
  const areaDisplay = formatAreaSqYards(plot.areaSqYards, plot.unit || 'sq. yd.');
  const sqFt =
    plot.unit === 'sq. ft.'
      ? Math.round(plot.areaSqYards)
      : Math.round((plot.areaSqYards || 0) * 9);

  return (
    <aside
      className={`pointer-events-auto z-30 w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-white/15 bg-[#050505]/90 p-5 text-white shadow-[0_24px_60px_rgba(0,0,0,0.75)] backdrop-blur-xl transition-all duration-300 ${
        contained
          ? 'absolute bottom-4 right-4 sm:bottom-auto sm:right-6 sm:top-20'
          : 'fixed bottom-4 right-4 sm:bottom-auto sm:right-14 sm:top-28'
      }`}
      aria-label={`Plot ${plot.plotNumber} Details`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#31C6E8]">
            {ventureTitle}
          </span>
          <h2 className="mt-1 font-display text-3xl font-semibold text-white">
            Plot {plot.plotNumber}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close plot details"
          className="rounded-full border border-white/15 p-1.5 text-white/70 transition hover:border-white/40 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Availability Pill & Plot Offer Tag */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${badge.bg}`}
        >
          <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
          {plot.availabilityStatus || badge.label}
        </span>
        {(plot.offerTag || plot.offerDetails) && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-300">
            <Tag className="h-3 w-3 shrink-0" />
            <span>{plot.offerTag || 'Plot Offer'}</span>
          </span>
        )}
      </div>

      {(plot.offerTag || plot.offerDetails) && (() => {
        const plotPageUrl =
          typeof window !== 'undefined'
            ? ventureSlug
              ? `${window.location.origin}/properties/${ventureSlug}`
              : window.location.href
            : '';
        const msg = buildPlotOfferWhatsAppMessage({
          ventureTitle: ventureTitle || 'Visakhapatnam Layout',
          plotNumber: plot.plotNumber,
          areaLabel: areaDisplay,
          dimensions: plot.dimensions,
          facing: plot.facing,
          offerTag: plot.offerTag,
          offerDetails: plot.offerDetails,
          pageUrl: plotPageUrl,
        });
        const waHref = waCtx ? waCtx.getDirectWhatsAppHref(msg) : formatDirectWhatsAppHref(null, msg);
        return (
          <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2.5 text-xs space-y-2">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <Tag className="h-3 w-3 shrink-0" />
                <span>{plot.offerTag || 'Special Offer for This Plot'}</span>
              </div>
              {plot.offerDetails && (
                <p className="mt-1 text-amber-100 leading-relaxed">{plot.offerDetails}</p>
              )}
            </div>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1264A0] hover:bg-[#176BA0] px-3 py-1.5 text-[11px] font-semibold text-white transition"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#DDF5FA]" />
              <span>Enquire About Offer</span>
            </a>
          </div>
        );
      })()}

      {/* Specifications Grid */}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/55">
            <Maximize2 className="h-3 w-3 text-[#31C6E8]" />
            Dimensions
          </div>
          <div className="mt-1 text-sm font-semibold text-white">
            {plot.dimensions || 'Verified Layout'}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/55">
            <MapPin className="h-3 w-3 text-[#31C6E8]" />
            Plot Area
          </div>
          <div className="mt-1 text-sm font-semibold text-white">{areaDisplay}</div>
          {sqFt > 0 && (
            <div className="text-[11px] text-white/55">{sqFt.toLocaleString()} sq.ft</div>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/55">
            <Compass className="h-3 w-3 text-[#31C6E8]" />
            Facing
          </div>
          <div className="mt-1 text-sm font-semibold text-white">
            {plot.facing || 'East'}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/55">
            <Navigation className="h-3 w-3 text-[#31C6E8]" />
            Avenue Width
          </div>
          <div className="mt-1 text-sm font-semibold text-white">
            {plot.roadWidthFt ? `${plot.roadWidthFt} ft Road` : 'Internal Road'}
          </div>
        </div>
      </div>

      {/* Price / Tariff & Geodetic Anchor */}
      <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs">
        <div className="text-[10px] uppercase tracking-wider text-white/50">Valuation / Tariff</div>
        <div className="mt-0.5 font-medium text-white/90">{priceLabel}</div>
        {centroidLat !== null && centroidLng !== null && (
          <div className="mt-1 font-mono text-[10px] text-white/45">
            Centroid: {centroidLat.toFixed(6)}° N, {centroidLng.toFixed(6)}° E
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="mt-4 flex flex-col gap-2">
        {plot.status !== 'sold' && (
          <button
            type="button"
            onClick={() => onEnquirePlot(plot)}
            className="w-full rounded-xl bg-[#142F80] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-[#1a3ca1] focus:outline-none focus:ring-2 focus:ring-[#31C6E8]"
          >
            Enquire About Plot {plot.plotNumber}
          </button>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onReturnToVenture}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white/85 transition hover:border-[#31C6E8]/60 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#31C6E8]" />
            Venture View
          </button>
          {ventureSlug && (
            <Link
              to={`/properties/${ventureSlug}`}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-[#7DD3FC] transition hover:border-[#31C6E8]/60 hover:text-white"
            >
              <span>Full Page</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}
