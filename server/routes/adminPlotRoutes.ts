import { Router } from 'express';
import mongoose from 'mongoose';
import { Plot, PlotAvailability, PlotUnit } from '../models/Plot.js';
import { Property } from '../models/Property.js';
import {
  AuthenticatedRequest,
  asyncHandler,
  requireAuth,
  requireRole,
  validateObjectId,
} from '../middleware/auth.js';
import { recomputePropertyPlotStats } from '../utils/propertySync.js';
import {
  computeRingBounds,
  computeRingCentroidLocal,
  createGridCellPolygon,
  LocalBounds,
  placeNewPlotOutsideOrGrid,
  shiftGeoCoordsServer,
  shiftLocalPolygonsServer,
} from '../utils/plotGeometry.js';
import { recordActivity } from '../utils/activityLogger.js';

const router = Router();
router.use(requireAuth);

const VALID_STATUSES: PlotAvailability[] = [
  'Available',
  'Booked',
  'Reserved',
  'Sold',
  'Registered',
  'Blocked',
];
const VALID_UNITS: PlotUnit[] = ['sq. yd.', 'sq. ft.'];

function sanitizeHexColor(raw: unknown): string {
  const s = String(raw || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : '';
}

function parseCsvRows(csvText: string): Record<string, string>[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ''));
  return lines.slice(1).map((line) => {
    const vals = splitLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] || '';
    });
    return obj;
  });
}

// GET /api/admin/plots
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(500, Math.max(1, Number(req.query.limit || 25)));
    const propertyId = String(req.query.propertyId || '').trim();
    const availabilityStatus = String(req.query.availabilityStatus || '').trim();
    const search = String(req.query.search || '').trim();
    const archived = String(req.query.archived || 'false').trim();

    const query: Record<string, unknown> = {};
    if (archived === 'false') query.isArchived = false;
    else if (archived === 'true') query.isArchived = true;

    if (propertyId && propertyId !== 'All') {
      if (!mongoose.Types.ObjectId.isValid(propertyId)) {
        res.status(400).json({ error: 'Invalid Property ID filter.' });
        return;
      }
      query.propertyId = new mongoose.Types.ObjectId(propertyId);
    }

    if (availabilityStatus && availabilityStatus !== 'All') {
      query.availabilityStatus = availabilityStatus;
    }

    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ plotNumber: rx }, { dimensions: rx }, { facing: rx }];
    }

    const [plots, total] = await Promise.all([
      Plot.find(query)
        .populate('propertyId', 'title slug location developmentStatus availabilityStatus')
        .sort({ plotNumber: 1, createdAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Plot.countDocuments(query),
    ]);

    res.json({ plots, total, page, totalPages: Math.ceil(total / limit) || 1 });
  })
);

// GET /api/admin/plots/:id
router.get(
  '/:id',
  validateObjectId('id'),
  asyncHandler(async (req, res) => {
    const plot = await Plot.findById(req.params.id)
      .populate('propertyId', 'title slug location')
      .lean();
    if (!plot) {
      res.status(404).json({ error: 'Plot record not found.' });
      return;
    }
    res.json({ plot });
  })
);

