import { GeoAnchor } from './types';

const env =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string> }).env) ||
  {};

const MAPTILER_KEY = env.VITE_MAPTILER_API_KEY || '';
const CESIUM_ION_TOKEN = env.VITE_CESIUM_ION_TOKEN || '';
const CUSTOM_SATELLITE_URL = env.VITE_SATELLITE_TILE_URL || '';
const CUSTOM_STREETS_URL = env.VITE_STREETS_TILE_URL || '';

/**
 * Default Visakhapatnam corridor coordinate anchor when a property has not yet
 * specified custom coordinates. Admin can relocate or type exact coordinates anytime.
 */
export const VIZAG_DEFAULT_ANCHOR: GeoAnchor = {
  lng: 83.344,
  lat: 17.781,
  bearingDeg: 0,
  label: 'Visakhapatnam Layout Corridor',
  isVisualizationAnchor: true,
};

export const PLOT_STATUS_COLORS: Record<string, string> = {
  available: '#FFF3B0',
  booked: '#FB923C',
  sold: '#22C55E',
  registered: '#3B82F6',
  reserved: '#EF4444',
  blocked: '#64748B',
  selected: '#00B0FF',
};

export const EDITABLE_PLOT_STATUS_KEYS = [
  'available',
  'booked',
  'reserved',
  'sold',
  'registered',
  'blocked',
] as const;

