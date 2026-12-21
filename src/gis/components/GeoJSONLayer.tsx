import { useEffect, useRef } from 'react';
import { GeoJSONSource, Map as MapLibreMapType, Popup } from 'maplibre-gl';
import {
  PLOT_STATUS_COLORS,
  PLOT_STATUS_META,
  VIZAG_DEFAULT_ANCHOR,
  isLightHexColor,
  normalizeHexColor,
  resolveStatusColorMap,
} from '../mapConfig';
import { DragPreviewDelta, GeoAnchor, GisPlot } from '../types';
import { getPlotCentroid } from '../utils/geoUtils';
import { isCoarseOrMobileViewport } from '../utils/mobilePerf';

const VIZAG_REF_ORIGIN: [number, number] = [83.3186, 17.7385]; // NH16 / Maddilapalem Visakhapatnam Hub

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatINRShort(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return 'Price on Request';
  }
  return `₹${Number(amount).toLocaleString('en-IN')}`;
}

function shiftGeoCoords(coords: any, dLng: number, dLat: number): any {
  if (!Array.isArray(coords)) return coords;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    return [coords[0] + dLng, coords[1] + dLat];
  }
  return coords.map((item) => shiftGeoCoords(item, dLng, dLat));
}

export function buildPlotsFeatureCollections(
  plots: GisPlot[],
  selectedPlotNumber: string | null,
  hoveredPlotNumber: string | null,
  matchingPlotSet: Set<string> | null,
  isFilterActive: boolean,
  dragPreviewDelta: DragPreviewDelta | null = null,
  statusColors?: Record<string, string> | null
) {
  const features: any[] = [];
  const labelFeatures: any[] = [];
  const resolvedPalette = resolveStatusColorMap(statusColors);

  for (const plot of plots || []) {
    let coords = plot.rawCoordinates;
    if (!Array.isArray(coords) || coords.length === 0) continue;

    const geomType =
      plot.geometryType === 'MultiPolygon' || Array.isArray((coords as any)?.[0]?.[0]?.[0])
        ? 'MultiPolygon'
        : 'Polygon';

    const shouldShift =
      dragPreviewDelta &&
      (!dragPreviewDelta.targetPlotNumber ||
        dragPreviewDelta.targetPlotNumber === plot.plotNumber);

    if (shouldShift && dragPreviewDelta) {
      coords = shiftGeoCoords(coords, dragPreviewDelta.dLng, dragPreviewDelta.dLat);
    }

    const isSelected = plot.plotNumber === selectedPlotNumber;
    const isHovered = plot.plotNumber === hoveredPlotNumber;
    const isMatched = !isFilterActive || !matchingPlotSet || matchingPlotSet.has(plot.plotNumber);
    const offerTag = String(plot.offerTag || '').trim();
    const offerDetails = String(plot.offerDetails || '').trim();
    const hasOffer = Boolean(offerTag || offerDetails);
    const rawBadge = offerTag || 'Offer';
    const compactOfferLabel = rawBadge.length > 16 ? `${rawBadge.slice(0, 15)}…` : rawBadge;
    const areaUnitLabel = plot.unit === 'sq. ft.' ? 'Sq.Ft' : 'Sq.Yd';

    const statusKey = (plot.status || 'available').toLowerCase();
    const effectiveHex =
      normalizeHexColor(plot.customColor) ||
      resolvedPalette[statusKey] ||
      resolvedPalette.available;
    const lightFill = isLightHexColor(effectiveHex);

    features.push({
      type: 'Feature',
      geometry: {
        type: geomType,
        coordinates: coords,
      },
      properties: {
        plotId: plot.plotId || '',
        blockId: plot.blockId || '',
        blockColor: plot.blockColor || '',
        customColor: normalizeHexColor(plot.customColor),
        fillColor: effectiveHex,
        isLightFill: lightFill,
        plotNumber: plot.plotNumber,
        status: statusKey,
        selected: isSelected,
        hovered: isHovered,
        dimmed: !isMatched,
        hasOffer,
        offerTag,
        offerDetails,
        areaSqYards: plot.areaSqYards ?? 0,
        priceINR: plot.priceINR ?? null,
        dimensions: plot.dimensions || '—',
        facing: plot.facing || '—',
        roadWidthFt: plot.roadWidthFt ?? 20,
      },
    });

    const baseCentroid =
      Array.isArray(plot.anchorCentroid) && plot.anchorCentroid.length === 2
        ? plot.anchorCentroid
        : getPlotCentroid(coords, geomType);
    const centroid =
      shouldShift && dragPreviewDelta
        ? [baseCentroid[0] + dragPreviewDelta.dLng, baseCentroid[1] + dragPreviewDelta.dLat]
        : baseCentroid;

    const compactDim = String(plot.dimensions || '').replace(/\s+/g, '');
    const idPrefix = plot.plotId ? `${plot.plotId}` : plot.plotNumber;
    labelFeatures.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: centroid },
      properties: {
        plotNumber: plot.plotNumber,
        plotId: idPrefix,
        blockId: plot.blockId || '',
        status: statusKey,
        isLightFill: lightFill,
        hasOffer,
        shortLabel: hasOffer ? `${plot.plotNumber}\n★ ${compactOfferLabel}` : plot.plotNumber,
        detailLabel: hasOffer
          ? `${plot.plotNumber}\n★ ${compactOfferLabel}\n${compactDim || `${plot.areaSqYards ?? 0} ${areaUnitLabel}`}`
          : `${plot.plotNumber}\n${compactDim || `${plot.areaSqYards ?? 0} ${areaUnitLabel}`}`,
        debugLabel: `${idPrefix}${plot.blockId ? ` · ${plot.blockId}` : ''}\n${compactDim} (${plot.areaSqYards ?? 0} ${areaUnitLabel})`,
        selected: isSelected,
        dimmed: !isMatched,
      },
    });
  }

  return {
    polygonsFC: { type: 'FeatureCollection', features },
    labelsFC: { type: 'FeatureCollection', features: labelFeatures },
  };
}

