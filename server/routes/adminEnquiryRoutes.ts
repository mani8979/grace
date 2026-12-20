import { Router } from 'express';
import mongoose from 'mongoose';
import { Enquiry, EnquiryStatus } from '../models/Enquiry.js';
import {
  AuthenticatedRequest,
  asyncHandler,
  requireAuth,
  requireRole,
  validateObjectId,
} from '../middleware/auth.js';
import { recordActivity } from '../utils/activityLogger.js';

const router = Router();
router.use(requireAuth);

const VALID_ENQUIRY_STATUSES: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Follow-up',
  'Converted',
  'Closed',
];

function csvEscape(val: unknown): string {
  const raw = String(val ?? '');
  // Neutralize spreadsheet formula prefixes (CWE-1236)
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function buildEnquiryFilter(queryParams: Record<string, unknown>) {
  const status = String(queryParams.status || '').trim();
  const propertyId = String(queryParams.propertyId || '').trim();
  const enquiryType = String(queryParams.enquiryType || '').trim();
  const search = String(queryParams.search || '').trim();
  const archived = String(queryParams.archived || 'false').trim();

  const query: Record<string, unknown> = {};
  if (archived === 'false') query.isArchived = false;
  else if (archived === 'true') query.isArchived = true;

  if (status && status !== 'All') query.status = status;
  if (enquiryType && enquiryType !== 'All') query.enquiryType = enquiryType;
  if (propertyId && propertyId !== 'All' && mongoose.Types.ObjectId.isValid(propertyId)) {
    query.interestedPropertyId = new mongoose.Types.ObjectId(propertyId);
  }
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [
      { customerName: rx },
      { phone: rx },
      { email: rx },
      { interestedPropertyTitle: rx },
      { interestedPlotNumber: rx },
    ];
  }
  return query;
}

// GET /api/admin/enquiries
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const query = buildEnquiryFilter(req.query as Record<string, unknown>);

    const [enquiries, total] = await Promise.all([
      Enquiry.find(query)
        .populate('interestedPropertyId', 'title slug')
        .sort({ enquiryDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Enquiry.countDocuments(query),
    ]);

    res.json({ enquiries, total, page, totalPages: Math.ceil(total / limit) || 1 });
  })
);

// GET /api/admin/enquiries/export.csv
router.get(
  '/export.csv',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const query = buildEnquiryFilter(req.query as Record<string, unknown>);
    const headers = [
      'ID',
      'Date',
      'Customer Name',
      'Phone',
      'Email',
      'Enquiry Type',
      'Interested Project',
      'Plot',
      'Preferred Size',
      'Status',
      'Message',
      'Admin Notes',
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="grace-srk-enquiries.csv"');
    res.write(headers.join(',') + '\r\n');

    let rowCount = 0;
    const cursor = Enquiry.find(query).sort({ enquiryDate: -1 }).lean().cursor();
    try {
      for await (const row of cursor) {
        const line = [
          row._id,
          new Date(row.enquiryDate || row.createdAt).toISOString(),
          row.customerName,
          row.phone,
          row.email,
          row.enquiryType,
          row.interestedPropertyTitle,
          row.interestedPlotNumber,
          row.preferredPlotSize,
          row.status,
          row.message,
          row.adminNotes,
        ]
          .map(csvEscape)
          .join(',');
        res.write(line + '\r\n');
        rowCount += 1;
      }
    } finally {
      await cursor.close().catch(() => {});
    }

    await recordActivity({
      admin: req.admin,
      action: 'STATUS_CHANGE',
      collectionName: 'Enquiries',
      recordLabel: `CSV Export (${rowCount} rows)`,
      summary: `Exported ${rowCount} customer enquiries to CSV`,
    });

    res.end();
  })
);

// GET /api/admin/enquiries/:id
router.get(
  '/:id',
  validateObjectId('id'),
  asyncHandler(async (req, res) => {
    const enquiry = await Enquiry.findById(req.params.id)
      .populate('interestedPropertyId', 'title slug')
      .lean();
    if (!enquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    res.json({ enquiry });
  })
);

// PUT /api/admin/enquiries/:id
router.put(
  '/:id',
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const prevStatus = enquiry.status;

    if (body.status !== undefined) {
      const next = String(body.status) as EnquiryStatus;
      if (!VALID_ENQUIRY_STATUSES.includes(next)) {
        res.status(400).json({ error: 'Invalid enquiry status.' });
        return;
      }
      enquiry.status = next;
    }
    if (body.adminNotes !== undefined) enquiry.adminNotes = String(body.adminNotes).trim();
    if (body.interestedPlotNumber !== undefined) {
      enquiry.interestedPlotNumber = String(body.interestedPlotNumber).trim();
    }

    await enquiry.save();

    await recordActivity({
      admin: req.admin,
      action: prevStatus !== enquiry.status ? 'STATUS_CHANGE' : 'UPDATE',
      collectionName: 'Enquiries',
      recordId: enquiry._id,
      recordLabel: enquiry.customerName,
      summary: `Updated enquiry for ${enquiry.customerName}: ${prevStatus} -> ${enquiry.status}`,
    });

    res.json({ enquiry, message: 'Enquiry updated cleanly.' });
  })
);

// PATCH /api/admin/enquiries/:id/archive
router.patch(
  '/:id/archive',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    enquiry.isArchived = true;
    enquiry.archivedAt = new Date();
    await enquiry.save();
    await recordActivity({
      admin: req.admin,
      action: 'ARCHIVE',
      collectionName: 'Enquiries',
      recordId: enquiry._id,
      recordLabel: enquiry.customerName,
      summary: `Archived enquiry from ${enquiry.customerName}`,
    });
    res.json({ enquiry, message: 'Enquiry archived.' });
  })
);

// PATCH /api/admin/enquiries/:id/restore
router.patch(
  '/:id/restore',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    enquiry.isArchived = false;
    enquiry.archivedAt = null;
    await enquiry.save();
    await recordActivity({
      admin: req.admin,
      action: 'RESTORE',
      collectionName: 'Enquiries',
      recordId: enquiry._id,
      recordLabel: enquiry.customerName,
      summary: `Restored enquiry from ${enquiry.customerName}`,
    });
    res.json({ enquiry, message: 'Enquiry restored.' });
  })
);

// DELETE /api/admin/enquiries/:id
router.delete(
  '/:id',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    if (req.query.permanent === 'true') {
      if (req.admin!.role !== 'Super Admin') {
        res.status(403).json({ error: 'Only Super Admin may permanently delete enquiries.' });
        return;
      }
      const name = enquiry.customerName;
      await enquiry.deleteOne();
      await recordActivity({
        admin: req.admin,
        action: 'DELETE',
        collectionName: 'Enquiries',
        recordLabel: name,
        summary: `Permanently deleted enquiry from ${name}`,
      });
      res.json({ ok: true, message: 'Enquiry deleted permanently.' });
      return;
    }
    enquiry.isArchived = true;
    enquiry.archivedAt = new Date();
    await enquiry.save();
    await recordActivity({
      admin: req.admin,
      action: 'ARCHIVE',
      collectionName: 'Enquiries',
      recordId: enquiry._id,
      recordLabel: enquiry.customerName,
      summary: `Archived enquiry from ${enquiry.customerName}`,
    });
    res.json({ enquiry, message: 'Enquiry archived.' });
  })
);

export default router;
