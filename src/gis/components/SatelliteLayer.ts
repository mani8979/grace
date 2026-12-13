import {
  TileMapServiceImageryProvider,
  UrlTemplateImageryProvider,
  Viewer,
  buildModuleUrl,
} from 'cesium';
import type { StyleSpecification } from 'maplibre-gl';
import { TILE_PROVIDERS } from '../mapConfig';

export function buildMapLibreSatelliteStyle(mode = 'satellite'): StyleSpecification {
  const isStreets = mode === 'streets';
  const showLabels = mode === 'satellite';

  const sources: Record<string, any> = {
    'basemap-tiles': {
      type: 'raster',
      tiles: isStreets ? TILE_PROVIDERS.streets.tiles : TILE_PROVIDERS.satellite.tiles,
      tileSize: 256,
      maxzoom: isStreets ? TILE_PROVIDERS.streets.maxzoom : TILE_PROVIDERS.satellite.maxzoom,
      attribution: isStreets
        ? TILE_PROVIDERS.streets.attribution
        : TILE_PROVIDERS.satellite.attribution,
    },
  };

  const layers: any[] = [
    {
      id: 'world-fallback-bg',
      type: 'background',
      paint: {
        'background-color': isStreets ? '#e8ecef' : '#08131d',
      },
    },
    {
      id: 'world-basemap-layer',
      type: 'raster',
      source: 'basemap-tiles',
      paint: { 'raster-opacity': 1 },
    },
  ];

  if (showLabels && TILE_PROVIDERS.satellite.labelsTiles?.length) {
    sources['world-labels-tiles'] = {
      type: 'raster',
      tiles: TILE_PROVIDERS.satellite.labelsTiles,
      tileSize: 256,
      maxzoom: 18,
    };
    layers.push({
      id: 'world-labels-layer',
      type: 'raster',
      source: 'world-labels-tiles',
      paint: { 'raster-opacity': 0.88 },
    });
  }

  return {
    version: 8,
    name: `World ${mode}`,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources,
    layers,
  };
}

