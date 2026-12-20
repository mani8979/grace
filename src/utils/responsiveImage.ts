export interface LocalImageEntry {
  width: number;
  height: number;
  widths: readonly number[];
  base: string;
}

export const LOCAL_RESPONSIVE_IMAGES: Record<string, LocalImageEntry> = {
  '/images/hero-vizag-panorama.webp': {
    width: 2560,
    height: 1440,
    widths: [640, 1024, 1600, 2560],
    base: '/images/responsive/hero-vizag-panorama',
  },
  '/images/hero-landscape.webp': {
    width: 2560,
    height: 1440,
    widths: [640, 1024, 1600],
    base: '/images/responsive/hero-landscape',
  },
  '/images/hero-sunrise-clouds.jpg': {
    width: 2400,
    height: 897,
    widths: [800, 1280, 1920],
    base: '/images/responsive/hero-sunrise-clouds',
  },
  '/images/hero-plotted-layout.jpg': {
    width: 1344,
    height: 756,
    widths: [400, 800, 1280],
    base: '/images/responsive/hero-plotted-layout',
  },
  '/images/layout-internal-avenue.jpg': {
    width: 1152,
    height: 864,
    widths: [400, 800, 1152],
    base: '/images/responsive/layout-internal-avenue',
  },
  '/images/site-progress-earthworks.jpg': {
    width: 1344,
    height: 756,
    widths: [400, 800, 1280],
    base: '/images/responsive/site-progress-earthworks',
  },
  '/images/land-surveying.jpg': {
    width: 1280,
    height: 960,
    widths: [400, 800, 1280],
    base: '/images/responsive/land-surveying',
  },
  '/images/vizag-coast-aerial.jpg': {
    width: 1280,
    height: 720,
    widths: [400, 800, 1280],
    base: '/images/responsive/vizag-coast-aerial',
  },
  '/images/vizag-hills-aerial.jpg': {
    width: 1280,
    height: 960,
    widths: [400, 800, 1280],
    base: '/images/responsive/vizag-hills-aerial',
  },
  '/images/layout-green-park.jpg': {
    width: 1344,
    height: 756,
    widths: [400, 800, 1280],
    base: '/images/responsive/layout-green-park',
  },
  '/images/layout-entrance-portal.jpg': {
    width: 1344,
    height: 756,
    widths: [400, 800, 1280],
    base: '/images/responsive/layout-entrance-portal',
  },
  '/images/vizag-corridor-aerial.jpg': {
    width: 1344,
    height: 756,
    widths: [400, 800, 1280],
    base: '/images/responsive/vizag-corridor-aerial',
  },
  '/images/road-paving-infra.jpg': {
    width: 1280,
    height: 854,
    widths: [400, 800, 1280],
    base: '/images/responsive/road-paving-infra',
  },
  '/images/suburban-before-avenue.jpg': {
    width: 1344,
    height: 756,
    widths: [400, 800, 1280],
    base: '/images/responsive/suburban-before-avenue',
  },
  '/images/suburban-after-avenue.jpg': {
    width: 1344,
    height: 756,
    widths: [400, 800, 1280],
    base: '/images/responsive/suburban-after-avenue',
  },
  '/images/suburban-before-park.jpg': {
    width: 1344,
    height: 756,
    widths: [400, 800, 1280],
    base: '/images/responsive/suburban-before-park',
  },
  '/images/suburban-after-park.jpg': {
    width: 1344,
    height: 756,
    widths: [400, 800, 1280],
    base: '/images/responsive/suburban-after-park',
  },
  '/images/golden-coastal-valley-development.png': {
    width: 1535,
    height: 1024,
    widths: [400, 800, 1280],
    base: '/images/responsive/golden-coastal-valley-development',
  },
  '/images/valley-mist-warm.webp': {
    width: 1280,
    height: 534,
    widths: [640, 1280],
    base: '/images/responsive/valley-mist-warm',
  },
  '/images/valley-cloud-warm.webp': {
    width: 1240,
    height: 514,
    widths: [640, 1240],
    base: '/images/responsive/valley-cloud-warm',
  },
  '/images/cumulus-veil.webp': {
    width: 1280,
    height: 534,
    widths: [640, 960, 1280],
    base: '/images/responsive/cumulus-veil',
  },
  '/images/cumulus-bank.webp': {
    width: 1240,
    height: 514,
    widths: [640, 1240],
    base: '/images/responsive/cumulus-bank',
  },
  '/images/contact-find-us.webp': {
    width: 337,
    height: 525,
    widths: [220, 337],
    base: '/images/responsive/contact-find-us',
  },
  '/images/contact-architectural-header.webp': {
    width: 1284,
    height: 453,
    widths: [640, 1284],
    base: '/images/responsive/contact-architectural-header',
  },
  '/brand/grace-srk-logo-transparent.png': {
    width: 960,
    height: 633,
    widths: [360, 480, 640, 760, 960],
    base: '/brand/responsive/grace-srk-logo-gold',
  },
  '/brand/logo-horizontal-color.png': {
    width: 1906,
    height: 594,
    widths: [260, 520],
    base: '/brand/responsive/logo-horizontal-color',
  },
  '/brand/logo-horizontal.png': {
    width: 483,
    height: 164,
    widths: [240, 483],
    base: '/brand/responsive/logo-horizontal',
  },
  '/brand/logo-stacked.png': {
    width: 1394,
    height: 1211,
    widths: [320, 600],
    base: '/brand/responsive/logo-stacked',
  },
  '/brand/logo-stacked-cutout.png': {
    width: 900,
    height: 781,
    widths: [320, 640],
    base: '/brand/responsive/logo-stacked-cutout',
  },
};