// POST /api/admin/plots
router.post(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const propertyId = String(body.propertyId || '').trim();
    const plotNumber = String(body.plotNumber || '').trim();
    const dimensions = String(body.dimensions || '').trim();
    const plotSize = Number(body.plotSize);
    const unit = (String(body.unit || 'sq. yd.') as PlotUnit);
    const facing = String(body.facing || 'East').trim();
    const priceRaw = body.price;
    const price =
      priceRaw !== '' && priceRaw !== null && priceRaw !== undefined ? Number(priceRaw) : null;
    const availabilityStatus = (String(body.availabilityStatus || 'Available') as PlotAvailability);

    if (!mongoose.Types.ObjectId.isValid(propertyId)) {
      res.status(400).json({ error: 'Valid parent property is required.' });
      return;
    }
    const parentProp = await Property.findById(propertyId);
    if (!parentProp) {
      res.status(404).json({ error: 'Parent property not found.' });
      return;
    }
    if (!plotNumber) {
      res.status(400).json({ error: 'Plot Number is required.' });
      return;
    }
    if (!dimensions) {
      res.status(400).json({ error: 'Plot Dimensions are required.' });
      return;
    }
    if (Number.isNaN(plotSize) || plotSize <= 0) {
      res.status(400).json({ error: 'Plot Size must be a positive number.' });
      return;
    }
    if (!VALID_UNITS.includes(unit)) {
      res.status(400).json({ error: 'Unit must be "sq. yd." or "sq. ft.".' });
      return;
    }
    if (price !== null && (Number.isNaN(price) || price < 0)) {
      res.status(400).json({ error: 'Plot price cannot be negative.' });
      return;
    }
    if (!VALID_STATUSES.includes(availabilityStatus)) {
      res.status(400).json({ error: 'Invalid availability status.' });
      return;
    }

    const dup = await Plot.exists({ propertyId, plotNumber });
    if (dup) {
      res.status(409).json({
        error: `Duplicate plot number "${plotNumber}" already exists in "${parentProp.title}".`,
      });
      return;
    }

    const roadWidthFt =
      body.roadWidthFt !== undefined && body.roadWidthFt !== ''
        ? Math.max(0, Number(body.roadWidthFt))
        : 20;

    let polygons = Array.isArray(body.polygons) ? (body.polygons as number[][][][]) : [];
    let bounds = (body.bounds || null) as LocalBounds | null;
    let centroid = Array.isArray(body.centroid) ? (body.centroid as number[]) : null;

    if (!polygons.length) {
      const siblingPlots = await Plot.find({ propertyId, isArchived: false })
        .select('polygons bounds')
        .lean();
      const placed = placeNewPlotOutsideOrGrid(
        siblingPlots as { polygons?: number[][][][]; bounds?: LocalBounds | null }[],
        (parentProp.ventureGeo?.ventureBounds as LocalBounds | null) || null
      );
      polygons = placed.polygons;
      bounds = placed.bounds;
      centroid = placed.centroid;
    } else if (!bounds || !centroid) {
      const outerRings = polygons.map((p) => p[0]).filter(Boolean);
      if (outerRings.length) {
        bounds = bounds || computeRingBounds(outerRings);
        centroid = centroid || computeRingCentroidLocal(outerRings[0]);
      }
    }

    const created = await Plot.create({
      propertyId,
      plotNumber,
      plotSize,
      unit,
      facing,
      dimensions,
      roadWidthFt,
      price,
      priceDisplay:
        String(body.priceDisplay || '').trim() ||
        (price !== null ? `₹${price.toLocaleString('en-IN')}` : 'Price on Request'),
      pricePublic: body.pricePublic !== undefined ? Boolean(body.pricePublic) : true,
      availabilityStatus,
      geometryType: body.geometryType === 'MultiPolygon' ? 'MultiPolygon' : 'Polygon',
      polygons,
      bounds,
      centroid,
      isRealGeoCRS: Boolean(body.isRealGeoCRS),
      rawCoordinates: Array.isArray(body.rawCoordinates) ? body.rawCoordinates : [],
      anchorCentroid: Array.isArray(body.anchorCentroid) ? body.anchorCentroid : null,
      imageUrl: body.imageUrl ? String(body.imageUrl).trim() : null,
      customColor: sanitizeHexColor(body.customColor),
      offerTag: String(body.offerTag || '').trim().slice(0, 60),
      offerDetails: String(body.offerDetails || '').trim().slice(0, 600),
      description: String(body.description || '').trim(),
      notes: String(body.notes || '').trim(),
    });

    await recomputePropertyPlotStats(propertyId);

    await recordActivity({
      admin: req.admin,
      action: 'CREATE',
      collectionName: 'Plots',
      recordId: created._id,
      recordLabel: `${parentProp.title} — ${created.plotNumber}`,
      summary: `Added plot ${created.plotNumber} (${created.plotSize} ${created.unit}, ${created.availabilityStatus}) to "${parentProp.title}"`,
    });

    res.status(201).json({ plot: created, message: `Plot ${created.plotNumber} created.` });
  })
);

