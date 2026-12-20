import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  Plus,
  Upload,
  Edit3,
  Trash2,
  Loader2,
  ArrowLeft,
  Compass,
  MapPin,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Layers,
  Grid,
  Tag,
  Download,
  SlidersHorizontal,
  Crosshair,
  RotateCcw,
  Bug,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { VIZAG_DEFAULT_ANCHOR } from '../../gis/mapConfig';
import {
  CalibrationControlPoint,
  GeoAnchor,
  GisPlot,
  LocalBounds,
  ParsedVentureLayout,
  PlotStatusKey,
  VentureAmenity,
  VentureCalibration,
  VenturePark,
  VentureReferencePoint,
  VentureRoad,
} from '../../gis/types';
import { solveSimilarityCalibration } from '../../gis/utils/calibrationMath';
import { getStatusMeta } from '../../gis/utils/formatters';
import {
  extractLatLngFromTextOrUrl,
  isResolvableGoogleMapsUrl,
  parseCoordinatePairInput,
  parseSingleCoordinate,
} from '../../gis/utils/coordinateParser';
import { usePageMeta } from '../../utils/usePageMeta';
import { MediaPickerModal } from '../../admin/components/MediaPickerModal';
import {
  AdminBadge,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
  AdminPageBanner,
  AdminSearchBar,
  adminBtnPrimaryCls,
  adminBtnSecondaryCls,
  adminCardCls,
  adminIconBtnCls,
  adminInputCls,
  adminLabelCls,
  adminSelectCls,
  adminSubCardCls,
} from '../../admin/components/AdminUI';

// Coordinate parsing lives in ../../gis/utils/coordinateParser.ts
function formatCoord6(val: unknown, fallback: number): string {
  const num = Number(val);
  return Number.isFinite(num) ? num.toFixed(6) : fallback.toFixed(6);
}

const VenturePlotExplorer = lazy(() =>
  import('../../gis/components/VenturePlotExplorer').then((m) => ({
    default: m.VenturePlotExplorer,
  }))
);

type PlotAvailability = 'Available' | 'Booked' | 'Reserved' | 'Sold' | 'Registered' | 'Blocked';

interface PlotRow {
  _id: string;
  plotNumber: string;
  plotSize: number;
  unit: 'sq. yd.' | 'sq. ft.';
  facing: string;
  dimensions: string;
  roadWidthFt?: number;
  price: number | null;
  priceDisplay: string;
  pricePublic?: boolean;
  availabilityStatus: PlotAvailability;
  geometryType?: 'Polygon' | 'MultiPolygon';
  polygons?: number[][][][];
  bounds?: LocalBounds | null;
  centroid?: number[] | null;
  isRealGeoCRS?: boolean;
  rawCoordinates?: unknown[];
  anchorCentroid?: number[] | null;
  render3D?: Record<string, unknown>;
  plotId?: string;
  blockId?: string;
  blockColor?: string;
  geometrySource?: string;
  geometryAccuracy?: string;
  imageUrl?: string | null;
  offerTag?: string;
  offerDetails?: string;
  description: string;
  notes: string;
  isArchived: boolean;
}

interface ParentPropertyInfo {
  _id: string;
  title: string;
  slug: string;
  location: string;
  category: string;
  developmentStatus: string;
  availabilityStatus: string;
  mapIntegration?: {
    latitude: number | null;
    longitude: number | null;
    googleMapsLink?: string | null;
  };
  ventureGeo?: {
    enabled: boolean;
    anchor: {
      lat: number;
      lng: number;
      bearingDeg: number;
      scaleFactor?: number;
      label: string;
    };
    roads: VentureRoad[];
    parks: VenturePark[];
    amenities: VentureAmenity[];
    boundaryPolygon?: number[][][] | null;
    referencePoints?: VentureReferencePoint[];
    calibration?: VentureCalibration | null;
    ventureBounds: LocalBounds | null;
    sourceType?: string;
    sourceName?: string;
  };
  plotStats?: {
    totalCount: number;
    availableCount: number;
    bookedCount?: number;
    reservedCount: number;
    soldCount: number;
    registeredCount?: number;
    blockedCount: number;
  };
}

function toStatusKey(status: string): PlotStatusKey {
  const s = status.toLowerCase();
  if (s === 'booked') return 'booked';
  if (s === 'sold') return 'sold';
  if (s === 'registered') return 'registered';
  if (s === 'reserved') return 'reserved';
  if (s === 'blocked') return 'blocked';
  return 'available';
}

