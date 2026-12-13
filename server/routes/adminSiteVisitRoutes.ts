import { Router } from 'express';
import mongoose from 'mongoose';
import { SiteVisitRequest, SiteVisitStatus } from '../models/SiteVisitRequest.js';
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

const VALID_VISIT_STATUSES: SiteVisitStatus[] = [
  'Pending',
  'Confirmed',
  'Rescheduled',
  'Completed',
  'Cancelled',
];

// GET /api/admin/site-visits
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const status = String(req.query.status || '').trim();
    const propertyId = String(req.query.propertyId || '').trim();
    const search = String(req.query.search || '').trim();
    const archived = String(req.query.archived || 'false').trim();

    const query: Record<string, unknown> = {};
    if (archived === 'false') query.isArchived = false;
    else if (archived === 'true') query.isArchived = true;

    if (status && status !== 'All') query.status = status;
    if (propertyId && propertyId !== 'All' && mongoose.Types.ObjectId.isValid(propertyId)) {
      query.propertyId = new mongoose.Types.ObjectId(propertyId);
    }
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { customerName: rx },
        { phone: rx },
        { email: rx },
        { propertyTitle: rx },
      ];
    }

    const [siteVisits, total] = await Promise.all([
      SiteVisitRequest.find(query)
        .populate('propertyId', 'title slug')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      SiteVisitRequest.countDocuments(query),
    ]);

    res.json({ siteVisits, total, page, totalPages: Math.ceil(total / limit) || 1 });
  })
);

// PUT /api/admin/site-visits/:id
router.put(
  '/:id',
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const visit = await SiteVisitRequest.findById(req.params.id);
    if (!visit) {
      res.status(404).json({ error: 'Site visit request not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const prevStatus = visit.status;

    if (body.status !== undefined) {
      const next = String(body.status) as SiteVisitStatus;
      if (!VALID_VISIT_STATUSES.includes(next)) {
        res.status(400).json({ error: 'Invalid site visit status.' });
        return;
      }
      visit.status = next;
    }

    if (body.preferredVisitDate !== undefined) {
      visit.preferredVisitDate = String(body.preferredVisitDate).trim();
    }
    if (body.preferredTime !== undefined) {
      visit.preferredTime = String(body.preferredTime).trim();
    }
    if (body.rescheduledDate !== undefined) {
      visit.rescheduledDate = String(body.rescheduledDate).trim();
    }
    if (body.rescheduledTime !== undefined) {
      visit.rescheduledTime = String(body.rescheduledTime).trim();
    }
    if (body.adminNotes !== undefined) {
      visit.adminNotes = String(body.adminNotes).trim();
    }

    await visit.save();

    await recordActivity({
      admin: req.admin,
      action: prevStatus !== visit.status ? 'STATUS_CHANGE' : 'UPDATE',
      collectionName: 'SiteVisitRequests',
      recordId: visit._id,
      recordLabel: visit.customerName,
      summary: `Updated site visit for ${visit.customerName}: ${prevStatus} -> ${visit.status}`,
    });

    res.json({ siteVisit: visit, message: 'Site visit request updated.' });
  })
);

// DELETE /api/admin/site-visits/:id
router.delete(
  '/:id',
  requireRole('Super Admin', 'Admin'),
  validateObjectId('id'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const visit = await SiteVisitRequest.findById(req.params.id);
    if (!visit) {
      res.status(404).json({ error: 'Site visit request not found.' });
      return;
    }
    if (req.query.permanent === 'true') {
      if (req.admin!.role !== 'Super Admin') {
        res.status(403).json({ error: 'Only Super Admin can permanently delete site visits.' });
        return;
      }
      const label = visit.customerName;
      await visit.deleteOne();
      await recordActivity({
        admin: req.admin,
        action: 'DELETE',
        collectionName: 'SiteVisitRequests',
        recordLabel: label,
        summary: `Permanently deleted site visit for ${label}`,
      });
      res.json({ ok: true, message: 'Site visit deleted permanently.' });
      return;
    }

    visit.isArchived = true;
    visit.archivedAt = new Date();
    await visit.save();
    await recordActivity({
      admin: req.admin,
      action: 'ARCHIVE',
      collectionName: 'SiteVisitRequests',
      recordId: visit._id,
      recordLabel: visit.customerName,
      summary: `Archived site visit for ${visit.customerName}`,
    });
    res.json({ siteVisit: visit, message: 'Site visit archived.' });
  })
);

export default router;