// PUT /api/admin/plots/:id
router.put(
  '/:id',
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const hasGeometryUpdate =
      Number(body.deltaEastM || 0) !== 0 ||
      Number(body.deltaNorthM || 0) !== 0 ||
      Array.isArray(body.polygons);
    const plotQuery = Plot.findById(req.params.id);
    if (!hasGeometryUpdate) {
      plotQuery.select('-polygons -rawCoordinates -render3D -bounds -anchorCentroid');
    }
    const plot = await plotQuery;
    if (!plot) {
      res.status(404).json({ error: 'Plot not found.' });
      return;
    }

    const nextNumber =
      body.plotNumber !== undefined ? String(body.plotNumber).trim() : plot.plotNumber;
    if (!nextNumber) {
      res.status(400).json({ error: 'Plot Number cannot be empty.' });
      return;
    }

    if (nextNumber !== plot.plotNumber) {
      const dup = await Plot.exists({
        _id: { $ne: plot._id },
        propertyId: plot.propertyId,
        plotNumber: nextNumber,
      });
      if (dup) {
        res.status(409).json({
          error: `Plot number "${nextNumber}" already exists in this property.`,
        });
        return;
      }
      plot.plotNumber = nextNumber;
    }

    if (body.plotSize !== undefined) {
      const nextSize = Number(body.plotSize);
      if (Number.isNaN(nextSize) || nextSize <= 0) {
        res.status(400).json({ error: 'Plot Size must be greater than zero.' });
        return;
      }
      plot.plotSize = nextSize;
    }

    if (body.unit !== undefined) {
      const u = String(body.unit) as PlotUnit;
      if (!VALID_UNITS.includes(u)) {
        res.status(400).json({ error: 'Invalid unit.' });
        return;
      }
      plot.unit = u;
    }

    if (body.dimensions !== undefined) {
      const dims = String(body.dimensions).trim();
      if (!dims) {
        res.status(400).json({ error: 'Dimensions are required.' });
        return;
      }
      plot.dimensions = dims;
    }

    if (body.facing !== undefined) plot.facing = String(body.facing).trim() || 'East';
    if (body.roadWidthFt !== undefined && body.roadWidthFt !== '') {
      const rw = Number(body.roadWidthFt);
      if (!Number.isNaN(rw) && rw >= 0) plot.roadWidthFt = rw;
    }

    if (body.price !== undefined) {
      const pVal =
        body.price === '' || body.price === null ? null : Number(body.price);
      if (pVal !== null && (Number.isNaN(pVal) || pVal < 0)) {
        res.status(400).json({ error: 'Price cannot be negative.' });
        return;
      }
      plot.price = pVal;
      plot.priceDisplay =
        String(body.priceDisplay || '').trim() ||
        (pVal !== null ? `₹${pVal.toLocaleString('en-IN')}` : 'Price on Request');
    }
    if (body.pricePublic !== undefined) {
      plot.pricePublic = Boolean(body.pricePublic);
    }

    // Spatial translation in meters (East/North deltas from inline edit OR interactive Map Drag)
    const deltaEastM = Number(body.deltaEastM || 0);
    const deltaNorthM = Number(body.deltaNorthM || 0);
    let geometryChanged = false;
    if (
      (deltaEastM !== 0 || deltaNorthM !== 0) &&
      Array.isArray(plot.polygons) &&
      (plot.polygons as unknown[]).length > 0
    ) {
      geometryChanged = true;
      const shifted = shiftLocalPolygonsServer(
        plot.polygons as number[][][][],
        deltaEastM,
        deltaNorthM
      );
      plot.polygons = shifted;
      const outerRings = shifted.map((p) => p[0]).filter(Boolean);
      if (outerRings.length) {
        plot.bounds = computeRingBounds(outerRings);
        plot.centroid = computeRingCentroidLocal(outerRings[0]);
      }
      plot.markModified('polygons');
      plot.markModified('bounds');

      if (plot.isRealGeoCRS && Array.isArray(plot.rawCoordinates)) {
        const parentProp = await Property.findById(plot.propertyId).lean();
        const refLat = parentProp?.ventureGeo?.anchor?.lat ?? 17.781;
        const mPerDegLng = 111319.49079 * Math.cos((refLat * Math.PI) / 180);
        const dLat = deltaNorthM / 110574.2727;
        const dLng = deltaEastM / Math.max(1000, mPerDegLng);
        plot.rawCoordinates = shiftGeoCoordsServer(plot.rawCoordinates, dLng, dLat);
        if (Array.isArray(plot.anchorCentroid) && plot.anchorCentroid.length === 2) {
          plot.anchorCentroid = [plot.anchorCentroid[0] + dLng, plot.anchorCentroid[1] + dLat];
        }
        plot.markModified('rawCoordinates');
      }
    } else if (Array.isArray(body.polygons)) {
      geometryChanged = true;
      const nextPolys = body.polygons as number[][][][];
      plot.polygons = nextPolys;
      const outerRings = nextPolys.map((p) => p[0]).filter(Boolean);
      if (outerRings.length) {
        plot.bounds = computeRingBounds(outerRings);
        plot.centroid = computeRingCentroidLocal(outerRings[0]);
      }
      plot.markModified('polygons');
      plot.markModified('bounds');
    }

    // Status transition guard: reverting a Sold or Registered plot requires Admin/Super Admin + confirmTransition: true
    if (
      body.availabilityStatus !== undefined &&
      body.availabilityStatus !== plot.availabilityStatus
    ) {
      const nextStatus = String(body.availabilityStatus) as PlotAvailability;
      if (!VALID_STATUSES.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid availability status.' });
        return;
      }

      if (
        (plot.availabilityStatus === 'Sold' || plot.availabilityStatus === 'Registered') &&
        nextStatus !== 'Sold' &&
        nextStatus !== 'Registered'
      ) {
        if (req.admin!.role !== 'Super Admin' && req.admin!.role !== 'Admin') {
          res.status(403).json({
            error: `Only Admin or Super Admin can change the status of a ${plot.availabilityStatus} plot.`,
          });
          return;
        }
        if (!body.confirmTransition) {
          res.status(409).json({
            error: `Plot ${plot.plotNumber} is currently marked ${plot.availabilityStatus}. Explicit confirmation is required before changing it to ${nextStatus}.`,
            requiresConfirmation: true,
          });
          return;
        }
      }

      plot.availabilityStatus = nextStatus;
    }

    if (body.imageUrl !== undefined) {
      plot.imageUrl = body.imageUrl ? String(body.imageUrl).trim() : null;
    }
    if (body.customColor !== undefined) {
      plot.customColor = sanitizeHexColor(body.customColor);
    }
    if (body.offerTag !== undefined) plot.offerTag = String(body.offerTag).trim().slice(0, 60);
    if (body.offerDetails !== undefined) {
      plot.offerDetails = String(body.offerDetails).trim().slice(0, 600);
    }
    if (body.description !== undefined) plot.description = String(body.description).trim();
    if (body.notes !== undefined) plot.notes = String(body.notes).trim();

    await plot.save();
    const [plotStats] = await Promise.all([
      recomputePropertyPlotStats(plot.propertyId, { skipBounds: !geometryChanged }),
      recordActivity({
        admin: req.admin,
        action: 'UPDATE',
        collectionName: 'Plots',
        recordId: plot._id,
        recordLabel: plot.plotNumber,
        summary: `Updated plot ${plot.plotNumber} (${plot.availabilityStatus})`,
      }),
    ]);

    const responsePlot = hasGeometryUpdate
      ? plot
      : {
          _id: plot._id,
          plotNumber: plot.plotNumber,
          plotSize: plot.plotSize,
          unit: plot.unit,
          facing: plot.facing,
          dimensions: plot.dimensions,
          roadWidthFt: plot.roadWidthFt,
          price: plot.price,
          priceDisplay: plot.priceDisplay,
          pricePublic: plot.pricePublic,
          availabilityStatus: plot.availabilityStatus,
          customColor: plot.customColor || '',
          offerTag: plot.offerTag || '',
          offerDetails: plot.offerDetails || '',
          description: plot.description || '',
        };

    res.json({ plot: responsePlot, plotStats, message: `Plot ${plot.plotNumber} updated.` });
  })
);

