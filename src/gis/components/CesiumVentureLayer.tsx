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
  PolygonHierarchy,
  ShadowMode,
  Transforms,
  VerticalOrigin,
  Viewer,
  sampleTerrainMostDetailed,
} from 'cesium';
import { PLOT_STATUS_COLORS, VIZAG_DEFAULT_ANCHOR } from '../mapConfig';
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

function boxLocalCorners(cx: number, cz: number, width: number, depth: number): number[][] {
  const hw = width / 2;
  const hd = depth / 2;
  return [
    [cx - hw, cz - hd],
    [cx + hw, cz - hd],
    [cx + hw, cz + hd],
    [cx - hw, cz + hd],
  ];
}

function localRingToCartesians(
  ring: number[][],
  enuMatrix: any,
  bearingDeg: number,
  upMeters = 0
) {
  return ring.map(([x, z]) => localXZToWGS84Cartesian(x, z, upMeters, enuMatrix, bearingDeg));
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
  { isSelected, isHovered, isMatched }: { isSelected: boolean; isHovered: boolean; isMatched: boolean }
) {
  const baseHex = isSelected
    ? PLOT_STATUS_COLORS.selected
    : PLOT_STATUS_COLORS[plot.status] || PLOT_STATUS_COLORS.available;
  const hasOffer = Boolean((plot.offerTag && plot.offerTag.trim()) || (plot.offerDetails && plot.offerDetails.trim()));

  let fillColor = Color.fromCssColorString(baseHex);
  if (isHovered && !isSelected) {
    fillColor = fillColor.brighten(0.18, new Color());
  }
  const fillAlpha = !isMatched ? 0.28 : isSelected ? 0.98 : isHovered ? 0.96 : 0.94;
  const wallHex = isSelected ? '#2563eb' : isHovered ? '#ffffff' : hasOffer ? '#f59e0b' : '#ece7dc';
  const wallColor = Color.fromCssColorString(wallHex).withAlpha(!isMatched ? 0.45 : 1.0);
  const wallOutlineColor = Color.fromCssColorString(
    isSelected ? '#93c5fd' : isHovered ? '#0f172a' : hasOffer ? '#b45309' : '#64748b'
  );

  return {
    hasOffer,
    washColor: fillColor.withAlpha(fillAlpha),
    soilAlpha: !isMatched ? 0.42 : 1.0,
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
  ventureBounds: LocalBounds | null;
  layoutObjects: any;
  selectedPlotNumber: string | null;
  hoveredPlotNumber: string | null;
  matchingPlotSet: Set<string> | null;
  isFilterActive: boolean;
  detailTier?: 'far' | 'preload' | 'near';
  onTerrainInfoChange?: (info: string) => void;
}

export default function CesiumVentureLayer({
  viewer,
  propertyAnchor = null,
  plots,
  roads,
  parks,
  ventureBounds,
  layoutObjects,
  selectedPlotNumber,
  hoveredPlotNumber,
  matchingPlotSet,
  isFilterActive,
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
    const shadowCast = mobilePerf ? ShadowMode.DISABLED : ShadowMode.ENABLED;
    const shadowReceive = mobilePerf ? ShadowMode.DISABLED : ShadowMode.RECEIVE_ONLY;

    const enu = buildEnuFrame(groundBaseElev, anchor);
    const distVentureDetail = new DistanceDisplayCondition(0, mobilePerf ? 2600 : 3800);
    const distRoadMarks = new DistanceDisplayCondition(0, mobilePerf ? 650 : 1600);
    const distRegionalOutline = new DistanceDisplayCondition(1500, 65000);

    const padX = 9;
    const padZ = 8;
    const minX = activeBounds.minX - padX;
    const maxX = activeBounds.maxX + padX;
    const minZ = activeBounds.minZ - padZ;
    const maxZ = activeBounds.maxZ + padZ;

    const footprintCorners = [
      [minX, minZ],
      [maxX, minZ],
      [maxX, maxZ],
      [minX, maxZ],
      [minX, minZ],
    ];
    addEntity({
      id: 'venture-regional-footprint',
      polyline: {
        positions: localRingToCartesians(footprintCorners, enu, bearingDeg, 2),
        width: 3,
        material: Color.fromCssColorString('#20B7D5').withAlpha(0.92),
        clampToGround: true,
        distanceDisplayCondition: distRegionalOutline,
      },
    });

    const terraceCorners = [
      [minX, minZ],
      [maxX, minZ],
      [maxX, maxZ],
      [minX, maxZ],
    ];
    addEntity({
      id: 'venture-site-terrace',
      polygon: {
        hierarchy: new PolygonHierarchy(localRingToCartesians(terraceCorners, enu, bearingDeg, 0)),
        height: groundBaseElev - 0.3,
        extrudedHeight: groundBaseElev + 0.02,
        material: Color.fromCssColorString('#527442').withAlpha(0.86),
        shadows: shadowReceive,
        distanceDisplayCondition: distVentureDetail,
      },
    });

    const wallSegments = [
      boxLocalCorners((minX + maxX) / 2, minZ, maxX - minX, 0.36),
      boxLocalCorners(maxX, (minZ + maxZ) / 2, 0.36, maxZ - minZ),
      boxLocalCorners(minX, (minZ + maxZ) / 2, 0.36, maxZ - minZ),
      boxLocalCorners((minX + maxX) / 2, maxZ, maxX - minX, 0.36),
    ];

    wallSegments.forEach((corners, idx) => {
      addEntity({
        id: `venture-compound-wall-${idx}`,
        polygon: {
          hierarchy: new PolygonHierarchy(localRingToCartesians(corners, enu, bearingDeg, 0)),
          height: groundBaseElev - 0.15,
          extrudedHeight: groundBaseElev + 1.45,
          material: Color.fromCssColorString('#ebe6db'),
          outline: true,
          outlineColor: Color.fromCssColorString('#94a3b8'),
          shadows: shadowCast,
          distanceDisplayCondition: distVentureDetail,
        },
      });
    });

    const horizontalRoads = (roads || []).filter((r) => r.orientation === 'horizontal');
    const verticalRoads = (roads || []).filter((r) => r.orientation === 'vertical');
    const SIDEWALK_W = 0.68;

    (roads || []).forEach((road, rIdx) => {
      road.polygons.forEach((poly, pIdx) => {
        if (!poly?.[0]) return;
        addEntity({
          id: `venture-road-paver-${rIdx}-${pIdx}`,
          polygon: {
            hierarchy: new PolygonHierarchy(localRingToCartesians(poly[0], enu, bearingDeg, 0)),
            height: groundBaseElev - 0.12,
            extrudedHeight: groundBaseElev + 0.06,
            material: Color.fromCssColorString('#dcd7ca'),
            shadows: shadowReceive,
            distanceDisplayCondition: distVentureDetail,
          },
        });
      });
    });

    horizontalRoads.forEach((hRoad, hIdx) => {
      if (!hRoad.bounds) return;
      const { minX: hx1, maxX: hx2, depth, centerZ } = hRoad.bounds;
      addEntity({
        id: `venture-hroad-asphalt-${hIdx}`,
        polygon: {
          hierarchy: new PolygonHierarchy(
            localRingToCartesians(
              boxLocalCorners((hx1 + hx2) / 2, centerZ, Math.max(1, hx2 - hx1 - 0.5), Math.max(1, depth - SIDEWALK_W * 2)),
              enu,
              bearingDeg,
              0
            )
          ),
          height: groundBaseElev + 0.065,
          extrudedHeight: groundBaseElev + 0.095,
          material: Color.fromCssColorString('#2c333e'),
          shadows: shadowReceive,
          distanceDisplayCondition: distVentureDetail,
        },
      });
    });

    verticalRoads.forEach((vRoad, vIdx) => {
      if (!vRoad.bounds) return;
      const { minZ: vz1, maxZ: vz2, width, centerX } = vRoad.bounds;
      addEntity({
        id: `venture-vroad-asphalt-${vIdx}`,
        polygon: {
          hierarchy: new PolygonHierarchy(
            localRingToCartesians(
              boxLocalCorners(centerX, (vz1 + vz2) / 2, Math.max(1, width - SIDEWALK_W * 2), Math.max(1, vz2 - vz1 - 0.5)),
              enu,
              bearingDeg,
              0
            )
          ),
          height: groundBaseElev + 0.068,
          extrudedHeight: groundBaseElev + 0.098,
          material: Color.fromCssColorString('#2c333e'),
          shadows: shadowReceive,
          distanceDisplayCondition: distVentureDetail,
        },
      });
    });

    (parks || []).forEach((park, pIdx) => {
      const outer = park.polygons?.[0]?.[0];
      if (!outer) return;
      const b = park.bounds || computeLocalBounds([outer]);
      addEntity({
        id: `venture-park-lawn-${pIdx}`,
        polygon: {
          hierarchy: new PolygonHierarchy(localRingToCartesians(outer, enu, bearingDeg, 0)),
          height: groundBaseElev + 0.05,
          extrudedHeight: groundBaseElev + 0.1,
          material: Color.fromCssColorString('#22c55e').withAlpha(0.65),
          distanceDisplayCondition: distVentureDetail,
        },
      });
      addEntity({
        id: `venture-park-label-${pIdx}`,
        position: localXZToWGS84Cartesian(b.centerX, b.centerZ, groundBaseElev + 3.0, enu, bearingDeg),
        label: {
          text: park.name || 'Community Green Park',
          font: '700 11px Inter, sans-serif',
          fillColor: Color.fromCssColorString('#dcfce7'),
          outlineColor: Color.fromCssColorString('#064e3b'),
          outlineWidth: 3,
          style: LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: VerticalOrigin.BOTTOM,
          distanceDisplayCondition: distRoadMarks,
        },
      });
    });

    staticEntityIdsRef.current = ids;
    viewer.scene?.requestRender?.();

    return () => {
      removeEntitiesById(staticEntityIdsRef);
      if (!viewer.isDestroyed()) viewer.scene?.requestRender?.();
    };
  }, [viewer, plots.length, roads, parks, ventureBounds, layoutObjects, groundBaseElev, anchor.lng, anchor.lat, bearingDeg]);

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
    const shadowCast = mobilePerf ? ShadowMode.DISABLED : ShadowMode.ENABLED;
    const shadowReceive = mobilePerf ? ShadowMode.DISABLED : ShadowMode.RECEIVE_ONLY;

    const enu = buildEnuFrame(groundBaseElev, anchor);
    const distPlots = new DistanceDisplayCondition(0, mobilePerf ? 3000 : 4800);
    const distLabels = new DistanceDisplayCondition(0, mobilePerf ? 420 : 580);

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
      });

      const soilEnt = viewer.entities.add({
        id: `cesium-plot-soil-${plot.plotNumber}`,
        properties: { plotNumber: plot.plotNumber },
        polygon: {
          hierarchy: new PolygonHierarchy(localRingToCartesians(outer, enu, bearingDeg, 0)),
          height: groundBaseElev - 0.3,
          extrudedHeight: groundBaseElev + baseElev + 0.04,
          material: new ColorMaterialProperty(
            Color.fromCssColorString('#d4ccb8').withAlpha(vis.soilAlpha)
          ),
          shadows: shadowCast,
          distanceDisplayCondition: distPlots,
        },
      });

      const insetSurface = offsetRingPoints(outer, -0.18);
      const washEnt = viewer.entities.add({
        id: `cesium-plot-wash-${plot.plotNumber}`,
        properties: { plotNumber: plot.plotNumber },
        polygon: {
          hierarchy: new PolygonHierarchy(localRingToCartesians(insetSurface, enu, bearingDeg, 0)),
          height: groundBaseElev + baseElev + 0.06,
          extrudedHeight: groundBaseElev + baseElev + extrudeH,
          material: new ColorMaterialProperty(vis.washColor),
          shadows: shadowReceive,
          distanceDisplayCondition: distPlots,
        },
      });

      const wallOuter = offsetRingPoints(outer, -0.04);
      const wallInner = offsetRingPoints(outer, -0.2);
      const wallEnt = viewer.entities.add({
        id: `cesium-plot-wall-${plot.plotNumber}`,
        properties: { plotNumber: plot.plotNumber },
        polygon: {
          hierarchy: new PolygonHierarchy(
            localRingToCartesians(wallOuter, enu, bearingDeg, 0),
            [new PolygonHierarchy(localRingToCartesians(wallInner, enu, bearingDeg, 0))]
          ),
          height: groundBaseElev + baseElev,
          extrudedHeight: groundBaseElev + boundaryH + 0.02,
          material: new ColorMaterialProperty(vis.wallColor),
          outline: true,
          outlineColor: vis.wallOutlineColor,
          shadows: shadowCast,
          distanceDisplayCondition: distPlots,
        },
      });

      const [cx, cz] = plot.centroid || [0, 0];
      const lblInfo = resolvePlotOfferLabel(plot, false);
      const lblEnt = viewer.entities.add({
        id: `cesium-plot-lbl-${plot.plotNumber}`,
        properties: { plotNumber: plot.plotNumber },
        position: localXZToWGS84Cartesian(cx, cz, groundBaseElev + labelH + 0.55, enu, bearingDeg),
        label: {
          text: lblInfo.text,
          font: '700 11px Inter, sans-serif',
          fillColor: lblInfo.hasOffer ? Color.fromCssColorString('#fef3c7') : Color.WHITE,
          outlineColor: Color.fromCssColorString(lblInfo.hasOffer ? '#78350f' : '#0f172a'),
          outlineWidth: 3.5,
          style: LabelStyle.FILL_AND_OUTLINE,
          showBackground: true,
          backgroundColor: Color.fromCssColorString(
            lblInfo.hasOffer ? '#92400e' : '#0f172a'
          ).withAlpha(lblInfo.hasOffer ? 0.9 : 0.75),
          backgroundPadding: new Cartesian2(6, 3),
          verticalOrigin: VerticalOrigin.BOTTOM,
          eyeOffset: new Cartesian3(0, 0.25, -1.2),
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
      position: localXZToWGS84Cartesian(0, 0, groundBaseElev + 1.5, enu, bearingDeg),
      ellipsoid: {
        radii: new Cartesian3(0.45, 0.45, 0.45),
        material: new ColorMaterialProperty(Color.fromCssColorString('#1264A0')),
        outline: true,
        outlineColor: Color.WHITE,
        distanceDisplayCondition: distLabels,
      },
    });

    viewer.scene?.requestRender?.();

    return () => {
      for (const item of plotEntitiesRef.current) {
        if (!viewer.isDestroyed()) {
          viewer.entities.remove(item.soilEnt);
          viewer.entities.remove(item.washEnt);
          viewer.entities.remove(item.wallEnt);
          viewer.entities.remove(item.lblEnt);
        }
      }
      plotEntitiesRef.current = [];
      if (selectionBeaconRef.current && !viewer.isDestroyed()) {
        viewer.entities.remove(selectionBeaconRef.current);
        selectionBeaconRef.current = null;
      }
      if (!viewer.isDestroyed()) viewer.scene?.requestRender?.();
    };
  }, [viewer, plotGeometryKey, groundBaseElev, anchor.lng, anchor.lat, bearingDeg]);

  // In-Place Material / Label / Beacon Updates
  useEffect(() => {
    if (!viewer || viewer.isDestroyed() || !plotEntitiesRef.current.length) return;

    const plotByNumber = new Map((plots || []).map((p) => [p.plotNumber, p]));
    const enu = buildEnuFrame(groundBaseElev, anchor);

    for (const item of plotEntitiesRef.current) {
      const plot = plotByNumber.get(item.plotNumber);
      if (!plot) continue;

      const isSelected = plot.plotNumber === selectedPlotNumber;
      const isHovered = plot.plotNumber === hoveredPlotNumber;
      const isMatched = !isFilterActive || !matchingPlotSet || matchingPlotSet.has(plot.plotNumber);

      const vis = resolvePlotVisualColors(plot, { isSelected, isHovered, isMatched });
      item.washEnt.polygon.material.color.setValue(vis.washColor);
      item.soilEnt.polygon.material.color.setValue(
        Color.fromCssColorString('#d4ccb8').withAlpha(vis.soilAlpha)
      );
      item.wallEnt.polygon.material.color.setValue(vis.wallColor);
      item.wallEnt.polygon.outlineColor.setValue(vis.wallOutlineColor);

      const lblInfo = resolvePlotOfferLabel(plot, isSelected);
      item.lblEnt.label.text.setValue(lblInfo.text);
      item.lblEnt.label.font.setValue(
        isSelected ? '800 13px Inter, sans-serif' : '700 11px Inter, sans-serif'
      );
      item.lblEnt.label.fillColor.setValue(
        lblInfo.hasOffer && !isSelected ? Color.fromCssColorString('#fef3c7') : Color.WHITE
      );
      item.lblEnt.label.outlineColor.setValue(
        Color.fromCssColorString(lblInfo.hasOffer && !isSelected ? '#78350f' : '#0f172a')
      );
      item.lblEnt.label.backgroundColor.setValue(
        Color.fromCssColorString(
          isSelected ? '#1264A0' : lblInfo.hasOffer ? '#92400e' : '#0f172a'
        ).withAlpha(isSelected ? 0.94 : lblInfo.hasOffer ? 0.9 : 0.74)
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
          bearingDeg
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
    selectedPlotNumber,
    hoveredPlotNumber,
    matchingPlotSet,
    isFilterActive,
  ]);

  // 3D GLB Architectural & Landscaping Props
  useEffect(() => {
    if (!viewer || viewer.isDestroyed() || !enableDetailedAssets || !layoutObjects || !roads?.length) {
      return;
    }

    const mobilePerf = isCoarseOrMobileViewport();
    const shadowCast = mobilePerf ? ShadowMode.DISABLED : ShadowMode.ENABLED;

    removeEntitiesById(detailAssetIdsRef);
    const ids: string[] = [];
    const enu = buildEnuFrame(groundBaseElev, anchor);
    const distModels = new DistanceDisplayCondition(0, mobilePerf ? 950 : 2200);
    const distSmallDetails = new DistanceDisplayCondition(0, mobilePerf ? 420 : 1400);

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
      const pos = localXZToWGS84Cartesian(x, z, groundBaseElev + yOffset, enu, bearingDeg);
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
      addGlb(`cesium-glb-light-${idx}`, GLB_URLS.streetlight, { ...l, yOffset: 0.04, scale: 0.86 }, distSmallDetails);
    });

    detailAssetIdsRef.current = ids;
    viewer.scene?.requestRender?.();

    return () => {
      removeEntitiesById(detailAssetIdsRef);
      if (!viewer.isDestroyed()) viewer.scene?.requestRender?.();
    };
  }, [viewer, enableDetailedAssets, layoutObjects, roads, groundBaseElev, anchor.lng, anchor.lat, bearingDeg]);

  return null;
}