const CLOUDINARY_UPLOAD_RE =
  /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/i;
const CLOUDINARY_HOST_RE = /^https?:\/\/res\.cloudinary\.com\//i;

/**
 * Use anonymous CORS mode on Cloudinary assets so browsers omit existing
 * third-party .cloudinary.com cookies (satisfying Best Practices audit cleanly).
 */
export function getExternalImageCrossOrigin(
  src?: string | null
): 'anonymous' | undefined {
  return src && CLOUDINARY_HOST_RE.test(src) ? 'anonymous' : undefined;
}

function normalizeLocalAssetPath(src: string): string {
  if (!src) return '';
  const noQuery = src.split('?')[0].split('#')[0];
  return noQuery.startsWith('/') ? noQuery : `/${noQuery}`;
}

export function buildCloudinaryTransformedUrl(
  url: string,
  width: number,
  format: 'avif' | 'webp' | 'auto'
): string | null {
  const match = url.match(CLOUDINARY_UPLOAD_RE);
  if (!match) return null;
  const [, prefix, rest] = match;
  // Never alter signed URLs or malformed segments
  if (!rest || rest.startsWith('s--')) return null;

  // Strip an existing purely-delivery transform segment if followed by v<digits>/
  const cleanRest = rest.replace(/^(?:[a-z]{1,3}_[^/]+,)*[a-z]{1,3}_[^/]+\/(?=v\d+\/)/i, '');
  return `${prefix}c_limit,w_${width},q_auto,f_${format}/${cleanRest}`;
}

const CLOUDINARY_FALLBACK_STEMS: Record<string, string> = {
  'hero-coastal-valley': '/images/golden-coastal-valley-development.png',
  'hero-plotted-layout': '/images/hero-plotted-layout.jpg',
  'vizag-corridor-aerial': '/images/vizag-corridor-aerial.jpg',
  'layout-internal-avenue': '/images/layout-internal-avenue.jpg',
  'layout-green-park': '/images/layout-green-park.jpg',
  'layout-entrance-portal': '/images/layout-entrance-portal.jpg',
  'site-progress-earthworks': '/images/site-progress-earthworks.jpg',
  'road-paving-infra': '/images/road-paving-infra.jpg',
  'vizag-hills-aerial': '/images/vizag-hills-aerial.jpg',
  'vizag-coast-aerial': '/images/vizag-coast-aerial.jpg',
  'land-surveying': '/images/land-surveying.jpg',
};

export function resolveCloudinaryLocalFallback(src: string): string | null {
  if (!CLOUDINARY_UPLOAD_RE.test(src)) return null;
  const cleanUrl = src.split('?')[0].split('#')[0];
  const fileSegment = cleanUrl.split('/').pop() || '';
  const stem = fileSegment.replace(/\.[a-z0-9]+$/i, '').toLowerCase();
  if (CLOUDINARY_FALLBACK_STEMS[stem]) {
    return CLOUDINARY_FALLBACK_STEMS[stem];
  }
  return '/images/hero-plotted-layout.jpg';
}

export interface ResponsiveImageSources {
  width?: number;
  height?: number;
  avifSrcSet?: string;
  webpSrcSet?: string;
  fallbackSrc?: string;
}

export function getResponsiveImageSources(
  src: string,
  maxWidths: readonly number[] = [400, 800, 1280]
): ResponsiveImageSources {
  if (!src) return {};

  const localKey = normalizeLocalAssetPath(src);
  const local = LOCAL_RESPONSIVE_IMAGES[localKey];
  if (local) {
    return {
      width: local.width,
      height: local.height,
      avifSrcSet: local.widths.map((w) => `${local.base}-${w}w.avif ${w}w`).join(', '),
      webpSrcSet: local.widths.map((w) => `${local.base}-${w}w.webp ${w}w`).join(', '),
    };
  }

  if (CLOUDINARY_UPLOAD_RE.test(src)) {
    const avifParts: string[] = [];
    const webpParts: string[] = [];
    for (const w of maxWidths) {
      const avif = buildCloudinaryTransformedUrl(src, w, 'avif');
      const webp = buildCloudinaryTransformedUrl(src, w, 'webp');
      if (avif) avifParts.push(`${avif} ${w}w`);
      if (webp) webpParts.push(`${webp} ${w}w`);
    }
    const maxW = maxWidths[maxWidths.length - 1] ?? 1280;
    const fallbackSrc = buildCloudinaryTransformedUrl(src, maxW, 'auto') || undefined;
    if (avifParts.length > 0 && webpParts.length > 0) {
      return {
        avifSrcSet: avifParts.join(', '),
        webpSrcSet: webpParts.join(', '),
        fallbackSrc,
      };
    }
  }

  return {};
}