// POST /api/admin/plots/bulk-import — CSV text or JSON array import
router.post(
  '/bulk-import',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const propertyId = String(req.body?.propertyId || '').trim();
    if (!mongoose.Types.ObjectId.isValid(propertyId)) {
      res.status(400).json({ error: 'Valid target Property ID is required.' });
      return;
    }
    const parentProp = await Property.findById(propertyId);
    if (!parentProp) {
      res.status(404).json({ error: 'Target property not found.' });
      return;
    }

    let rawRows: Record<string, string>[] = [];
    if (typeof req.body?.csvText === 'string' && req.body.csvText.trim()) {
      rawRows = parseCsvRows(req.body.csvText);
    } else if (Array.isArray(req.body?.rows)) {
      rawRows = req.body.rows;
    }

    if (rawRows.length === 0) {
      res.status(400).json({
        error:
          'No valid CSV data found. Expected header row with columns such as plotNumber,plotSize,unit,facing,dimensions,price,availabilityStatus.',
      });
      return;
    }

    const existingPlots = await Plot.find({ propertyId }).select('plotNumber').lean();
    const existingNums = new Set(existingPlots.map((p) => p.plotNumber.toLowerCase()));
    let nextGridIndex = existingPlots.length;

    const toInsert: Record<string, unknown>[] = [];
    const skipped: { row: number; reason: string }[] = [];

    rawRows.forEach((r, idx) => {
      const rowNum = idx + 2;
      const plotNumber = String(r.plotnumber || r.plotNumber || r.plotno || '').trim();
      const plotSize = Number(r.plotsize || r.plotSize || r.size || 0);
      const unitRaw = String(r.unit || 'sq. yd.').trim();
      const unit: PlotUnit = unitRaw === 'sq. ft.' ? 'sq. ft.' : 'sq. yd.';
      const facing = String(r.facing || 'East').trim() || 'East';
      const dimensions = String(r.dimensions || '').trim();
      const roadWidthFt = Number(r.roadwidthft || r.roadWidthFt || 20) || 20;
      const priceVal =
        r.price !== undefined && String(r.price).trim() !== '' ? Number(r.price) : null;
      const statusRaw = String(r.availabilitystatus || r.availabilityStatus || r.status || 'Available').trim();
      const availabilityStatus: PlotAvailability =
        VALID_STATUSES.find((s) => s.toLowerCase() === statusRaw.toLowerCase()) || 'Available';

      if (!plotNumber || !dimensions || Number.isNaN(plotSize) || plotSize <= 0) {
        skipped.push({ row: rowNum, reason: 'Missing plotNumber, dimensions, or invalid plotSize' });
        return;
      }
      if (priceVal !== null && (Number.isNaN(priceVal) || priceVal < 0)) {
        skipped.push({ row: rowNum, reason: `Negative price for ${plotNumber}` });
        return;
      }
      if (existingNums.has(plotNumber.toLowerCase())) {
        skipped.push({ row: rowNum, reason: `Duplicate plotNumber "${plotNumber}"` });
        return;
      }

      existingNums.add(plotNumber.toLowerCase());
      const cell = createGridCellPolygon(nextGridIndex);
      nextGridIndex += 1;

      toInsert.push({
        propertyId,
        plotNumber,
        plotSize,
        unit,
        facing,
        dimensions,
        roadWidthFt,
        price: priceVal,
        priceDisplay: priceVal !== null ? `₹${priceVal.toLocaleString('en-IN')}` : 'Price on Request',
        pricePublic:
          r.pricepublic !== undefined || r.pricePublic !== undefined
            ? !['false', '0', 'no'].includes(
                String(r.pricepublic ?? r.pricePublic ?? 'true').trim().toLowerCase()
              )
            : true,
        availabilityStatus,
        geometryType: 'Polygon',
        polygons: cell.polygons,
        bounds: cell.bounds,
        centroid: cell.centroid,
        offerTag: String(r.offertag || r.offerTag || '').trim().slice(0, 60),
        offerDetails: String(r.offerdetails || r.offerDetails || '').trim().slice(0, 600),
        description: String(r.description || '').trim(),
        notes: String(r.notes || '').trim(),
      });
    });

    const inserted = toInsert.length > 0 ? await Plot.insertMany(toInsert) : [];
    await recomputePropertyPlotStats(propertyId);

    await recordActivity({
      admin: req.admin,
      action: 'BULK_IMPORT',
      collectionName: 'Plots',
      recordId: parentProp._id,
      recordLabel: parentProp.title,
      summary: `Bulk imported ${inserted.length} plots into "${parentProp.title}" (${skipped.length} skipped)`,
    });

    res.status(201).json({
      insertedCount: inserted.length,
      skippedCount: skipped.length,
      skipped,
      message: `Imported ${inserted.length} plots${skipped.length ? ` (${skipped.length} skipped)` : ''}.`,
    });
  })
);