export async function applyCesiumSatelliteLayers(
  viewer: Viewer,
  styleMode: string,
  onStatusNotice?: (msg: string | null) => void
) {
  if (!viewer || viewer.isDestroyed()) return;

  const applySeq = ((viewer as any).__graceSatApplySeq || 0) + 1;
  (viewer as any).__graceSatApplySeq = applySeq;
  const isStale = () => viewer.isDestroyed() || (viewer as any).__graceSatApplySeq !== applySeq;

  viewer.imageryLayers.removeAll();

  const isStreets = styleMode === 'streets';
  const includeLabels = styleMode === 'satellite';

  try {
    const localBase = await TileMapServiceImageryProvider.fromUrl(
      buildModuleUrl('Assets/Textures/NaturalEarthII')
    );
    localBase.errorEvent.addEventListener(() => {});
    if (isStale()) return;
    viewer.imageryLayers.addImageryProvider(localBase);
  } catch {
    // Continue to external imagery provider
  }

  if (isStale()) return;

  try {
    const baseUrl = isStreets
      ? TILE_PROVIDERS.streets.tiles[0]
      : TILE_PROVIDERS.satellite.tiles[0];

    if (!baseUrl) {
      onStatusNotice?.('No satellite tile URL configured; displaying base Earth globe.');
      return;
    }

    const maxTileLevel = isStreets
      ? TILE_PROVIDERS.streets.maxzoom
      : TILE_PROVIDERS.satellite.maxzoom;

    const primaryProvider = new UrlTemplateImageryProvider({
      url: baseUrl,
      maximumLevel: maxTileLevel,
      credit: isStreets
        ? TILE_PROVIDERS.streets.attribution
        : TILE_PROVIDERS.satellite.attribution,
    });

    let loadedTileCount = 0;
    let consecutiveErrorCount = 0;
    let hasShownWarning = false;

    const markTileSuccess = () => {
      loadedTileCount += 1;
      consecutiveErrorCount = 0;
      if (hasShownWarning && !isStale()) {
        hasShownWarning = false;
        onStatusNotice?.(null);
      }
    };

    const origRequestImage = primaryProvider.requestImage.bind(primaryProvider);

    if (!isStreets && baseUrl.includes('arcgisonline.com') && typeof document !== 'undefined') {
      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = 64;
      sampleCanvas.height = 64;
      const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
      const parentTileCache = new Map<string, Promise<any>>();

      const isEsriPlaceholder = (img: any): boolean => {
        if (!sampleCtx || !img) return false;
        try {
          sampleCtx.clearRect(0, 0, 64, 64);
          sampleCtx.drawImage(img, 0, 0, 64, 64);
          const pts = [
            [4, 4],
            [59, 4],
            [4, 59],
            [59, 59],
            [32, 8],
            [32, 55],
          ];
          let minL = 255;
          let maxL = 0;
          for (const [px, py] of pts) {
            const d = sampleCtx.getImageData(px, py, 1, 1).data;
            const r = d[0];
            const g = d[1];
            const b = d[2];
            if (Math.abs(r - g) > 8 || Math.abs(g - b) > 8 || r < 185 || r > 224) {
              return false;
            }
            if (r < minL) minL = r;
            if (r > maxL) maxL = r;
          }
          return maxL - minL <= 14;
        } catch {
          return false;
        }
      };

      const cropParentQuadrant = (parentImg: any, x: number, y: number): HTMLCanvasElement => {
        const out = document.createElement('canvas');
        out.width = 256;
        out.height = 256;
        const ctx = out.getContext('2d');
        if (ctx && parentImg) {
          const pw = parentImg.naturalWidth || parentImg.width || 256;
          const ph = parentImg.naturalHeight || parentImg.height || 256;
          // Cesium decodes ImageBitmaps with flipY: true (row 0 = geographic South),
          // and cropped fallback canvases preserve that pre-flipped orientation for Texture upload.
          const isPreFlipped =
            (typeof ImageBitmap !== 'undefined' && parentImg instanceof ImageBitmap) ||
            (typeof HTMLCanvasElement !== 'undefined' && parentImg instanceof HTMLCanvasElement);
          const sx = (x % 2) * (pw / 2);
          const sy = isPreFlipped ? (y % 2 === 0 ? ph / 2 : 0) : (y % 2) * (ph / 2);
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(parentImg, sx, sy, pw / 2, ph / 2, 0, 0, 256, 256);
        }
        return out;
      };

      const fetchParentCached = (px: number, py: number, pLevel: number): Promise<any> | null => {
        const key = `${pLevel}/${px}/${py}`;
        const cached = parentTileCache.get(key);
        if (cached) return cached;
        try {
          const p = origRequestImage(px, py, pLevel, undefined);
          if (!p) return null;
          const wrapped = Promise.resolve(p).catch(() => null);
          if (parentTileCache.size >= 180) {
            const oldestKey = parentTileCache.keys().next().value;
            if (oldestKey !== undefined) parentTileCache.delete(oldestKey);
          }
          parentTileCache.set(key, wrapped);
          return wrapped;
        } catch {
          return null;
        }
      };

      const resolveValidParent = async (
        px: number,
        py: number,
        pLevel: number,
        targetX: number,
        targetY: number,
        depth: number,
        fallbackRes: any
      ): Promise<any> => {
        try {
          const pReq = fetchParentCached(px, py, pLevel);
          if (!pReq) {
            markTileSuccess();
            return fallbackRes;
          }
          const parentImg = await pReq;
          if (!parentImg) {
            markTileSuccess();
            return fallbackRes;
          }
          if (pLevel >= 11 && depth < 7 && isEsriPlaceholder(parentImg)) {
            const higher = await resolveValidParent(
              Math.floor(px / 2),
              Math.floor(py / 2),
              pLevel - 1,
              px,
              py,
              depth + 1,
              parentImg
            );
            return cropParentQuadrant(higher, targetX, targetY);
          }
          markTileSuccess();
          return cropParentQuadrant(parentImg, targetX, targetY);
        } catch {
          markTileSuccess();
          return fallbackRes;
        }
      };

      primaryProvider.requestImage = (x: number, y: number, level: number, request?: any) => {
        // Must preserve synchronous undefined return when Cesium RequestScheduler throttles;
        // returning a Promise<undefined> would cause Cesium ImageryLayer to mark tiles FAILED.
        const rawPromise = origRequestImage(x, y, level, request);
        if (!rawPromise) return undefined;
        return Promise.resolve(rawPromise).then((res) => {
          if (!res) return res;
          if (level >= 15 && isEsriPlaceholder(res)) {
            return resolveValidParent(
              Math.floor(x / 2),
              Math.floor(y / 2),
              level - 1,
              x,
              y,
              1,
              res
            );
          }
          markTileSuccess();
          return res;
        });
      };
    } else {
      primaryProvider.requestImage = (x: number, y: number, level: number, request?: any) => {
        const p = origRequestImage(x, y, level, request);
        if (!p) return p;
        return Promise.resolve(p).then((res) => {
          if (res) markTileSuccess();
          return res;
        });
      };
    }

    primaryProvider.errorEvent.addEventListener((err: any) => {
      if (isStale()) return;
      // Ignore isolated high-zoom misses once lower/regional tiles have already loaded
      if (loadedTileCount > 0 && typeof err?.level === 'number' && err.level >= 15) {
        return;
      }
      consecutiveErrorCount += 1;
      if ((loadedTileCount === 0 && consecutiveErrorCount >= 4) || consecutiveErrorCount >= 8) {
        hasShownWarning = true;
        onStatusNotice?.(
          isStreets
            ? 'Primary street map tiles temporarily unavailable; showing NaturalEarthII base globe.'
            : 'Primary satellite tiles unavailable; showing NaturalEarthII base globe.'
        );
      }
    });

    if (!isStale()) {
      viewer.imageryLayers.addImageryProvider(primaryProvider);
    }

    if (includeLabels && TILE_PROVIDERS.satellite.labelsTiles?.[0] && !isStale()) {
      const labelsProvider = new UrlTemplateImageryProvider({
        url: TILE_PROVIDERS.satellite.labelsTiles[0],
        maximumLevel: 18,
      });
      labelsProvider.errorEvent.addEventListener(() => {});
      viewer.imageryLayers.addImageryProvider(labelsProvider);
    }

    if (!isStale()) onStatusNotice?.(null);
  } catch (err) {
    if (!isStale()) {
      onStatusNotice?.(
        err instanceof Error
          ? err.message
          : 'Satellite imagery failed to load; showing base globe.'
      );
    }
  }
}