interface GeoJSONLayerProps {
  map: MapLibreMapType | null;
  styleVersion: number;
  plots: GisPlot[];
  anchoredLayoutGeoJSON: any;
  propertyAnchor?: GeoAnchor;
  dragPreviewDelta?: DragPreviewDelta | null;
  statusColors?: Record<string, string> | null;
  selectedPlotNumber: string | null;
  hoveredPlotNumber: string | null;
  matchingPlotSet: Set<string> | null;
  isFilterActive: boolean;
  showRoute: boolean;
  debugOverlay?: boolean;
  measurePoints?: [number, number][];
  measureMode?: 'distance' | 'area' | null;
  onSelectPlot?: (plotNumber: string) => void;
  onHoverPlot?: (plotNumber: string | null) => void;
}

export default function GeoJSONLayer({
  map,
  styleVersion,
  plots,
  anchoredLayoutGeoJSON,
  propertyAnchor = VIZAG_DEFAULT_ANCHOR,
  dragPreviewDelta = null,
  statusColors = null,
  selectedPlotNumber,
  hoveredPlotNumber,
  matchingPlotSet,
  isFilterActive,
  showRoute,
  debugOverlay = false,
  measurePoints = [],
  measureMode = null,
  onSelectPlot,
  onHoverPlot,
}: GeoJSONLayerProps) {
  const popupRef = useRef<Popup | null>(null);
  const handlersBoundRef = useRef(false);

  const onSelectPlotRef = useRef(onSelectPlot);
  const onHoverPlotRef = useRef(onHoverPlot);
  const latestDataRef = useRef({
    plots,
    anchoredLayoutGeoJSON,
    selectedPlotNumber,
    hoveredPlotNumber,
    matchingPlotSet,
    isFilterActive,
    dragPreviewDelta,
    statusColors,
  });
  onSelectPlotRef.current = onSelectPlot;
  onHoverPlotRef.current = onHoverPlot;
  latestDataRef.current = {
    plots,
    anchoredLayoutGeoJSON,
    selectedPlotNumber,
    hoveredPlotNumber,
    matchingPlotSet,
    isFilterActive,
    dragPreviewDelta,
    statusColors,
  };

  useEffect(() => {
    if (!map || styleVersion === 0) return;

    const safeAdd = () => {
      try {
        const latest = latestDataRef.current;
        if (!map.getSource('venture-layout-src')) {
          map.addSource('venture-layout-src', {
            type: 'geojson',
            data: latest.anchoredLayoutGeoJSON || { type: 'FeatureCollection', features: [] },
          });
        }

        if (!map.getLayer('venture-boundary-fill')) {
          map.addLayer({
            id: 'venture-boundary-fill',
            type: 'fill',
            source: 'venture-layout-src',
            filter: ['==', ['get', 'featureType'], 'venture_boundary'],
            minzoom: 8,
            paint: {
              'fill-color': '#1264A0',
              'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.2, 13.5, 0.08, 16, 0.02],
            },
          });
        }

        if (!map.getLayer('venture-boundary-outline')) {
          map.addLayer({
            id: 'venture-boundary-outline',
            type: 'line',
            source: 'venture-layout-src',
            filter: ['==', ['get', 'featureType'], 'venture_boundary'],
            minzoom: 8,
            paint: {
              'line-color': '#20B7D5',
              'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2, 16, 2.2, 19, 2.8],
              'line-dasharray': [4, 2],
              'line-opacity': 0.92,
            },
          });
        }

        if (!map.getLayer('venture-park-fill')) {
          map.addLayer({
            id: 'venture-park-fill',
            type: 'fill',
            source: 'venture-layout-src',
            filter: ['==', ['get', 'featureType'], 'park'],
            minzoom: 13.5,
            paint: { 'fill-color': '#16a34a', 'fill-opacity': 0.36 },
          });
        }

        if (!map.getLayer('venture-park-outline')) {
          map.addLayer({
            id: 'venture-park-outline',
            type: 'line',
            source: 'venture-layout-src',
            filter: ['==', ['get', 'featureType'], 'park'],
            minzoom: 13.5,
            paint: { 'line-color': '#4ade80', 'line-width': 1.4 },
          });
        }

        if (!map.getLayer('venture-roads-casing')) {
          map.addLayer({
            id: 'venture-roads-casing',
            type: 'line',
            source: 'venture-layout-src',
            filter: ['==', ['get', 'featureType'], 'road_union'],
            minzoom: 13.5,
            paint: { 'line-color': '#cbd5e1', 'line-width': 1.8, 'line-opacity': 0.85 },
          });
        }

        if (!map.getLayer('venture-roads-fill')) {
          map.addLayer({
            id: 'venture-roads-fill',
            type: 'fill',
            source: 'venture-layout-src',
            filter: ['==', ['get', 'featureType'], 'road_union'],
            minzoom: 13.5,
            paint: { 'fill-color': '#181C22', 'fill-opacity': 0.96 },
          });
        }

        if (!map.getLayer('venture-roads-centerline')) {
          map.addLayer({
            id: 'venture-roads-centerline',
            type: 'line',
            source: 'venture-layout-src',
            filter: ['==', ['get', 'featureType'], 'road_centerline'],
            minzoom: 15.8,
            paint: {
              'line-color': '#f8fafc',
              'line-width': 1.0,
              'line-dasharray': [3, 3],
              'line-opacity': 0.45,
            },
          });
        }

        const latestPlots = latestDataRef.current;
        const { polygonsFC, labelsFC } = buildPlotsFeatureCollections(
          latestPlots.plots,
          latestPlots.selectedPlotNumber,
          latestPlots.hoveredPlotNumber,
          latestPlots.matchingPlotSet,
          latestPlots.isFilterActive,
          latestPlots.dragPreviewDelta,
          latestPlots.statusColors
        );

        if (!map.getSource('venture-plots-src')) {
          map.addSource('venture-plots-src', {
            type: 'geojson',
            data: polygonsFC as any,
          });
        }

        if (!map.getSource('venture-plot-labels-src')) {
          map.addSource('venture-plot-labels-src', {
            type: 'geojson',
            data: labelsFC as any,
          });
        }

        if (!map.getLayer('venture-plots-fill')) {
          map.addLayer({
            id: 'venture-plots-fill',
            type: 'fill',
            source: 'venture-plots-src',
            minzoom: 13.5,
            paint: {
              'fill-color': [
                'case',
                ['boolean', ['get', 'selected'], false],
                PLOT_STATUS_COLORS.selected,
                ['coalesce', ['get', 'fillColor'], PLOT_STATUS_COLORS.available],
              ],
              'fill-opacity': [
                'case',
                ['boolean', ['get', 'selected'], false],
                0.95,
                ['boolean', ['get', 'hovered'], false],
                0.92,
                ['boolean', ['get', 'dimmed'], false],
                0.2,
                0.84,
              ],
            },
          });
        }

        if (!map.getLayer('venture-plots-outline')) {
          map.addLayer({
            id: 'venture-plots-outline',
            type: 'line',
            source: 'venture-plots-src',
            minzoom: 13.5,
            paint: {
              'line-color': 'rgba(30,41,59,0.55)',
              'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.7, 17, 1.15, 19.5, 1.6],
              'line-opacity': ['case', ['boolean', ['get', 'dimmed'], false], 0.28, 0.92],
            },
          });
        }

        if (!map.getLayer('venture-plots-block-outline')) {
          map.addLayer({
            id: 'venture-plots-block-outline',
            type: 'line',
            source: 'venture-plots-src',
            filter: ['in', ['get', 'blockColor'], ['literal', ['orange', 'blue']]],
            minzoom: 13.5,
            paint: {
              'line-color': [
                'match',
                ['get', 'blockColor'],
                'orange',
                '#EA580C',
                'blue',
                '#0284C7',
                'rgba(255,255,255,0.9)',
              ],
              'line-width': ['interpolate', ['linear'], ['zoom'], 14, 1.0, 17, 1.65, 19.5, 2.2],
              'line-opacity': ['case', ['boolean', ['get', 'dimmed'], false], 0.35, 0.92],
            },
          });
        }

        if (!map.getLayer('venture-debug-ref-points')) {
          map.addLayer({
            id: 'venture-debug-ref-points',
            type: 'circle',
            source: 'venture-layout-src',
            filter: ['in', ['get', 'featureType'], ['literal', ['reference_point', 'calibration_point_local', 'calibration_point_target']]],
            layout: { visibility: debugOverlay ? 'visible' : 'none' },
            paint: {
              'circle-radius': 6,
              'circle-color': [
                'match',
                ['get', 'featureType'],
                'calibration_point_local',
                '#F59E0B',
                'calibration_point_target',
                '#10B981',
                '#EF4444',
              ],
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2,
            },
          });
        }

        if (!map.getLayer('venture-debug-ref-labels')) {
          map.addLayer({
            id: 'venture-debug-ref-labels',
            type: 'symbol',
            source: 'venture-layout-src',
            filter: ['in', ['get', 'featureType'], ['literal', ['reference_point', 'calibration_point_local', 'calibration_point_target']]],
            layout: {
              visibility: debugOverlay ? 'visible' : 'none',
              'text-field': ['get', 'name'],
              'text-size': 8.2,
              'text-offset': [0, -1.3],
              'text-allow-overlap': true,
            },
            paint: {
              'text-color': '#FEF08A',
              'text-halo-color': '#0F172A',
              'text-halo-width': 1.8,
            },
          });
        }

        if (!map.getLayer('venture-debug-cal-links')) {
          map.addLayer({
            id: 'venture-debug-cal-links',
            type: 'line',
            source: 'venture-layout-src',
            filter: ['==', ['get', 'featureType'], 'calibration_link'],
            layout: { visibility: debugOverlay ? 'visible' : 'none' },
            paint: {
              'line-color': '#FDE047',
              'line-width': 2,
              'line-dasharray': [2, 2],
            },
          });
        }

        if (!map.getLayer('venture-plots-offer-outline')) {
          map.addLayer({
            id: 'venture-plots-offer-outline',
            type: 'line',
            source: 'venture-plots-src',
            filter: ['==', ['get', 'hasOffer'], true],
            minzoom: 13.5,
            paint: {
              'line-color': '#F59E0B',
              'line-width': ['interpolate', ['linear'], ['zoom'], 14, 1.8, 17, 2.8, 19.5, 3.6],
              'line-opacity': ['case', ['boolean', ['get', 'dimmed'], false], 0.45, 0.98],
            },
          });
        }

        if (!map.getLayer('venture-plots-hover-outline')) {
          map.addLayer({
            id: 'venture-plots-hover-outline',
            type: 'line',
            source: 'venture-plots-src',
            filter: ['==', ['get', 'hovered'], true],
            minzoom: 13.5,
            paint: { 'line-color': '#ffffff', 'line-width': 2.4 },
          });
        }

        if (!map.getLayer('venture-plots-selected-outline')) {
          map.addLayer({
            id: 'venture-plots-selected-outline',
            type: 'line',
            source: 'venture-plots-src',
            filter: ['==', ['get', 'selected'], true],
            minzoom: 13.5,
            paint: { 'line-color': '#1264A0', 'line-width': 3.4 },
          });
        }

        if (!map.getLayer('venture-boundary-label')) {
          map.addLayer({
            id: 'venture-boundary-label',
            type: 'symbol',
            source: 'venture-layout-src',
            filter: ['==', ['get', 'featureType'], 'venture_boundary_label'],
            minzoom: 10.5,
            maxzoom: 15.6,
            layout: {
              'text-field': ['get', 'name'],
              'text-size': 12,
              'text-allow-overlap': true,
            },
            paint: {
              'text-color': '#f0f9ff',
              'text-halo-color': '#164B78',
              'text-halo-width': 1.8,
            },
          });
        }

        if (!map.getLayer('venture-road-labels')) {
          map.addLayer({
            id: 'venture-road-labels',
            type: 'symbol',
            source: 'venture-layout-src',
            filter: ['==', ['get', 'featureType'], 'road_centerline'],
            minzoom: 16.5,
            layout: {
              'symbol-placement': 'line',
              'text-field': ['get', 'name'],
              'text-size': 9.5,
              'text-max-angle': 30,
              'symbol-spacing': 120,
            },
            paint: {
              'text-color': '#e2e8f0',
              'text-halo-color': '#0f172a',
              'text-halo-width': 1.4,
              'text-opacity': 0.9,
            },
          });
        }

        if (!map.getLayer('venture-plot-numbers')) {
          map.addLayer({
            id: 'venture-plot-numbers',
            type: 'symbol',
            source: 'venture-plot-labels-src',
            filter: ['!=', ['get', 'hasOffer'], true],
            minzoom: 15.0,
            layout: {
              'text-field': [
                'step',
                ['zoom'],
                ['get', 'shortLabel'],
                18.2,
                ['get', 'detailLabel'],
              ],
              'text-size': ['interpolate', ['linear'], ['zoom'], 15.0, 8.5, 17.5, 11, 19.5, 12.5],
              'text-allow-overlap': false,
              'text-ignore-placement': false,
              'text-padding': 2,
              'text-line-height': 1.15,
            },
            paint: {
              'text-color': [
                'case',
                ['boolean', ['get', 'isLightFill'], false],
                '#0F172A',
                '#FFFFFF',
              ],
              'text-halo-color': [
                'case',
                ['boolean', ['get', 'isLightFill'], false],
                '#FFFFFF',
                '#0F172A',
              ],
              'text-halo-width': 1.9,
              'text-opacity': ['case', ['boolean', ['get', 'dimmed'], false], 0.35, 1],
            },
          });
        }

        if (!map.getLayer('venture-plot-offer-numbers')) {
          map.addLayer({
            id: 'venture-plot-offer-numbers',
            type: 'symbol',
            source: 'venture-plot-labels-src',
            filter: ['==', ['get', 'hasOffer'], true],
            minzoom: 14.5,
            layout: {
              'text-field': [
                'step',
                ['zoom'],
                ['get', 'shortLabel'],
                18.2,
                ['get', 'detailLabel'],
              ],
              'text-size': ['interpolate', ['linear'], ['zoom'], 14.5, 9, 17.5, 11, 19.5, 12.5],
              'text-allow-overlap': false,
              'text-ignore-placement': false,
              'text-padding': 2,
              'text-line-height': 1.15,
            },
            paint: {
              'text-color': '#FEF3C7',
              'text-halo-color': '#78350F',
              'text-halo-width': 2.1,
              'text-opacity': ['case', ['boolean', ['get', 'dimmed'], false], 0.4, 1],
            },
          });
        }

        if (!map.getLayer('venture-amenity-labels')) {
          map.addLayer({
            id: 'venture-amenity-labels',
            type: 'symbol',
            source: 'venture-layout-src',
            filter: ['in', ['get', 'featureType'], ['literal', ['park', 'amenity']]],
            minzoom: 16.0,
            layout: {
              'text-field': ['get', 'name'],
              'text-size': 11,
              'text-allow-overlap': false,
            },
            paint: {
              'text-color': '#ecfdf5',
              'text-halo-color': '#064e3b',
              'text-halo-width': 1.5,
            },
          });
        }

        if (!map.getSource('venture-route-src')) {
          map.addSource('venture-route-src', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
        }

        if (!map.getLayer('venture-route-line')) {
          map.addLayer({
            id: 'venture-route-line',
            type: 'line',
            source: 'venture-route-src',
            filter: ['==', ['geometry-type'], 'LineString'],
            paint: {
              'line-color': '#20B7D5',
              'line-width': 3.5,
              'line-dasharray': [2, 1.5],
              'line-opacity': 0.92,
            },
          });
        }

        if (!map.getLayer('venture-route-origin')) {
          map.addLayer({
            id: 'venture-route-origin',
            type: 'circle',
            source: 'venture-route-src',
            filter: ['==', ['geometry-type'], 'Point'],
            paint: {
              'circle-radius': 6,
              'circle-color': '#1264A0',
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2,
            },
          });
        }

        if (!map.getSource('venture-measure-src')) {
          map.addSource('venture-measure-src', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
        }

        if (!map.getLayer('venture-measure-fill')) {
          map.addLayer({
            id: 'venture-measure-fill',
            type: 'fill',
            source: 'venture-measure-src',
            filter: ['==', ['geometry-type'], 'Polygon'],
            paint: { 'fill-color': '#20B7D5', 'fill-opacity': 0.22 },
          });
        }

        if (!map.getLayer('venture-measure-line')) {
          map.addLayer({
            id: 'venture-measure-line',
            type: 'line',
            source: 'venture-measure-src',
            filter: ['in', ['geometry-type'], ['literal', ['LineString', 'Polygon']]],
            paint: { 'line-color': '#20B7D5', 'line-width': 2.5 },
          });
        }

        if (!map.getLayer('venture-measure-points')) {
          map.addLayer({
            id: 'venture-measure-points',
            type: 'circle',
            source: 'venture-measure-src',
            filter: ['==', ['geometry-type'], 'Point'],
            paint: {
              'circle-radius': 5,
              'circle-color': '#1264A0',
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2,
            },
          });
        }

        if (!handlersBoundRef.current) {
          handlersBoundRef.current = true;
          popupRef.current = new Popup({
            closeButton: false,
            closeOnClick: false,
            offset: 12,
          });

          map.on('mousemove', 'venture-plots-fill', (e) => {
            if (isCoarseOrMobileViewport()) return;
            const feature = e.features?.[0];
            if (!feature) return;
            map.getCanvas().style.cursor = 'pointer';
            const props = feature.properties || {};
            onHoverPlotRef.current?.(props.plotNumber);

            const statusMeta = PLOT_STATUS_META[props.status] || PLOT_STATUS_META.available;
            const hasOffer = Boolean(props.hasOffer && (props.offerTag || props.offerDetails));
            const offerTitle = escapeHtml(props.offerTag || 'Special Offer');
            const offerDesc = props.offerDetails ? escapeHtml(props.offerDetails) : '';
            const offerHtml = hasOffer
              ? `<div style="margin-top:6px;padding:4px 7px;border-radius:7px;background:#FFFBEB;border:1px solid #FCD34D;color:#78350F;">
                  <div style="font-size:10px;font-weight:800;letter-spacing:0.02em;">&#9733; ${offerTitle}</div>
                  ${offerDesc ? `<div style="font-size:10px;margin-top:1px;line-height:1.3;color:#92400E;">${offerDesc}</div>` : ''}
                </div>`
              : '';
            const blockBadge = props.blockId
              ? `<span style="padding:1px 5px;border-radius:4px;font-size:9px;font-weight:700;background:${props.blockColor === 'orange' ? '#FFEDD5' : '#E0F2FE'};color:${props.blockColor === 'orange' ? '#9A3412' : '#075985'};">${escapeHtml(props.blockId)}</span>`
              : '';
            const html = `
              <div style="font-family:Inter,Manrope,system-ui,sans-serif;min-width:176px;max-width:250px;color:#0f172a;font-size:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-weight:700;">
                  <span>Plot ${escapeHtml(props.plotNumber)} ${blockBadge}</span>
                  <span style="padding:1px 6px;border-radius:999px;font-size:10px;background:${statusMeta.color}22;color:#0f172a;border:1px solid ${statusMeta.color};">
                    ${statusMeta.label}
                  </span>
                </div>
                <div style="margin-top:4px;color:#475569;font-size:11px;">
                  ${escapeHtml(props.areaSqYards)} Sq.Yds · ${escapeHtml(props.dimensions)}
                </div>
                <div style="margin-top:2px;font-weight:700;color:#1264A0;">
                  ${formatINRShort(props.priceINR)}
                </div>
                ${offerHtml}
              </div>
            `;
            popupRef.current?.setLngLat(e.lngLat).setHTML(html).addTo(map);
          });

          map.on('mouseleave', 'venture-plots-fill', () => {
            if (isCoarseOrMobileViewport()) return;
            map.getCanvas().style.cursor = '';
            onHoverPlotRef.current?.(null);
            popupRef.current?.remove();
          });

          map.on('click', 'venture-plots-fill', (e) => {
            const feature = e.features?.[0];
            if (!feature) return;
            (e.originalEvent as any).__plotHandled = true;
            onSelectPlotRef.current?.(feature.properties?.plotNumber);
          });
        }
      } catch (err) {
        console.warn('GeoJSONLayer setup deferred:', err instanceof Error ? err.message : err);
      }
    };

    safeAdd();
  }, [map, styleVersion]);

  useEffect(() => {
    if (!map || styleVersion === 0) return;
    const vis = debugOverlay ? 'visible' : 'none';
    for (const id of [
      'venture-debug-ref-points',
      'venture-debug-ref-labels',
      'venture-debug-cal-links',
    ]) {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', vis);
      }
    }
    if (map.getLayer('venture-plot-numbers')) {
      map.setLayoutProperty(
        'venture-plot-numbers',
        'text-field',
        debugOverlay
          ? ['get', 'debugLabel']
          : ['step', ['zoom'], ['get', 'shortLabel'], 17.8, ['get', 'detailLabel']]
      );
      map.setLayoutProperty('venture-plot-numbers', 'text-allow-overlap', debugOverlay);
    }
  }, [map, styleVersion, debugOverlay]);

  useEffect(() => {
    return () => {
      popupRef.current?.remove();
      handlersBoundRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!map || styleVersion === 0) return;
    const polySrc = map.getSource('venture-plots-src') as GeoJSONSource | undefined;
    const lblSrc = map.getSource('venture-plot-labels-src') as GeoJSONSource | undefined;
    if (!polySrc || !lblSrc) return;

    const { polygonsFC, labelsFC } = buildPlotsFeatureCollections(
      plots,
      selectedPlotNumber,
      hoveredPlotNumber,
      matchingPlotSet,
      isFilterActive,
      dragPreviewDelta,
      statusColors
    );
    polySrc.setData(polygonsFC as any);
    lblSrc.setData(labelsFC as any);
  }, [
    map,
    styleVersion,
    plots,
    statusColors,
    selectedPlotNumber,
    hoveredPlotNumber,
    matchingPlotSet,
    isFilterActive,
    dragPreviewDelta,
  ]);

  useEffect(() => {
    if (!map || styleVersion === 0 || !anchoredLayoutGeoJSON) return;
    const src = map.getSource('venture-layout-src') as GeoJSONSource | undefined;
    if (!src) return;
    if (dragPreviewDelta && !dragPreviewDelta.targetPlotNumber) {
      src.setData({
        ...anchoredLayoutGeoJSON,
        features: (anchoredLayoutGeoJSON.features || []).map((f: any) => ({
          ...f,
          geometry: {
            ...f.geometry,
            coordinates: shiftGeoCoords(
              f.geometry.coordinates,
              dragPreviewDelta.dLng,
              dragPreviewDelta.dLat
            ),
          },
        })),
      });
      return;
    }
    src.setData(anchoredLayoutGeoJSON);
  }, [map, styleVersion, anchoredLayoutGeoJSON, dragPreviewDelta]);

  useEffect(() => {
    if (!map || styleVersion === 0) return;
    const src = map.getSource('venture-route-src') as GeoJSONSource | undefined;
    if (!src) return;

    if (!showRoute) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const anchorLng = propertyAnchor?.lng ?? VIZAG_DEFAULT_ANCHOR.lng;
    const anchorLat = propertyAnchor?.lat ?? VIZAG_DEFAULT_ANCHOR.lat;

    src.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [
              VIZAG_REF_ORIGIN,
              [anchorLng - 0.006, anchorLat - 0.004],
              [anchorLng, anchorLat],
            ],
          },
          properties: { label: 'Route from Visakhapatnam City Corridor' },
        },
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: VIZAG_REF_ORIGIN },
          properties: { label: 'NH16 / Visakhapatnam Corridor' },
        },
      ],
    });
  }, [map, styleVersion, showRoute, propertyAnchor?.lng, propertyAnchor?.lat]);

  useEffect(() => {
    if (!map || styleVersion === 0) return;
    const src = map.getSource('venture-measure-src') as GeoJSONSource | undefined;
    if (!src) return;

    if (!measurePoints.length) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const features: any[] = measurePoints.map((pt, idx) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: pt },
      properties: { index: idx + 1 },
    }));

    if (measurePoints.length >= 2) {
      if (measureMode === 'area' && measurePoints.length >= 3) {
        features.push({
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[...measurePoints, measurePoints[0]]],
          },
          properties: {},
        });
      } else {
        features.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: measurePoints },
          properties: {},
        });
      }
    }

    src.setData({ type: 'FeatureCollection', features });
  }, [map, styleVersion, measurePoints, measureMode]);

  return null;
}
