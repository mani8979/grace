import { useEffect, useMemo, useState } from 'react';
import { Layers, Loader2, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  DEFAULT_OFFICE_LAT,
  DEFAULT_OFFICE_LNG,
  DEFAULT_OFFICE_ZOOM,
} from '../../../lib/officeLocation';

interface VizagOfficeMapProps {
  lat?: number;
  lng?: number;
  zoom?: number;
  markerLabel?: string;
}

/**
 * Renders the Visakhapatnam Office Location using an interactive Google Maps embed
 * (Satellite Hybrid with nearby Google Maps POI labels by default, switchable to Street Map view).
 */
export default function VizagOfficeMap({
  lat = DEFAULT_OFFICE_LAT,
  lng = DEFAULT_OFFICE_LNG,
  zoom = DEFAULT_OFFICE_ZOOM,
  markerLabel = 'Grace SRK Builders & Developers',
}: VizagOfficeMapProps) {
  const initialZoom = useMemo(() => {
    const z = Number.isFinite(zoom) ? Math.round(zoom) : DEFAULT_OFFICE_ZOOM;
    return Math.min(20, Math.max(11, z));
  }, [zoom]);

  const safeLat = Number.isFinite(lat) ? lat : DEFAULT_OFFICE_LAT;
  const safeLng = Number.isFinite(lng) ? lng : DEFAULT_OFFICE_LNG;

  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite'>('satellite');
  const [embedZoom, setEmbedZoom] = useState<number>(initialZoom);
  const [resetNonce, setResetNonce] = useState(0);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  useEffect(() => {
    setEmbedZoom(initialZoom);
  }, [initialZoom, safeLat, safeLng]);

  // Google Maps embed layer parameter: k = Satellite + Labels (Hybrid), m = Road/Street map
  const googleLayerType = mapStyle === 'streets' ? 'm' : 'k';
  const embedSrc = `https://www.google.com/maps?q=${safeLat},${safeLng}&t=${googleLayerType}&z=${embedZoom}&hl=en&output=embed`;

  useEffect(() => {
    setIframeLoaded(false);
  }, [embedSrc, resetNonce]);

  return (
    <div
      data-testid="vizag-office-map"
      className="relative h-full min-h-[290px] sm:min-h-[340px] w-full overflow-hidden rounded-xl border border-[#E2E8EF] bg-[#EEF3F8]"
    >
      {!iframeLoaded && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 bg-[#EEF3F8]/90 text-[13px] font-medium text-[#173B70]">
          <Loader2 className="h-4 w-4 animate-spin text-[#176BA0]" />
          <span>Loading Google Maps...</span>
        </div>
      )}

      <iframe
        key={`${resetNonce}:${embedSrc}`}
        title={`${markerLabel} — Google Maps Location`}
        src={embedSrc}
        onLoad={() => setIframeLoaded(true)}
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className="block h-full min-h-[290px] sm:min-h-[340px] w-full border-0"
      />

      {/* Top-right Layer Toggle */}
      <button
        type="button"
        data-testid="office-map-style-toggle"
        onClick={() => setMapStyle((prev) => (prev === 'streets' ? 'satellite' : 'streets'))}
        aria-label={`Switch map view to ${mapStyle === 'streets' ? 'Satellite' : 'Street'}`}
        className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6E2] bg-white/95 px-3 py-1.5 font-heading text-[11.5px] font-semibold text-[#173B70] shadow-sm backdrop-blur-xs hover:bg-[#DDF5FA] transition-colors cursor-pointer"
      >
        <Layers className="h-3.5 w-3.5 text-[#176BA0]" />
        <span>{mapStyle === 'streets' ? 'Satellite View' : 'Street View'}</span>
      </button>

      {/* Right Zoom & Recenter Controls positioned below layer button so Google footer/crosshair stay unobstructed */}
      <div className="absolute top-14 right-3 z-20 flex flex-col overflow-hidden rounded-lg border border-[#CBD6E2] bg-white/95 shadow-sm backdrop-blur-xs">
        <button
          type="button"
          data-testid="office-map-zoom-in"
          onClick={() => setEmbedZoom((z) => Math.min(21, z + 1))}
          aria-label="Zoom in map"
          className="flex h-8 w-8 items-center justify-center border-b border-[#E2E8EF] text-[#173B70] hover:bg-[#F5F7FA] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-testid="office-map-zoom-out"
          onClick={() => setEmbedZoom((z) => Math.max(10, z - 1))}
          aria-label="Zoom out map"
          className="flex h-8 w-8 items-center justify-center border-b border-[#E2E8EF] text-[#173B70] hover:bg-[#F5F7FA] cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-testid="office-map-reset"
          onClick={() => {
            setMapStyle('satellite');
            setEmbedZoom(initialZoom);
            setResetNonce((n) => n + 1);
          }}
          aria-label="Reset map center"
          className="flex h-8 w-8 items-center justify-center text-[#173B70] hover:bg-[#F5F7FA] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
