import { isValidGoogleMapsUrl } from './propertyMediaValidation.js';

export const DEFAULT_OFFICE_MAPS_URL =
  'https://www.google.com/maps?q=17.6807195,83.2067824&z=17&hl=en';
export const DEFAULT_OFFICE_LAT = 17.6807195;
export const DEFAULT_OFFICE_LNG = 83.2067824;
export const DEFAULT_OFFICE_ZOOM = 19;

const GOOGLE_MAPS_LAT_LNG_PATTERNS: RegExp[] = [
  /!3d([-+]?\d+(?:\.\d+)?)!4d([-+]?\d+(?:\.\d+)?)/i,
  /@([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)/i,
  /[?&](?:q|query|ll|center|destination|saddr|daddr)=([-+]?\d+(?:\.\d+)?)(?:%2C|,)\s*([-+]?\d+(?:\.\d+)?)/i,
  /\/(?:search|dir|place)\/([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)/i,
];

function validCoordPair(lat: number, lng: number): { lat: number; lng: number } | null {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 85 ||
    Math.abs(lng) > 180
  ) {
    return null;
  }
  return {
    lat: Number(lat.toFixed(7)),
    lng: Number(lng.toFixed(7)),
  };
}

export function extractLatLngFromGoogleMapsText(
  raw: string | null | undefined
): { lat: number; lng: number } | null {
  const s = String(raw || '').trim();
  if (!s) return null;

  for (const rx of GOOGLE_MAPS_LAT_LNG_PATTERNS) {
    const m = s.match(rx);
    if (m) {
      const parsed = validCoordPair(Number(m[1]), Number(m[2]));
      if (parsed) return parsed;
    }
  }

  const plainPair = s.match(/^\s*([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)\s*$/);
  if (plainPair) {
    return validCoordPair(Number(plainPair[1]), Number(plainPair[2]));
  }

  return null;
}

export function extractZoomFromGoogleMapsUrl(raw: string | null | undefined): number {
  const s = String(raw || '').trim();
  if (!s) return DEFAULT_OFFICE_ZOOM;

  const qZoom = s.match(/[?&]z=(\d+(?:\.\d+)?)/i);
  const atZoom = s.match(/@[-+]?\d+(?:\.\d+)?\s*,\s*[-+]?\d+(?:\.\d+)?\s*,\s*(\d+(?:\.\d+)?)z/i);
  const rawZoom = qZoom ? Number(qZoom[1]) : atZoom ? Number(atZoom[1]) : NaN;
  if (!Number.isFinite(rawZoom)) return DEFAULT_OFFICE_ZOOM;

  // Standard Google pin share URLs default to ?z=17; boost slightly so nearby building & street POI labels remain clear
  if (qZoom && Math.round(rawZoom) === 17) return DEFAULT_OFFICE_ZOOM;
  return Math.min(20, Math.max(11, Math.round(rawZoom)));
}

export function isApprovedGoogleMapsHost(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const h = u.hostname.toLowerCase();
    return (
      h === 'maps.app.goo.gl' ||
      h === 'goo.gl' ||
      h === 'maps.google.com' ||
      h === 'maps.google.co.in' ||
      h === 'google.com' ||
      h === 'www.google.com' ||
      h === 'google.co.in' ||
      h === 'www.google.co.in'
    );
  } catch {
    return false;
  }
}

export function isGoogleMapsEmbedSrc(raw: string | null | undefined): boolean {
  const s = String(raw || '').trim();
  if (!s || !isValidGoogleMapsUrl(s)) return false;
  try {
    const u = new URL(s);
    const p = u.pathname.toLowerCase();
    if (p.includes('/maps/embed') || p.includes('/maps/d/embed')) return true;
    const output = u.searchParams.get('output') || '';
    return output.toLowerCase() === 'embed';
  } catch {
    return false;
  }
}

export interface OfficeLocationInput {
  googleMapsEmbedUrl?: string | null;
  googleMapsDirectionsUrl?: string | null;
  officeLat?: number | null;
  officeLng?: number | null;
}

export interface ResolvedOfficeMapState {
  directionsUrl: string;
  embedUrl: string | null;
  lat: number;
  lng: number;
  zoom: number;
}

export function resolveOfficeMapState(contact?: OfficeLocationInput | null): ResolvedOfficeMapState {
  const rawDir = String(contact?.googleMapsDirectionsUrl || '').trim();
  const rawEmbed = String(contact?.googleMapsEmbedUrl || '').trim();

  const validDir = rawDir && isValidGoogleMapsUrl(rawDir) ? rawDir : null;
  const validEmbedUrl = rawEmbed && isValidGoogleMapsUrl(rawEmbed) ? rawEmbed : null;

  const embedUrl =
    (validEmbedUrl && isGoogleMapsEmbedSrc(validEmbedUrl) ? validEmbedUrl : null) ||
    (validDir && isGoogleMapsEmbedSrc(validDir) ? validDir : null);

  const directionsUrl =
    validDir ||
    (validEmbedUrl && !isGoogleMapsEmbedSrc(validEmbedUrl) ? validEmbedUrl : null) ||
    DEFAULT_OFFICE_MAPS_URL;

  const urlCoords =
    extractLatLngFromGoogleMapsText(validDir) ||
    extractLatLngFromGoogleMapsText(validEmbedUrl);

  const storedLat =
    typeof contact?.officeLat === 'number' &&
    Number.isFinite(contact.officeLat) &&
    Math.abs(contact.officeLat) <= 85
      ? contact.officeLat
      : null;
  const storedLng =
    typeof contact?.officeLng === 'number' &&
    Number.isFinite(contact.officeLng) &&
    Math.abs(contact.officeLng) <= 180
      ? contact.officeLng
      : null;

  const lat = urlCoords?.lat ?? storedLat ?? DEFAULT_OFFICE_LAT;
  const lng = urlCoords?.lng ?? storedLng ?? DEFAULT_OFFICE_LNG;
  const zoom = extractZoomFromGoogleMapsUrl(validDir || validEmbedUrl || DEFAULT_OFFICE_MAPS_URL);

  return {
    directionsUrl,
    embedUrl,
    lat,
    lng,
    zoom,
  };
}
