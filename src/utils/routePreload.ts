const startedLoads = new Map<string, Promise<unknown>>();

function runOnce(key: string, loader: () => Promise<unknown>): Promise<unknown> {
  const existing = startedLoads.get(key);
  if (existing) return existing;
  const pending = loader().catch((err) => {
    // Allow retries if a temporary network error occurs
    startedLoads.delete(key);
    throw err;
  });
  startedLoads.set(key, pending);
  return pending;
}

export const loadHomePageModule = () => import('../pages/HomePage');
export const loadPropertiesPageModule = () => import('../pages/PropertiesPage');
export const loadPropertyDetailPageModule = () => import('../pages/PropertyDetailPage');
export const loadAboutPageModule = () => import('../pages/AboutPage');
export const loadContactPageModule = () => import('../pages/ContactPage');
export const loadJoinPageModule = () => import('../pages/JoinPage');
export const loadGalleryPageModule = () => import('../pages/GalleryPage');
export const loadVenturePlotExplorerModule = () =>
  import('../gis/components/VenturePlotExplorer');
export const loadCesiumGlobeModule = () => import('../gis/components/CesiumGlobe');

export function preloadRouteForPath(rawPath: string, opts?: { includeGisExplorer?: boolean }): void {
  if (typeof window === 'undefined') return;
  const pathOnly = String(rawPath || '/').split('?')[0].split('#')[0] || '/';

  if (pathOnly === '/') {
    void runOnce('route:home', loadHomePageModule).catch(() => {});
    return;
  }
  if (pathOnly === '/properties' || pathOnly === '/projects') {
    void runOnce('route:properties', loadPropertiesPageModule).catch(() => {});
    void runOnce('route:property-detail', loadPropertyDetailPageModule).catch(() => {});
    return;
  }
  if (pathOnly.startsWith('/properties/')) {
    void runOnce('route:property-detail', loadPropertyDetailPageModule).catch(() => {});
    if (opts?.includeGisExplorer) {
      void runOnce('chunk:venture-explorer', loadVenturePlotExplorerModule).catch(() => {});
    }
    return;
  }
  if (pathOnly === '/about') {
    void runOnce('route:about', loadAboutPageModule).catch(() => {});
    return;
  }
  if (pathOnly === '/contact') {
    void runOnce('route:contact', loadContactPageModule).catch(() => {});
    return;
  }
  if (pathOnly === '/join') {
    void runOnce('route:join', loadJoinPageModule).catch(() => {});
    return;
  }
  if (pathOnly === '/gallery') {
    void runOnce('route:gallery', loadGalleryPageModule).catch(() => {});
  }
}

export function preloadCesiumGlobeChunk(): void {
  if (typeof window === 'undefined') return;
  void runOnce('chunk:cesium-globe', loadCesiumGlobeModule).catch(() => {});
}

let idlePreloadScheduled = false;

/**
 * Notifies active WebGL / Lenis instances immediately before an SPA route change
 * so heavy background render loops pause before React 19 concurrent transition commits.
 */
export function notifyRouteLeaving(): void {
  if (typeof window === 'undefined') return;
  if (typeof document !== 'undefined') {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  }
  window.dispatchEvent(new CustomEvent('grace:route-leaving'));
}

/**
 * Quietly warms lightweight public route bundles after initial page load settles
 * (never preloads heavy GIS/PDF/Admin bundles or interferes with FCP/LCP/Cesium boot).
 */
export function scheduleIdlePublicRoutePreload(): void {
  if (idlePreloadScheduled || typeof window === 'undefined') return;
  idlePreloadScheduled = true;

  const conn = (navigator as any)?.connection;
  if (conn?.saveData) return;
  const eff = String(conn?.effectiveType || '');
  if (eff === 'slow-2g' || eff === '2g') return;

  const warm = () => {
    const routes = ['/properties', '/properties/_warm', '/about', '/contact', '/join', '/'];
    routes.forEach((route, i) => {
      window.setTimeout(() => preloadRouteForPath(route), i * 240);
    });
  };

  window.setTimeout(() => {
    if (typeof (window as any).requestIdleCallback === 'function') {
      (window as any).requestIdleCallback(() => warm(), { timeout: 2000 });
    } else {
      warm();
    }
  }, 2800);
}
