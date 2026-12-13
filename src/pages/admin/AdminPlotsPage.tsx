import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Upload,
  Edit3,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  ArrowLeft,
  Compass,
  MapPin,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Layers,
  Grid,
} from 'lucide-react';
import { apiRequest } from '../../admin/adminApi';
import { useAdminAuth } from '../../admin/AdminAuthContext';
import { VIZAG_DEFAULT_ANCHOR } from '../../gis/mapConfig';
import {
  GeoAnchor,
  GisPlot,
  LocalBounds,
  PlotStatusKey,
  VentureAmenity,
  VenturePark,
  VentureRoad,
} from '../../gis/types';
import { getStatusMeta } from '../../gis/utils/formatters';
import { parseVentureGeoJSON } from '../../gis/utils/geojsonNormalizer';
import { usePageMeta } from '../../utils/usePageMeta';
import { MediaPickerModal } from '../../admin/components/MediaPickerModal';

function parseCoordinatePairInput(
  rawValue: string,
  fallbackOther: string,
  isLatField: boolean
): { lat: string; lng: string; didSplit: boolean } {
  const cleaned = rawValue.trim();
  const multiMatch = cleaned.match(
    /^\s*([-+]?\d+(?:\.\d+)?)\s*[°]?\s*[NSns]?\s*[,;\s]+\s*([-+]?\d+(?:\.\d+)?)\s*[°]?\s*[EWew]?\s*$/
  );
  if (multiMatch) {
    return {
      lat: multiMatch[1],
      lng: multiMatch[2],
      didSplit: true,
    };
  }
  return isLatField
    ? { lat: rawValue, lng: fallbackOther, didSplit: false }
    : { lat: fallbackOther, lng: rawValue, didSplit: false };
}

