/**
 * Robust coordinate parsing utilities for Grace SRK GIS anchor inputs.
 * Supports decimal degrees, hemisphere suffixes (N/S/E/W), DMS/DDM strings,
 * comma/space separated pairs, and pasted Google Maps URLs without silent truncation.
 */

const PAIR_URL_PATTERNS: RegExp[] = [
  /!3d([-+]?\d+(?:\.\d+)?)!4d([-+]?\d+(?:\.\d+)?)/i,
  /@([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)/i,
  /[?&](?:q|ll|center|destination|saddr|daddr)=([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)/i,
  /\/(?:search|dir|place)\/([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)/i,
];

export function isResolvableGoogleMapsUrl(raw: string): boolean {
  const s = String(raw || '').trim();
  if (!s) return false;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const h = u.hostname.toLowerCase();
    return (
      h === 'maps.app.goo.gl' ||
      h === 'maps.google.com' ||
      h === 'maps.google.co.in' ||
      h === 'goo.gl' ||
      h === 'google.com' ||
      h === 'www.google.com' ||
      h === 'google.co.in' ||
      h === 'www.google.co.in'
    );
  } catch {
    return false;
  }
}

export function extractLatLngFromTextOrUrl(raw: string): { lat: number; lng: number } | null {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return null;

  for (const rx of PAIR_URL_PATTERNS) {
    const m = cleaned.match(rx);
    if (m) {
      const latNum = Number(m[1]);
      const lngNum = Number(m[2]);
      if (
        Number.isFinite(latNum) &&
        Number.isFinite(lngNum) &&
        Math.abs(latNum) <= 85 &&
        Math.abs(lngNum) <= 180
      ) {
        return {
          lat: Number(latNum.toFixed(6)),
          lng: Number(lngNum.toFixed(6)),
        };
      }
    }
  }

  const pair = parseCoordinatePairInput(cleaned, '', true);
  if (pair.didSplit) {
    const latNum = Number(pair.lat);
    const lngNum = Number(pair.lng);
    if (
      Number.isFinite(latNum) &&
      Number.isFinite(lngNum) &&
      Math.abs(latNum) <= 85 &&
      Math.abs(lngNum) <= 180
    ) {
      return {
        lat: Number(latNum.toFixed(6)),
        lng: Number(lngNum.toFixed(6)),
      };
    }
  }

  return null;
}

/**
 * Parse a single coordinate string (Decimal, DMS like `17°47'05.3"N`, or DDM like `17°47.088'N`).
 * Returns NaN for malformed or ambiguous strings instead of truncating partial numbers.
 */
export function parseSingleCoordinate(raw: string, expectedAxis?: 'lat' | 'lng'): number {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return NaN;

  // Detect hemisphere letter if present
  const hemiMatches = cleaned.toUpperCase().match(/[NSEW]/g);
  if (hemiMatches && hemiMatches.length > 1) return NaN;
  const hemi = hemiMatches?.[0] || '';
  if (expectedAxis === 'lat' && (hemi === 'E' || hemi === 'W')) return NaN;
  if (expectedAxis === 'lng' && (hemi === 'N' || hemi === 'S')) return NaN;
  const hemiSign = hemi === 'S' || hemi === 'W' ? -1 : 1;

  // 1) Strict decimal degrees (optionally with ° symbol and N/S/E/W)
  const decimalMatch = cleaned.match(
    /^\s*([+-]?\d+(?:\.\d+)?)\s*(?:°|deg)?\s*[NSEW]?\s*$/i
  );
  if (decimalMatch) {
    const val = Number(decimalMatch[1]);
    if (!Number.isFinite(val)) return NaN;
    if (hemi) return Math.abs(val) * hemiSign;
    return val;
  }

  // 2) DMS: 17° 47' 05.3" N  OR  17 47 05.3 N
  const dmsMatch = cleaned.match(
    /^\s*([+-]?\d+(?:\.\d+)?)\s*(?:°|deg|\s)\s*(\d+(?:\.\d+)?)\s*(?:'|′|’|m|\s)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|″|”|s)?)?\s*[NSEW]?\s*$/i
  );
  if (dmsMatch) {
    const degRaw = Number(dmsMatch[1]);
    const min = Number(dmsMatch[2]);
    const sec = dmsMatch[3] !== undefined ? Number(dmsMatch[3]) : 0;
    if (
      !Number.isFinite(degRaw) ||
      !Number.isFinite(min) ||
      !Number.isFinite(sec) ||
      min < 0 ||
      min >= 60 ||
      sec < 0 ||
      sec >= 60
    ) {
      return NaN;
    }
    const baseSign = hemi ? hemiSign : degRaw < 0 ? -1 : 1;
    const dec = Math.abs(degRaw) + min / 60 + sec / 3600;
    return dec * baseSign;
  }

  return NaN;
}

/**
 * Splits a pasted coordinate pair ("17.7848, 83.0920", DMS pair, or Google Maps URL)
 * into clean Latitude / Longitude input strings.
 */
export function parseCoordinatePairInput(
  rawValue: string,
  fallbackOther: string,
  isLatField: boolean
): { lat: string; lng: string; didSplit: boolean } {
  const cleaned = String(rawValue || '').trim();
  if (!cleaned) {
    return isLatField
      ? { lat: rawValue, lng: fallbackOther, didSplit: false }
      : { lat: fallbackOther, lng: rawValue, didSplit: false };
  }

  // Check Google Maps URLs first
  for (const rx of PAIR_URL_PATTERNS) {
    const m = cleaned.match(rx);
    if (m) {
      const latNum = Number(m[1]);
      const lngNum = Number(m[2]);
      if (
        Number.isFinite(latNum) &&
        Number.isFinite(lngNum) &&
        Math.abs(latNum) <= 85 &&
        Math.abs(lngNum) <= 180
      ) {
        return {
          lat: latNum.toFixed(6),
          lng: lngNum.toFixed(6),
          didSplit: true,
        };
      }
    }
  }

  // Comma / semicolon separated pair (decimal or DMS on each side)
  const sepParts = cleaned.split(/\s*[,;]\s*/).filter(Boolean);
  if (sepParts.length === 2) {
    const a = parseSingleCoordinate(sepParts[0], 'lat');
    const b = parseSingleCoordinate(sepParts[1], 'lng');
    if (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 85 && Math.abs(b) <= 180) {
      return {
        lat: a.toFixed(6),
        lng: b.toFixed(6),
        didSplit: true,
      };
    }
  }

  // Whitespace-separated pair like "17.7848 83.0920" or "17°47'05.3\"N 83°05'31.2\"E"
  const wsDecimalMatch = cleaned.match(
    /^\s*([+-]?\d+(?:\.\d+)?\s*(?:°)?\s*[NS]?)\s+([+-]?\d+(?:\.\d+)?\s*(?:°)?\s*[EW]?)\s*$/i
  );
  if (wsDecimalMatch) {
    const a = parseSingleCoordinate(wsDecimalMatch[1], 'lat');
    const b = parseSingleCoordinate(wsDecimalMatch[2], 'lng');
    if (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 85 && Math.abs(b) <= 180) {
      return {
        lat: a.toFixed(6),
        lng: b.toFixed(6),
        didSplit: true,
      };
    }
  }

  const wsDmsMatch = cleaned.match(
    /^\s*(.+?[NS])\s+(.+?[EW])\s*$/i
  );
  if (wsDmsMatch) {
    const a = parseSingleCoordinate(wsDmsMatch[1], 'lat');
    const b = parseSingleCoordinate(wsDmsMatch[2], 'lng');
    if (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 85 && Math.abs(b) <= 180) {
      return {
        lat: a.toFixed(6),
        lng: b.toFixed(6),
        didSplit: true,
      };
    }
  }

  return isLatField
    ? { lat: rawValue, lng: fallbackOther, didSplit: false }
    : { lat: fallbackOther, lng: rawValue, didSplit: false };
}
