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