// PATCH /api/admin/plots/batch-status — commit multiple per-plot status changes at once
router.patch(
  '/batch-status',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const propertyId = String(req.body?.propertyId || '').trim();
    const rawUpdates = Array.isArray(req.body?.updates) ? req.body.updates : [];
    const confirmTransition = Boolean(req.body?.confirmTransition);

    if (!mongoose.Types.ObjectId.isValid(propertyId) || rawUpdates.length === 0) {
      res.status(400).json({ error: 'Valid propertyId and non-empty updates list are required.' });
      return;
    }

    const deduped = new Map<string, PlotAvailability>();
    for (const item of rawUpdates) {
      const pid = String((item as { plotId?: unknown })?.plotId || '').trim();
      const nextSt = String((item as { availabilityStatus?: unknown })?.availabilityStatus || '') as PlotAvailability;
      if (!mongoose.Types.ObjectId.isValid(pid) || !VALID_STATUSES.includes(nextSt)) {
        res.status(400).json({ error: 'Invalid plotId or availabilityStatus in batch updates.' });
        return;
      }
      deduped.set(pid, nextSt);
    }

    const targetIds = Array.from(deduped.keys()).map((id) => new mongoose.Types.ObjectId(id));
    const existingPlots = await Plot.find({
      _id: { $in: targetIds },
      propertyId,
      isArchived: false,
    })
      .select('_id plotNumber availabilityStatus')
      .lean();

    if (existingPlots.length === 0) {
      res.status(404).json({ error: 'No matching active plots found to update.' });
      return;
    }

    const hasSoldRevert = existingPlots.some((existing) => {
      const nextSt = deduped.get(String(existing._id));
      return (
        nextSt &&
        nextSt !== 'Sold' &&
        nextSt !== 'Registered' &&
        (existing.availabilityStatus === 'Sold' || existing.availabilityStatus === 'Registered')
      );
    });

    if (hasSoldRevert) {
      if (req.admin!.role !== 'Super Admin' && req.admin!.role !== 'Admin') {
        res.status(403).json({
          error: 'Only Admin or Super Admin may change the status of Sold or Registered plots.',
        });
        return;
      }
      if (!confirmTransition) {
        res.status(409).json({
          error: 'Selection includes Sold/Registered plot(s). Explicit confirmation is required to save.',
          requiresConfirmation: true,
        });
        return;
      }
    }

    const bulkOps = existingPlots
      .map((existing) => {
        const nextSt = deduped.get(String(existing._id));
        if (!nextSt || nextSt === existing.availabilityStatus) return null;
        return {
          updateOne: {
            filter: { _id: existing._id },
            update: { $set: { availabilityStatus: nextSt } },
          },
        };
      })
      .filter((op): op is NonNullable<typeof op> => Boolean(op));

    if (bulkOps.length > 0) {
      await Plot.bulkWrite(bulkOps, { ordered: false });
    }

    const [plotStats] = await Promise.all([
      recomputePropertyPlotStats(propertyId, { skipBounds: true }),
      recordActivity({
        admin: req.admin,
        action: 'BULK_UPDATE',
        collectionName: 'Plots',
        recordId: new mongoose.Types.ObjectId(propertyId),
        recordLabel: `${bulkOps.length} plot(s)`,
        summary: `Saved ${bulkOps.length} plot status change(s)`,
      }),
    ]);

    res.json({
      updatedCount: bulkOps.length,
      plotStats,
      message: `Saved ${bulkOps.length} plot status change(s).`,
    });
  })
);

