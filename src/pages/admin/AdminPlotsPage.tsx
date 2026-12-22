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
  RotateCcw,
  Palette,
  Save,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import {
  EDITABLE_PLOT_STATUS_KEYS,
  VIZAG_DEFAULT_ANCHOR,
  getStatusPillStyle,
  normalizeHexColor,
  resolveStatusColorMap,
} from '../../gis/mapConfig';
import {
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
import { getStatusMeta } from '../../gis/utils/formatters';
import {
  extractLatLngFromTextOrUrl,
  isResolvableGoogleMapsUrl,
  parseCoordinatePairInput,
  parseSingleCoordinate,
} from '../../gis/utils/coordinateParser';
import { usePageMeta } from '../../utils/usePageMeta';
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
  customColor?: string;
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
    statusColors?: Record<string, string>;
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
  const [debugOverlay, setDebugOverlay] = useState(false);
  const [statusColors, setStatusColors] = useState<Record<string, string>>({});
  const [savedStatusColors, setSavedStatusColors] = useState<Record<string, string>>({});
  const [savingColors, setSavingColors] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [committedStatuses, setCommittedStatuses] = useState<Record<string, PlotAvailability>>({});
  const [savedAnchor, setSavedAnchor] = useState({
    lat: VIZAG_DEFAULT_ANCHOR.lat.toFixed(6),
    lng: VIZAG_DEFAULT_ANCHOR.lng.toFixed(6),
    bearingDeg: 0,
    scaleFactor: 1.0,
    googleMapsLink: '',
  });
  const [savingAnchor, setSavingAnchor] = useState(false);
  const [anchorFocusSeq, setAnchorFocusSeq] = useState(0);
  const anchorSaveSeqRef = useRef(0);
  const geoFileRef = useRef<HTMLInputElement | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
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
    customColor: '',
    offerTag: '',
    offerDetails: '',
    description: '',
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
      const nextCommitted: Record<string, PlotAvailability> = {};
      for (const row of sortedPlots) {
        nextCommitted[row._id] = row.availabilityStatus;
      }
      setCommittedStatuses(nextCommitted);
      setPlots(sortedPlots);
      setTotal(plotsRes.total || 0);
      setParentProperty(propRes.property || null);
      const loadedColors = propRes.property?.ventureGeo?.statusColors || {};
      setStatusColors(loadedColors);
      setSavedStatusColors(loadedColors);
      setSelectedIds([]);

      const anchorSrc = propRes.property?.ventureGeo?.anchor;
      const latVal =
        anchorSrc?.lat ?? propRes.property?.mapIntegration?.latitude ?? VIZAG_DEFAULT_ANCHOR.lat;
      const lngVal =
        anchorSrc?.lng ?? propRes.property?.mapIntegration?.longitude ?? VIZAG_DEFAULT_ANCHOR.lng;
      const latStr = formatCoord6(latVal, VIZAG_DEFAULT_ANCHOR.lat);
      const lngStr = formatCoord6(lngVal, VIZAG_DEFAULT_ANCHOR.lng);
      const bearingVal = Number.isFinite(Number(anchorSrc?.bearingDeg))
        ? Number(Number(anchorSrc?.bearingDeg).toFixed(2))
        : 0;
      const scaleVal =
        Number.isFinite(Number(anchorSrc?.scaleFactor)) && Number(anchorSrc?.scaleFactor) > 0
          ? Number(Number(anchorSrc?.scaleFactor).toFixed(4))
          : 1.0;
      const mapsLinkVal = propRes.property?.mapIntegration?.googleMapsLink || '';

      setAnchorLat(latStr);
      setAnchorLng(lngStr);
      setMapsLocationInput(mapsLinkVal);
      mapsInputDirtyRef.current = false;
      setSavedAnchor({
        lat: latStr,
        lng: lngStr,
        bearingDeg: bearingVal,
        scaleFactor: scaleVal,
        googleMapsLink: mapsLinkVal,
      });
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
  }, [parentProperty?.ventureGeo?.anchor]);

  const resolvedStatusColors = useMemo(() => resolveStatusColorMap(statusColors), [statusColors]);
  const colorsDirty = useMemo(
    () => EDITABLE_PLOT_STATUS_KEYS.some((k) => (statusColors[k] || '') !== (savedStatusColors[k] || '')),
    [statusColors, savedStatusColors]
  );

  const dirtyPlotUpdates = useMemo(
    () =>
      plots
        .filter((p) => {
          const committed = committedStatuses[p._id];
          return committed !== undefined && p.availabilityStatus !== committed;
        })
        .map((p) => ({
          plotId: p._id,
          plotNumber: p.plotNumber,
          fromStatus: committedStatuses[p._id],
          availabilityStatus: p.availabilityStatus,
        })),
    [plots, committedStatuses]
  );

  const dirtyPlotIdsSet = useMemo(
    () => new Set(dirtyPlotUpdates.map((u) => u.plotId)),
    [dirtyPlotUpdates]
  );

  const currentAnchor: GeoAnchor = useMemo(() => {
    const a = parentProperty?.ventureGeo?.anchor;
    const draftLat = parseSingleCoordinate(anchorLat, 'lat');
    const draftLng = parseSingleCoordinate(anchorLng, 'lng');
    const fallbackLat = a?.lat ?? parentProperty?.mapIntegration?.latitude ?? VIZAG_DEFAULT_ANCHOR.lat;
    const fallbackLng = a?.lng ?? parentProperty?.mapIntegration?.longitude ?? VIZAG_DEFAULT_ANCHOR.lng;
    const lat =
      Number.isFinite(draftLat) && Math.abs(draftLat) <= 85
        ? draftLat
        : Number.isFinite(Number(fallbackLat))
        ? Number(fallbackLat)
        : VIZAG_DEFAULT_ANCHOR.lat;
    const lng =
      Number.isFinite(draftLng) && Math.abs(draftLng) <= 180
        ? draftLng
        : Number.isFinite(Number(fallbackLng))
        ? Number(fallbackLng)
        : VIZAG_DEFAULT_ANCHOR.lng;
    return {
      lat,
      lng,
      bearingDeg: Number.isFinite(anchorBearing) ? anchorBearing : Number(a?.bearingDeg || 0),
      scaleFactor:
        Number.isFinite(anchorScale) && anchorScale >= 0.5 && anchorScale <= 2.0
          ? anchorScale
          : Number(a?.scaleFactor || 1.0),
      label: a?.label || parentProperty?.title || 'Grace SRK Venture',
      isCustomAnchor: true,
    };
  }, [parentProperty, anchorLat, anchorLng, anchorBearing, anchorScale]);

  const anchorDirty = useMemo(() => {
    if (!parentProperty) return false;
    return (
      anchorLat.trim() !== savedAnchor.lat.trim() ||
      anchorLng.trim() !== savedAnchor.lng.trim() ||
      Math.abs(Number(anchorBearing.toFixed(2)) - Number(savedAnchor.bearingDeg.toFixed(2))) >= 0.01 ||
      Math.abs(Number(anchorScale.toFixed(4)) - Number(savedAnchor.scaleFactor.toFixed(4))) >= 0.0005 ||
      mapsLocationInput.trim() !== savedAnchor.googleMapsLink.trim()
    );
  }, [parentProperty, savedAnchor, anchorLat, anchorLng, anchorBearing, anchorScale, mapsLocationInput]);

  const hasUnsavedChanges = colorsDirty || anchorDirty || dirtyPlotUpdates.length > 0;

  const pendingChangesSummary = useMemo(() => {
    const parts: string[] = [];
    if (dirtyPlotUpdates.length > 0) {
      parts.push(`${dirtyPlotUpdates.length} plot status${dirtyPlotUpdates.length === 1 ? '' : 'es'}`);
    }
    if (colorsDirty) parts.push('map colors');
    if (anchorDirty) parts.push('map location / rotation');
    return parts.join(' · ');
  }, [dirtyPlotUpdates.length, colorsDirty, anchorDirty]);

  const livePlotStats = useMemo(() => {
    if (statusFilter === 'All' && !search.trim()) {
      return {
        totalCount: plots.length,
        availableCount: plots.filter((p) => p.availabilityStatus === 'Available').length,
        bookedCount: plots.filter((p) => p.availabilityStatus === 'Booked').length,
        reservedCount: plots.filter((p) => p.availabilityStatus === 'Reserved').length,
        soldCount: plots.filter((p) => p.availabilityStatus === 'Sold').length,
        registeredCount: plots.filter((p) => p.availabilityStatus === 'Registered').length,
        blockedCount: plots.filter((p) => p.availabilityStatus === 'Blocked').length,
      };
    }
    return parentProperty?.plotStats;
  }, [plots, statusFilter, search, parentProperty?.plotStats]);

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
          customColor: p.customColor || '',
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
      const savedLatStr = formatCoord6(savedLat, VIZAG_DEFAULT_ANCHOR.lat);
      const savedLngStr = formatCoord6(savedLng, VIZAG_DEFAULT_ANCHOR.lng);
      const nextMapsLink =
        next.googleMapsLink !== undefined
          ? next.googleMapsLink
          : res.property?.mapIntegration?.googleMapsLink || mapsLocationInput.trim();
      setParentProperty((prev) =>
        prev
          ? {
              ...res.property,
              plotStats: livePlotStats || res.property?.plotStats,
            }
          : res.property
      );
      setAnchorLat(savedLatStr);
      setAnchorLng(savedLngStr);
      setAnchorBearing(committedBearing);
      setAnchorScale(committedScale);
      setSavedAnchor({
        lat: savedLatStr,
        lng: savedLngStr,
        bearingDeg: committedBearing,
        scaleFactor: committedScale,
        googleMapsLink: nextMapsLink || '',
      });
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
    setShowGisExplorer(true);
    setAnchorFocusSeq((n) => n + 1);
    setFeedback({
      type: 'ok',
      text: 'Previewing location on map. Click Save Changes when ready to save.',
    });
  };

  const handleStageMapAnchorDraft = (next: GeoAnchor) => {
    const cleanLat = Number(next.lat.toFixed(6));
    const cleanLng = Number(next.lng.toFixed(6));
    const nextBearing = Number((next.bearingDeg || 0).toFixed(2));
    const nextScale = Number(
      Math.min(2.0, Math.max(0.5, Number(next.scaleFactor || 1.0))).toFixed(4)
    );
    anchorBearingRef.current = nextBearing;
    anchorScaleRef.current = nextScale;
    setAnchorLat(cleanLat.toFixed(6));
    setAnchorLng(cleanLng.toFixed(6));
    setAnchorBearing(nextBearing);
    setAnchorScale(nextScale);
    return true;
  };

  const handleNudgeAnchor = (deltaEastM: number, deltaNorthM: number) => {
    const baseLat = parseSingleCoordinate(anchorLat, 'lat');
    const baseLng = parseSingleCoordinate(anchorLng, 'lng');
    const refLat = Number.isFinite(baseLat) && Math.abs(baseLat) <= 85 ? baseLat : currentAnchor.lat;
    const refLng = Number.isFinite(baseLng) && Math.abs(baseLng) <= 180 ? baseLng : currentAnchor.lng;
    const latRad = (refLat * Math.PI) / 180;
    const nextLat = refLat + deltaNorthM / 110574.2727;
    const nextLng = refLng + deltaEastM / (111319.49079 * Math.cos(latRad));
    setAnchorLat(Number(nextLat.toFixed(6)).toFixed(6));
    setAnchorLng(Number(nextLng.toFixed(6)).toFixed(6));
    setShowGisExplorer(true);
    setAnchorFocusSeq((n) => n + 1);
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
      const liveCalibration = parentProperty?.ventureGeo?.calibration || null;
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

  const liveCalibration: VentureCalibration | null = parentProperty?.ventureGeo?.calibration || null;

  const persistStatusColors = async (nextColors: Record<string, string>, successMessage?: string) => {
    if (!propertyId) return;
    setSavingColors(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ statusColors?: Record<string, string>; message: string }>(
        `/api/admin/properties/${propertyId}/status-colors`,
        {
          method: 'PUT',
          body: JSON.stringify({ statusColors: nextColors }),
        }
      );
      const persisted = res.statusColors || nextColors;
      setStatusColors(persisted);
      setSavedStatusColors(persisted);
      setFeedback({ type: 'ok', text: successMessage || res.message });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save map status colors.',
      });
    } finally {
      setSavingColors(false);
    }
  };

  const handleStatusColorChange = (key: PlotStatusKey, rawHex: string) => {
    const clean = normalizeHexColor(rawHex);
    if (!clean) return;
    setStatusColors((prev) => ({ ...prev, [key]: clean }));
  };

  const handleResetStatusColors = () => {
    setStatusColors({});
    setFeedback({
      type: 'ok',
      text: 'Reset map colors in preview. Click Save Changes to apply to live site.',
    });
  };

  const executeSaveAllChanges = async (confirmTransition: boolean) => {
    if (!propertyId || !parentProperty || savingAll) return;
    setSavingAll(true);
    setSavingColors(colorsDirty);
    setFeedback(null);

    try {
      let didSaveAny = false;

      if (colorsDirty) {
        const res = await apiRequest<{ statusColors?: Record<string, string>; message: string }>(
          `/api/admin/properties/${propertyId}/status-colors`,
          {
            method: 'PUT',
            body: JSON.stringify({ statusColors }),
          }
        );
        const persisted = res.statusColors || statusColors;
        setStatusColors(persisted);
        setSavedStatusColors(persisted);
        didSaveAny = true;
      }

      if (anchorDirty) {
        const mapsTrimmed = mapsLocationInput.trim();
        let latToSave = currentAnchor.lat;
        let lngToSave = currentAnchor.lng;
        const linkToSave: string | undefined =
          mapsTrimmed && isResolvableGoogleMapsUrl(mapsTrimmed) ? mapsTrimmed : undefined;

        if (mapsTrimmed && mapsInputDirtyRef.current) {
          const quick = extractLatLngFromTextOrUrl(mapsTrimmed);
          if (quick) {
            latToSave = quick.lat;
            lngToSave = quick.lng;
          } else if (isResolvableGoogleMapsUrl(mapsTrimmed)) {
            const resolved = await apiRequest<{ lat: number; lng: number; resolvedUrl?: string }>(
              '/api/admin/properties/resolve-google-maps',
              {
                method: 'POST',
                body: JSON.stringify({ url: mapsTrimmed }),
              }
            );
            latToSave = resolved.lat;
            lngToSave = resolved.lng;
          }
          mapsInputDirtyRef.current = false;
        }

        const ok = await persistAnchorToDb(
          {
            lat: Number(latToSave.toFixed(6)),
            lng: Number(lngToSave.toFixed(6)),
            bearingDeg: anchorBearing,
            scaleFactor: anchorScale,
            googleMapsLink: linkToSave,
          },
          { focusMap: false, refreshPlots: false }
        );
        if (!ok) {
          throw new Error('Unable to save map location / rotation.');
        }
        didSaveAny = true;
      }

      const pendingStatusUpdates = [...dirtyPlotUpdates];
      if (pendingStatusUpdates.length > 0) {
        const res = await apiRequest<{
          updatedCount: number;
          plotStats?: ParentPropertyInfo['plotStats'];
          message: string;
        }>('/api/admin/plots/batch-status', {
          method: 'PATCH',
          body: JSON.stringify({
            propertyId,
            updates: pendingStatusUpdates.map((u) => ({
              plotId: u.plotId,
              availabilityStatus: u.availabilityStatus,
            })),
            confirmTransition,
          }),
        });
        setCommittedStatuses((prev) => {
          const next = { ...prev };
          for (const u of pendingStatusUpdates) {
            next[u.plotId] = u.availabilityStatus;
          }
          return next;
        });
        if (res.plotStats) {
          setParentProperty((prev) => (prev ? { ...prev, plotStats: res.plotStats } : prev));
        }
        if (statusFilter !== 'All') {
          await loadData();
        }
        didSaveAny = true;
      }

      if (!didSaveAny) {
        setFeedback({ type: 'ok', text: 'All changes are already saved.' });
        return;
      }

      setFeedback({
        type: 'ok',
        text: 'All changes saved & synced to public maps.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save changes.',
      });
    } finally {
      setSavingAll(false);
      setSavingColors(false);
    }
  };

  const handleSaveAllChanges = async () => {
    if (!hasUnsavedChanges) {
      await persistStatusColors(statusColors);
      return;
    }
    const revertingSold = dirtyPlotUpdates.filter(
      (u) =>
        (u.fromStatus === 'Sold' || u.fromStatus === 'Registered') &&
        u.availabilityStatus !== 'Sold' &&
        u.availabilityStatus !== 'Registered'
    );
    if (revertingSold.length > 0) {
      const nums = revertingSold.map((u) => u.plotNumber).join(', ');
      setConfirmDialog({
        title: `Save Changes & Revert ${revertingSold.length} Sold/Registered Plot(s)?`,
        message: `Plot(s) ${nums} are currently saved as Sold/Registered. Confirm reverting their status and saving all pending changes?`,
        confirmLabel: 'Confirm & Save All',
        variant: 'primary',
        onConfirm: () => executeSaveAllChanges(true),
      });
      return;
    }
    await executeSaveAllChanges(false);
  };

  const handleDiscardAllChanges = () => {
    setStatusColors(savedStatusColors);
    setPlots((prev) =>
      prev.map((p) => {
        const committed = committedStatuses[p._id];
        return committed && committed !== p.availabilityStatus
          ? { ...p, availabilityStatus: committed }
          : p;
      })
    );
    anchorBearingRef.current = savedAnchor.bearingDeg;
    anchorScaleRef.current = savedAnchor.scaleFactor;
    setAnchorLat(savedAnchor.lat);
    setAnchorLng(savedAnchor.lng);
    setAnchorBearing(savedAnchor.bearingDeg);
    setAnchorScale(savedAnchor.scaleFactor);
    setMapsLocationInput(savedAnchor.googleMapsLink);
    mapsInputDirtyRef.current = false;
    setAnchorFocusSeq((n) => n + 1);
    setFeedback({ type: 'ok', text: 'Discarded unsaved changes and restored saved values.' });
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
      customColor: '',
      offerTag: '',
      offerDetails: '',
      description: '',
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
      customColor: row.customColor || '',
      offerTag: row.offerTag || '',
      offerDetails: row.offerDetails || '',
      description: row.description || '',
    });
    setModalOpen(true);
  };

  const handleQuickStatusChange = (row: PlotRow, nextStatus: PlotAvailability) => {
    if (row.availabilityStatus === nextStatus) return;
    setPlots((prev) =>
      prev.map((p) => (p._id === row._id ? { ...p, availabilityStatus: nextStatus } : p))
    );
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
        customColor: normalizeHexColor(form.customColor),
        offerTag: form.offerTag.trim(),
        offerDetails: form.offerDetails.trim(),
        description: form.description.trim(),
        confirmTransition: confirmSoldRevert,
      };
      if (editingPlot) {
        const res = await apiRequest<{
          message: string;
          plot?: Partial<PlotRow>;
          plotStats?: ParentPropertyInfo['plotStats'];
        }>(`/api/admin/plots/${editingPlot._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        if (res.plot) {
          const nextSavedStatus =
            (res.plot.availabilityStatus as PlotAvailability) || payload.availabilityStatus;
          setCommittedStatuses((prev) => ({
            ...prev,
            [editingPlot._id]: nextSavedStatus,
          }));
          setPlots((prev) =>
            prev
              .map((p) => (p._id === editingPlot._id ? { ...p, ...res.plot } : p))
              .slice()
              .sort((a, b) =>
                String(a.plotNumber || '').localeCompare(String(b.plotNumber || ''), undefined, {
                  numeric: true,
                  sensitivity: 'base',
                })
              )
          );
        } else {
          await loadData();
        }
        if (res.plotStats) {
          setParentProperty((prev) => (prev ? { ...prev, plotStats: res.plotStats } : prev));
        }
        setFeedback({ type: 'ok', text: res.message });
      } else {
        const res = await apiRequest<{ message: string }>('/api/admin/plots', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFeedback({ type: 'ok', text: res.message });
        await loadData();
      }
      setModalOpen(false);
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
                Total: {livePlotStats?.totalCount ?? total}
              </span>
              <span className="rounded-full bg-[#16A36A]/25 px-3 py-1 text-[#A7F3D0]">
                Available: {livePlotStats?.availableCount ?? 0}
              </span>
              <span className="rounded-full bg-[#E6A23C]/25 px-3 py-1 text-[#FDE68A]">
                Booked: {livePlotStats?.bookedCount ?? 0}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-white">
                Reserved: {livePlotStats?.reservedCount ?? 0}
              </span>
              <span className="rounded-full bg-[#DC4C4C]/30 px-3 py-1 text-[#FECACA]">
                Sold: {livePlotStats?.soldCount ?? 0}
              </span>
              <span className="rounded-full bg-[#32A5E8]/25 px-3 py-1 text-[#BAE6FD]">
                Reg.: {livePlotStats?.registeredCount ?? 0}
              </span>
            </div>
          )
        }
        actions={
          <>
            {hasUnsavedChanges && (
              <button
                type="button"
                data-testid="banner-save-all-btn"
                disabled={savingAll || !parentProperty}
                onClick={handleSaveAllChanges}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#16A36A] hover:bg-[#128A58] text-white text-[12.5px] font-bold rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {savingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{savingAll ? 'Saving...' : 'Save Changes'}</span>
              </button>
            )}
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
              data-testid="header-toggle-debug-btn"
              onClick={() => setDebugOverlay((v) => !v)}
              className={
                debugOverlay
                  ? 'inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#12345A] text-white border border-[#12345A] hover:bg-[#0B2545] text-[12px] font-semibold rounded-xl cursor-pointer shadow-xs transition-colors'
                  : `${adminBtnSecondaryCls} py-2 text-[12px]`
              }
            >
              <Layers className="w-3.5 h-3.5 text-current" />
              <span>{debugOverlay ? 'Inspector On' : 'Plot Inspector'}</span>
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
            className={`${adminBtnSecondaryCls} py-2 text-[12.5px]`}
          >
            {savingAnchor && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Preview on Map</span>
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

        {/* Plot Map Status Color Palette Bar */}
        <div
          data-testid="status-color-palette-bar"
          className="rounded-xl bg-[#F4F7FB] border border-[#E4EAF1] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#12345A] mr-1">
              <Palette className="w-3.5 h-3.5 text-[#1677C8]" />
              <span>Plot Map Colors:</span>
            </span>
            {EDITABLE_PLOT_STATUS_KEYS.map((key) => {
              const label =
                key === 'available'
                  ? 'Available'
                  : key === 'booked'
                  ? 'Booked'
                  : key === 'reserved'
                  ? 'Reserved'
                  : key === 'sold'
                  ? 'Sold'
                  : key === 'registered'
                  ? 'Registered'
                  : 'Blocked';
              return (
                <label
                  key={key}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E4EAF1] cursor-pointer hover:border-[#1677C8]/50 transition-colors"
                  title={`Customize ${label} plot color on 2D/3D map`}
                >
                  <input
                    type="color"
                    data-testid={`status-color-picker-${key}`}
                    aria-label={`${label} plot map color`}
                    value={resolvedStatusColors[key]}
                    onChange={(e) => handleStatusColorChange(key, e.target.value)}
                    className="w-5 h-5 rounded border-0 bg-transparent p-0 cursor-pointer"
                  />
                  <span className="text-[11.5px] font-semibold text-[#172B42]">{label}</span>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasUnsavedChanges && !savingAll && (
              <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                Unsaved{pendingChangesSummary ? `: ${pendingChangesSummary}` : ''}
              </span>
            )}
            {hasUnsavedChanges && !savingAll && (
              <button
                type="button"
                data-testid="discard-all-changes-btn"
                onClick={handleDiscardAllChanges}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 cursor-pointer"
              >
                <span>Discard</span>
              </button>
            )}
            <button
              type="button"
              data-testid="save-status-colors-btn"
              disabled={savingAll || savingColors || !parentProperty}
              onClick={handleSaveAllChanges}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-lg text-[11.5px] font-semibold cursor-pointer transition-colors disabled:opacity-50 ${
                hasUnsavedChanges
                  ? 'bg-[#1677C8] hover:bg-[#125FA3] text-white shadow-xs'
                  : 'bg-[#12345A] hover:bg-[#0B2545] text-white'
              }`}
            >
              {savingAll || savingColors ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{savingAll || savingColors ? 'Saving...' : 'Save Changes'}</span>
            </button>
            <button
              type="button"
              data-testid="reset-status-colors-btn"
              disabled={savingAll || savingColors || !parentProperty}
              onClick={handleResetStatusColors}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#12345A] bg-white border border-[#E4EAF1] hover:border-[#1677C8]/50 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3 text-[#1677C8]" />
              <span>Reset Colors</span>
            </button>
          </div>
        </div>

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
              statusColors={statusColors}
              deferAnchorSave
              isAdmin
              debugOverlay={debugOverlay}
              onToggleDebugOverlay={() => setDebugOverlay((v) => !v)}
              onAnchorCommit={handleStageMapAnchorDraft}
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
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="admin-num text-[13px] font-medium text-[#708198]">
              Showing <strong className="text-[#172B42]">{plots.length}</strong> active plot(s)
            </p>
            {dirtyPlotUpdates.length > 0 && (
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                {dirtyPlotUpdates.length} unsaved status change{dirtyPlotUpdates.length === 1 ? '' : 's'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasUnsavedChanges && (
              <button
                type="button"
                data-testid="table-save-all-btn"
                disabled={savingAll}
                onClick={handleSaveAllChanges}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#16A36A] hover:bg-[#128A58] text-white text-[13px] font-bold rounded-xl shadow-xs cursor-pointer transition-colors disabled:opacity-50"
              >
                {savingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{savingAll ? 'Saving...' : 'Save Changes'}</span>
              </button>
            )}
            <button type="button" onClick={openAddModal} className={adminBtnPrimaryCls}>
              <Plus className="w-4 h-4" />
              <span>Add Plot</span>
            </button>
          </div>
        </div>

        <AdminFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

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
                  const activeCustomHex =
                    normalizeHexColor(row.customColor) ||
                    normalizeHexColor(statusColors[toStatusKey(row.availabilityStatus)]);
                  const customPillStyle = getStatusPillStyle(activeCustomHex);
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
                          {normalizeHexColor(row.customColor) && (
                            <span
                              title={`Custom Plot Color: ${normalizeHexColor(row.customColor)}`}
                              className="inline-block w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                              style={{ backgroundColor: normalizeHexColor(row.customColor) }}
                            />
                          )}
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
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            aria-label={`Quick status change for ${row.plotNumber}`}
                            value={row.availabilityStatus}
                            onChange={(e) =>
                              handleQuickStatusChange(row, e.target.value as PlotAvailability)
                            }
                            style={customPillStyle}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer focus:outline-none ${
                              dirtyPlotIdsSet.has(row._id) ? 'ring-2 ring-amber-400/80' : ''
                            } ${
                              customPillStyle
                                ? ''
                                : `${statusMeta.badgeBg} ${statusMeta.badgeText} ${statusMeta.badgeBorder}`
                            }`}
                          >
                            <option value="Available" className="bg-white text-[#172B42]">Available</option>
                            <option value="Booked" className="bg-white text-[#172B42]">Booked</option>
                            <option value="Reserved" className="bg-white text-[#172B42]">Reserved</option>
                            <option value="Sold" className="bg-white text-[#172B42]">Sold</option>
                            <option value="Registered" className="bg-white text-[#172B42]">Registered</option>
                            <option value="Blocked" className="bg-white text-[#172B42]">Blocked</option>
                          </select>
                          {dirtyPlotIdsSet.has(row._id) && (
                            <span
                              title="Pending save — click Save Changes to apply"
                              className="inline-block w-2 h-2 rounded-full bg-amber-500 shrink-0"
                            />
                          )}
                        </div>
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

          <div className="rounded-xl border border-[#E4EAF1] bg-[#F8FAFC] p-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11.5px] font-bold text-[#12345A]">
                Custom Plot Map Color (Optional)
              </p>
              <p className="text-[11px] text-[#708198]">
                Override the default {form.availabilityStatus} color for this individual plot on the map.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                data-testid="plot-custom-color-picker"
                aria-label="Custom Plot Color"
                value={
                  normalizeHexColor(form.customColor) ||
                  resolvedStatusColors[toStatusKey(form.availabilityStatus)]
                }
                onChange={(e) => setForm((f) => ({ ...f, customColor: e.target.value.toUpperCase() }))}
                className="w-8 h-8 rounded-lg border border-[#E4EAF1] bg-white p-0.5 cursor-pointer"
              />
              {normalizeHexColor(form.customColor) && (
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, customColor: '' }))}
                  className="px-2.5 py-1 rounded-lg border border-[#E4EAF1] bg-white text-[11px] font-semibold text-[#708198] hover:text-[#172B42] cursor-pointer"
                >
                  Use Status Color
                </button>
              )}
            </div>
          </div>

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

      {/* Sticky Unsaved Changes Action Bar */}
      {hasUnsavedChanges && (
        <div
          data-testid="sticky-save-bar"
          className="sticky bottom-4 z-30 mx-auto max-w-3xl rounded-2xl border border-[#1677C8]/40 bg-[#0B2545]/95 backdrop-blur-md text-white px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-[12.5px]">
            <span className="font-bold text-amber-300">Unsaved changes</span>
            {pendingChangesSummary && (
              <span className="text-sky-100/90"> ({pendingChangesSummary})</span>
            )}
            <span className="hidden sm:inline text-sky-200/80"> — live preview shown above</span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={savingAll}
              onClick={handleDiscardAllChanges}
              className="px-3 py-1.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
            >
              Discard
            </button>
            <button
              type="button"
              data-testid="sticky-save-all-btn"
              disabled={savingAll}
              onClick={handleSaveAllChanges}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#16A36A] hover:bg-[#128A58] text-white text-[12.5px] font-bold shadow cursor-pointer disabled:opacity-50"
            >
              {savingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{savingAll ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