function parseSingleCoordinate(raw: string): number {
  const match = raw.trim().match(/[-+]?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : NaN;
}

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
  imageUrl?: string | null;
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
  };
  ventureGeo?: {
    enabled: boolean;
    anchor: {
      lat: number;
      lng: number;
      bearingDeg: number;
      label: string;
    };
    roads: VentureRoad[];
    parks: VenturePark[];
    amenities: VentureAmenity[];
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
    parsed: ReturnType<typeof parseVentureGeoJSON>;
    sourceLabel: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [anchorLat, setAnchorLat] = useState(VIZAG_DEFAULT_ANCHOR.lat.toFixed(6));
  const [anchorLng, setAnchorLng] = useState(VIZAG_DEFAULT_ANCHOR.lng.toFixed(6));
  const [anchorFocusSeq, setAnchorFocusSeq] = useState(0);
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
    description: '',
    notes: '',
  });

  const [bulkStatus, setBulkStatus] = useState<PlotAvailability>('Available');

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
      setPlots(plotsRes.plots || []);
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

  const currentAnchor: GeoAnchor = useMemo(() => {
    const a = parentProperty?.ventureGeo?.anchor;
    const lat = a?.lat ?? parentProperty?.mapIntegration?.latitude ?? VIZAG_DEFAULT_ANCHOR.lat;
    const lng = a?.lng ?? parentProperty?.mapIntegration?.longitude ?? VIZAG_DEFAULT_ANCHOR.lng;
    return {
      lat: Number.isFinite(Number(lat)) ? Number(lat) : VIZAG_DEFAULT_ANCHOR.lat,
      lng: Number.isFinite(Number(lng)) ? Number(lng) : VIZAG_DEFAULT_ANCHOR.lng,
      bearingDeg: 0,
      label: a?.label || parentProperty?.title || 'Grace SRK Venture',
      isCustomAnchor: true,
    };
  }, [parentProperty]);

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
    next: { lat: number; lng: number },
    options: { focusMap?: boolean; refreshPlots?: boolean } = {}
  ) => {
    const { focusMap = false, refreshPlots = false } = options;
    try {
      const res = await apiRequest<{ property: ParentPropertyInfo; message: string }>(
        `/api/admin/properties/${propertyId}/venture-anchor`,
        {
          method: 'PUT',
          body: JSON.stringify({
            lat: next.lat,
            lng: next.lng,
            bearingDeg: 0,
            label: parentProperty?.title || currentAnchor.label,
          }),
        }
      );
      setParentProperty(res.property);
      setAnchorLat(formatCoord6(next.lat, VIZAG_DEFAULT_ANCHOR.lat));
      setAnchorLng(formatCoord6(next.lng, VIZAG_DEFAULT_ANCHOR.lng));
      if (focusMap) {
        setShowGisExplorer(true);
        setAnchorFocusSeq((n) => n + 1);
      }
      if (refreshPlots) {
        await loadData();
      }
      setFeedback({ type: 'ok', text: res.message });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save GIS anchor coordinates.',
      });
    }
  };

  const handleApplyAnchorForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = parseSingleCoordinate(anchorLat);
    const lng = parseSingleCoordinate(anchorLng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -85 ||
      lat > 85 ||
      lng < -180 ||
      lng > 180
    ) {
      setFeedback({ type: 'err', text: 'Enter valid latitude (-85..85) and longitude (-180..180).' });
      return;
    }
    await persistAnchorToDb({ lat, lng }, { focusMap: true, refreshPlots: true });
  };

  const handleNudgeAnchor = async (deltaEastM: number, deltaNorthM: number) => {
    const latRad = (currentAnchor.lat * Math.PI) / 180;
    const nextLat = currentAnchor.lat + deltaNorthM / 110574.2727;
    const nextLng = currentAnchor.lng + deltaEastM / (111319.49079 * Math.cos(latRad));
    await persistAnchorToDb(
      {
        lat: Number(nextLat.toFixed(6)),
        lng: Number(nextLng.toFixed(6)),
      },
      { focusMap: true }
    );
  };

  const commitParsedGeoJsonLayout = async (
    parsed: ReturnType<typeof parseVentureGeoJSON>,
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
            ventureBounds: parsed.ventureBounds,
            sourceType: 'geojson',
            sourceName: sourceLabel,
          },
          plots: parsed.plots.map((p) => ({
            plotNumber: p.plotNumber,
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
      description: row.description || '',
      notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const handleQuickStatusChange = async (row: PlotRow, nextStatus: PlotAvailability) => {
    if (row.availabilityStatus === nextStatus) return;
    setFeedback(null);
    let confirmTransition = false;
    if (
      (row.availabilityStatus === 'Sold' || row.availabilityStatus === 'Registered') &&
      nextStatus !== 'Sold' &&
      nextStatus !== 'Registered'
    ) {
      const ok = window.confirm(
        `Plot ${row.plotNumber} is currently marked ${row.availabilityStatus}. Confirm reverting status to "${nextStatus}"?`
      );
      if (!ok) return;
      confirmTransition = true;
    }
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

  const handleBulkStatus = async () => {
    if (selectedIds.length === 0) return;
    setFeedback(null);
    if (!window.confirm(`Update ${selectedIds.length} selected plot(s) to "${bulkStatus}"?`)) {
      return;
    }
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
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Bulk update failed.' });
    }
  };

  const handleArchiveOrRestore = async (row: PlotRow, mode: 'archive' | 'restore' | 'permanent') => {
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

    if (!window.confirm(promptMsg)) {
      return false;
    }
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
      return true;
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
      return false;
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setFeedback(null);
    const selectedRows = plots.filter((p) => selectedIds.includes(p._id));
    const hasSoldOrReg = selectedRows.some(
      (p) => p.availabilityStatus === 'Sold' || p.availabilityStatus === 'Registered'
    );
    const confirmMsg = hasSoldOrReg
      ? `Selection includes Sold/Registered plot(s). Permanently delete ${selectedIds.length} selected plot(s) from MongoDB?`
      : `Permanently delete ${selectedIds.length} selected plot(s)? This cannot be undone.`;
    if (!window.confirm(confirmMsg)) {
      return;
    }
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
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Bulk delete failed.' });
    }
  };

  const canArchive = user?.role === 'Super Admin' || user?.role === 'Admin';
  const inputCls =
    'w-full px-3 py-2 border border-[#D4DDE7] text-[13px] bg-white rounded-[2px] focus:outline-none focus:border-[#1264A0]';

  return (
    <div className="space-y-5">
      {/* Specific Land Context Header */}
      <div className="bg-white border border-[#E2E8EF] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/admin/properties"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1264A0] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Properties / Lands
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGisExplorer((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] text-[12px] font-semibold rounded-[2px] cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              {showGisExplorer ? 'Hide 2D/3D Map' : 'Show 2D/3D Map'}
            </button>
            <Link
              to={`/admin/properties/${propertyId}/edit`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#E2E8EF] hover:border-[#1264A0] text-[#1C2733] text-[12px] font-semibold rounded-[2px]"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#1264A0]" />
              Edit Land Details
            </Link>
          </div>
        </div>

        {parentProperty && (
          <div className="flex flex-wrap items-end justify-between gap-4 pt-2 border-t border-[#F0F4F8]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
                Interactive Plot &amp; Venture Manager
              </p>
              <h2 className="admin-section-heading text-2xl text-[#1C2733] mt-0.5">
                {parentProperty.title}
              </h2>
              <p className="text-[13px] text-[#55565A] mt-0.5">
                {parentProperty.location} · {parentProperty.category} ·{' '}
                <span className="font-semibold text-[#1264A0]">{parentProperty.availabilityStatus}</span>
              </p>
            </div>

            <div className="admin-num flex flex-wrap gap-2 text-[12px]">
              <span className="px-2.5 py-1 bg-[#F7F9FB] border border-[#E2E8EF]">
                Total: <strong className="text-[#1C2733]">{parentProperty.plotStats?.totalCount ?? total}</strong>
              </span>
              <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200">
                Available: <strong className="text-emerald-700">{parentProperty.plotStats?.availableCount ?? 0}</strong>
              </span>
              <span className="px-2.5 py-1 bg-amber-50 border border-amber-200">
                Booked: <strong className="text-amber-800">{parentProperty.plotStats?.bookedCount ?? 0}</strong>
              </span>
              <span className="px-2.5 py-1 bg-orange-50 border border-orange-200">
                Reserved: <strong className="text-orange-700">{parentProperty.plotStats?.reservedCount ?? 0}</strong>
              </span>
              <span className="px-2.5 py-1 bg-red-50 border border-red-200">
                Sold: <strong className="text-red-700">{parentProperty.plotStats?.soldCount ?? 0}</strong>
              </span>
              <span className="px-2.5 py-1 bg-blue-50 border border-blue-200">
                Reg.: <strong className="text-blue-700">{parentProperty.plotStats?.registeredCount ?? 0}</strong>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Venture Location Anchor & GeoJSON Layout Import Strip */}
      <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#1264A0]" />
            <span className="text-[12px] font-bold text-[#1C2733]">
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#1264A0] text-[#1264A0] hover:bg-sky-50 text-[12px] font-semibold rounded-[2px] cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              Import .geojson Layout
            </button>

            <button
              type="button"
              disabled={importingLayout}
              onClick={handleLoadSampleTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[12px] font-semibold rounded-[2px] cursor-pointer disabled:opacity-50"
            >
              <Grid className="w-3.5 h-3.5" />
              {importingLayout ? 'Loading...' : 'Load Demo 20-Plot GeoJSON'}
            </button>

            {plotsMissingGeometry > 0 && (
              <button
                type="button"
                disabled={importingLayout}
                onClick={handleAutoPlaceGridPolygons}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#20B7D5] text-[#1C2733] text-[12px] font-semibold rounded-[2px] cursor-pointer"
              >
                Auto-Place {plotsMissingGeometry} Missing Plot(s)
              </button>
            )}
          </div>
        </div>

        <form
          onSubmit={handleApplyAnchorForm}
          className="flex flex-wrap items-end gap-2.5 pt-2 border-t border-[#E2E8EF]"
        >
          <label className="block">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#55565A]">
              Latitude (°N)
            </span>
            <input
              type="text"
              inputMode="decimal"
              aria-label="Latitude (°N)"
              placeholder="17.611384"
              value={anchorLat}
              onChange={(e) => {
                const parsed = parseCoordinatePairInput(e.target.value, anchorLng, true);
                setAnchorLat(parsed.lat);
                if (parsed.didSplit) setAnchorLng(parsed.lng);
              }}
              className="admin-num w-32 px-2.5 py-1.5 bg-white border border-[#D4DDE7] text-[12px] rounded-[2px]"
            />
          </label>
          <label className="block">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#55565A]">
              Longitude (°E)
            </span>
            <input
              type="text"
              inputMode="decimal"
              aria-label="Longitude (°E)"
              placeholder="82.980458"
              value={anchorLng}
              onChange={(e) => {
                const parsed = parseCoordinatePairInput(e.target.value, anchorLat, false);
                setAnchorLng(parsed.lng);
                if (parsed.didSplit) setAnchorLat(parsed.lat);
              }}
              className="admin-num w-32 px-2.5 py-1.5 bg-white border border-[#D4DDE7] text-[12px] rounded-[2px]"
            />
          </label>
          <button
            type="submit"
            className="px-3.5 py-1.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[12px] font-semibold rounded-[2px] cursor-pointer"
          >
            Apply Location
          </button>

          <div className="inline-flex items-center gap-1 bg-white border border-[#E2E8EF] rounded-[2px] px-2 py-1 ml-auto">
            <span className="text-[11px] font-semibold text-[#55565A] mr-1">Move Venture 10m:</span>
            <button
              type="button"
              onClick={() => handleNudgeAnchor(-10, 0)}
              title="Move West 10m"
              className="p-1 hover:bg-slate-100 rounded cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#1264A0]" />
            </button>
            <button
              type="button"
              onClick={() => handleNudgeAnchor(0, 10)}
              title="Move North 10m"
              className="p-1 hover:bg-slate-100 rounded cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5 text-[#1264A0]" />
            </button>
            <button
              type="button"
              onClick={() => handleNudgeAnchor(0, -10)}
              title="Move South 10m"
              className="p-1 hover:bg-slate-100 rounded cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5 text-[#1264A0]" />
            </button>
            <button
              type="button"
              onClick={() => handleNudgeAnchor(10, 0)}
              title="Move East 10m"
              className="p-1 hover:bg-slate-100 rounded cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5 text-[#1264A0]" />
            </button>
          </div>
        </form>

        {/* Inline GeoJSON Import Action Bar */}
        {pendingLayoutImport && (
          <div
            data-testid="geojson-import-choice"
            className="bg-white border border-[#1264A0] p-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="text-[13px] text-[#1C2733]">
              Ready to load{' '}
              <strong className="text-[#1264A0]">{pendingLayoutImport.parsed.plots.length} plot(s)</strong>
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
                className="px-3 py-1.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[12px] font-semibold rounded-[2px] cursor-pointer disabled:opacity-50"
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
                className="px-3 py-1.5 border border-[#1264A0] text-[#1264A0] hover:bg-sky-50 text-[12px] font-semibold rounded-[2px] cursor-pointer disabled:opacity-50"
              >
                Merge With Existing
              </button>
              <button
                type="button"
                onClick={() => setPendingLayoutImport(null)}
                className="px-3 py-1.5 border border-[#D4DDE7] text-[#55565A] hover:bg-slate-50 text-[12px] font-medium rounded-[2px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Feedback Banner (Visible Immediately Next to Map & Import Controls) */}
      {feedback && (
        <div
          role="alert"
          className={`p-3.5 border text-[13px] flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-[#F7F9FB] border-[#1264A0]/40 text-[#1C2733]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-[#1264A0] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[12px] underline cursor-pointer"
          >
            Close
          </button>
        </div>
      )}

      {/* Synchronized 2D Satellite / 3D Globe GIS Plot Explorer */}
      {showGisExplorer && !parentProperty && (
        <div className="h-[580px] bg-slate-950 border border-[#E2E8EF] flex items-center justify-center text-white text-sm gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#20B7D5]" />
          Loading Venture Coordinates &amp; GIS Map...
        </div>
      )}
      {showGisExplorer && parentProperty && (
        <Suspense
          fallback={
            <div className="h-[540px] bg-slate-950 border border-[#E2E8EF] flex items-center justify-center text-white text-sm gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#20B7D5]" />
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
            ventureBounds={parentProperty?.ventureGeo?.ventureBounds || null}
            selectedPlotNumber={selectedPlotNumber}
            onSelectPlotNumber={setSelectedPlotNumber}
            isAdmin
            onAnchorCommit={(next) =>
              persistAnchorToDb({
                lat: next.lat,
                lng: next.lng,
              })
            }
            onAdminEditPlot={(gp) => {
              const found = plots.find((r) => r.plotNumber === gp.plotNumber);
              if (found) openEditModal(found);
            }}
            onAdminDeletePlot={(gp) => {
              const found = plots.find((r) => r.plotNumber === gp.plotNumber);
              if (found) void handleArchiveOrRestore(found, 'permanent');
            }}
            heightClass="h-[580px]"
          />
        </Suspense>
      )}

      {/* Plot Inventory Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="admin-num text-[13px] text-[#55565A]">
          Showing {plots.length} active plots
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Plot
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E8EF] p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by Availability"
          className={inputCls}
        >
          <option value="All">All Plot Statuses</option>
          <option value="Available">Available</option>
          <option value="Booked">Booked</option>
          <option value="Reserved">Reserved</option>
          <option value="Sold">Sold</option>
          <option value="Registered">Registered</option>
          <option value="Blocked">Blocked</option>
        </select>

        <div className="md:col-span-2 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#55565A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadData()}
              placeholder="Search plot number, dimensions, facing..."
              className="w-full pl-9 pr-3 py-2 border border-[#D4DDE7] text-[13px] rounded-[2px]"
            />
          </div>
          <button
            type="button"
            onClick={loadData}
            className="px-4 py-2 bg-[#1264A0] text-white text-[12px] font-semibold rounded-[2px] cursor-pointer"
          >
            Search
          </button>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-[#164B78] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="admin-num text-[13px] font-medium">
            {selectedIds.length} plot(s) selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as PlotAvailability)}
              className="px-3 py-1.5 bg-white text-[#1C2733] text-[12px] font-medium rounded-[2px]"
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
              className="px-3.5 py-1.5 bg-[#20B7D5] text-[#1C2733] text-[12px] font-semibold rounded-[2px] cursor-pointer"
            >
              Apply Bulk Update
            </button>
            {canArchive && (
              <button
                type="button"
                onClick={handleBulkDelete}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-[12px] font-semibold rounded-[2px] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Selected
              </button>
            )}
          </div>
        </div>
      )}

      {/* Plots Table */}
      <div className="bg-white border border-[#E2E8EF] overflow-x-auto">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-[14px] text-[#55565A]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1264A0]" />
            Loading plots...
          </div>
        ) : plots.length === 0 ? (
          <div className="py-16 text-center text-[14px] text-[#55565A] space-y-2 px-4">
            <p>
              No plots added for this land yet. Click <strong>Load Demo 20-Plot GeoJSON</strong>,{' '}
              <strong>Import .geojson Layout</strong>, or <strong>+ Add Plot</strong> above.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F7F9FB] border-b border-[#E2E8EF] text-[#1C2733]">
                <th className="py-3 px-3">
                  <input
                    type="checkbox"
                    aria-label="Select all plots"
                    checked={selectedIds.length === plots.length && plots.length > 0}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? plots.map((p) => p._id) : [])
                    }
                  />
                </th>
                <th className="py-3 px-3 font-semibold">Plot #</th>
                <th className="py-3 px-3 font-semibold">Quick Status</th>
                <th className="py-3 px-3 font-semibold">Area</th>
                <th className="py-3 px-3 font-semibold">Dimensions</th>
                <th className="py-3 px-3 font-semibold">Facing / Road</th>
                <th className="py-3 px-3 font-semibold">Price</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8EF] admin-num">
              {plots.map((row) => {
                const isSelectedOnMap = selectedPlotNumber === row.plotNumber;
                const statusMeta = getStatusMeta(row.availabilityStatus);
                return (
                  <tr
                    key={row._id}
                    className={`transition ${
                      isSelectedOnMap ? 'bg-sky-50/80' : 'hover:bg-[#F7F9FB]/60'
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
                    <td className="py-3 px-3 font-semibold text-[#1C2733]">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlotNumber(row.plotNumber);
                          setShowGisExplorer(true);
                        }}
                        className="inline-flex items-center gap-1.5 hover:text-[#1264A0] cursor-pointer"
                        title="Focus plot on 2D/3D Map"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#1264A0]" />
                        {row.plotNumber}
                      </button>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        aria-label={`Quick status change for ${row.plotNumber}`}
                        value={row.availabilityStatus}
                        onChange={(e) =>
                          handleQuickStatusChange(row, e.target.value as PlotAvailability)
                        }
                        className={`px-2 py-1 rounded-full text-[11px] font-semibold border cursor-pointer focus:outline-none ${statusMeta.badgeBg} ${statusMeta.badgeText} ${statusMeta.badgeBorder}`}
                      >
                        <option value="Available">Available</option>
                        <option value="Booked">Booked</option>
                        <option value="Reserved">Reserved</option>
                        <option value="Sold">Sold</option>
                        <option value="Registered">Registered</option>
                        <option value="Blocked">Blocked</option>
                      </select>
                    </td>
                    <td className="py-3 px-3 text-[#1C2733]">
                      {row.plotSize} {row.unit}
                    </td>
                    <td className="py-3 px-3 text-[#55565A]">{row.dimensions}</td>
                    <td className="py-3 px-3 text-[#55565A]">
                      {row.facing} · {row.roadWidthFt ?? 20} ft
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#1264A0]">
                      <span>{row.priceDisplay}</span>
                      {row.pricePublic === false && (
                        <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-semibold bg-[#F7F9FB] border border-[#D4DDE7] text-[#55565A]">
                          Private
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          title="Edit Plot & Position"
                          className="p-1.5 border border-[#E2E8EF] hover:border-[#1264A0] text-[#1264A0] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {canArchive && (
                          <button
                            type="button"
                            onClick={() => handleArchiveOrRestore(row, 'permanent')}
                            title="Delete Plot Permanently"
                            aria-label={`Delete Plot ${row.plotNumber}`}
                            className="p-1.5 border border-[#E2E8EF] hover:border-red-300 hover:bg-red-50 text-red-700 cursor-pointer"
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
        )}
      </div>

      {/* Add / Edit Plot Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2733]/70 p-4"
        >
          <form
            onSubmit={handleSavePlot}
            className="bg-white border border-[#E2E8EF] max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8EF] pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1264A0]">
                  {parentProperty?.title}
                </p>
                <h3 className="admin-section-heading text-xl text-[#1C2733]">
                  {editingPlot ? `Edit Plot ${editingPlot.plotNumber}` : 'Add Plot to Land'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Plot Number *</label>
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
                  <label className="block text-[12px] font-semibold mb-1">Plot Size *</label>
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
                  <label className="block text-[12px] font-semibold mb-1">Unit</label>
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
                <label className="block text-[12px] font-semibold mb-1">Dimensions *</label>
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
                  <label className="block text-[12px] font-semibold mb-1">Facing</label>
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
                  <label className="block text-[12px] font-semibold mb-1">Road Width (ft)</label>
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
                <label className="block text-[12px] font-semibold mb-1">Price (₹ Optional)</label>
                <input
                  type="number"
                  min="0"
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  placeholder="Leave blank for Price on Request"
                  className={inputCls}
                />
                <label className="mt-1.5 inline-flex items-center gap-2 text-[11px] text-[#55565A] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.pricePublic}
                    onChange={(e) => setForm((f) => ({ ...f, pricePublic: e.target.checked }))}
                  />
                  <span>Approve Price for Public Display</span>
                </label>
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Availability Status</label>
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
              <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1264A0] mb-1">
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
                  <label className="block text-[11px] font-semibold text-[#1264A0] mb-1">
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
                <label className="flex items-start gap-2 bg-amber-50 border border-amber-300 p-3 text-[12px] text-amber-900">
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
              <label className="block text-[12px] font-semibold mb-1">Plot Image (Optional)</label>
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
                  className="px-3 py-2 border border-[#1264A0] text-[#1264A0] text-[12px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  Pick / Upload
                </button>
              </div>
              {form.imageUrl && (
                <img
                  src={form.imageUrl}
                  alt="Plot preview"
                  className="mt-2 h-20 w-32 object-cover border border-[#E2E8EF]"
                />
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">Public Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1">
                Internal Admin Notes (Private)
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                className={inputCls}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {editingPlot && canArchive ? (
                <button
                  type="button"
                  onClick={async () => {
                    const deleted = await handleArchiveOrRestore(editingPlot, 'permanent');
                    if (deleted) setModalOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[13px] font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Plot
                </button>
              ) : (
                <span />
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-[#E2E8EF] text-[13px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#1264A0] text-white text-[13px] font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Plot'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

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