// PATCH /api/admin/plots/bulk-status
router.patch(
  '/bulk-status',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const plotIds = Array.isArray(req.body?.plotIds) ? req.body.plotIds : [];
    const nextStatus = String(req.body?.availabilityStatus || '') as PlotAvailability;
    const confirmTransition = Boolean(req.body?.confirmTransition);

    if (!plotIds.length || !VALID_STATUSES.includes(nextStatus)) {
      res.status(400).json({ error: 'Valid plot selection and availabilityStatus required.' });
      return;
    }

    const validIds = plotIds.filter((id: unknown) => mongoose.Types.ObjectId.isValid(String(id)));
    const plots = await Plot.find({ _id: { $in: validIds }, isArchived: false });
    if (!plots.length) {
      res.status(404).json({ error: 'No matching active plots found.' });
      return;
    }

    const hasSoldRevert =
      nextStatus !== 'Sold' &&
      nextStatus !== 'Registered' &&
      plots.some((p) => p.availabilityStatus === 'Sold' || p.availabilityStatus === 'Registered');
    if (hasSoldRevert) {
      if (req.admin!.role !== 'Super Admin' && req.admin!.role !== 'Admin') {
        res.status(403).json({ error: 'Only Admin or Super Admin may revert Sold plots.' });
        return;
      }
      if (!confirmTransition) {
        res.status(409).json({
          error: 'Selection includes Sold plot(s). Explicit confirmation is required to change their status.',
          requiresConfirmation: true,
        });
        return;
      }
    }

    await Plot.updateMany(
      { _id: { $in: plots.map((p) => p._id) } },
      { $set: { availabilityStatus: nextStatus } }
    );

    const affectedPropertyIds = Array.from(new Set(plots.map((p) => String(p.propertyId))));
    await Promise.all(
      affectedPropertyIds.map((pid) => recomputePropertyPlotStats(pid, { skipBounds: true }))
    );

    await recordActivity({
      admin: req.admin,
      action: 'BULK_UPDATE',
      collectionName: 'Plots',
      recordLabel: `${plots.length} plots`,
      summary: `Bulk updated ${plots.length} plots to "${nextStatus}"`,
    });

    res.json({ updatedCount: plots.length, message: `${plots.length} plots marked ${nextStatus}.` });
  })
);

