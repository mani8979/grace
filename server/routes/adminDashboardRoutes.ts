import { Router } from 'express';
import { Property } from '../models/Property.js';
import { Plot } from '../models/Plot.js';
import { Enquiry } from '../models/Enquiry.js';
import { SiteVisitRequest } from '../models/SiteVisitRequest.js';
import { Media } from '../models/Media.js';
import { Testimonial } from '../models/Testimonial.js';
import { AdminUser } from '../models/AdminUser.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { WebsiteSettings } from '../models/WebsiteSettings.js';
import { DEFAULT_WEBSITE_SETTINGS } from '../../lib/websiteContentDefaults.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// GET /api/admin/dashboard — consolidated MongoDB aggregation overview (8 roundtrips vs 26)
router.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const [
      propertyAggResult,
      plotStatusAgg,
      enquiryAggResult,
      siteVisitAggResult,
      totalMedia,
      activeTestimonials,
      totalAdmins,
      recentActivities,
      siteSettings,
    ] = await Promise.all([
      Property.aggregate([
        {
          $facet: {
            activeCounts: [
              { $match: { isArchived: false } },
              {
                $group: {
                  _id: null,
                  totalProperties: { $sum: 1 },
                  availableProperties: {
                    $sum: {
                      $cond: [{ $in: ['$availabilityStatus', ['Available', 'Limited Availability']] }, 1, 0],
                    },
                  },
                  upcomingProjects: {
                    $sum: { $cond: [{ $eq: ['$developmentStatus', 'Upcoming'] }, 1, 0] },
                  },
                  ongoingProjects: {
                    $sum: { $cond: [{ $eq: ['$developmentStatus', 'Ongoing'] }, 1, 0] },
                  },
                  completedProjects: {
                    $sum: { $cond: [{ $eq: ['$developmentStatus', 'Completed'] }, 1, 0] },
                  },
                  soldProperties: {
                    $sum: { $cond: [{ $eq: ['$availabilityStatus', 'Sold Out'] }, 1, 0] },
                  },
                },
              },
            ],
            archivedCount: [{ $match: { isArchived: true } }, { $count: 'count' }],
            recentProperties: [
              { $match: { isArchived: false } },
              { $sort: { createdAt: -1 } },
              { $limit: 5 },
              {
                $project: {
                  title: 1,
                  slug: 1,
                  location: 1,
                  category: 1,
                  developmentStatus: 1,
                  availabilityStatus: 1,
                  totalPlots: 1,
                  plotStats: 1,
                  heroImage: 1,
                  updatedAt: 1,
                  createdAt: 1,
                },
              },
            ],
            recentlyUpdatedProperties: [
              { $match: { isArchived: false } },
              { $sort: { updatedAt: -1 } },
              { $limit: 5 },
              {
                $project: {
                  title: 1,
                  slug: 1,
                  location: 1,
                  developmentStatus: 1,
                  availabilityStatus: 1,
                  isPublished: 1,
                  featured: 1,
                  updatedAt: 1,
                },
              },
            ],
          },
        },
      ]),
      Plot.aggregate([
        { $match: { isArchived: false } },
        { $group: { _id: '$availabilityStatus', count: { $sum: 1 } } },
      ]),
      Enquiry.aggregate([
        { $match: { isArchived: false } },
        {
          $facet: {
            counts: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
            latestEnquiries: [
              { $sort: { enquiryDate: -1 } },
              { $limit: 6 },
              {
                $project: {
                  customerName: 1,
                  phone: 1,
                  email: 1,
                  interestedPropertyTitle: 1,
                  enquiryType: 1,
                  status: 1,
                  enquiryDate: 1,
                },
              },
            ],
          },
        },
      ]),
      SiteVisitRequest.aggregate([
        { $match: { isArchived: false } },
        {
          $facet: {
            counts: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
            latestSiteVisits: [
              { $sort: { createdAt: -1 } },
              { $limit: 5 },
              {
                $project: {
                  customerName: 1,
                  phone: 1,
                  propertyTitle: 1,
                  preferredVisitDate: 1,
                  preferredTime: 1,
                  status: 1,
                  createdAt: 1,
                },
              },
            ],
          },
        },
      ]),
      Media.estimatedDocumentCount(),
      Testimonial.countDocuments({ isActive: true }),
      AdminUser.countDocuments({ isActive: true }),
      ActivityLog.find().sort({ createdAt: -1 }).limit(12).lean(),
      WebsiteSettings.findOne({ key: 'main' })
        .select('contact.callEnabled contact.phone contact.callDisabledTitle contact.callDisabledMessage')
        .lean(),
    ]);

    const propFacet = propertyAggResult[0] || {};
    const propCounts = propFacet.activeCounts?.[0] || {};
    const archivedProperties = propFacet.archivedCount?.[0]?.count || 0;

    const plotMap = new Map<string, number>();
    let totalPlots = 0;
    for (const row of plotStatusAgg) {
      plotMap.set(String(row._id), Number(row.count) || 0);
      totalPlots += Number(row.count) || 0;
    }

    const enquiryFacet = enquiryAggResult[0] || {};
    const enquiryMap = new Map<string, number>();
    let totalEnquiries = 0;
    for (const row of enquiryFacet.counts || []) {
      enquiryMap.set(String(row._id), Number(row.count) || 0);
      totalEnquiries += Number(row.count) || 0;
    }

    const visitFacet = siteVisitAggResult[0] || {};
    const visitMap = new Map<string, number>();
    let totalSiteVisits = 0;
    for (const row of visitFacet.counts || []) {
      visitMap.set(String(row._id), Number(row.count) || 0);
      totalSiteVisits += Number(row.count) || 0;
    }

    res.json({
      stats: {
        totalProperties: propCounts.totalProperties || 0,
        archivedProperties,
        availableProperties: propCounts.availableProperties || 0,
        upcomingProjects: propCounts.upcomingProjects || 0,
        ongoingProjects: propCounts.ongoingProjects || 0,
        completedProjects: propCounts.completedProjects || 0,
        soldProperties: propCounts.soldProperties || 0,
        totalPlots,
        availablePlots: plotMap.get('Available') || 0,
        bookedPlots: plotMap.get('Booked') || 0,
        reservedPlots: plotMap.get('Reserved') || 0,
        soldPlots: plotMap.get('Sold') || 0,
        registeredPlots: plotMap.get('Registered') || 0,
        blockedPlots: plotMap.get('Blocked') || 0,
        totalEnquiries,
        newEnquiries: enquiryMap.get('New') || 0,
        totalSiteVisits,
        pendingSiteVisits: visitMap.get('Pending') || 0,
        totalMedia,
        activeTestimonials,
        totalAdmins,
      },
      recentProperties: propFacet.recentProperties || [],
      recentlyUpdatedProperties: propFacet.recentlyUpdatedProperties || [],
      latestEnquiries: enquiryFacet.latestEnquiries || [],
      latestSiteVisits: visitFacet.latestSiteVisits || [],
      recentActivities,
      callControl: {
        callEnabled: siteSettings?.contact?.callEnabled !== false,
        phone: siteSettings?.contact?.phone || null,
        callDisabledTitle:
          siteSettings?.contact?.callDisabledTitle ||
          DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle,
        callDisabledMessage:
          siteSettings?.contact?.callDisabledMessage ||
          DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage,
      },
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
