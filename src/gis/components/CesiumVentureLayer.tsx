import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cartesian2,
  Cartesian3,
  Cartographic,
  Color,
  ColorMaterialProperty,
  DistanceDisplayCondition,
  EllipsoidTerrainProvider,
  HeadingPitchRoll,
  LabelStyle,
  NearFarScalar,
  PolygonHierarchy,
  ShadowMode,
  Transforms,
  VerticalOrigin,
  Viewer,
  sampleTerrainMostDetailed,
} from 'cesium';
import {
  VIZAG_DEFAULT_ANCHOR,
  isLightHexColor,
  normalizeHexColor,
  resolveStatusColorMap,
} from '../mapConfig';
import { GeoAnchor, GisPlot, LocalBounds, VenturePark, VentureRoad } from '../types';
import { buildEnuFrame, localXZToWGS84Cartesian } from '../utils/cesiumFrame';
import { computeLocalBounds, offsetRingPoints } from '../utils/geojsonNormalizer';
import { isCoarseOrMobileViewport } from '../utils/mobilePerf';

const GLB_URLS: Record<string, string> = {
  gate: '/models/entrance-gate.glb',
  guardhouse: '/models/guardhouse.glb',
  clubhouse: '/models/clubhouse.glb',
  gazebo: '/models/gazebo.glb',
  bench: '/models/bench.glb',
  streetlight: '/models/streetlight.glb',
  canopy: '/models/tree-canopy.glb',
  ornamental: '/models/tree-ornamental.glb',
  palm: '/models/tree-palm.glb',
  shrub: '/models/plant-shrub.glb',
  human: '/models/human.glb',
};

let preloadStarted = false;
function preloadMasterplanGlbAssets() {
  if (preloadStarted || typeof fetch !== 'function') return;
  preloadStarted = true;
  Object.values(GLB_URLS).forEach((url) => {
    fetch(url).catch(() => {});
  });
}

/**
 * Pumps Cesium requestRender() until async Entity polygon/ground workers mark
 * `dataSourceDisplay.ready === true` after actual rendered frames (plus two settling frames).
 */
function startCesiumEntityRenderPump(viewer: Viewer, maxMs = 8000): () => void {
  let cancelled = false;
  let timerId: number | undefined;
  let framesRendered = 0;
  let settledAfterReady = 0;
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const stop = (removeListener?: () => void) => {
    cancelled = true;
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timerId = undefined;
    }
    if (typeof removeListener === 'function') removeListener();
  };

  let removePostRender: (() => void) | undefined;
  const onPostRender = () => {
    if (cancelled || viewer.isDestroyed()) {
      stop(removePostRender);
      return;
    }
    framesRendered += 1;
    const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt;
    const isReady = Boolean((viewer as any).dataSourceDisplay?.ready);
    if (framesRendered >= 6 && elapsed >= 1800 && isReady) {
      settledAfterReady += 1;
      if (settledAfterReady >= 3) {
        stop(removePostRender);
      }
    } else if (!isReady) {
      settledAfterReady = 0;
    }
  };

  if (viewer.scene?.postRender) {
    removePostRender = viewer.scene.postRender.addEventListener(onPostRender);
  }

  const tick = () => {
    if (cancelled || viewer.isDestroyed()) {
      stop(removePostRender);
      return;
    }
    const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt;
    if (elapsed >= maxMs) {
      stop(removePostRender);
      return;
    }
    viewer.scene?.requestRender?.();
    timerId = window.setTimeout(tick, 90);
  };

  viewer.scene?.requestRender?.();
  timerId = window.setTimeout(tick, 75);

  return () => stop(removePostRender);
}

function localRingToCartesians(
  ring: number[][],
  enuMatrix: any,
  bearingDeg: number,
  upMeters = 0,
  scaleFactor = 1.0
) {
  return ring.map(([x, z]) => localXZToWGS84Cartesian(x, z, upMeters, enuMatrix, bearingDeg, scaleFactor));
}

function createOrientedQuaternion(
  positionCartesian: Cartesian3,
  rotY = 0,
  headingOffsetRad = 0
) {
  const hpr = new HeadingPitchRoll(-rotY + headingOffsetRad, 0, 0);
  return Transforms.headingPitchRollQuaternion(positionCartesian, hpr);
}