// PATCH /api/admin/plots/bulk-offer
router.patch(
  '/bulk-offer',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const plotIds = Array.isArray(req.body?.plotIds) ? req.body.plotIds : [];
    const offerTag = String(req.body?.offerTag || '').trim().slice(0, 60);
    const offerDetails = String(req.body?.offerDetails || '').trim().slice(0, 600);

    const validIds = plotIds.filter((id: unknown) => mongoose.Types.ObjectId.isValid(String(id)));
    if (!validIds.length) {
      res.status(400).json({ error: 'Select at least one plot to update offer details.' });
      return;
    }

    const result = await Plot.updateMany(
      { _id: { $in: validIds }, isArchived: false },
      { $set: { offerTag, offerDetails } }
    );

    const actionSummary =
      offerTag || offerDetails
        ? `Applied offer "${offerTag || 'Special Offer'}" to ${result.modifiedCount || validIds.length} plot(s)`
        : `Cleared offer on ${result.modifiedCount || validIds.length} plot(s)`;

    await recordActivity({
      admin: req.admin,
      action: 'BULK_UPDATE',
      collectionName: 'Plots',
      recordLabel: `${validIds.length} plots`,
      summary: actionSummary,
    });

    res.json({
      updatedCount: result.modifiedCount ?? validIds.length,
      message: actionSummary,
    });
  })
);

