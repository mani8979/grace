import { useEffect, useRef, useState } from 'react';
import { Map as MapLibreInstance, Marker, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Layers, Minus, Plus, RotateCcw } from 'lucide-react';
import { buildMapLibreSatelliteStyle } from '../../gis/components/maplibreSatelliteStyle';
import {
  DEFAULT_OFFICE_LAT,
  DEFAULT_OFFICE_LNG,
  DEFAULT_OFFICE_ZOOM,
} from '../../../lib/officeLocation';

setWorkerUrl(maplibreWorkerUrl);

interface VizagOfficeMapProps {
  lat?: number;
  lng?: number;
  zoom?: number;
  markerLabel?: string;
}

function createOfficePinElement(label: string) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col items-center select-none pointer-events-auto';
  const badge = document.createElement('div');
  badge.textContent = label;
  badge.style.cssText =
    'font-family:Manrope,Inter,system-ui,sans-serif;background:#173B70;color:#fff;font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;border:1.5px solid #20B7D5;box-shadow:0 4px 12px rgba(0,0,0,0.28);white-space:nowrap;margin-bottom:5px;';

  const dot = document.createElement('div');
  dot.style.cssText =
    'width:16px;height:16px;border-radius:999px;background:#176BA0;border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(32,183,213,0.4),0 3px 10px rgba(0,0,0,0.35);';

  wrap.appendChild(badge);
  wrap.appendChild(dot);
  return wrap;
}

export default function VizagOfficeMap({
  lat = DEFAULT_OFFICE_LAT,
  lng = DEFAULT_OFFICE_LNG,
  zoom = DEFAULT_OFFICE_ZOOM,
  markerLabel = 'Grace SRK Builders & Developers',
}: VizagOfficeMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreInstance | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite'>('satellite');

  const appliedStyleRef = useRef<'streets' | 'satellite'>('satellite');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    appliedStyleRef.current = mapStyle;
    const map = new MapLibreInstance({
      container: el,
      style: buildMapLibreSatelliteStyle(mapStyle),
      center: [lng, lat],
      zoom,
      attributionControl: false,
      scrollZoom: false,
    });

    const marker = new Marker({ element: createOfficePinElement(markerLabel), anchor: 'bottom' })
      .setLngLat([lng, lat])
      .addTo(map);

    mapRef.current = map;
    markerRef.current = marker;

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);

    return () => {
      ro.disconnect();
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Initial map mount; style switches handled below cleanly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, zoom, markerLabel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedStyleRef.current === mapStyle) return;
    appliedStyleRef.current = mapStyle;
    map.setStyle(buildMapLibreSatelliteStyle(mapStyle), { diff: false });
  }, [mapStyle]);

  return (
    <div className="relative h-full min-h-[290px] sm:min-h-[340px] w-full overflow-hidden rounded-xl border border-[#E2E8EF] bg-[#EEF3F8]">
      <div ref={containerRef} className="h-full min-h-[290px] sm:min-h-[340px] w-full" />

      {/* Top-right Layer Toggle */}
      <button
        type="button"
        onClick={() => setMapStyle((prev) => (prev === 'streets' ? 'satellite' : 'streets'))}
        aria-label={`Switch map view to ${mapStyle === 'streets' ? 'Satellite' : 'Street'}`}
        className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6E2] bg-white/95 px-3 py-1.5 font-heading text-[11.5px] font-semibold text-[#173B70] shadow-sm backdrop-blur-xs hover:bg-[#DDF5FA] transition-colors cursor-pointer"
      >
        <Layers className="h-3.5 w-3.5 text-[#176BA0]" />
        <span>{mapStyle === 'streets' ? 'Satellite View' : 'Street View'}</span>
      </button>

      {/* Bottom-right Zoom Controls */}
      <div className="absolute bottom-3 right-3 z-10 flex flex-col overflow-hidden rounded-lg border border-[#CBD6E2] bg-white/95 shadow-sm backdrop-blur-xs">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn({ duration: 220 })}
          aria-label="Zoom in map"
          className="flex h-8 w-8 items-center justify-center border-b border-[#E2E8EF] text-[#173B70] hover:bg-[#F5F7FA] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut({ duration: 220 })}
          aria-label="Zoom out map"
          className="flex h-8 w-8 items-center justify-center border-b border-[#E2E8EF] text-[#173B70] hover:bg-[#F5F7FA] cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.flyTo({ center: [lng, lat], zoom, duration: 350 })}
          aria-label="Reset map center"
          className="flex h-8 w-8 items-center justify-center text-[#173B70] hover:bg-[#F5F7FA] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