function resolvePlotOfferLabel(plot: GisPlot, isSelected: boolean) {
  const offerTag = String(plot.offerTag || '').trim();
  const offerDetails = String(plot.offerDetails || '').trim();
  const hasOffer = Boolean(offerTag || offerDetails);
  const rawBadge = offerTag || 'Offer';
  const compactBadge = rawBadge.length > 16 ? `${rawBadge.slice(0, 15)}…` : rawBadge;
  const text = isSelected
    ? `${plot.plotNumber}${hasOffer ? ` ★ ${compactBadge}` : ''}\n${plot.areaSqYards} Sq.Yds`
    : hasOffer
    ? `${plot.plotNumber}\n★ ${compactBadge}`
    : plot.plotNumber;
  return { hasOffer, text };
}

function resolvePlotVisualColors(
  plot: GisPlot,
  {
    isSelected,
    isHovered,
    isMatched,
    statusColors,
  }: {
    isSelected: boolean;
    isHovered: boolean;
    isMatched: boolean;
    statusColors?: Record<string, string> | null;
  }
) {
  const palette = resolveStatusColorMap(statusColors);
  const statusKey = (plot.status || 'available').toLowerCase();
  const customHex = normalizeHexColor(plot.customColor);
  const hasCustomStatusColor = Boolean(normalizeHexColor(statusColors?.[statusKey]));
  const baseHex = isSelected
    ? palette.selected
    : customHex ||
      (statusKey === 'available' && !hasCustomStatusColor
        ? '#FFF8CC'
        : palette[statusKey] || '#FFF8CC');
  const hasOffer = Boolean((plot.offerTag && plot.offerTag.trim()) || (plot.offerDetails && plot.offerDetails.trim()));

  let fillColor = Color.fromCssColorString(baseHex);
  if (isHovered && !isSelected) {
    fillColor = fillColor.brighten(0.16, new Color());
  }
  const fillAlpha = !isMatched ? 0.28 : isSelected ? 1.0 : isHovered ? 0.99 : 1.0;
  const blockHex =
    plot.blockColor === 'orange'
      ? '#ea580c'
      : plot.blockColor === 'blue'
      ? '#0284c7'
      : '';
  const wallHex = isSelected
    ? '#2563eb'
    : isHovered
    ? '#ffffff'
    : hasOffer
    ? '#f59e0b'
    : blockHex || '#d9c58c';
  const wallColor = Color.fromCssColorString(wallHex).withAlpha(!isMatched ? 0.4 : 0.98);
  const wallOutlineColor = Color.fromCssColorString(
    isSelected
      ? '#93c5fd'
      : isHovered
      ? '#0f172a'
      : hasOffer
      ? '#b45309'
      : '#64748b'
  );

  return {
    hasOffer,
    isLightFill: !isSelected && isLightHexColor(baseHex),
    washColor: fillColor.withAlpha(fillAlpha),
    soilAlpha: !isMatched ? 0.4 : 0.98,
    wallColor,
    wallOutlineColor,
  };
}

interface CesiumVentureLayerProps {
  viewer: Viewer | null;
  propertyAnchor?: GeoAnchor | null;
  plots: GisPlot[];
  roads: VentureRoad[];
  parks: VenturePark[];
  boundaryPolygon?: number[][][] | null;
  ventureBounds: LocalBounds | null;
  layoutObjects: any;
  selectedPlotNumber: string | null;
  hoveredPlotNumber: string | null;
  matchingPlotSet: Set<string> | null;
  isFilterActive: boolean;
  statusColors?: Record<string, string> | null;
  detailTier?: 'far' | 'preload' | 'near';
  onTerrainInfoChange?: (info: string) => void;
}

