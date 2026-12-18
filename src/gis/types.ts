export type PlotStatusKey =
  | 'available'
  | 'booked'
  | 'sold'
  | 'registered'
  | 'reserved'
  | 'blocked';

export interface LocalBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  width: number;
  depth: number;
  centerX: number;
  centerZ: number;
}

export interface GeoAnchor {
  lng: number;
  lat: number;
  bearingDeg: number;
  label: string;
  isCustomAnchor?: boolean;
  isVisualizationAnchor?: boolean;
}

export interface GisPlot {
  _id?: string;
  id: string;
  plotNumber: string;
  areaSqYards: number;
  unit?: 'sq. yd.' | 'sq. ft.';
  dimensions: string;
  frontageFt?: number | null;
  depthFt?: number | null;
  priceINR: number | null;
  priceDisplay?: string;
  facing: string;
  roadWidthFt: number;
  status: PlotStatusKey;
  availabilityStatus: string;
  offerTag?: string;
  offerDetails?: string;
  description?: string;
  notes?: string;
  imageUrl?: string | null;
  demoOnly?: boolean;
  isRealGeoCRS?: boolean;
  geometryType: 'Polygon' | 'MultiPolygon';
  render3D?: {
    layer?: string;
    baseElevationM?: number;
    extrusionHeightM?: number;
    boundaryHeightM?: number;
    labelHeightM?: number;
    labelAnchor?: string;
    renderHintOnly?: boolean;
  };
  rawCoordinates: unknown;
  anchorCentroid: [number, number] | null;
  polygons: number[][][][];
  bounds: LocalBounds | null;
  centroid: [number, number] | null;
}

export interface VentureRoad {
  name: string;
  surface?: string;
  roadWidthFt?: number;
  demoOnly?: boolean;
  isRealGeoCRS?: boolean;
  render3D?: Record<string, unknown>;
  anchorCoordinates?: unknown;
  polygons: number[][][][];
  bounds: LocalBounds;
  orientation: 'horizontal' | 'vertical';
}

export interface VenturePark {
  name: string;
  demoOnly?: boolean;
  isRealGeoCRS?: boolean;
  render3D?: Record<string, unknown>;
  anchorCoordinates?: unknown;
  polygons: number[][][][];
  bounds: LocalBounds;
  centroid: [number, number];
}

export interface VentureAmenity {
  name: string;
  amenityType?: string;
  demoOnly?: boolean;
  isRealGeoCRS?: boolean;
  render3D?: Record<string, unknown>;
  position: [number, number];
  anchorCoordinates?: [number, number];
}

export interface VentureValidationResult {
  isValid: boolean;
  plotPlotIntersections: { plotA: string; plotB: string; areaSqM: number }[];
  plotRoadIntersections: { plotNumber: string; roadName: string; areaSqM: number }[];
  outsideBoundaryPlots: string[];
  invalidPlotIds: string[];
  counts: {
    totalPlots: number;
    validPlots: number;
  };
}

export interface ParsedVentureLayout {
  metadata?: Record<string, unknown>;
  ventureName: string;
  plots: GisPlot[];
  roads: VentureRoad[];
  parks: VenturePark[];
  amenities: VentureAmenity[];
  ventureBounds: LocalBounds | null;
  sourceAnchor?: GeoAnchor;
}

export interface DragPreviewDelta {
  dLng: number;
  dLat: number;
  targetPlotNumber: string | null;
}