// POST /api/admin/plots/bulk-delete
router.post(
  '/bulk-delete',
  requireRole('Super Admin', 'Admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const plotIds = Array.isArray(req.body?.plotIds) ? req.body.plotIds : [];
    const permanent = req.body?.permanent !== false;
    const confirmTransition = Boolean(req.body?.confirmTransition);

    const validIds = plotIds.filter((id: unknown) => mongoose.Types.ObjectId.isValid(String(id)));
    if (!validIds.length) {
      res.status(400).json({ error: 'Select at least one valid plot to delete.' });
      return;
    }

    const targets = await Plot.find({ _id: { $in: validIds } });
    if (!targets.length) {
      res.status(404).json({ error: 'No matching plots found to delete.' });
      return;
    }

    const hasSoldOrReg = targets.some(
      (p) => p.availabilityStatus === 'Sold' || p.availabilityStatus === 'Registered'
    );
    if (hasSoldOrReg && !confirmTransition) {
      res.status(409).json({
        error: 'Selection includes Sold/Registered plot(s). Explicit confirmation is required to delete them.',
        requiresConfirmation: true,
      });
      return;
    }

    const affectedPropertyIds = Array.from(new Set(targets.map((p) => String(p.propertyId))));
    if (permanent) {
      await Plot.deleteMany({ _id: { $in: targets.map((p) => p._id) } });
    } else {
      await Plot.updateMany(
        { _id: { $in: targets.map((p) => p._id) } },
        { $set: { isArchived: true, archivedAt: new Date() } }
      );
    }

    await Promise.all(affectedPropertyIds.map((pid) => recomputePropertyPlotStats(pid)));

    await recordActivity({
      admin: req.admin,
      action: permanent ? 'DELETE' : 'ARCHIVE',
      collectionName: 'Plots',
      recordLabel: `${targets.length} plots`,
      summary: `${permanent ? 'Permanently deleted' : 'Archived'} ${targets.length} plot(s)`,
    });

    res.json({
      ok: true,
      deletedCount: targets.length,
      message: `${targets.length} plot(s) ${permanent ? 'deleted' : 'archived'}.`,
    });
  })
);

// PATCH /api/admin/plots/:id/archive
router.patch(
  '/:id/archive',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const plot = await Plot.findById(req.params.id);
    if (!plot) {
      res.status(404).json({ error: 'Plot not found.' });
      return;
    }
    plot.isArchived = true;
    plot.archivedAt = new Date();
    await plot.save();
    await recomputePropertyPlotStats(plot.propertyId);

    await recordActivity({
      admin: req.admin,
      action: 'ARCHIVE',
      collectionName: 'Plots',
      recordId: plot._id,
      recordLabel: plot.plotNumber,
      summary: `Archived plot ${plot.plotNumber}`,
    });

    res.json({ plot, message: `Plot ${plot.plotNumber} archived.` });
  })
);

// PATCH /api/admin/plots/:id/restore
router.patch(
  '/:id/restore',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const plot = await Plot.findById(req.params.id);
    if (!plot) {
      res.status(404).json({ error: 'Plot not found.' });
      return;
    }
    plot.isArchived = false;
    plot.archivedAt = null;
    await plot.save();
    await recomputePropertyPlotStats(plot.propertyId);

    await recordActivity({
      admin: req.admin,
      action: 'RESTORE',
      collectionName: 'Plots',
      recordId: plot._id,
      recordLabel: plot.plotNumber,
      summary: `Restored archived plot ${plot.plotNumber}`,
    });

    res.json({ plot, message: `Plot ${plot.plotNumber} restored.` });
  })
);

// DELETE /api/admin/plots/:id
router.delete(
  '/:id',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const plot = await Plot.findById(req.params.id);
    if (!plot) {
      res.status(404).json({ error: 'Plot not found.' });
      return;
    }
    const permanent = req.query.permanent === 'true';
    const propId = plot.propertyId;
    const label = plot.plotNumber;

    if (permanent) {
      await plot.deleteOne();
      await recomputePropertyPlotStats(propId);
      await recordActivity({
        admin: req.admin,
        action: 'DELETE',
        collectionName: 'Plots',
        recordLabel: label,
        summary: `Permanently deleted plot ${label}`,
      });
      res.json({ ok: true, message: `Plot ${label} deleted permanently.` });
      return;
    }

    plot.isArchived = true;
    plot.archivedAt = new Date();
    await plot.save();
    await recomputePropertyPlotStats(propId);
    await recordActivity({
      admin: req.admin,
      action: 'ARCHIVE',
      collectionName: 'Plots',
      recordId: plot._id,
      recordLabel: label,
      summary: `Archived plot ${label}`,
    });
    res.json({ plot, message: `Plot ${label} archived.` });
  })
);

export default router;