export default function CesiumVentureLayer({
  viewer,
  propertyAnchor = null,
  plots,
  roads,
  parks,
  boundaryPolygon = null,
  ventureBounds,
  layoutObjects,
  selectedPlotNumber,
  hoveredPlotNumber,
  matchingPlotSet,
  isFilterActive,
  statusColors = null,
  detailTier = 'far',
  onTerrainInfoChange,
}: CesiumVentureLayerProps) {
  const staticEntityIdsRef = useRef<string[]>([]);
  const detailAssetIdsRef = useRef<string[]>([]);
  const plotEntitiesRef = useRef<
    {
      plotNumber: string;
      centroid: [number, number];
      soilEnt: any;
      washEnt: any;
      wallEnt: any;
      lblEnt: any;
    }[]
  >([]);
  const selectionBeaconRef = useRef<any>(null);

  const [groundBaseElev, setGroundBaseElev] = useState(0);
  const [enableDetailedAssets, setEnableDetailedAssets] = useState(() => detailTier === 'near');

  const anchor = propertyAnchor || VIZAG_DEFAULT_ANCHOR;
  const bearingDeg = anchor.bearingDeg || 0;
  const scaleFactor =
    Number.isFinite(anchor.scaleFactor) && Number(anchor.scaleFactor) > 0
      ? Number(anchor.scaleFactor)
      : 1.0;

  const plotGeometryKey = useMemo(() => {
    return (plots || [])
      .map((p) => {
        const firstPt = p.polygons?.[0]?.[0]?.[0];
        const ptSig = firstPt ? `${firstPt[0].toFixed(2)},${firstPt[1].toFixed(2)}` : '';
        return `${p.plotNumber}:${p.polygons?.[0]?.[0]?.length || 0}:${ptSig}`;
      })
      .join('|');
  }, [plots]);

  useEffect(() => {
    if (detailTier === 'preload' || detailTier === 'near') {
      preloadMasterplanGlbAssets();
    }
    if (detailTier === 'near' && !enableDetailedAssets) {
      setEnableDetailedAssets(true);
    }
  }, [detailTier, enableDetailedAssets]);

  useEffect(() => {
    if (!viewer || viewer.isDestroyed()) return;
    let cancelled = false;

    const sampleOriginTerrain = async () => {
      const provider = viewer.terrainProvider;
      if (!provider || provider instanceof EllipsoidTerrainProvider) {
        if (!cancelled) {
          setGroundBaseElev(0);
          onTerrainInfoChange?.('WGS84 Ellipsoid (0.0m reference)');
        }
        return;
      }

      try {
        const samples = [Cartographic.fromDegrees(anchor.lng, anchor.lat)];
        const updated = await sampleTerrainMostDetailed(provider, samples);
        if (cancelled || viewer.isDestroyed()) return;
        const elev = Number.isFinite(updated?.[0]?.height) ? updated[0].height : 0;
        setGroundBaseElev(elev);
        onTerrainInfoChange?.(`Cesium DEM Terrain (${elev.toFixed(1)}m MSL)`);
      } catch {
        if (!cancelled) {
          setGroundBaseElev(0);
          onTerrainInfoChange?.('WGS84 Ellipsoid (terrain fallback)');
        }
      }
    };

    sampleOriginTerrain();
    const removeListener = viewer.scene?.globe?.terrainProviderChanged?.addEventListener?.(
      sampleOriginTerrain
    );

    return () => {
      cancelled = true;
      if (typeof removeListener === 'function') removeListener();
    };
  }, [viewer, anchor.lng, anchor.lat]);

  const removeEntitiesById = (idsRef: React.MutableRefObject<string[]>) => {
    if (!viewer || viewer.isDestroyed()) return;
    for (const id of idsRef.current) {
      viewer.entities.removeById(id);
    }
    idsRef.current = [];
  };

  // Static Infrastructure (Footprint, Walls, Roads, Parks)
  useEffect(() => {
    const activeBounds =
      ventureBounds ||
      (plots.length
        ? computeLocalBounds(plots.flatMap((p) => (p.polygons || []).map((poly) => poly[0])))
        : null);
    if (!viewer || viewer.isDestroyed() || !activeBounds) return;

    removeEntitiesById(staticEntityIdsRef);
    const ids: string[] = [];
    const addEntity = (spec: any) => {
      if (viewer.isDestroyed()) return null;
      const ent = viewer.entities.add(spec);
      ids.push(ent.id);
      return ent;
    };

    const mobilePerf = isCoarseOrMobileViewport();
    const enu = buildEnuFrame(groundBaseElev, anchor);
    const distVentureDetail = new DistanceDisplayCondition(0, mobilePerf ? 2600 : 3800);
    const distRoadMarks = new DistanceDisplayCondition(0, mobilePerf ? 650 : 1600);
    const distRegionalOutline = new DistanceDisplayCondition(0, 65000);

    // Authentic irregular venture boundary outline ONLY — no artificial green rectangle slab or fake box walls!
    const boundaryRing =
      Array.isArray(boundaryPolygon) && boundaryPolygon[0]?.length >= 4
        ? boundaryPolygon[0]
        : null;

    if (boundaryRing) {
      addEntity({
        id: 'venture-irregular-boundary',
        polyline: {
          positions: localRingToCartesians(boundaryRing, enu, bearingDeg, 0.24, scaleFactor),
          width: 2.8,
          material: Color.fromCssColorString('#20B7D5').withAlpha(0.92),
          clampToGround: false,
          distanceDisplayCondition: distRegionalOutline,
        },
      });
    } else {
      const padX = 3;
      const padZ = 3;
      const minX = activeBounds.minX - padX;
      const maxX = activeBounds.maxX + padX;
      const minZ = activeBounds.minZ - padZ;
      const maxZ = activeBounds.maxZ + padZ;
      const fallbackCorners = [
        [minX, minZ],
        [maxX, minZ],
        [maxX, maxZ],
        [minX, maxZ],
        [minX, minZ],
      ];
      addEntity({
        id: 'venture-regional-footprint',
        polyline: {
          positions: localRingToCartesians(fallbackCorners, enu, bearingDeg, 0.24, scaleFactor),
          width: 2.5,
          material: Color.fromCssColorString('#20B7D5').withAlpha(0.85),
          clampToGround: false,
          distanceDisplayCondition: distRegionalOutline,
        },
      });
    }

    // Render EVERY road strictly from its actual polygon geometry (supports tapered/skewed cross roads)
    (roads || []).forEach((road, rIdx) => {
      road.polygons.forEach((poly, pIdx) => {
        const ring = poly?.[0];
        if (!ring || ring.length < 3) return;
        addEntity({
          id: `venture-road-paver-${rIdx}-${pIdx}`,
          polygon: {
            hierarchy: new PolygonHierarchy(localRingToCartesians(ring, enu, bearingDeg, 0, scaleFactor)),
            height: groundBaseElev + 0.01,
            extrudedHeight: groundBaseElev + 0.09,
            material: Color.fromCssColorString('#2C333D').withAlpha(0.98),
            outline: true,
            outlineColor: Color.fromCssColorString('#CBD5E1').withAlpha(0.45),
            shadows: ShadowMode.DISABLED,
            distanceDisplayCondition: distVentureDetail,
          },
        });
      });
    });

    (parks || []).forEach((park, pIdx) => {
      const outer = park.polygons?.[0]?.[0];
      if (!outer) return;
      const b = park.bounds || computeLocalBounds([outer]);
      addEntity({
        id: `venture-park-lawn-${pIdx}`,
        polygon: {
          hierarchy: new PolygonHierarchy(localRingToCartesians(outer, enu, bearingDeg, 0, scaleFactor)),
          height: groundBaseElev + 0.05,
          extrudedHeight: groundBaseElev + 0.1,
          material: Color.fromCssColorString('#22c55e').withAlpha(0.65),
          distanceDisplayCondition: distVentureDetail,
        },
      });
      addEntity({
        id: `venture-park-label-${pIdx}`,
        position: localXZToWGS84Cartesian(b.centerX, b.centerZ, groundBaseElev + 3.0, enu, bearingDeg, scaleFactor),
        label: {
          text: park.name || 'Community Green Park',
          font: mobilePerf ? '600 9.5px Inter, system-ui, sans-serif' : '700 11px Inter, system-ui, sans-serif',
          fillColor: Color.fromCssColorString('#dcfce7'),
          outlineColor: Color.fromCssColorString('#064e3b'),
          outlineWidth: mobilePerf ? 1.5 : 2,
          style: LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: VerticalOrigin.CENTER,
          scaleByDistance: mobilePerf ? new NearFarScalar(80, 0.85, 360, 0.5) : new NearFarScalar(110, 1.0, 480, 0.62),
          distanceDisplayCondition: distRoadMarks,
        },
      });
    });

    staticEntityIdsRef.current = ids;
    const stopStaticPump = startCesiumEntityRenderPump(viewer);

    return () => {
      stopStaticPump();
      if (viewer.isDestroyed() || viewer.scene?.canvas?.isConnected === false) {
        staticEntityIdsRef.current = [];
        return;
      }
      removeEntitiesById(staticEntityIdsRef);
      viewer.scene?.requestRender?.();
    };
  }, [viewer, plots.length, roads, parks, boundaryPolygon, ventureBounds, layoutObjects, groundBaseElev, anchor.lng, anchor.lat, bearingDeg, scaleFactor]);

  // Structural Plot Entities
  useEffect(() => {
    if (!viewer || viewer.isDestroyed() || !plots?.length) return;

    for (const item of plotEntitiesRef.current) {
      viewer.entities.remove(item.soilEnt);
      viewer.entities.remove(item.washEnt);
      viewer.entities.remove(item.wallEnt);
      viewer.entities.remove(item.lblEnt);
    }
    plotEntitiesRef.current = [];

    if (selectionBeaconRef.current) {
      viewer.entities.remove(selectionBeaconRef.current);
      selectionBeaconRef.current = null;
    }

    const mobilePerf = isCoarseOrMobileViewport();
    const enu = buildEnuFrame(groundBaseElev, anchor);
    const distPlots = new DistanceDisplayCondition(0, mobilePerf ? 3800 : 4800);
    const distLabels = new DistanceDisplayCondition(0, mobilePerf ? 960 : 1050);

    for (const plot of plots) {
      const outer = plot.polygons?.[0]?.[0];
      if (!outer || outer.length < 3) continue;

      const r3d = plot.render3D || {};
      const baseElev = Number.isFinite(r3d.baseElevationM) ? Number(r3d.baseElevationM) : 0.12;
      const extrudeH = Number.isFinite(r3d.extrusionHeightM) ? Number(r3d.extrusionHeightM) : 0.18;
      const boundaryH = Number.isFinite(r3d.boundaryHeightM) ? Number(r3d.boundaryHeightM) : 0.35;
      const labelH = Number.isFinite(r3d.labelHeightM) ? Number(r3d.labelHeightM) : 0.42;

      const vis = resolvePlotVisualColors(plot, {
        isSelected: false,
        isHovered: false,
        isMatched: true,
        statusColors,
      });

      const soilEnt = viewer.entities.add({
        id: `cesium-plot-soil-${plot.plotNumber}`,
        properties: { plotNumber: plot.plotNumber },
        polygon: {
          hierarchy: new PolygonHierarchy(localRingToCartesians(outer, enu, bearingDeg, 0, scaleFactor)),
          height: groundBaseElev + 0.02,
          extrudedHeight: groundBaseElev + baseElev + 0.02,
          material: new ColorMaterialProperty(
            Color.fromCssColorString('#dfd7c2').withAlpha(vis.soilAlpha)
          ),
          shadows: ShadowMode.DISABLED,
          distanceDisplayCondition: distPlots,
        },
      });

      const wallOuter = offsetRingPoints(outer, -0.02);
      const wallInner = offsetRingPoints(outer, -0.15);
      const wallEnt = viewer.entities.add({
        id: `cesium-plot-wall-${plot.plotNumber}`,
        properties: { plotNumber: plot.plotNumber },
        polygon: {
          hierarchy: new PolygonHierarchy(
            localRingToCartesians(wallOuter, enu, bearingDeg, 0, scaleFactor),
            [new PolygonHierarchy(localRingToCartesians(wallInner, enu, bearingDeg, 0, scaleFactor))]
          ),
          height: groundBaseElev + baseElev,
          extrudedHeight: groundBaseElev + Math.max(boundaryH + 0.05, baseElev + extrudeH + 0.18),
          material: new ColorMaterialProperty(vis.wallColor),
          outline: false,
          shadows: ShadowMode.DISABLED,
          distanceDisplayCondition: distPlots,
        },
      });

      const insetSurface = offsetRingPoints(outer, -0.17);
      const washEnt = viewer.entities.add({
        id: `cesium-plot-wash-${plot.plotNumber}`,
        properties: { plotNumber: plot.plotNumber },
        polygon: {
          hierarchy: new PolygonHierarchy(localRingToCartesians(insetSurface, enu, bearingDeg, 0, scaleFactor)),
          height: groundBaseElev + baseElev + 0.02,
          extrudedHeight: groundBaseElev + Math.max(boundaryH + 0.02, baseElev + extrudeH + 0.15),
          material: new ColorMaterialProperty(vis.washColor),
          shadows: ShadowMode.DISABLED,
          distanceDisplayCondition: distPlots,
        },
      });

      const [cx, cz] = plot.centroid || [0, 0];
      const lblInfo = resolvePlotOfferLabel(plot, false);
      const lblEnt = viewer.entities.add({
        id: `cesium-plot-lbl-${plot.plotNumber}`,
        properties: { plotNumber: plot.plotNumber },
        position: localXZToWGS84Cartesian(cx, cz, groundBaseElev + labelH + 0.3, enu, bearingDeg, scaleFactor),
        label: {
          text: lblInfo.text,
          font: mobilePerf ? '700 11.5px Inter, system-ui, sans-serif' : '700 13px Inter, system-ui, sans-serif',
          fillColor: lblInfo.hasOffer
            ? Color.fromCssColorString('#fef3c7')
            : vis.isLightFill
            ? Color.fromCssColorString('#0f172a')
            : Color.WHITE,
          outlineColor: Color.fromCssColorString(
            lblInfo.hasOffer ? '#78350f' : vis.isLightFill ? '#fffce8' : '#0f172a'
          ),
          outlineWidth: mobilePerf ? 2.5 : 3.2,
          style: LabelStyle.FILL_AND_OUTLINE,
          showBackground: lblInfo.hasOffer,
          backgroundColor: Color.fromCssColorString('#92400e').withAlpha(0.9),
          backgroundPadding: mobilePerf ? new Cartesian2(3.0, 1.5) : new Cartesian2(4.0, 2.0),
          verticalOrigin: VerticalOrigin.CENTER,
          scaleByDistance: mobilePerf ? new NearFarScalar(70, 1.0, 520, 0.72) : new NearFarScalar(90, 1.08, 650, 0.78),
          translucencyByDistance: new NearFarScalar(450, 1.0, mobilePerf ? 920 : 1250, 0.45),
          disableDepthTestDistance: 850,
          eyeOffset: new Cartesian3(0, 0.12, -0.3),
          distanceDisplayCondition: distLabels,
        },
      });

      plotEntitiesRef.current.push({
        plotNumber: plot.plotNumber,
        centroid: [cx, cz],
        soilEnt,
        washEnt,
        wallEnt,
        lblEnt,
      });
    }

    selectionBeaconRef.current = viewer.entities.add({
      id: 'cesium-selected-plot-beacon',
      show: false,
      position: localXZToWGS84Cartesian(0, 0, groundBaseElev + 1.5, enu, bearingDeg, scaleFactor),
      ellipsoid: {
        radii: new Cartesian3(0.45, 0.45, 0.45),
        material: new ColorMaterialProperty(Color.fromCssColorString('#1264A0')),
        outline: true,
        outlineColor: Color.WHITE,
        distanceDisplayCondition: distLabels,
      },
    });

    const stopPlotPump = startCesiumEntityRenderPump(viewer);

    return () => {
      stopPlotPump();
      if (viewer.isDestroyed() || viewer.scene?.canvas?.isConnected === false) {
        plotEntitiesRef.current = [];
        selectionBeaconRef.current = null;
        return;
      }
      for (const item of plotEntitiesRef.current) {
        viewer.entities.remove(item.soilEnt);
        viewer.entities.remove(item.washEnt);
        viewer.entities.remove(item.wallEnt);
        viewer.entities.remove(item.lblEnt);
      }
      plotEntitiesRef.current = [];
      if (selectionBeaconRef.current) {
        viewer.entities.remove(selectionBeaconRef.current);
        selectionBeaconRef.current = null;
      }
      viewer.scene?.requestRender?.();
    };
  }, [viewer, plotGeometryKey, groundBaseElev, anchor.lng, anchor.lat, bearingDeg, scaleFactor]);

  // In-Place Material / Label / Beacon Updates
  useEffect(() => {
    if (!viewer || viewer.isDestroyed() || !plotEntitiesRef.current.length) return;

    const plotByNumber = new Map((plots || []).map((p) => [p.plotNumber, p]));
    const enu = buildEnuFrame(groundBaseElev, anchor);
    const mobilePerf = isCoarseOrMobileViewport();

    for (const item of plotEntitiesRef.current) {
      const plot = plotByNumber.get(item.plotNumber);
      if (!plot) continue;

      const isSelected = plot.plotNumber === selectedPlotNumber;
      const isHovered = plot.plotNumber === hoveredPlotNumber;
      const isMatched = !isFilterActive || !matchingPlotSet || matchingPlotSet.has(plot.plotNumber);

      const vis = resolvePlotVisualColors(plot, { isSelected, isHovered, isMatched, statusColors });
      item.washEnt.polygon.material.color.setValue(vis.washColor);
      item.soilEnt.polygon.material.color.setValue(
        Color.fromCssColorString('#d4ccb8').withAlpha(vis.soilAlpha)
      );
      item.wallEnt.polygon.material.color.setValue(vis.wallColor);

      const lblInfo = resolvePlotOfferLabel(plot, isSelected);
      item.lblEnt.label.text.setValue(lblInfo.text);
      item.lblEnt.label.font.setValue(
        isSelected
          ? mobilePerf
            ? '700 12.5px Inter, system-ui, sans-serif'
            : '800 14px Inter, system-ui, sans-serif'
          : mobilePerf
          ? '700 11.5px Inter, system-ui, sans-serif'
          : '700 13px Inter, system-ui, sans-serif'
      );
      item.lblEnt.label.fillColor.setValue(
        lblInfo.hasOffer && !isSelected
          ? Color.fromCssColorString('#fef3c7')
          : vis.isLightFill && !isSelected
          ? Color.fromCssColorString('#0f172a')
          : Color.WHITE
      );
      item.lblEnt.label.outlineColor.setValue(
        Color.fromCssColorString(
          lblInfo.hasOffer && !isSelected
            ? '#78350f'
            : vis.isLightFill && !isSelected
            ? '#fffce8'
            : '#0f172a'
        )
      );
      item.lblEnt.label.showBackground.setValue(isSelected || lblInfo.hasOffer);
      item.lblEnt.label.backgroundColor.setValue(
        Color.fromCssColorString(
          isSelected ? '#1264A0' : '#92400e'
        ).withAlpha(isSelected ? 0.94 : 0.9)
      );
    }

    if (selectionBeaconRef.current) {
      const activePlot = selectedPlotNumber ? plotByNumber.get(selectedPlotNumber) : null;
      if (activePlot?.centroid) {
        selectionBeaconRef.current.show = true;
        selectionBeaconRef.current.position = localXZToWGS84Cartesian(
          activePlot.centroid[0],
          activePlot.centroid[1],
          groundBaseElev + 1.5,
          enu,
          bearingDeg,
          scaleFactor
        );
      } else {
        selectionBeaconRef.current.show = false;
      }
    }
    viewer.scene?.requestRender?.();
  }, [
    viewer,
    plots,
    groundBaseElev,
    anchor.lng,
    anchor.lat,
    bearingDeg,
    scaleFactor,
    selectedPlotNumber,
    hoveredPlotNumber,
    matchingPlotSet,
    isFilterActive,
    statusColors,
  ]);

  // 3D GLB Architectural & Landscaping Props (only when explicit park/amenity data is configured)
  useEffect(() => {
    if (
      !viewer ||
      viewer.isDestroyed() ||
      !enableDetailedAssets ||
      !layoutObjects ||
      !roads?.length ||
      !(parks?.length > 0)
    ) {
      return;
    }

    const mobilePerf = isCoarseOrMobileViewport();
    const shadowCast = mobilePerf ? ShadowMode.DISABLED : ShadowMode.ENABLED;

    removeEntitiesById(detailAssetIdsRef);
    const ids: string[] = [];
    const enu = buildEnuFrame(groundBaseElev, anchor);
    const distModels = new DistanceDisplayCondition(0, mobilePerf ? 950 : 2200);
    const distSmallDetails = new DistanceDisplayCondition(0, mobilePerf ? 190 : 520);

    const bearingRad = (bearingDeg * Math.PI) / 180;
    const addGlb = (
      id: string,
      uri: string,
      {
        x,
        z,
        yOffset = 0.04,
        rotY = 0,
        scale = 1,
        headingOffset = 0,
      }: {
        x: number;
        z: number;
        yOffset?: number;
        rotY?: number;
        scale?: number;
        headingOffset?: number;
      },
      dist = distModels
    ) => {
      if (viewer.isDestroyed()) return;
      const pos = localXZToWGS84Cartesian(x, z, groundBaseElev + yOffset, enu, bearingDeg, scaleFactor);
      const ent = viewer.entities.add({
        id,
        position: pos,
        orientation: createOrientedQuaternion(pos, rotY, headingOffset + bearingRad),
        model: {
          uri,
          scale,
          shadows: shadowCast,
          distanceDisplayCondition: dist,
        },
      });
      ids.push(ent.id);
    };

    if (layoutObjects.gatePlacement) {
      addGlb('cesium-glb-gate', GLB_URLS.gate, {
        ...layoutObjects.gatePlacement,
        yOffset: 0.03,
        headingOffset: Math.PI / 2,
      });
    }
    if (layoutObjects.guardhousePlacement) {
      addGlb('cesium-glb-guardhouse', GLB_URLS.guardhouse, {
        ...layoutObjects.guardhousePlacement,
        yOffset: 0.03,
      });
    }
    if (layoutObjects.siteOfficePlacement) {
      addGlb('cesium-glb-clubhouse', GLB_URLS.clubhouse, {
        ...layoutObjects.siteOfficePlacement,
        yOffset: 0.03,
      });
    }

    (layoutObjects.gazebos || []).forEach((g: any, idx: number) => {
      addGlb(`cesium-glb-gazebo-${idx}`, GLB_URLS.gazebo, { ...g, yOffset: 0.09 }, distSmallDetails);
    });
    (layoutObjects.parkBenches || []).forEach((b: any, idx: number) => {
      addGlb(`cesium-glb-bench-${idx}`, GLB_URLS.bench, { ...b, yOffset: 0.08, scale: 0.72 }, distSmallDetails);
    });

    const allSiteTrees = [
      ...(layoutObjects.roadTrees || []),
      ...(layoutObjects.parkTrees || []),
    ];
    allSiteTrees.forEach((t: any, idx: number) => {
      const uri = GLB_URLS[t.variant] || GLB_URLS.canopy;
      addGlb(`cesium-glb-tree-${idx}`, uri, { ...t, yOffset: 0.02 });
    });

    (layoutObjects.streetlights || []).forEach((l: any, idx: number) => {
      addGlb(`cesium-glb-light-${idx}`, GLB_URLS.streetlight, { ...l, yOffset: 0.04, scale: 0.42 }, distSmallDetails);
    });

    detailAssetIdsRef.current = ids;
    viewer.scene?.requestRender?.();

    return () => {
      if (viewer.isDestroyed() || viewer.scene?.canvas?.isConnected === false) {
        detailAssetIdsRef.current = [];
        return;
      }
      removeEntitiesById(detailAssetIdsRef);
      viewer.scene?.requestRender?.();
    };
  }, [viewer, enableDetailedAssets, layoutObjects, roads, parks, groundBaseElev, anchor.lng, anchor.lat, bearingDeg, scaleFactor]);

  return null;
}
