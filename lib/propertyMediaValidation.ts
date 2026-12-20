export interface ParsedYouTubeVideo {
  videoId: string;
  watchUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
}

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

/**
 * Strictly validates and normalizes YouTube URLs only.
 * Accepts standard watch URLs, youtu.be links, YouTube Shorts, embed, and live URLs.
 * Rejects Vimeo, Facebook, Instagram, direct video files, and other providers.
 */
export function parseYouTubeUrl(raw: string | null | undefined): ParsedYouTubeVideo | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  let videoId: string | null = null;
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    if (segments.length >= 1) {
      videoId = segments[0];
    }
  } else if (parsed.pathname === '/watch') {
    videoId = parsed.searchParams.get('v');
  } else if (
    segments.length >= 2 &&
    (segments[0] === 'shorts' || segments[0] === 'embed' || segments[0] === 'live')
  ) {
    videoId = segments[1];
  }

  if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) {
    return null;
  }

  return {
    videoId,
    watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

/**
 * Validates that a link points to a genuine Google Maps URL.
 */
export function isValidGoogleMapsUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const trimmed = String(raw).trim();
  if (!trimmed) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'maps.app.goo.gl' || host === 'maps.google.com' || host === 'maps.google.co.in') {
    return true;
  }
  if (host === 'goo.gl') {
    return parsed.pathname.startsWith('/maps');
  }
  if (
    host === 'google.com' ||
    host === 'www.google.com' ||
    host === 'google.co.in' ||
    host === 'www.google.co.in'
  ) {
    return parsed.pathname.startsWith('/maps');
  }

  return false;
}

/**
 * Validates an optional brochure URL (relative local upload path or http(s) URL).
 */
export function isValidBrochureUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const trimmed = String(raw).trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/brochures/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Validates a property media URL (local static asset/upload path or http(s) URL).
 */
export function isValidPropertyImageUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const trimmed = String(raw).trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('/assets/')
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
