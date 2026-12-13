import { Router } from 'express';
import { Property } from '../models/Property.js';
import { Plot } from '../models/Plot.js';
import { Enquiry } from '../models/Enquiry.js';
import { SiteVisitRequest } from '../models/SiteVisitRequest.js';
import { Media } from '../models/Media.js';
import { Testimonial } from '../models/Testimonial.js';
import { AdminUser } from '../models/AdminUser.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// GET /api/admin/dashboard — live MongoDB aggregate overview
router.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const [
      totalProperties,
      archivedProperties,
      availableProperties,
      upcomingProjects,
      ongoingProjects,
      completedProjects,
      soldProperties,
      totalPlots,
      availablePlots,
      bookedPlots,
      reservedPlots,
      soldPlots,
      registeredPlots,
      blockedPlots,
      totalEnquiries,
      newEnquiries,
      totalSiteVisits,
      pendingSiteVisits,
      totalMedia,
      activeTestimonials,
      totalAdmins,
      recentProperties,
      recentlyUpdatedProperties,
      latestEnquiries,
      latestSiteVisits,
      recentActivities,
    ] = await Promise.all([
      Property.countDocuments({ isArchived: false }),
      Property.countDocuments({ isArchived: true }),
      Property.countDocuments({
        isArchived: false,
        availabilityStatus: { $in: ['Available', 'Limited Availability'] },
      }),
      Property.countDocuments({ isArchived: false, developmentStatus: 'Upcoming' }),
      Property.countDocuments({ isArchived: false, developmentStatus: 'Ongoing' }),
      Property.countDocuments({ isArchived: false, developmentStatus: 'Completed' }),
      Property.countDocuments({ isArchived: false, availabilityStatus: 'Sold Out' }),
      Plot.countDocuments({ isArchived: false }),
      Plot.countDocuments({ isArchived: false, availabilityStatus: 'Available' }),
      Plot.countDocuments({ isArchived: false, availabilityStatus: 'Booked' }),
      Plot.countDocuments({ isArchived: false, availabilityStatus: 'Reserved' }),
      Plot.countDocuments({ isArchived: false, availabilityStatus: 'Sold' }),
      Plot.countDocuments({ isArchived: false, availabilityStatus: 'Registered' }),
      Plot.countDocuments({ isArchived: false, availabilityStatus: 'Blocked' }),
      Enquiry.countDocuments({ isArchived: false }),
      Enquiry.countDocuments({ isArchived: false, status: 'New' }),
      SiteVisitRequest.countDocuments({ isArchived: false }),
      SiteVisitRequest.countDocuments({ isArchived: false, status: 'Pending' }),
      Media.countDocuments(),
      Testimonial.countDocuments({ isActive: true }),
      AdminUser.countDocuments({ isActive: true }),
      Property.find({ isArchived: false })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('title slug location category developmentStatus availabilityStatus totalPlots plotStats heroImage updatedAt createdAt')
        .lean(),
      Property.find({ isArchived: false })
        .sort({ updatedAt: -1 })
        .limit(5)
        .select('title slug location developmentStatus availabilityStatus isPublished featured updatedAt')
        .lean(),
      Enquiry.find({ isArchived: false })
        .sort({ enquiryDate: -1 })
        .limit(6)
        .select('customerName phone email interestedPropertyTitle enquiryType status enquiryDate')
        .lean(),
      SiteVisitRequest.find({ isArchived: false })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('customerName phone propertyTitle preferredVisitDate preferredTime status createdAt')
        .lean(),
      ActivityLog.find().sort({ createdAt: -1 }).limit(12).lean(),
    ]);

    res.json({
      stats: {
        totalProperties,
        archivedProperties,
        availableProperties,
        upcomingProjects,
        ongoingProjects,
        completedProjects,
        soldProperties,
        totalPlots,
        availablePlots,
        bookedPlots,
        reservedPlots,
        soldPlots,
        registeredPlots,
        blockedPlots,
        totalEnquiries,
        newEnquiries,
        totalSiteVisits,
        pendingSiteVisits,
        totalMedia,
        activeTestimonials,
        totalAdmins,
      },
      recentProperties,
      recentlyUpdatedProperties,
      latestEnquiries,
      latestSiteVisits,
      recentActivities,
    });
  })
);

// GET /api/admin/activity-logs
router.get(
  '/activity-logs',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
    const collectionName = String(req.query.collectionName || '').trim();
    const action = String(req.query.action || '').trim();

    const query: Record<string, unknown> = {};
    if (collectionName && collectionName !== 'All') query.collectionName = collectionName;
    if (action && action !== 'All') query.action = action;

    const [logs, total] = await Promise.all([
      ActivityLog.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ActivityLog.countDocuments(query),
    ]);

    res.json({ logs, total, page, totalPages: Math.ceil(total / limit) || 1 });
  })
);

export default router;