export function normalizeHexColor(raw: unknown): string {
  const s = String(raw || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : '';
}

export function resolveStatusColorMap(
  customStatusColors?: Record<string, string | undefined> | null
): Record<string, string> {
  const out: Record<string, string> = { ...PLOT_STATUS_COLORS };
  if (customStatusColors && typeof customStatusColors === 'object') {
    for (const key of EDITABLE_PLOT_STATUS_KEYS) {
      const hex = normalizeHexColor(customStatusColors[key]);
      if (hex) out[key] = hex;
    }
  }
  return out;
}

export function isLightHexColor(hex: string): boolean {
  const clean = normalizeHexColor(hex);
  if (!clean) return false;
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance >= 0.72;
}

export function getStatusPillStyle(hex?: string | null): {
  backgroundColor: string;
  borderColor: string;
  color: string;
} | undefined {
  const clean = normalizeHexColor(hex);
  if (!clean) return undefined;
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const light = isLightHexColor(clean);
  const textHex = light
    ? `rgb(${Math.round(r * 0.42)}, ${Math.round(g * 0.36)}, ${Math.round(b * 0.2)})`
    : `rgb(${Math.round(r * 0.58)}, ${Math.round(g * 0.52)}, ${Math.round(b * 0.52)})`;
  return {
    backgroundColor: `rgba(${r}, ${g}, ${b}, 0.16)`,
    borderColor: `rgba(${r}, ${g}, ${b}, 0.65)`,
    color: textHex,
  };
}

export interface StatusMetaItem {
  label: string;
  color: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  dotClass: string;
}

export const PLOT_STATUS_META: Record<string, StatusMetaItem> = {
  available: {
    label: 'Available',
    color: '#FFF3B0',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-900',
    badgeBorder: 'border-amber-300',
    dotClass: 'bg-[#FACC15]',
  },
  booked: {
    label: 'Booked',
    color: '#FB923C',
    badgeBg: 'bg-orange-50',
    badgeText: 'text-orange-800',
    badgeBorder: 'border-orange-300',
    dotClass: 'bg-[#FB923C]',
  },
  sold: {
    label: 'Sold',
    color: '#22C55E',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-700',
    badgeBorder: 'border-emerald-300',
    dotClass: 'bg-[#22C55E]',
  },
  registered: {
    label: 'Registered',
    color: '#3B82F6',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-700',
    badgeBorder: 'border-blue-300',
    dotClass: 'bg-[#3B82F6]',
  },
  reserved: {
    label: 'Reserved',
    color: '#EF4444',
    badgeBg: 'bg-red-50',
    badgeText: 'text-red-700',
    badgeBorder: 'border-red-300',
    dotClass: 'bg-[#EF4444]',
  },
  blocked: {
    label: 'Blocked',
    color: '#64748B',
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-700',
    badgeBorder: 'border-slate-300',
    dotClass: 'bg-slate-500',
  },
  selected: {
    label: 'Selected',
    color: '#00B0FF',
    badgeBg: 'bg-sky-50',
    badgeText: 'text-sky-700',
    badgeBorder: 'border-sky-300',
    dotClass: 'bg-[#00B0FF]',
  },
};

export interface GeoScalePreset {
  key: 'world' | 'continent' | 'country' | 'regional' | 'property';
  label: string;
  description: string;
  lng?: number;
  lat?: number;
  useAnchor?: boolean;
  zoom2D: number;
  cesiumHeight: number;
  cesiumRangeM: number;
  cesiumPitchDeg: number;
  cesiumHeadingDeg: number;
}

export const GEO_SCALE_PRESETS: GeoScalePreset[] = [
  {
    key: 'world',
    label: 'World',
    description: 'Level 1: Global Satellite & 3D Earth View',
    lng: 56.0,
    lat: 18.0,
    zoom2D: 1.75,
    cesiumHeight: 17500000,
    cesiumRangeM: 17500000,
    cesiumPitchDeg: -90,
    cesiumHeadingDeg: 0,
  },
  {
    key: 'continent',
    label: 'Continent',
    description: 'Level 2: Asia Continent View',
    lng: 82.0,
    lat: 26.0,
    zoom2D: 3.1,
    cesiumHeight: 7500000,
    cesiumRangeM: 7500000,
    cesiumPitchDeg: -90,
    cesiumHeadingDeg: 0,
  },
  {
    key: 'country',
    label: 'India',
    description: 'Level 3: India View',
    lng: 78.9629,
    lat: 20.5937,
    zoom2D: 4.5,
    cesiumHeight: 3200000,
    cesiumRangeM: 3200000,
    cesiumPitchDeg: -90,
    cesiumHeadingDeg: 0,
  },
  {
    key: 'regional',
    label: 'Vizag Region',
    description: 'Level 4: Visakhapatnam Metropolitan Region',
    useAnchor: true,
    zoom2D: 11.4,
    cesiumHeight: 38000,
    cesiumRangeM: 38000,
    cesiumPitchDeg: -52,
    cesiumHeadingDeg: 0,
  },
  {
    key: 'property',
    label: 'Property',
    description: 'Level 5: Plotted Development Venture View',
    useAnchor: true,
    zoom2D: 17.8,
    cesiumHeight: 225,
    cesiumRangeM: 225,
    cesiumPitchDeg: -38,
    cesiumHeadingDeg: 0,
  },
];

export const TILE_PROVIDERS = {
  cesiumIonToken: CESIUM_ION_TOKEN,
  maptilerKey: MAPTILER_KEY,
  satellite: {
    name: CUSTOM_SATELLITE_URL
      ? 'Configured Satellite Provider'
      : MAPTILER_KEY
        ? 'MapTiler Satellite'
        : 'Esri World Imagery',
    tiles: CUSTOM_SATELLITE_URL
      ? [CUSTOM_SATELLITE_URL]
      : MAPTILER_KEY
        ? [`https://api.maptiler.com/tiles/satellite-v2/{z}/{x}/{y}.jpg?key=${MAPTILER_KEY}`]
        : ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    labelsTiles: [
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution:
      CUSTOM_SATELLITE_URL || MAPTILER_KEY
        ? '© Satellite Imagery Provider'
        : 'Tiles © Esri — Maxar, Earthstar Geographics & GIS User Community',
    tileSize: 256,
    maxzoom: 18,
  },
  streets: {
    name: CUSTOM_STREETS_URL
      ? 'Configured Street Map'
      : MAPTILER_KEY
        ? 'MapTiler Streets'
        : 'OpenStreetMap Streets',
    tiles: CUSTOM_STREETS_URL
      ? [CUSTOM_STREETS_URL]
      : MAPTILER_KEY
        ? [`https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`]
        : ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '© OpenStreetMap contributors',
    tileSize: 256,
    maxzoom: 18,
  },
};

export function altitudeFromMapLibreZoom(zoom: number, lat = 17.781): number {
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const metersPerPixel = (156543.03392 * cosLat) / Math.pow(2, zoom);
  const alt = metersPerPixel * 420;
  return Math.min(22000000, Math.max(220, alt));
}

export function mapLibreZoomFromAltitude(altitudeMeters: number, lat = 17.781): number {
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const z = Math.log2((156543.03392 * cosLat * 420) / Math.max(150, altitudeMeters));
  return Math.min(20, Math.max(1.2, z));
}

export function computeScaleDisplay(zoom: number, lat = 17.781): string {
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const metersPerPixel = (156543.03392 * cosLat) / Math.pow(2, zoom);
  const rawMeters = metersPerPixel * 80;

  if (rawMeters >= 1000) {
    const km = rawMeters / 1000;
    if (km >= 1000) return `${Math.round(km / 100) * 100} km`;
    if (km >= 100) return `${Math.round(km / 10) * 10} km`;
    if (km >= 10) return `${Math.round(km)} km`;
    return `${km.toFixed(1)} km`;
  }
  if (rawMeters >= 100) return `${Math.round(rawMeters / 10) * 10} m`;
  return `${Math.max(1, Math.round(rawMeters))} m`;
}
