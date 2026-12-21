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
  scaleFactor?: number;
  label: string;
  isCustomAnchor?: boolean;
  isVisualizationAnchor?: boolean;
}

export interface CalibrationControlPoint {
  id: string;
  label: string;
  brochureLocalXZ: [number, number];
  geoLngLat?: [number, number] | null;
}

export interface VentureCalibration {
  anchorLat: number;
  anchorLng: number;
  bearingDeg: number;
  scaleFactor: number;
  isCalibrated: boolean;
  accuracyLabel: string;
  note?: string;
  rmsErrorMeters?: number | null;
  calibratedAt?: string | null;
  controlPointPresets?: CalibrationControlPoint[];
  controlPoints?: CalibrationControlPoint[];
}

export interface VentureReferencePoint {
  id?: string;
  name: string;
  refKind?: string;
  position: [number, number];
  geoLngLat: [number, number];
  note?: string;
  distanceFromGooglePinM?: number;
  geometryAccuracy?: string;
}

export interface GisPlot {
  _id?: string;
  id: string;
  plotId?: string;
  plotNumber: string;
  blockId?: string;
  blockColor?: 'orange' | 'blue' | string;
  customColor?: string;
  geometrySource?: string;
  geometryAccuracy?: string;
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
  duplicatePlotIds: string[];
  missingNumbers: number[];
  outOfBoundsPlots: string[];
  missingMetadataPlots: string[];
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
  boundaryPolygon?: number[][][];
  referencePoints?: VentureReferencePoint[];
  calibration?: VentureCalibration | null;
  ventureBounds: LocalBounds | null;
  sourceAnchor?: GeoAnchor;
}

export interface DragPreviewDelta {
  dLng: number;
  dLat: number;
  targetPlotNumber: string | null;
}