export function AdminPlotsPage() {
  const { propertyId } = useParams<{ propertyId: string }>();
  const { user } = useAdminAuth();

  const [parentProperty, setParentProperty] = useState<ParentPropertyInfo | null>(null);
  const [plots, setPlots] = useState<PlotRow[]>([]);
  const [total, setTotal] = useState(0);

  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedPlotNumber, setSelectedPlotNumber] = useState<string | null>(null);
  const [showGisExplorer, setShowGisExplorer] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importingLayout, setImportingLayout] = useState(false);
  const [pendingLayoutImport, setPendingLayoutImport] = useState<{
    parsed: ParsedVentureLayout;
    sourceLabel: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [anchorLat, setAnchorLat] = useState(VIZAG_DEFAULT_ANCHOR.lat.toFixed(6));
  const [anchorLng, setAnchorLng] = useState(VIZAG_DEFAULT_ANCHOR.lng.toFixed(6));
  const [mapsLocationInput, setMapsLocationInput] = useState('');
  const mapsInputDirtyRef = useRef(false);
  const [anchorBearing, setAnchorBearing] = useState(0);
  const [anchorScale, setAnchorScale] = useState(1.0);
  const anchorBearingRef = useRef(0);
  const anchorScaleRef = useRef(1.0);
  anchorBearingRef.current = anchorBearing;
  anchorScaleRef.current = anchorScale;
  const [calPanelOpen, setCalPanelOpen] = useState(false);
  const [debugOverlay, setDebugOverlay] = useState(false);
  const [calControlPoints, setCalControlPoints] = useState<CalibrationControlPoint[]>([]);
  const [activePickCpId, setActivePickCpId] = useState<string | null>(null);
  const [savingAnchor, setSavingAnchor] = useState(false);
  const [anchorFocusSeq, setAnchorFocusSeq] = useState(0);
  const anchorSaveSeqRef = useRef(0);
  const geoFileRef = useRef<HTMLInputElement | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [plotMediaPickerOpen, setPlotMediaPickerOpen] = useState(false);
  const [editingPlot, setEditingPlot] = useState<PlotRow | null>(null);
  const [confirmSoldRevert, setConfirmSoldRevert] = useState(false);
  const [form, setForm] = useState({
    plotNumber: '',
    plotSize: '',
    unit: 'sq. yd.' as 'sq. yd.' | 'sq. ft.',
    facing: 'East',
    dimensions: '',
    roadWidthFt: '20',
    price: '',
    pricePublic: true,
    availabilityStatus: 'Available' as PlotAvailability,
    deltaEastM: '0',
    deltaNorthM: '0',
    imageUrl: '',
    offerTag: '',
    offerDetails: '',
    description: '',
    notes: '',
  });

  const [bulkStatus, setBulkStatus] = useState<PlotAvailability>('Available');
  const [bulkOfferTag, setBulkOfferTag] = useState('');
  const [bulkOfferDetails, setBulkOfferDetails] = useState('');
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    variant: 'danger' | 'primary';
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  usePageMeta({
    title: parentProperty
      ? `${parentProperty.title} Plots | Grace SRK Admin`
      : 'Land Plot Inventory | Grace SRK Admin',
    description:
      'Interactive 2D/3D GIS plot inventory, layout management, coordinates, pricing, and availability for a land project.',
  });

  const loadData = async () => {
    if (!propertyId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: '1',
        limit: '500',
        propertyId,
        availabilityStatus: statusFilter,
        search,
        archived: 'false',
      });
      const [plotsRes, propRes] = await Promise.all([
        apiRequest<{ plots: PlotRow[]; total: number }>(`/api/admin/plots?${qs.toString()}`),
        apiRequest<{ property: ParentPropertyInfo }>(`/api/admin/properties/${propertyId}`),
      ]);
      const sortedPlots = (plotsRes.plots || []).slice().sort((a, b) =>
        String(a.plotNumber || '').localeCompare(String(b.plotNumber || ''), undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      );
      setPlots(sortedPlots);
      setTotal(plotsRes.total || 0);
      setParentProperty(propRes.property || null);
      setSelectedIds([]);

      const anchorSrc = propRes.property?.ventureGeo?.anchor;
      const latVal =
        anchorSrc?.lat ?? propRes.property?.mapIntegration?.latitude ?? VIZAG_DEFAULT_ANCHOR.lat;
      const lngVal =
        anchorSrc?.lng ?? propRes.property?.mapIntegration?.longitude ?? VIZAG_DEFAULT_ANCHOR.lng;
      setAnchorLat(formatCoord6(latVal, VIZAG_DEFAULT_ANCHOR.lat));
      setAnchorLng(formatCoord6(lngVal, VIZAG_DEFAULT_ANCHOR.lng));
      setMapsLocationInput(propRes.property?.mapIntegration?.googleMapsLink || '');
      mapsInputDirtyRef.current = false;
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load land plot inventory.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId, statusFilter]);

  useEffect(() => {
    const a = parentProperty?.ventureGeo?.anchor;
    if (a) {
      if (Number.isFinite(Number(a.bearingDeg))) {
        const b = Number(a.bearingDeg);
        anchorBearingRef.current = b;
        setAnchorBearing(b);
      }
      if (Number.isFinite(Number(a.scaleFactor)) && Number(a.scaleFactor) > 0) {
        const s = Number(a.scaleFactor);
        anchorScaleRef.current = s;
        setAnchorScale(s);
      }
    }
    const cal = parentProperty?.ventureGeo?.calibration;
    if (cal?.controlPoints?.length) {
      setCalControlPoints(cal.controlPoints);
    } else if (cal?.controlPointPresets?.length) {
      setCalControlPoints((prev) => (prev.length ? prev : cal.controlPointPresets!));
    }
  }, [parentProperty?.ventureGeo?.anchor, parentProperty?.ventureGeo?.calibration]);

  const currentAnchor: GeoAnchor = useMemo(() => {
    const a = parentProperty?.ventureGeo?.anchor;
    const lat = a?.lat ?? parentProperty?.mapIntegration?.latitude ?? VIZAG_DEFAULT_ANCHOR.lat;
    const lng = a?.lng ?? parentProperty?.mapIntegration?.longitude ?? VIZAG_DEFAULT_ANCHOR.lng;
    return {
      lat: Number.isFinite(Number(lat)) ? Number(lat) : VIZAG_DEFAULT_ANCHOR.lat,
      lng: Number.isFinite(Number(lng)) ? Number(lng) : VIZAG_DEFAULT_ANCHOR.lng,
      bearingDeg: Number.isFinite(anchorBearing) ? anchorBearing : Number(a?.bearingDeg || 0),
      scaleFactor:
        Number.isFinite(anchorScale) && anchorScale >= 0.5 && anchorScale <= 2.0
          ? anchorScale
          : Number(a?.scaleFactor || 1.0),
      label: a?.label || parentProperty?.title || 'Grace SRK Venture',
      isCustomAnchor: true,
    };
  }, [parentProperty, anchorBearing, anchorScale]);

  const gisPlots: GisPlot[] = useMemo(
    () =>
      plots
        .filter((p) => Array.isArray(p.polygons) && p.polygons.length > 0 && !p.isArchived)
        .map((p) => ({
          _id: p._id,
          id: p._id,
          plotNumber: p.plotNumber,
          areaSqYards: p.plotSize,
          unit: p.unit,
          dimensions: p.dimensions,
          priceINR: p.price,
          priceDisplay: p.priceDisplay,
          facing: p.facing,
          roadWidthFt: p.roadWidthFt ?? 20,
          status: toStatusKey(p.availabilityStatus),
          availabilityStatus: p.availabilityStatus,
          offerTag: p.offerTag || '',
          offerDetails: p.offerDetails || '',
          description: p.description,
          notes: p.notes,
          imageUrl: p.imageUrl || null,
          geometryType: p.geometryType || 'Polygon',
          rawCoordinates: p.rawCoordinates || [],
          anchorCentroid:
            Array.isArray(p.anchorCentroid) && p.anchorCentroid.length === 2
              ? ([p.anchorCentroid[0], p.anchorCentroid[1]] as [number, number])
              : null,
          polygons: p.polygons || [],
          bounds: p.bounds || null,
          centroid:
            Array.isArray(p.centroid) && p.centroid.length === 2
              ? ([p.centroid[0], p.centroid[1]] as [number, number])
              : null,
          isRealGeoCRS: Boolean(p.isRealGeoCRS),
          render3D: p.render3D as GisPlot['render3D'],
          plotId: p.plotId || '',
          blockId: p.blockId || '',
          blockColor: p.blockColor || '',
          geometrySource: p.geometrySource || '',
          geometryAccuracy: p.geometryAccuracy || '',
        })),
    [plots]
  );

  const plotsMissingGeometry = useMemo(
    () => plots.filter((p) => !p.isArchived && (!p.polygons || p.polygons.length === 0)).length,
    [plots]
  );

  if (!propertyId) {
    return <Navigate to="/admin/properties" replace />;
  }

  const persistAnchorToDb = async (
    next: {
      lat: number;
      lng: number;
      bearingDeg?: number;
      scaleFactor?: number;
      calibration?: VentureCalibration | null;
      googleMapsLink?: string;
    },
    options: { focusMap?: boolean; refreshPlots?: boolean } = {}
  ): Promise<boolean> => {
    const { focusMap = false, refreshPlots = false } = options;
    const reqSeq = ++anchorSaveSeqRef.current;
    const prevSavedBearing = Number(parentProperty?.ventureGeo?.anchor?.bearingDeg ?? anchorBearingRef.current);
    const prevSavedScale = Number(parentProperty?.ventureGeo?.anchor?.scaleFactor ?? anchorScaleRef.current);
    const nextBearing =
      next.bearingDeg !== undefined && Number.isFinite(next.bearingDeg)
        ? Number(next.bearingDeg.toFixed(2))
        : Number(anchorBearingRef.current.toFixed(2));
    const nextScale =
      next.scaleFactor !== undefined && Number.isFinite(next.scaleFactor)
        ? Number(Math.min(2.0, Math.max(0.5, next.scaleFactor)).toFixed(4))
        : Number(Math.min(2.0, Math.max(0.5, anchorScaleRef.current)).toFixed(4));
    anchorBearingRef.current = nextBearing;
    anchorScaleRef.current = nextScale;
    setAnchorBearing(nextBearing);
    setAnchorScale(nextScale);
    setSavingAnchor(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ property: ParentPropertyInfo; message: string }>(
        `/api/admin/properties/${propertyId}/venture-anchor`,
        {
          method: 'PUT',
          body: JSON.stringify({
            lat: Number(next.lat.toFixed(6)),
            lng: Number(next.lng.toFixed(6)),
            bearingDeg: nextBearing,
            scaleFactor: nextScale,
            calibration: next.calibration !== undefined ? next.calibration : undefined,
            label: parentProperty?.title || currentAnchor.label,
            googleMapsLink: next.googleMapsLink,
          }),
        }
      );
      if (reqSeq !== anchorSaveSeqRef.current) return true;
      const savedLat = Number(res.property?.ventureGeo?.anchor?.lat ?? next.lat);
      const savedLng = Number(res.property?.ventureGeo?.anchor?.lng ?? next.lng);
      const committedBearing = Number(res.property?.ventureGeo?.anchor?.bearingDeg ?? nextBearing);
      const committedScale = Number(res.property?.ventureGeo?.anchor?.scaleFactor ?? nextScale);
      anchorBearingRef.current = committedBearing;
      anchorScaleRef.current = committedScale;
      setParentProperty(res.property);
      setAnchorLat(formatCoord6(savedLat, VIZAG_DEFAULT_ANCHOR.lat));
      setAnchorLng(formatCoord6(savedLng, VIZAG_DEFAULT_ANCHOR.lng));
      setAnchorBearing(committedBearing);
      setAnchorScale(committedScale);
      setPlots((prev) =>
        prev.some((pl) => pl.isRealGeoCRS)
          ? prev.map((pl) => (pl.isRealGeoCRS ? { ...pl, isRealGeoCRS: false } : pl))
          : prev
      );
      if (focusMap) {
        setShowGisExplorer(true);
        setAnchorFocusSeq((n) => n + 1);
      }
      if (refreshPlots) {
        await loadData();
      }
      if (reqSeq === anchorSaveSeqRef.current) {
        setFeedback({ type: 'ok', text: res.message });
      }
      return true;
    } catch (err) {
      if (reqSeq === anchorSaveSeqRef.current) {
        anchorBearingRef.current = prevSavedBearing;
        anchorScaleRef.current = prevSavedScale;
        setAnchorBearing(prevSavedBearing);
        setAnchorScale(prevSavedScale);
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Unable to save GIS anchor coordinates.',
        });
      }
      return false;
    } finally {
      if (reqSeq === anchorSaveSeqRef.current) {
        setSavingAnchor(false);
      }
    }
  };

  const handleApplyAnchorForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingAnchor) return;
    setFeedback(null);

    const mapsTrimmed = mapsLocationInput.trim();
    let lat = parseSingleCoordinate(anchorLat, 'lat');
    let lng = parseSingleCoordinate(anchorLng, 'lng');
    let resolvedLinkToSave: string | undefined =
      mapsTrimmed && isResolvableGoogleMapsUrl(mapsTrimmed) ? mapsTrimmed : undefined;

    const shouldResolveMaps =
      Boolean(mapsTrimmed) &&
      (mapsInputDirtyRef.current || !Number.isFinite(lat) || !Number.isFinite(lng));

    if (shouldResolveMaps) {
      const localCoords = extractLatLngFromTextOrUrl(mapsTrimmed);
      if (localCoords) {
        lat = localCoords.lat;
        lng = localCoords.lng;
      } else if (isResolvableGoogleMapsUrl(mapsTrimmed)) {
        setSavingAnchor(true);
        try {
          const resolved = await apiRequest<{ lat: number; lng: number; resolvedUrl?: string }>(
            '/api/admin/properties/resolve-google-maps',
            {
              method: 'POST',
              body: JSON.stringify({ url: mapsTrimmed }),
            }
          );
          lat = resolved.lat;
          lng = resolved.lng;
          if (resolved.resolvedUrl) {
            resolvedLinkToSave = mapsTrimmed;
          }
        } catch (err) {
          setSavingAnchor(false);
          setFeedback({
            type: 'err',
            text:
              err instanceof Error
                ? err.message
                : 'Unable to extract coordinates from this Google Maps link.',
          });
          return;
        }
        setSavingAnchor(false);
      } else {
        setFeedback({
          type: 'err',
          text: 'Enter a valid Google Maps link (maps.app.goo.gl / google.com/maps) or enter Latitude and Longitude.',
        });
        return;
      }
    }

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -85 ||
      lat > 85 ||
      lng < -180 ||
      lng > 180
    ) {
      setFeedback({
        type: 'err',
        text: 'Enter valid Latitude (-85 to 85) and Longitude (-180 to 180), or paste a Google Maps location link.',
      });
      return;
    }
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    setAnchorLat(cleanLat.toFixed(6));
    setAnchorLng(cleanLng.toFixed(6));
    mapsInputDirtyRef.current = false;
    await persistAnchorToDb(
      { lat: cleanLat, lng: cleanLng, googleMapsLink: resolvedLinkToSave },
      { focusMap: true, refreshPlots: true }
    );
  };

  const handleNudgeAnchor = async (deltaEastM: number, deltaNorthM: number) => {
    if (savingAnchor) return;
    const baseLat = parseSingleCoordinate(anchorLat, 'lat');
    const baseLng = parseSingleCoordinate(anchorLng, 'lng');
    const refLat = Number.isFinite(baseLat) && Math.abs(baseLat) <= 85 ? baseLat : currentAnchor.lat;
    const refLng = Number.isFinite(baseLng) && Math.abs(baseLng) <= 180 ? baseLng : currentAnchor.lng;
    const latRad = (refLat * Math.PI) / 180;
    const nextLat = refLat + deltaNorthM / 110574.2727;
    const nextLng = refLng + deltaEastM / (111319.49079 * Math.cos(latRad));
    await persistAnchorToDb(
      {
        lat: Number(nextLat.toFixed(6)),
        lng: Number(nextLng.toFixed(6)),
      },
      { focusMap: true }
    );
  };

  const commitParsedGeoJsonLayout = async (
    parsed: ParsedVentureLayout,
    sourceLabel: string,
    replaceExisting: boolean
  ) => {
    setImportingLayout(true);
    setPendingLayoutImport(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{
        property: ParentPropertyInfo;
        plots: PlotRow[];
        message: string;
      }>(`/api/admin/properties/${propertyId}/venture-layout`, {
        method: 'POST',
        body: JSON.stringify({
          replaceExisting,
          ventureGeo: {
            anchor: parsed.sourceAnchor || currentAnchor,
            roads: parsed.roads,
            parks: parsed.parks,
            amenities: parsed.amenities,
            boundaryPolygon: parsed.boundaryPolygon || null,
            referencePoints: parsed.referencePoints || [],
            calibration: parsed.calibration || null,
            ventureBounds: parsed.ventureBounds,
            sourceType: 'geojson',
            sourceName: sourceLabel,
          },
          plots: parsed.plots.map((p) => ({
            plotId: p.plotId || '',
            plotNumber: p.plotNumber,
            blockId: p.blockId || '',
            blockColor: p.blockColor || '',
            geometrySource: p.geometrySource || '',
            geometryAccuracy: p.geometryAccuracy || '',
            plotSize: p.areaSqYards,
            unit: p.unit || 'sq. yd.',
            facing: p.facing,
            dimensions: p.dimensions,
            roadWidthFt: p.roadWidthFt,
            frontageFt: p.frontageFt,
            depthFt: p.depthFt,
            price: p.priceINR,
            availabilityStatus: p.availabilityStatus,
            geometryType: p.geometryType,
            polygons: p.polygons,
            bounds: p.bounds,
            centroid: p.centroid,
            isRealGeoCRS: p.isRealGeoCRS,
            rawCoordinates: p.rawCoordinates,
            anchorCentroid: p.anchorCentroid,
            render3D: p.render3D,
          })),
        }),
      });
      setParentProperty(res.property);
      setShowGisExplorer(true);
      setAnchorFocusSeq((n) => n + 1);
      setFeedback({ type: 'ok', text: res.message });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'GeoJSON venture import failed.',
      });
    } finally {
      setImportingLayout(false);
    }
  };

  const importParsedGeoJsonLayout = async (geojsonObj: any, sourceLabel: string) => {
    setFeedback(null);
    setPendingLayoutImport(null);
    try {
      const { parseVentureGeoJSON } = await import('../../gis/utils/geojsonNormalizer');
      const parsed = parseVentureGeoJSON(
        geojsonObj,
        currentAnchor,
        parentProperty?.title || 'Grace SRK Venture'
      );
      if (!parsed.plots.length) {
        setFeedback({ type: 'err', text: 'No valid plot polygons found inside this GeoJSON file.' });
        return;
      }

      if (plots.length === 0) {
        await commitParsedGeoJsonLayout(parsed, sourceLabel, true);
      } else {
        setPendingLayoutImport({ parsed, sourceLabel });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'GeoJSON venture parse failed.',
      });
    }
  };

  const handleLoadSampleTemplate = async () => {
    setImportingLayout(true);
    setFeedback(null);
    setPendingLayoutImport(null);
    try {
      const resp = await fetch('/gis/sample_venture_layout.geojson');
      if (!resp.ok) throw new Error('Unable to load sample venture GeoJSON template.');
      const geojsonObj = await resp.json();
      setImportingLayout(false);
      await importParsedGeoJsonLayout(geojsonObj, 'Sample 20-Plot Masterplan Template');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed loading sample layout.',
      });
      setImportingLayout(false);
    }
  };

  const handleLoadPrasanthiNagar2 = async () => {
    setImportingLayout(true);
    setFeedback(null);
    setPendingLayoutImport(null);
    try {
      const resp = await fetch('/gis/prasanthi_nagar_2_reconstructed.geojson');
      if (!resp.ok) throw new Error('Unable to load reconstructed Prasanthi Nagar–2 GeoJSON.');
      const geojsonObj = await resp.json();
      setImportingLayout(false);
      await importParsedGeoJsonLayout(geojsonObj, 'prasanthi_nagar_2_reconstructed.geojson');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed loading Prasanthi Nagar–2 layout.',
      });
      setImportingLayout(false);
    }
  };

  const handleDownloadGeoJson = async () => {
    try {
      const { buildAnchoredLayoutGeoJSON } = await import('../../gis/utils/geojsonNormalizer');
      const liveCalibration = buildLiveCalibration();
      const collection = buildAnchoredLayoutGeoJSON(
        {
          plots: gisPlots,
          roads: parentProperty?.ventureGeo?.roads || [],
          parks: parentProperty?.ventureGeo?.parks || [],
          amenities: parentProperty?.ventureGeo?.amenities || [],
          boundaryPolygon: parentProperty?.ventureGeo?.boundaryPolygon || null,
          referencePoints: parentProperty?.ventureGeo?.referencePoints || [],
          calibration: liveCalibration,
          ventureBounds: parentProperty?.ventureGeo?.ventureBounds || null,
          ventureName: parentProperty?.title || 'Grace SRK Venture',
        },
        currentAnchor
      );
      const exportPayload = {
        ...collection,
        metadata: {
          projectName: parentProperty?.title || 'Grace SRK Venture',
          crs: 'EPSG:4326 / OGC:CRS84',
          coordinateOrder: '[longitude, latitude]',
          calibration: liveCalibration,
          exportedAt: new Date().toISOString(),
        },
      };
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
        type: 'application/geo+json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const slug = parentProperty?.slug || 'venture-layout';
      a.download = `${slug}-gis-layout.geojson`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to export GeoJSON.',
      });
    }
  };

  const buildLiveCalibration = (): VentureCalibration | null => {
    const existing = parentProperty?.ventureGeo?.calibration;
    if (!existing && !calControlPoints.length && anchorBearing === 0 && anchorScale === 1) {
      return null;
    }
    return {
      anchorLat: Number(currentAnchor.lat.toFixed(7)),
      anchorLng: Number(currentAnchor.lng.toFixed(7)),
      bearingDeg: Number(anchorBearing.toFixed(2)),
      scaleFactor: Number(anchorScale.toFixed(4)),
      isCalibrated: Boolean(existing?.isCalibrated),
      accuracyLabel: existing?.accuracyLabel || 'approximate_uncalibrated',
      rmsErrorMeters: existing?.rmsErrorMeters ?? null,
      calibratedAt: existing?.calibratedAt || null,
      note:
        existing?.note ||
        'Geographic coordinates are approximate until calibrated against satellite control points.',
      controlPoints: calControlPoints,
      controlPointPresets: existing?.controlPointPresets || [],
    };
  };

  const liveCalibration: VentureCalibration | null = buildLiveCalibration();
  const activePickCp = calControlPoints.find((cp) => cp.id === activePickCpId) || null;
  const pickedCount = calControlPoints.filter(
    (cp) => Array.isArray(cp.geoLngLat) && cp.geoLngLat.length === 2
  ).length;
  const solvedPreview = useMemo(
    () => solveSimilarityCalibration(calControlPoints),
    [calControlPoints]
  );

  const handleApplyCalibrationTransform = async () => {
    if (savingAnchor || !parentProperty) return;
    const baseCal = buildLiveCalibration();
    const updatedCal: VentureCalibration = {
      anchorLat: Number(currentAnchor.lat.toFixed(7)),
      anchorLng: Number(currentAnchor.lng.toFixed(7)),
      bearingDeg: Number(anchorBearing.toFixed(2)),
      scaleFactor: Number(anchorScale.toFixed(4)),
      isCalibrated: Boolean(baseCal?.isCalibrated),
      accuracyLabel: baseCal?.isCalibrated ? 'calibrated_approximate' : 'approximate_uncalibrated',
      rmsErrorMeters: baseCal?.rmsErrorMeters ?? null,
      calibratedAt: baseCal?.calibratedAt || null,
      note:
        baseCal?.note ||
        'Manually adjusted anchor, bearing, and scale. Verify against field survey before legal use.',
      controlPoints: calControlPoints,
      controlPointPresets: baseCal?.controlPointPresets || [],
    };
    await persistAnchorToDb(
      {
        lat: currentAnchor.lat,
        lng: currentAnchor.lng,
        bearingDeg: anchorBearing,
        scaleFactor: anchorScale,
        calibration: updatedCal,
      },
      { focusMap: true }
    );
  };

  const handleResetToReferenceAnchor = async (
    lat: number,
    lng: number,
    label: string
  ) => {
    if (savingAnchor || !parentProperty) return;
    const existing = parentProperty?.ventureGeo?.calibration;
    setAnchorLat(lat.toFixed(6));
    setAnchorLng(lng.toFixed(6));
    setAnchorBearing(0);
    setAnchorScale(1.0);
    setActivePickCpId(null);
    const updatedCal: VentureCalibration = {
      anchorLat: lat,
      anchorLng: lng,
      bearingDeg: 0,
      scaleFactor: 1.0,
      isCalibrated: false,
      accuracyLabel: 'approximate_uncalibrated',
      rmsErrorMeters: null,
      calibratedAt: null,
      note: `Reset to ${label} (${lat.toFixed(6)}, ${lng.toFixed(6)}). Uncalibrated approximate placement.`,
      controlPoints: calControlPoints.map((cp) => ({
        id: cp.id,
        label: cp.label,
        brochureLocalXZ: cp.brochureLocalXZ,
      })),
      controlPointPresets: existing?.controlPointPresets || [],
    };
    setCalControlPoints(updatedCal.controlPoints || []);
    await persistAnchorToDb(
      {
        lat,
        lng,
        bearingDeg: 0,
        scaleFactor: 1.0,
        calibration: updatedCal,
      },
      { focusMap: true }
    );
  };

  const handlePickCalibrationPoint = ({ lng, lat }: { lng: number; lat: number }) => {
    if (!activePickCpId) return;
    const nextPts = calControlPoints.map((cp) =>
      cp.id === activePickCpId
        ? { ...cp, geoLngLat: [Number(lng.toFixed(7)), Number(lat.toFixed(7))] as [number, number] }
        : cp
    );
    setCalControlPoints(nextPts);
    const picked = nextPts.find((cp) => cp.id === activePickCpId);
    setActivePickCpId(null);
    setFeedback({
      type: 'ok',
      text: `Captured satellite point for "${picked?.label || activePickCpId}" (${lat.toFixed(6)}, ${lng.toFixed(6)}). Pick at least 2 points and click Solve Calibration.`,
    });
  };

  const handleClearControlPoint = (cpId: string) => {
    setCalControlPoints((prev) =>
      prev.map((cp) => (cp.id === cpId ? { ...cp, geoLngLat: null } : cp))
    );
    if (activePickCpId === cpId) setActivePickCpId(null);
  };

  const handleSolveCalibration = async () => {
    if (savingAnchor || !parentProperty) return;
    const solved = solveSimilarityCalibration(calControlPoints);
    if (!solved) {
      setFeedback({
        type: 'err',
        text: 'Pick at least 2 distinct control points on the satellite map before solving calibration.',
      });
      return;
    }
    const existing = parentProperty?.ventureGeo?.calibration;
    const updatedCal: VentureCalibration = {
      anchorLat: solved.anchorLat,
      anchorLng: solved.anchorLng,
      bearingDeg: solved.bearingDeg,
      scaleFactor: solved.scaleFactor,
      isCalibrated: true,
      accuracyLabel: 'calibrated_approximate',
      rmsErrorMeters: solved.rmsErrorMeters,
      calibratedAt: new Date().toISOString(),
      note: `Calibrated via ${pickedCount} satellite control points (RMS error: ${solved.rmsErrorMeters} m). Approximate visual alignment only; not a legal survey.`,
      controlPoints: calControlPoints,
      controlPointPresets: existing?.controlPointPresets || [],
    };
    setAnchorLat(solved.anchorLat.toFixed(6));
    setAnchorLng(solved.anchorLng.toFixed(6));
    setAnchorBearing(solved.bearingDeg);
    setAnchorScale(solved.scaleFactor);
    await persistAnchorToDb(
      {
        lat: solved.anchorLat,
        lng: solved.anchorLng,
        bearingDeg: solved.bearingDeg,
        scaleFactor: solved.scaleFactor,
        calibration: updatedCal,
      },
      { focusMap: true }
    );
  };

  const handleAutoPlaceGridPolygons = async () => {
    setImportingLayout(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/properties/${propertyId}/venture-layout`,
        {
          method: 'POST',
          body: JSON.stringify({ generateGridForExisting: true }),
        }
      );
      setShowGisExplorer(true);
      setAnchorFocusSeq((n) => n + 1);
      setFeedback({ type: 'ok', text: res.message });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to generate grid polygons.',
      });
    } finally {
      setImportingLayout(false);
    }
  };

  const openAddModal = () => {
    setEditingPlot(null);
    setConfirmSoldRevert(false);
    setForm({
      plotNumber: '',
      plotSize: '200',
      unit: 'sq. yd.',
      facing: 'East',
      dimensions: '40 x 45 ft',
      roadWidthFt: '30',
      price: '',
      pricePublic: true,
      availabilityStatus: 'Available',
      deltaEastM: '0',
      deltaNorthM: '0',
      imageUrl: '',
      offerTag: '',
      offerDetails: '',
      description: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (row: PlotRow) => {
    setEditingPlot(row);
    setConfirmSoldRevert(false);
    setForm({
      plotNumber: row.plotNumber,
      plotSize: String(row.plotSize),
      unit: row.unit,
      facing: row.facing,
      dimensions: row.dimensions,
      roadWidthFt: String(row.roadWidthFt ?? 20),
      price: row.price !== null && row.price !== undefined ? String(row.price) : '',
      pricePublic: row.pricePublic !== false,
      availabilityStatus: row.availabilityStatus,
      deltaEastM: '0',
      deltaNorthM: '0',
      imageUrl: row.imageUrl || '',
      offerTag: row.offerTag || '',
      offerDetails: row.offerDetails || '',
      description: row.description || '',
      notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const executeQuickStatusChange = async (
    row: PlotRow,
    nextStatus: PlotAvailability,
    confirmTransition: boolean
  ) => {
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/plots/${row._id}`, {
        method: 'PUT',
        body: JSON.stringify({ availabilityStatus: nextStatus, confirmTransition }),
      });
      setFeedback({ type: 'ok', text: res.message });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update plot status.',
      });
    }
  };

  const handleQuickStatusChange = async (row: PlotRow, nextStatus: PlotAvailability) => {
    if (row.availabilityStatus === nextStatus) return;
    setFeedback(null);
    if (
      (row.availabilityStatus === 'Sold' || row.availabilityStatus === 'Registered') &&
      nextStatus !== 'Sold' &&
      nextStatus !== 'Registered'
    ) {
      setConfirmDialog({
        title: `Revert ${row.plotNumber} Status?`,
        message: `Plot ${row.plotNumber} is currently marked ${row.availabilityStatus}. Confirm reverting status to "${nextStatus}"?`,
        confirmLabel: `Mark ${nextStatus}`,
        variant: 'primary',
        onConfirm: () => executeQuickStatusChange(row, nextStatus, true),
      });
      return;
    }
    await executeQuickStatusChange(row, nextStatus, false);
  };

  const handleSavePlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!form.plotNumber.trim() || !form.dimensions.trim()) {
      setFeedback({ type: 'err', text: 'Plot Number and Dimensions are required.' });
      return;
    }
    if (Number(form.plotSize) <= 0 || Number.isNaN(Number(form.plotSize))) {
      setFeedback({ type: 'err', text: 'Plot Size must be greater than zero.' });
      return;
    }
    if (form.price !== '' && Number(form.price) < 0) {
      setFeedback({ type: 'err', text: 'Plot price cannot be negative.' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        propertyId,
        plotNumber: form.plotNumber.trim(),
        plotSize: Number(form.plotSize),
        unit: form.unit,
        facing: form.facing,
        dimensions: form.dimensions.trim(),
        roadWidthFt: Number(form.roadWidthFt) || 20,
        price: form.price === '' ? null : Number(form.price),
        pricePublic: form.pricePublic,
        availabilityStatus: form.availabilityStatus,
        deltaEastM: Number(form.deltaEastM) || 0,
        deltaNorthM: Number(form.deltaNorthM) || 0,
        imageUrl: form.imageUrl.trim() || null,
        offerTag: form.offerTag.trim(),
        offerDetails: form.offerDetails.trim(),
        description: form.description.trim(),
        notes: form.notes.trim(),
        confirmTransition: confirmSoldRevert,
      };
      if (editingPlot) {
        const res = await apiRequest<{ message: string }>(`/api/admin/plots/${editingPlot._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setFeedback({ type: 'ok', text: res.message });
      } else {
        const res = await apiRequest<{ message: string }>('/api/admin/plots', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFeedback({ type: 'ok', text: res.message });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save plot.' });
    } finally {
      setSaving(false);
    }
  };

  const handleBulkStatus = () => {
    if (selectedIds.length === 0) return;
    setFeedback(null);
    setConfirmDialog({
      title: 'Apply Bulk Status Update?',
      message: `Update ${selectedIds.length} selected plot(s) to "${bulkStatus}"?`,
      confirmLabel: `Mark ${selectedIds.length} Plot(s) ${bulkStatus}`,
      variant: 'primary',
      onConfirm: async () => {
        try {
          const res = await apiRequest<{ message: string }>('/api/admin/plots/bulk-status', {
            method: 'PATCH',
            body: JSON.stringify({
              plotIds: selectedIds,
              availabilityStatus: bulkStatus,
              confirmTransition: true,
            }),
          });
          setFeedback({ type: 'ok', text: res.message });
          await loadData();
        } catch (err) {
          setFeedback({
            type: 'err',
            text: err instanceof Error ? err.message : 'Bulk update failed.',
          });
        }
      },
    });
  };

  const handleBulkOffer = async (clear = false) => {
    if (selectedIds.length === 0) return;
    setFeedback(null);
    const nextTag = clear ? '' : bulkOfferTag.trim();
    const nextDetails = clear ? '' : bulkOfferDetails.trim();
    if (!clear && !nextTag && !nextDetails) {
      setFeedback({
        type: 'err',
        text: 'Enter a Bulk Offer Tag or Offer Details first, or click Clear Offer.',
      });
      return;
    }
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/plots/bulk-offer', {
        method: 'PATCH',
        body: JSON.stringify({
          plotIds: selectedIds,
          offerTag: nextTag,
          offerDetails: nextDetails,
        }),
      });
      setFeedback({ type: 'ok', text: res.message });
      if (clear) {
        setBulkOfferTag('');
        setBulkOfferDetails('');
      }
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to apply plot offer.',
      });
    }
  };

  const handleArchiveOrRestore = (
    row: PlotRow,
    mode: 'archive' | 'restore' | 'permanent',
    onCompleted?: () => void
  ) => {
    setFeedback(null);
    const isSoldOrReg =
      row.availabilityStatus === 'Sold' || row.availabilityStatus === 'Registered';
    const promptMsg =
      mode === 'permanent'
        ? isSoldOrReg
          ? `Plot ${row.plotNumber} is currently marked ${row.availabilityStatus}. Permanently delete it from MongoDB?`
          : `Permanently delete Plot ${row.plotNumber}? This cannot be undone.`
        : mode === 'archive'
          ? `Archive Plot ${row.plotNumber}?`
          : `Restore Plot ${row.plotNumber}?`;

    setConfirmDialog({
      title:
        mode === 'permanent'
          ? `Delete Plot ${row.plotNumber}?`
          : mode === 'archive'
            ? `Archive Plot ${row.plotNumber}?`
            : `Restore Plot ${row.plotNumber}?`,
      message: promptMsg,
      confirmLabel:
        mode === 'permanent'
          ? 'Delete Permanently'
          : mode === 'archive'
            ? 'Archive Plot'
            : 'Restore Plot',
      variant: mode === 'permanent' ? 'danger' : 'primary',
      onConfirm: async () => {
        try {
          if (mode === 'permanent') {
            const res = await apiRequest<{ message?: string }>(
              `/api/admin/plots/${row._id}?permanent=true`,
              { method: 'DELETE' }
            );
            if (selectedPlotNumber === row.plotNumber) {
              setSelectedPlotNumber(null);
            }
            setFeedback({ type: 'ok', text: res.message || `Plot ${row.plotNumber} deleted.` });
          } else {
            const res = await apiRequest<{ message?: string }>(`/api/admin/plots/${row._id}/${mode}`, {
              method: 'PATCH',
            });
            setFeedback({ type: 'ok', text: res.message || `Plot ${row.plotNumber} updated.` });
          }
          await loadData();
          onCompleted?.();
        } catch (err) {
          setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
        }
      },
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setFeedback(null);
    const selectedRows = plots.filter((p) => selectedIds.includes(p._id));
    const hasSoldOrReg = selectedRows.some(
      (p) => p.availabilityStatus === 'Sold' || p.availabilityStatus === 'Registered'
    );
    const confirmMsg = hasSoldOrReg
      ? `Selection includes Sold/Registered plot(s). Permanently delete ${selectedIds.length} selected plot(s) from MongoDB?`
      : `Permanently delete ${selectedIds.length} selected plot(s)? This cannot be undone.`;
    setConfirmDialog({
      title: `Delete ${selectedIds.length} Selected Plot(s)?`,
      message: confirmMsg,
      confirmLabel: 'Confirm Bulk Delete',
      variant: 'danger',
      onConfirm: async () => {
        try {
          const res = await apiRequest<{ message: string }>('/api/admin/plots/bulk-delete', {
            method: 'POST',
            body: JSON.stringify({
              plotIds: selectedIds,
              permanent: true,
              confirmTransition: true,
            }),
          });
          if (selectedPlotNumber && selectedRows.some((r) => r.plotNumber === selectedPlotNumber)) {
            setSelectedPlotNumber(null);
          }
          setFeedback({ type: 'ok', text: res.message });
          await loadData();
        } catch (err) {
          setFeedback({
            type: 'err',
            text: err instanceof Error ? err.message : 'Bulk delete failed.',
          });
        }
      },
    });
  };

  const canArchive = user?.role === 'Super Admin' || user?.role === 'Admin';
  const inputCls = adminInputCls;

  return (
    <div className="space-y-6">
      <AdminPageBanner
        eyebrow="Interactive Plot & Venture Manager"
        title={parentProperty ? parentProperty.title : 'Land Plot Inventory'}
        description={
          parentProperty
            ? `${parentProperty.location} · ${parentProperty.category} · ${parentProperty.availabilityStatus}`
            : 'Manage 2D/3D GIS coordinates, plot dimensions, bulk availability updates, and plot-specific offers.'
        }
        meta={
          parentProperty && (
            <div className="admin-num flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-white/15 px-3 py-1 text-white">
                Total: {parentProperty.plotStats?.totalCount ?? total}
              </span>
              <span className="rounded-full bg-[#16A36A]/25 px-3 py-1 text-[#A7F3D0]">
                Available: {parentProperty.plotStats?.availableCount ?? 0}
              </span>
              <span className="rounded-full bg-[#E6A23C]/25 px-3 py-1 text-[#FDE68A]">
                Booked: {parentProperty.plotStats?.bookedCount ?? 0}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-white">
                Reserved: {parentProperty.plotStats?.reservedCount ?? 0}
              </span>
              <span className="rounded-full bg-[#DC4C4C]/30 px-3 py-1 text-[#FECACA]">
                Sold: {parentProperty.plotStats?.soldCount ?? 0}
              </span>
              <span className="rounded-full bg-[#32A5E8]/25 px-3 py-1 text-[#BAE6FD]">
                Reg.: {parentProperty.plotStats?.registeredCount ?? 0}
              </span>
            </div>
          )
        }
        actions={
          <>
            <Link
              to="/admin/properties"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white/12 hover:bg-white/22 border border-white/20 text-white text-[12.5px] font-semibold rounded-xl transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Lands</span>
            </Link>
            <button
              type="button"
              onClick={() => setShowGisExplorer((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[12.5px] font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <Layers className="w-4 h-4 text-[#8CD6FF]" />
              <span>{showGisExplorer ? 'Hide 2D/3D Map' : 'Show 2D/3D Map'}</span>
            </button>
            <Link
              to={`/admin/properties/${propertyId}/edit`}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white text-[#0B2545] hover:bg-[#F4F7FB] text-[12.5px] font-semibold rounded-xl shadow-sm transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#1677C8]" />
              <span>Edit Land Details</span>
            </Link>
          </>
        }
      />

      {/* Venture Location Anchor & GeoJSON Layout Import Strip */}
      <div className={`${adminCardCls} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1677C8]/10 text-[#1677C8]">
              <Compass className="w-4 h-4" />
            </span>
            <span className="text-[13px] font-bold text-[#172B42]">
              Venture Geographic Anchor &amp; GIS Masterplan
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={geoFileRef}
              type="file"
              accept=".geojson,application/geo+json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                file.text().then((txt) => {
                  try {
                    const obj = JSON.parse(txt);
                    importParsedGeoJsonLayout(obj, file.name);
                  } catch {
                    setFeedback({ type: 'err', text: `Invalid JSON inside ${file.name}` });
                  }
                });
                e.target.value = '';
              }}
            />

            <button
              type="button"
              disabled={importingLayout}
              onClick={() => geoFileRef.current?.click()}
              className={`${adminBtnSecondaryCls} py-2 text-[12px]`}
            >
              <Upload className="w-3.5 h-3.5 text-[#1677C8]" />
              <span>Import .geojson Layout</span>
            </button>

            <button
              type="button"
              disabled={importingLayout}
              onClick={handleLoadPrasanthiNagar2}
              className={`${adminBtnSecondaryCls} py-2 text-[12px] border-[#1677C8]/40 text-[#12345A]`}
            >
              <Compass className="w-3.5 h-3.5 text-[#1677C8]" />
              <span>{importingLayout ? 'Loading...' : 'Load Prasanthi Nagar–2 (45)'}</span>
            </button>

            <button
              type="button"
              disabled={importingLayout}
              onClick={handleLoadSampleTemplate}
              className={`${adminBtnPrimaryCls} py-2 text-[12px]`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>{importingLayout ? 'Loading...' : 'Load Demo 20-Plot GeoJSON'}</span>
            </button>

            <button
              type="button"
              disabled={gisPlots.length === 0}
              onClick={handleDownloadGeoJson}
              className={`${adminBtnSecondaryCls} py-2 text-[12px]`}
            >
              <Download className="w-3.5 h-3.5 text-[#1677C8]" />
              <span>Export GeoJSON</span>
            </button>

            <button
              type="button"
              data-testid="toggle-calibration-panel-btn"
              onClick={() => setCalPanelOpen((v) => !v)}
              className={`${adminBtnSecondaryCls} py-2 text-[12px] ${
                calPanelOpen ? 'bg-[#12345A] text-white border-[#12345A] hover:bg-[#0B2545]' : ''
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Calibration</span>
              {calPanelOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              data-testid="header-toggle-debug-btn"
              onClick={() => setDebugOverlay((v) => !v)}
              className={`${adminBtnSecondaryCls} py-2 text-[12px] ${
                debugOverlay ? 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700' : ''
              }`}
            >
              <Bug className="w-3.5 h-3.5" />
              <span>Debug</span>
            </button>

            {plotsMissingGeometry > 0 && (
              <button
                type="button"
                disabled={importingLayout}
                onClick={handleAutoPlaceGridPolygons}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#32A5E8] hover:bg-[#1E92D6] text-white text-[12px] font-semibold rounded-xl cursor-pointer shadow-xs"
              >
                Auto-Place {plotsMissingGeometry} Missing Plot(s)
              </button>
            )}
          </div>
        </div>

        <form
          onSubmit={handleApplyAnchorForm}
          className="flex flex-wrap items-end gap-3 pt-3 border-t border-[#E4EAF1]"
        >
          <label className="block flex-1 min-w-[230px] max-w-md">
            <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#708198] mb-1">
              Google Maps Location Link (Or Use Lat &amp; Lng)
            </span>
            <input
              type="text"
              aria-label="Google Maps Location Link"
              placeholder="Paste maps.app.goo.gl or google.com/maps link..."
              value={mapsLocationInput}
              onChange={(e) => {
                const raw = e.target.value;
                setMapsLocationInput(raw);
                mapsInputDirtyRef.current = true;
                const quick = extractLatLngFromTextOrUrl(raw);
                if (quick) {
                  setAnchorLat(quick.lat.toFixed(6));
                  setAnchorLng(quick.lng.toFixed(6));
                }
              }}
              className={`${adminInputCls} w-full py-2 text-[12.5px]`}
            />
          </label>
          <label className="block">
            <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#708198] mb-1">
              Latitude (°N)
            </span>
            <input
              type="text"
              inputMode="decimal"
              aria-label="Latitude (°N)"
              placeholder="17.611384"
              value={anchorLat}
              onChange={(e) => {
                mapsInputDirtyRef.current = false;
                const parsed = parseCoordinatePairInput(e.target.value, anchorLng, true);
                setAnchorLat(parsed.lat);
                if (parsed.didSplit) setAnchorLng(parsed.lng);
              }}
              className={`${adminInputCls} admin-num w-36 py-2 text-[12.5px]`}
            />
          </label>
          <label className="block">
            <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#708198] mb-1">
              Longitude (°E)
            </span>
            <input
              type="text"
              inputMode="decimal"
              aria-label="Longitude (°E)"
              placeholder="82.980458"
              value={anchorLng}
              onChange={(e) => {
                mapsInputDirtyRef.current = false;
                const parsed = parseCoordinatePairInput(e.target.value, anchorLat, false);
                setAnchorLng(parsed.lng);
                if (parsed.didSplit) setAnchorLat(parsed.lat);
              }}
              className={`${adminInputCls} admin-num w-36 py-2 text-[12.5px]`}
            />
          </label>
          <button
            type="submit"
            disabled={savingAnchor || !parentProperty}
            className={`${adminBtnPrimaryCls} py-2 text-[12.5px]`}
          >
            {savingAnchor && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{savingAnchor ? 'Applying...' : 'Apply Location'}</span>
          </button>

          <div className="inline-flex items-center gap-1 bg-[#F4F7FB] border border-[#E4EAF1] rounded-xl px-2.5 py-1.5 ml-auto">
            <span className="text-[11px] font-semibold text-[#708198] mr-1">Move Venture 10m:</span>
            <button
              type="button"
              disabled={savingAnchor || !parentProperty}
              onClick={() => handleNudgeAnchor(-10, 0)}
              title="Move West 10m"
              className="p-1.5 hover:bg-white rounded-lg cursor-pointer transition-colors disabled:opacity-50"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#1677C8]" />
            </button>
            <button
              type="button"
              disabled={savingAnchor || !parentProperty}
              onClick={() => handleNudgeAnchor(0, 10)}
              title="Move North 10m"
              className="p-1.5 hover:bg-white rounded-lg cursor-pointer transition-colors disabled:opacity-50"
            >
              <ArrowUp className="w-3.5 h-3.5 text-[#1677C8]" />
            </button>
            <button
              type="button"
              disabled={savingAnchor || !parentProperty}
              onClick={() => handleNudgeAnchor(0, -10)}
              title="Move South 10m"
              className="p-1.5 hover:bg-white rounded-lg cursor-pointer transition-colors disabled:opacity-50"
            >
              <ArrowDown className="w-3.5 h-3.5 text-[#1677C8]" />
            </button>
            <button
              type="button"
              disabled={savingAnchor || !parentProperty}
              onClick={() => handleNudgeAnchor(10, 0)}
              title="Move East 10m"
              className="p-1.5 hover:bg-white rounded-lg cursor-pointer transition-colors disabled:opacity-50"
            >
              <ArrowRight className="w-3.5 h-3.5 text-[#1677C8]" />
            </button>
          </div>
        </form>

        {/* Collapsible Brochure Calibration & Coordinate Discrepancy Audit Panel */}
        {calPanelOpen && (
          <div
            data-testid="calibration-panel"
            className="rounded-xl bg-[#F4F7FB] border border-[#E4EAF1] p-4 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[13.5px] font-bold text-[#12345A] flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#1677C8]" />
                  <span>Brochure Calibration &amp; Discrepancy Audit</span>
                </h3>
                <p className="text-[12px] text-[#708198] mt-0.5 max-w-2xl">
                  Brochure-reconstructed layouts use local dimensions and compass orientation. Match 2 or more
                  identifiable points on the satellite map to solve translation, rotation, and scale.
                </p>
              </div>
              {liveCalibration?.isCalibrated ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11.5px] font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Calibrated (RMS {liveCalibration.rmsErrorMeters ?? 0} m · Approx)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11.5px] font-semibold text-amber-800">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Approximate / Uncalibrated
                </span>
              )}
            </div>

            {parentProperty?.slug === 'suburban-residential-development' && (
              <div className="rounded-lg bg-white border border-[#E4EAF1] p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-[11.5px] text-[#172B42] space-y-0.5">
                  <div className="font-semibold text-[#12345A]">
                    Coordinate Discrepancy Check (Prasanthi Nagar–2)
                  </div>
                  <div className="text-[#708198]">
                    Google Maps Pin (<span className="font-mono text-[#172B42]">17.784833, 83.092028</span>) and
                    previous Admin Anchor (<span className="font-mono text-[#172B42]">17.784734, 83.092777</span>) differ by{' '}
                    <strong className="text-amber-700">80.07 m</strong> east.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingAnchor}
                    onClick={() =>
                      handleResetToReferenceAnchor(17.784833, 83.092028, 'Google Maps Pin')
                    }
                    className={`${adminBtnSecondaryCls} py-1.5 text-[11.5px]`}
                  >
                    Use Google Pin (Default)
                  </button>
                  <button
                    type="button"
                    disabled={savingAnchor}
                    onClick={() =>
                      handleResetToReferenceAnchor(17.784734, 83.092777, 'Previous Admin Anchor')
                    }
                    className={`${adminBtnSecondaryCls} py-1.5 text-[11.5px]`}
                  >
                    Use Prev Admin Anchor
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <label className="block bg-white border border-[#E4EAF1] rounded-lg p-3">
                <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#12345A] mb-2">
                  <span>Rotation (Bearing)</span>
                  <span className="admin-num font-mono text-[#1677C8]">{anchorBearing.toFixed(1)}°</span>
                </div>
                <input
                  type="range"
                  data-testid="calibration-bearing-slider"
                  min={-180}
                  max={180}
                  step={0.5}
                  value={anchorBearing}
                  onChange={(e) => setAnchorBearing(Number(e.target.value))}
                  className="w-full accent-[#1677C8] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#708198] mt-1">
                  <span>-180°</span>
                  <span>0°</span>
                  <span>+180°</span>
                </div>
              </label>

              <label className="block bg-white border border-[#E4EAF1] rounded-lg p-3">
                <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#12345A] mb-2">
                  <span>Uniform Scale Factor</span>
                  <span className="admin-num font-mono text-[#1677C8]">{anchorScale.toFixed(3)}×</span>
                </div>
                <input
                  type="range"
                  data-testid="calibration-scale-slider"
                  min={0.7}
                  max={1.4}
                  step={0.005}
                  value={anchorScale}
                  onChange={(e) => setAnchorScale(Number(e.target.value))}
                  className="w-full accent-[#1677C8] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#708198] mt-1">
                  <span>0.70×</span>
                  <span>1.00×</span>
                  <span>1.40×</span>
                </div>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="apply-calibration-transform-btn"
                  disabled={savingAnchor || !parentProperty}
                  onClick={handleApplyCalibrationTransform}
                  className={`${adminBtnPrimaryCls} py-2 text-[12px]`}
                >
                  {savingAnchor && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Apply Rotation &amp; Scale</span>
                </button>
                <button
                  type="button"
                  disabled={savingAnchor}
                  onClick={() => {
                    setAnchorBearing(0);
                    setAnchorScale(1.0);
                  }}
                  className={`${adminBtnSecondaryCls} py-2 text-[12px]`}
                  title="Reset sliders to 0° / 1.000×"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {calControlPoints.length > 0 && (
              <div className="rounded-lg bg-white border border-[#E4EAF1] overflow-hidden">
                <div className="px-3 py-2 border-b border-[#E4EAF1] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC]">
                  <span className="text-[11.5px] font-semibold text-[#12345A]">
                    Satellite Control Points ({pickedCount} / {calControlPoints.length} picked)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {solvedPreview && (
                      <span className="text-[11px] font-mono text-emerald-700">
                        Preview: {solvedPreview.bearingDeg}° · {solvedPreview.scaleFactor}× · RMS{' '}
                        {solvedPreview.rmsErrorMeters} m
                      </span>
                    )}
                    <button
                      type="button"
                      data-testid="solve-calibration-btn"
                      disabled={savingAnchor || pickedCount < 2}
                      onClick={handleSolveCalibration}
                      className={`${adminBtnPrimaryCls} py-1 px-3 text-[11.5px]`}
                    >
                      Solve Calibration (Fit Points)
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11.5px]">
                    <thead className="bg-[#F4F7FB] text-[#708198] uppercase text-[10px] tracking-wide">
                      <tr>
                        <th className="px-3 py-2">Brochure Point</th>
                        <th className="px-3 py-2">Local (X, Z m)</th>
                        <th className="px-3 py-2">Satellite (Lat, Lng)</th>
                        <th className="px-3 py-2">Residual</th>
                        <th className="px-3 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4EAF1]">
                      {calControlPoints.map((cp) => {
                        const resEntry = solvedPreview?.residuals.find((r) => r.id === cp.id);
                        const isPicking = activePickCpId === cp.id;
                        return (
                          <tr key={cp.id} className={isPicking ? 'bg-amber-50/70' : ''}>
                            <td className="px-3 py-2 font-medium text-[#172B42]">{cp.label}</td>
                            <td className="px-3 py-2 font-mono text-[#708198]">
                              {cp.brochureLocalXZ[0].toFixed(1)}, {cp.brochureLocalXZ[1].toFixed(1)}
                            </td>
                            <td className="px-3 py-2 font-mono text-[#172B42]">
                              {Array.isArray(cp.geoLngLat) && cp.geoLngLat.length === 2
                                ? `${cp.geoLngLat[1].toFixed(6)}, ${cp.geoLngLat[0].toFixed(6)}`
                                : '—'}
                            </td>
                            <td className="px-3 py-2 font-mono text-[#708198]">
                              {resEntry ? `${resEntry.errorMeters} m` : '—'}
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setActivePickCpId((cur) => (cur === cp.id ? null : cp.id))
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                                  isPicking
                                    ? 'bg-amber-600 text-white border-amber-700'
                                    : 'bg-white text-[#1677C8] border-[#1677C8]/40 hover:bg-[#F4F7FB]'
                                }`}
                              >
                                <Crosshair className="w-3 h-3" />
                                <span>{isPicking ? 'Click 2D Map…' : 'Pick on Map'}</span>
                              </button>
                              {Array.isArray(cp.geoLngLat) && (
                                <button
                                  type="button"
                                  onClick={() => handleClearControlPoint(cp.id)}
                                  className="px-2 py-1 rounded-lg text-[11px] text-[#708198] hover:text-rose-600 border border-[#E4EAF1] bg-white cursor-pointer"
                                >
                                  Clear
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Inline GeoJSON Import Action Bar */}
        {pendingLayoutImport && (
          <div
            data-testid="geojson-import-choice"
            className="rounded-xl bg-[#F4F7FB] border border-[#1677C8]/50 p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="text-[13px] text-[#172B42]">
              Ready to load{' '}
              <strong className="text-[#1677C8]">{pendingLayoutImport.parsed.plots.length} plot(s)</strong>
              {pendingLayoutImport.parsed.roads.length > 0 &&
                `, ${pendingLayoutImport.parsed.roads.length} road(s)`}
              {pendingLayoutImport.parsed.parks.length > 0 &&
                `, ${pendingLayoutImport.parsed.parks.length} park(s)`}{' '}
              from <strong>{pendingLayoutImport.sourceLabel}</strong> ({plots.length} existing active plot(s)).
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={importingLayout}
                onClick={() =>
                  commitParsedGeoJsonLayout(
                    pendingLayoutImport.parsed,
                    pendingLayoutImport.sourceLabel,
                    true
                  )
                }
                className={`${adminBtnPrimaryCls} py-1.5 text-[12px]`}
              >
                Replace Existing Plots
              </button>
              <button
                type="button"
                disabled={importingLayout}
                onClick={() =>
                  commitParsedGeoJsonLayout(
                    pendingLayoutImport.parsed,
                    pendingLayoutImport.sourceLabel,
                    false
                  )
                }
                className={`${adminBtnSecondaryCls} py-1.5 text-[12px]`}
              >
                Merge With Existing
              </button>
              <button
                type="button"
                onClick={() => setPendingLayoutImport(null)}
                className="px-3 py-1.5 border border-[#E4EAF1] bg-white text-[#708198] hover:text-[#172B42] text-[12px] font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      <AdminFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Synchronized 2D Satellite / 3D Globe GIS Plot Explorer */}
      {showGisExplorer && !parentProperty && (
        <div className="h-[580px] rounded-2xl bg-[#0B2545] border border-[#E4EAF1] flex items-center justify-center text-white text-sm gap-2 shadow-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#32A5E8]" />
          Loading Venture Coordinates &amp; GIS Map...
        </div>
      )}
      {showGisExplorer && parentProperty && (
        <div className="rounded-2xl overflow-hidden border border-[#E4EAF1] shadow-[0_12px_32px_-16px_rgba(11,37,69,0.22)]">
          <Suspense
            fallback={
              <div className="h-[540px] bg-[#0B2545] flex items-center justify-center text-white text-sm gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-[#32A5E8]" />
                Loading Interactive 2D/3D Venture Plot Map...
              </div>
            }
          >
            <VenturePlotExplorer
              ventureName={parentProperty?.title || 'Grace SRK Venture'}
              initialAnchor={currentAnchor}
              anchorFocusSeq={anchorFocusSeq}
              rawPlots={gisPlots}
              roads={parentProperty?.ventureGeo?.roads || []}
              parks={parentProperty?.ventureGeo?.parks || []}
              amenities={parentProperty?.ventureGeo?.amenities || []}
              boundaryPolygon={parentProperty?.ventureGeo?.boundaryPolygon || null}
              referencePoints={parentProperty?.ventureGeo?.referencePoints || []}
              calibration={liveCalibration}
              ventureBounds={parentProperty?.ventureGeo?.ventureBounds || null}
              selectedPlotNumber={selectedPlotNumber}
              onSelectPlotNumber={setSelectedPlotNumber}
              isAdmin
              debugOverlay={debugOverlay}
              onToggleDebugOverlay={() => setDebugOverlay((v) => !v)}
              calibrationPickLabel={activePickCp?.label || null}
              onPickCalibrationPoint={handlePickCalibrationPoint}
              onCancelCalibrationPick={() => setActivePickCpId(null)}
              onAnchorCommit={(next) =>
                persistAnchorToDb({
                  lat: next.lat,
                  lng: next.lng,
                  bearingDeg: next.bearingDeg,
                  scaleFactor: next.scaleFactor,
                })
              }
              onAdminEditPlot={(gp) => {
                const found = plots.find((r) => r.plotNumber === gp.plotNumber);
                if (found) openEditModal(found);
              }}
              onAdminDeletePlot={(gp) => {
                const found = plots.find((r) => r.plotNumber === gp.plotNumber);
                if (found) handleArchiveOrRestore(found, 'permanent');
              }}
              heightClass="h-[580px]"
            />
          </Suspense>
        </div>
      )}

      {/* Plot Inventory Actions + Filter Bar */}
      <div className={`${adminCardCls} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="admin-num text-[13px] font-medium text-[#708198]">
            Showing <strong className="text-[#172B42]">{plots.length}</strong> active plot(s)
          </p>

          <button type="button" onClick={openAddModal} className={adminBtnPrimaryCls}>
            <Plus className="w-4 h-4" />
            <span>Add Plot</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by Availability"
            className={adminSelectCls}
          >
            <option value="All">All Plot Statuses</option>
            <option value="Available">Available</option>
            <option value="Booked">Booked</option>
            <option value="Reserved">Reserved</option>
            <option value="Sold">Sold</option>
            <option value="Registered">Registered</option>
            <option value="Blocked">Blocked</option>
          </select>

          <AdminSearchBar
            value={search}
            onChange={setSearch}
            onSearch={loadData}
            placeholder="Search plot number, dimensions, facing..."
            className="md:col-span-2"
          />
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-[#0B2545] via-[#12345A] to-[#1677C8] text-white p-4 space-y-3 shadow-[0_14px_32px_-16px_rgba(11,37,69,0.55)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="admin-num text-[13px] font-semibold">
              {selectedIds.length} plot(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as PlotAvailability)}
                className="px-3 py-1.5 bg-white text-[#172B42] text-[12px] font-semibold rounded-xl"
              >
                <option value="Available">Mark Available</option>
                <option value="Booked">Mark Booked</option>
                <option value="Reserved">Mark Reserved</option>
                <option value="Sold">Mark Sold</option>
                <option value="Registered">Mark Registered</option>
                <option value="Blocked">Mark Blocked</option>
              </select>
              <button
                type="button"
                onClick={handleBulkStatus}
                className="px-3.5 py-1.5 bg-[#32A5E8] hover:bg-[#1E92D6] text-white text-[12px] font-semibold rounded-xl cursor-pointer transition-colors"
              >
                Apply Bulk Update
              </button>
              {canArchive && (
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#DC4C4C] hover:bg-[#C23B3B] text-white text-[12px] font-semibold rounded-xl cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Selected
                </button>
              )}
            </div>
          </div>

          <div className="border-t border-white/15 pt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-amber-200">
              <Tag className="w-3.5 h-3.5" />
              Plot Offer:
            </span>
            <input
              type="text"
              value={bulkOfferTag}
              onChange={(e) => setBulkOfferTag(e.target.value)}
              placeholder="Offer tag (e.g. Festival Offer)"
              className="px-3 py-1.5 bg-white text-[#172B42] text-[12px] rounded-xl w-48"
            />
            <input
              type="text"
              value={bulkOfferDetails}
              onChange={(e) => setBulkOfferDetails(e.target.value)}
              placeholder="Offer details shown on plot click..."
              className="px-3 py-1.5 bg-white text-[#172B42] text-[12px] rounded-xl flex-1 min-w-[200px]"
            />
            <button
              type="button"
              onClick={() => handleBulkOffer(false)}
              className="px-3.5 py-1.5 bg-[#E6A23C] hover:bg-[#D4922B] text-white text-[12px] font-semibold rounded-xl cursor-pointer transition-colors"
            >
              Apply Offer
            </button>
            <button
              type="button"
              onClick={() => handleBulkOffer(true)}
              className="px-3 py-1.5 border border-white/30 text-white/90 hover:bg-white/10 text-[12px] rounded-xl cursor-pointer"
            >
              Clear Offer
            </button>
          </div>
        </div>
      )}

      {/* Plots Table */}
      <div className={`${adminCardCls} overflow-hidden`}>
        {loading ? (
          <AdminLoadingState label="Loading plots..." />
        ) : plots.length === 0 ? (
          <AdminEmptyState
            icon={Grid}
            title="No plots added for this land yet"
            description="Click Load Demo 20-Plot GeoJSON, Import .geojson Layout, or Add Plot above."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#F4F7FB] border-b border-[#E4EAF1] text-[11px] uppercase tracking-wider text-[#708198]">
                  <th className="py-3.5 px-3">
                    <input
                      type="checkbox"
                      aria-label="Select all plots"
                      checked={selectedIds.length === plots.length && plots.length > 0}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? plots.map((p) => p._id) : [])
                      }
                    />
                  </th>
                  <th className="py-3.5 px-3 font-semibold">Plot #</th>
                  <th className="py-3.5 px-3 font-semibold">Quick Status</th>
                  <th className="py-3.5 px-3 font-semibold">Area</th>
                  <th className="py-3.5 px-3 font-semibold">Dimensions</th>
                  <th className="py-3.5 px-3 font-semibold">Facing / Road</th>
                  <th className="py-3.5 px-3 font-semibold">Price</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EAF1] admin-num">
                {plots.map((row) => {
                  const isSelectedOnMap = selectedPlotNumber === row.plotNumber;
                  const statusMeta = getStatusMeta(row.availabilityStatus);
                  return (
                    <tr
                      key={row._id}
                      className={`transition-colors ${
                        isSelectedOnMap ? 'bg-[#32A5E8]/10' : 'hover:bg-[#F4F7FB]/65'
                      }`}
                    >
                      <td className="py-3 px-3">
                        <input
                          type="checkbox"
                          aria-label={`Select plot ${row.plotNumber}`}
                          checked={selectedIds.includes(row._id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, row._id]
                                : prev.filter((id) => id !== row._id)
                            )
                          }
                        />
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#172B42]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPlotNumber(row.plotNumber);
                              setShowGisExplorer(true);
                            }}
                            className="inline-flex items-center gap-1.5 hover:text-[#1677C8] cursor-pointer"
                            title="Focus plot on 2D/3D Map"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#1677C8]" />
                            {row.plotNumber}
                          </button>
                          {(row.offerTag || row.offerDetails) && (
                            <span title={row.offerDetails || row.offerTag}>
                              <AdminBadge variant="warning">
                                <Tag className="w-2.5 h-2.5" />
                                {row.offerTag || 'Offer'}
                              </AdminBadge>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          aria-label={`Quick status change for ${row.plotNumber}`}
                          value={row.availabilityStatus}
                          onChange={(e) =>
                            handleQuickStatusChange(row, e.target.value as PlotAvailability)
                          }
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer focus:outline-none ${statusMeta.badgeBg} ${statusMeta.badgeText} ${statusMeta.badgeBorder}`}
                        >
                          <option value="Available">Available</option>
                          <option value="Booked">Booked</option>
                          <option value="Reserved">Reserved</option>
                          <option value="Sold">Sold</option>
                          <option value="Registered">Registered</option>
                          <option value="Blocked">Blocked</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-[#172B42] font-medium">
                        {row.plotSize} {row.unit}
                      </td>
                      <td className="py-3 px-3 text-[#708198]">{row.dimensions}</td>
                      <td className="py-3 px-3 text-[#708198]">
                        {row.facing} · {row.roadWidthFt ?? 20} ft
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#1677C8]">
                        <span>{row.priceDisplay}</span>
                        {row.pricePublic === false && (
                          <AdminBadge variant="neutral" className="ml-1.5">
                            Private
                          </AdminBadge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            title="Edit Plot & Position"
                            className={adminIconBtnCls}
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#1677C8]" />
                          </button>
                          {canArchive && (
                            <button
                              type="button"
                              onClick={() => handleArchiveOrRestore(row, 'permanent')}
                              title="Delete Plot Permanently"
                              aria-label={`Delete Plot ${row.plotNumber}`}
                              className={`${adminIconBtnCls} text-[#DC4C4C] hover:border-[#DC4C4C]`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Plot Modal */}
      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        eyebrow={parentProperty?.title || 'Plot Inventory'}
        title={editingPlot ? `Edit Plot ${editingPlot.plotNumber}` : 'Add Plot to Land'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSavePlot} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={adminLabelCls}>Plot Number *</label>
              <input
                type="text"
                value={form.plotNumber}
                onChange={(e) => setForm((f) => ({ ...f, plotNumber: e.target.value }))}
                placeholder="Plot 001"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={adminLabelCls}>Plot Size *</label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={form.plotSize}
                  onChange={(e) => setForm((f) => ({ ...f, plotSize: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={adminLabelCls}>Unit</label>
                <select
                  value={form.unit}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, unit: e.target.value as 'sq. yd.' | 'sq. ft.' }))
                  }
                  className={inputCls}
                >
                  <option value="sq. yd.">sq. yd.</option>
                  <option value="sq. ft.">sq. ft.</option>
                </select>
              </div>
            </div>
            <div>
              <label className={adminLabelCls}>Dimensions *</label>
              <input
                type="text"
                value={form.dimensions}
                onChange={(e) => setForm((f) => ({ ...f, dimensions: e.target.value }))}
                placeholder="40 x 45 ft"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={adminLabelCls}>Facing</label>
                <select
                  value={form.facing}
                  onChange={(e) => setForm((f) => ({ ...f, facing: e.target.value }))}
                  className={inputCls}
                >
                  {[
                    'East',
                    'West',
                    'North',
                    'South',
                    'North-East',
                    'North-West',
                    'South-East',
                    'South-West',
                  ].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={adminLabelCls}>Road Width (ft)</label>
                <input
                  type="number"
                  min="0"
                  value={form.roadWidthFt}
                  onChange={(e) => setForm((f) => ({ ...f, roadWidthFt: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className={adminLabelCls}>Price (₹ Optional)</label>
              <input
                type="number"
                min="0"
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="Leave blank for Price on Request"
                className={inputCls}
              />
              <label className="mt-1.5 inline-flex items-center gap-2 text-[11.5px] text-[#708198] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.pricePublic}
                  onChange={(e) => setForm((f) => ({ ...f, pricePublic: e.target.checked }))}
                />
                <span>Approve Price for Public Display</span>
              </label>
            </div>
            <div>
              <label className={adminLabelCls}>Availability Status</label>
              <select
                value={form.availabilityStatus}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    availabilityStatus: e.target.value as PlotAvailability,
                  }))
                }
                className={inputCls}
              >
                <option value="Available">Available</option>
                <option value="Booked">Booked</option>
                <option value="Reserved">Reserved</option>
                <option value="Sold">Sold</option>
                <option value="Registered">Registered</option>
                <option value="Blocked">Blocked</option>
              </select>
            </div>
          </div>

          {editingPlot && (
            <div className={`${adminSubCardCls} grid grid-cols-2 gap-3`}>
              <div>
                <label className="block text-[11px] font-semibold text-[#1677C8] mb-1">
                  Shift East (+m) / West (-m)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={form.deltaEastM}
                  onChange={(e) => setForm((f) => ({ ...f, deltaEastM: e.target.value }))}
                  className={`${inputCls} admin-num`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#1677C8] mb-1">
                  Shift North (+m) / South (-m)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={form.deltaNorthM}
                  onChange={(e) => setForm((f) => ({ ...f, deltaNorthM: e.target.value }))}
                  className={`${inputCls} admin-num`}
                />
              </div>
            </div>
          )}

          {(editingPlot?.availabilityStatus === 'Sold' ||
            editingPlot?.availabilityStatus === 'Registered') &&
            form.availabilityStatus !== 'Sold' &&
            form.availabilityStatus !== 'Registered' && (
              <label className="flex items-start gap-2 rounded-xl bg-[#E6A23C]/12 border border-[#E6A23C]/35 p-3 text-[12px] text-[#9A5E08]">
                <input
                  type="checkbox"
                  checked={confirmSoldRevert}
                  onChange={(e) => setConfirmSoldRevert(e.target.checked)}
                />
                <span>
                  I confirm I am authorized to change this previously{' '}
                  <strong>{editingPlot.availabilityStatus}</strong> plot to{' '}
                  <strong>{form.availabilityStatus}</strong>.
                </span>
              </label>
            )}

          <div>
            <label className={adminLabelCls}>Plot Image (Optional)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.imageUrl}
                onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                placeholder="https://res.cloudinary.com/... or pick from Media Library"
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setPlotMediaPickerOpen(true)}
                className={`${adminBtnSecondaryCls} py-2 whitespace-nowrap`}
              >
                Pick / Upload
              </button>
            </div>
            {form.imageUrl && (
              <img
                src={form.imageUrl}
                alt="Plot preview"
                className="mt-2 h-20 w-32 rounded-xl object-cover border border-[#E4EAF1]"
              />
            )}
          </div>

          <div className="rounded-xl border border-[#E6A23C]/35 bg-[#E6A23C]/8 p-3.5 space-y-2.5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9A5E08]">
              <Tag className="w-3.5 h-3.5" />
              Plot Offer Tag &amp; Details (Optional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#172B42] mb-1">
                  Offer Tag Badge
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={form.offerTag}
                  onChange={(e) => setForm((f) => ({ ...f, offerTag: e.target.value }))}
                  placeholder="e.g. Offer Plot / 10% Off"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#172B42] mb-1">
                  Offer Details (Shown when plot is clicked)
                </label>
                <input
                  type="text"
                  maxLength={600}
                  value={form.offerDetails}
                  onChange={(e) => setForm((f) => ({ ...f, offerDetails: e.target.value }))}
                  placeholder="e.g. Special rate ₹500/Sq.Yd discount for spot booking"
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div>
            <label className={adminLabelCls}>Public Description</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div>
            <label className={adminLabelCls}>Internal Admin Notes (Private)</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E4EAF1]">
            {editingPlot && canArchive ? (
              <button
                type="button"
                onClick={() =>
                  handleArchiveOrRestore(editingPlot, 'permanent', () => setModalOpen(false))
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DC4C4C]/35 bg-[#DC4C4C]/8 hover:bg-[#DC4C4C]/15 text-[#B83232] text-[13px] font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Plot
              </button>
            ) : (
              <span />
            )}
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className={adminBtnSecondaryCls}
              >
                Cancel
              </button>
              <button type="submit" disabled={saving} className={adminBtnPrimaryCls}>
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{saving ? 'Saving...' : 'Save Plot'}</span>
              </button>
            </div>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(confirmDialog)}
        title={confirmDialog?.title || 'Confirm Action'}
        message={confirmDialog?.message || ''}
        confirmLabel={confirmDialog?.confirmLabel || 'Confirm'}
        variant={confirmDialog?.variant || 'primary'}
        busy={confirmBusy}
        onCancel={() => setConfirmDialog(null)}
        onConfirm={async () => {
          if (!confirmDialog) return;
          setConfirmBusy(true);
          try {
            await confirmDialog.onConfirm();
          } finally {
            setConfirmBusy(false);
            setConfirmDialog(null);
          }
        }}
      />

      <MediaPickerModal
        open={plotMediaPickerOpen}
        onClose={() => setPlotMediaPickerOpen(false)}
        defaultCategory="property-gallery"
        title="Select or Upload Plot Image"
        onSelect={(media) => setForm((f) => ({ ...f, imageUrl: media.url }))}
      />
    </div>
  );
}
