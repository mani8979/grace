import { Info, Navigation, Globe2, MapPin } from 'lucide-react';
import { computeScaleDisplay } from '../mapConfig';
import {
  useHudTelemetry,
  usePointerCoords,
  useSharedMapState,
} from '../context/SharedMapState';

function formatLatLng(value: number, posHem: string, negHem: string): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0.000000°';
  const dir = num >= 0 ? posHem : negHem;
  return `${Math.abs(num).toFixed(6)}° ${dir}`;
}

function formatAltitude(meters: number): string {
  if (!Number.isFinite(meters)) return '—';
  if (meters >= 1000000) return `${(meters / 1000).toFixed(0).toLocaleString()} km`;
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
}

export function CoordinateBar({ onToggleLegend }: { onToggleLegend: () => void }) {
  const { isAdmin, selectedLocation, isNearPropertyScale } = useSharedMapState();
  const hudTelemetry = useHudTelemetry();
  const pointerCoords = usePointerCoords();

  const activeCoords = pointerCoords || hudTelemetry;
  const zoomDisplay = `${hudTelemetry.zoom.toFixed(2)} (${formatAltitude(hudTelemetry.altitudeMeters)})`;
  const scaleDisplay = computeScaleDisplay(hudTelemetry.zoom, hudTelemetry.lat);

  if (!isAdmin) {
    return (
      <footer
        data-testid="coordinate-bar"
        onWheel={(e) => e.stopPropagation()}
        className="relative z-30 shrink-0 border-t border-white/10 bg-[#0D2136] px-3 sm:px-5 py-1.5 text-[11px] text-slate-200 flex items-center justify-between gap-3"
      >
        <button
          type="button"
          onClick={onToggleLegend}
          className="inline-flex items-center gap-2 rounded-md bg-white/10 px-2.5 py-1 font-semibold text-white transition hover:bg-white/15 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-[#00C853]" />
            <span className="h-2 w-2 rounded-full bg-[#FFD600]" />
            <span className="h-2 w-2 rounded-full bg-[#F44336]" />
          </span>
          <span className="text-[#20B7D5]">Legend</span>
        </button>

        <span className="truncate text-[11px] text-slate-300">
          <span className="sm:hidden">Tap any plot to inspect details</span>
          <span className="hidden sm:inline">Click any plot parcel for dimensions, pricing &amp; availability</span>
        </span>
      </footer>
    );
  }

  return (
    <footer
      data-testid="coordinate-bar"
      onWheel={(e) => e.stopPropagation()}
      className="relative z-30 shrink-0 border-t border-white/10 bg-[#0D2136] px-3 sm:px-4 py-1.5 text-[11px] text-slate-200 flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleLegend}
          className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 font-semibold text-[#20B7D5] transition hover:bg-white/15 cursor-pointer"
        >
          <Info className="h-3 w-3" />
          <span>Legend</span>
        </button>

        <span className="inline-flex items-center gap-1 rounded-md border border-[#20B7D5]/30 bg-[#1264A0]/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-200">
          {isNearPropertyScale ? (
            <>
              <MapPin className="h-3 w-3 text-[#20B7D5]" />
              <span>Scale: {hudTelemetry.scaleKey} · Plot View</span>
            </>
          ) : (
            <>
              <Globe2 className="h-3 w-3 text-[#20B7D5]" />
              <span>Scale: {hudTelemetry.scaleKey} · Earth View</span>
            </>
          )}
        </span>

        <span className="hidden lg:inline-flex items-center gap-1.5 truncate text-slate-400">
          <Navigation className="h-3 w-3 shrink-0 text-[#20B7D5]" />
          <span className="truncate">
            Anchor: <strong className="text-white">{selectedLocation.label}</strong> (
            {formatLatLng(selectedLocation.lat, 'N', 'S')},{' '}
            {formatLatLng(selectedLocation.lng, 'E', 'W')})
          </span>
        </span>
      </div>

      <div className="admin-num flex items-center gap-3 sm:gap-4 text-[11px]">
        <span>
          Zoom: <strong className="text-sky-300">{zoomDisplay}</strong>
        </span>
        <span>
          Lng: <strong className="text-[#20B7D5]">{formatLatLng(activeCoords.lng, 'E', 'W')}</strong>
        </span>
        <span>
          Lat: <strong className="text-[#20B7D5]">{formatLatLng(activeCoords.lat, 'N', 'S')}</strong>
        </span>
        <span className="hidden sm:inline-flex items-center gap-1.5">
          Scale: <strong className="text-amber-300">{scaleDisplay}</strong>
          <span className="inline-block h-1 w-10 border-x border-b border-amber-300" />
        </span>
      </div>
    </footer>
  );
}
