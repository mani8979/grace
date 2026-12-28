import {
  extractLatLngFromGoogleMapsText,
  isApprovedGoogleMapsHost,
} from '../../lib/officeLocation.js';
import { isValidGoogleMapsUrl } from '../../lib/propertyMediaValidation.js';

export type ResolvedGoogleMapsResult =
  | { ok: true; lat: number; lng: number; resolvedUrl: string }
  | { ok: false; status: number; error: string };

export async function resolveGoogleMapsUrlToCoords(
  rawInput: string
): Promise<ResolvedGoogleMapsResult> {
  const raw = String(rawInput || '').trim();
  if (!raw) {
    return { ok: false, status: 400, error: 'Provide a Google Maps link or coordinates.' };
  }

  const direct = extractLatLngFromGoogleMapsText(raw);
  if (direct) {
    return { ok: true, lat: direct.lat, lng: direct.lng, resolvedUrl: raw };
  }

  if (!isValidGoogleMapsUrl(raw) || !isApprovedGoogleMapsHost(raw)) {
    return {
      ok: false,
      status: 400,
      error:
        'Only valid Google Maps URLs (google.com/maps, maps.google.com, maps.app.goo.gl) are supported.',
    };
  }

  try {
    const upstream = await fetch(raw, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; GraceSRK-GeoResolver/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    const finalUrl = upstream.url || raw;
    if (!isApprovedGoogleMapsHost(finalUrl)) {
      return {
        ok: false,
        status: 400,
        error: 'Resolved redirect left approved Google Maps hosts.',
      };
    }

    const fromFinalUrl = extractLatLngFromGoogleMapsText(finalUrl);
    if (fromFinalUrl) {
      return { ok: true, lat: fromFinalUrl.lat, lng: fromFinalUrl.lng, resolvedUrl: finalUrl };
    }

    const bodySlice = (await upstream.text()).slice(0, 180_000);
    const fromHtml =
      extractLatLngFromGoogleMapsText(bodySlice) ||
      (() => {
        const metaMatch = bodySlice.match(
          /center=([-+]?\d+(?:\.\d+)?)(?:%2C|,)\s*([-+]?\d+(?:\.\d+)?)/i
        );
        if (!metaMatch) return null;
        const lat = Number(metaMatch[1]);
        const lng = Number(metaMatch[2]);
        return Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          Math.abs(lat) <= 85 &&
          Math.abs(lng) <= 180
          ? { lat: Number(lat.toFixed(7)), lng: Number(lng.toFixed(7)) }
          : null;
      })();

    if (fromHtml) {
      return { ok: true, lat: fromHtml.lat, lng: fromHtml.lng, resolvedUrl: finalUrl };
    }

    return {
      ok: false,
      status: 400,
      error:
        'Could not extract exact pin coordinates from this Google Maps link. Copy the full Share / URL with coordinates.',
    };
  } catch {
    return {
      ok: false,
      status: 502,
      error:
        'Unable to contact Google Maps right now. Paste exact coordinates or try a full google.com/maps link.',
    };
  }
}
