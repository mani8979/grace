import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { AdminUser } from './models/AdminUser.js';
import { Property, PropertyCategoryType, DevelopmentStatusType, AvailabilityStatusType } from './models/Property.js';
import { WebsiteSettings } from './models/WebsiteSettings.js';
import { Media } from './models/Media.js';
import { recordActivity } from './utils/activityLogger.js';

const INITIAL_MEDIA = [
  {
    filename: 'hero-coastal-valley.png',
    originalName: 'Golden Coastal Valley Development.png',
    url: '/assets/hero-coastal-valley.png',
    mimeType: 'image/png',
    sizeBytes: 2810056,
    width: 1535,
    height: 1024,
    altText: 'Golden coastal valley residential plotted development in Visakhapatnam',
    category: 'website-cms' as const,
  },
  {
    filename: 'hero-plotted-layout.jpg',
    originalName: 'hero-plotted-layout.jpg',
    url: '/images/hero-plotted-layout.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 185000,
    altText: 'Aerial planned residential plotted layout with internal roads and park',
    category: 'property-cover' as const,
  },
  {
    filename: 'vizag-corridor-aerial.jpg',
    originalName: 'vizag-corridor-aerial.jpg',
    url: '/images/vizag-corridor-aerial.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 165000,
    altText: 'Coastal Visakhapatnam growth corridor plotted land setting',
    category: 'property-cover' as const,
  },
  {
    filename: 'layout-internal-avenue.jpg',
    originalName: 'layout-internal-avenue.jpg',
    url: '/images/layout-internal-avenue.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 155000,
    altText: 'Finished paved internal avenue road inside plotted development',
    category: 'property-gallery' as const,
  },
  {
    filename: 'layout-green-park.jpg',
    originalName: 'layout-green-park.jpg',
    url: '/images/layout-green-park.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 160000,
    altText: 'Landscaped green park and pedestrian walkway inside residential layout',
    category: 'property-gallery' as const,
  },
  {
    filename: 'layout-entrance-portal.jpg',
    originalName: 'layout-entrance-portal.jpg',
    url: '/images/layout-entrance-portal.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 150000,
    altText: 'Architectural stone and concrete entrance portal for gated layout',
    category: 'website-cms' as const,
  },
  {
    filename: 'site-progress-earthworks.jpg',
    originalName: 'site-progress-earthworks.jpg',
    url: '/images/site-progress-earthworks.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 145000,
    altText: 'Site progress road sub-base grading and kerb installation',
    category: 'property-gallery' as const,
  },
  {
    filename: 'road-paving-infra.jpg',
    originalName: 'road-paving-infra.jpg',
    url: '/images/road-paving-infra.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 140000,
    altText: 'Internal carriageway compaction and paving machinery',
    category: 'property-gallery' as const,
  },
  {
    filename: 'vizag-hills-aerial.jpg',
    originalName: 'vizag-hills-aerial.jpg',
    url: '/images/vizag-hills-aerial.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 170000,
    altText: 'Real aerial photograph of Eastern Ghats hills in Visakhapatnam',
    category: 'general' as const,
  },
  {
    filename: 'vizag-coast-aerial.jpg',
    originalName: 'vizag-coast-aerial.jpg',
    url: '/images/vizag-coast-aerial.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 172000,
    altText: 'Real aerial photograph of Rushikonda coastline in Visakhapatnam',
    category: 'general' as const,
  },
  {
    filename: 'land-surveying.jpg',
    originalName: 'land-surveying.jpg',
    url: '/images/land-surveying.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 138000,
    altText: 'Total station land surveying equipment in the field',
    category: 'general' as const,
  },
];

const INITIAL_JOIN_TRACKS = [
  {
    id: 'channel-partner',
    code: '01',
    title: 'Channel Partner Enquiries',
    status: 'Configurable — Confirm Directly' as const,
    summary:
      'For independent real estate consultants and advisory firms in Visakhapatnam seeking structured collaboration on upcoming or ongoing plotted developments.',
    suitableFor: [
      'Registered property consultants in Andhra Pradesh',
      'NRI & local residential plot advisory desks',
      'Established real estate brokerage teams',
    ],
    verifiedBenefitsNote:
      'Commission structures, onboarding documentation, and project briefs are shared directly after official confirmation.',
  },
  {
    id: 'sales-associate',
    code: '02',
    title: 'Real Estate Sales Associates',
    status: 'Configurable — Confirm Directly' as const,
    summary:
      'Express interest in client advisory, site-visit coordination, and property relationship roles supporting Grace SRK developments.',
    suitableFor: [
      'Visakhapatnam field sales & site-visit executives',
      'Customer relationship & enquiry coordinators',
      'Professionals familiar with Vizag residential corridors',
    ],
    verifiedBenefitsNote:
      'Role availability and engagement terms are confirmed individually based on active project schedules.',
  },
  {
    id: 'landowner-partnership',
    code: '03',
    title: 'Landowner & Joint Development',
    status: 'Configurable — Confirm Directly' as const,
    summary:
      'For landowners across Visakhapatnam and neighboring growth corridors exploring planned layout development or structured land partnerships.',
    suitableFor: [
      'Clear-title land parcels suited for residential layout planning',
      'Contiguous acreage near arterial Visakhapatnam corridors',
      'Families or entities seeking transparent development execution',
    ],
    verifiedBenefitsNote:
      'Site feasibility, title verification, and development structures are evaluated strictly case by case.',
  },
  {
    id: 'business-careers',
    code: '04',
    title: 'Engineering, Vendors & Careers',
    status: 'Configurable — Confirm Directly' as const,
    summary:
      'Connect regarding civil engineering, land surveying, landscape execution, or administrative career opportunities with Grace SRK.',
    suitableFor: [
      'Civil engineers & layout site supervisors',
      'Licensed land surveyors & CAD planning specialists',
      'Infrastructure & landscaping execution partners',
    ],
    verifiedBenefitsNote:
      'Current vendor empanelment and team openings are reviewed against upcoming site development phases.',
  },
];

const INITIAL_PROPERTIES = [
  {
    title: 'North Vizag Plotted Development',
    slug: 'north-vizag-plotted-development',
    category: 'Gated Plotted Layout' as PropertyCategoryType,
    shortIntro:
      'Explore a thoughtfully planned residential plotted development designed around organised spaces, convenient access and a well-considered layout.',
    description:
      'This editable portfolio record outlines a residential plotted development concept in North Visakhapatnam. Confirmed extent, road widths, and engineering details can be updated directly through the Admin Dashboard once finalized.',
    overview: [
      'This editable portfolio record outlines a residential plotted development concept in North Visakhapatnam. Confirmed extent, road widths, and engineering details are maintained through the Grace SRK Admin Dashboard.',
      'Guided by Grace SRK’s planning approach, the layout structure emphasizes balanced internal roads, clear boundary marking, and open spaces intended for comfortable residential living.',
    ],
    location: 'North Visakhapatnam, AP',
    locality: 'North Visakhapatnam',
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    pincode: '',
    corridorFilter: 'North Visakhapatnam',
    plotSizeTier: 'Details Coming Soon' as const,
    plotDimensionsSummary: 'Details Coming Soon',
    availablePlotSizes: 'Details Coming Soon',
    totalLandArea: 'Details Coming Soon',
    totalExtentNote: 'Details Coming Soon',
    totalPlots: 0,
    priceDisplay: 'Details Coming Soon',
    developmentStatus: 'Ongoing' as DevelopmentStatusType,
    availabilityStatus: 'Available' as AvailabilityStatusType,
    featured: true,
    isPublished: true,
    isArchived: false,
    isSampleConcept: true,
    sampleNotice:
      'Sample Development Concept — Verified project details, plot sizes, approvals, and availability can be managed via the Grace SRK Admin Dashboard once confirmed.',
    heroImage: '/images/hero-plotted-layout.jpg',
    heroImageCaption: 'Illustrative visual — Representative residential plotted layout',
    isIllustrativeMedia: true,
    layoutPlan: {
      status: 'Details Coming Soon' as const,
      imageUrl: null,
      caption: 'Master layout plan will be published once official documentation is uploaded.',
      dimensionsNote:
        'Plot numbering, road widths, and open-space setbacks are published only after formal verification.',
    },
    amenities: [
      'Organised residential layout planning',
      'Internal avenue road network',
      'Open-space & park concept allocation',
      'Boundary demarcation provisions',
    ],
    infrastructureDetails: [
      {
        title: 'Internal Roads & Access',
        specification: 'Details Coming Soon — carriageway specifications pending project confirmation.',
      },
      {
        title: 'Boundary & Plot Marking',
        specification: 'Details Coming Soon — survey marking specifications pending confirmation.',
      },
      {
        title: 'Drainage & Utilities',
        specification: 'Details Coming Soon — drainage and utility plans pending project confirmation.',
      },
    ],
    approvalDetails: {
      authority: 'Details Coming Soon',
      verificationStatus: 'Details Coming Soon' as const,
      approvalNumber: null,
      note: 'Grace SRK publishes official planning authority approvals and layout permit numbers strictly upon direct verification.',
    },
    locationConnectivity: [
      {
        label: 'Primary Market',
        detail: 'Visakhapatnam Metropolitan Region, Andhra Pradesh',
        verified: true,
      },
      {
        label: 'Road & Civic Connectivity',
        detail: 'Details Coming Soon — verified corridor links pending site confirmation',
        verified: false,
      },
    ],
    mapIntegration: {
      latitude: null,
      longitude: null,
      googleMapsEmbedUrl: null,
      googleMapsLink: null,
      regionSummary: 'North Visakhapatnam Corridor (Exact site coordinates pending confirmation)',
    },
    gallery: [
      {
        url: '/images/hero-plotted-layout.jpg',
        alt: 'Illustrative aerial view of a planned residential plotted layout near coastal hills',
        caption: 'Illustrative Visual: Aerial layout perspective showing internal avenues and open park zone',
        isIllustrative: true,
        order: 0,
      },
      {
        url: '/images/layout-internal-avenue.jpg',
        alt: 'Illustrative wide paved internal layout road with planted avenue verges',
        caption: 'Illustrative Visual: Paved internal road corridor with boundary demarcation stones',
        isIllustrative: true,
        order: 1,
      },
      {
        url: '/images/site-progress-earthworks.jpg',
        alt: 'Illustrative land development road sub-base grading and kerb installation',
        caption: 'Illustrative Visual: Road bed grading and kerbstone alignment stage',
        isIllustrative: true,
        order: 2,
      },
    ],
    whatsappInquiryText:
      'Hello Grace SRK, I would like verified project details for your North Vizag plotted development.',
  },
  {
    title: 'Vizag Residential Layout',
    slug: 'vizag-residential-layout',
    category: 'Residential Plots' as PropertyCategoryType,
    shortIntro:
      'Discover a residential layout concept focused on practical plot planning, accessible surroundings and a comfortable neighbourhood environment.',
    description:
      'This editable portfolio record outlines an upcoming residential layout concept in Coastal Visakhapatnam. Early enquiries allow prospective buyers to receive verified updates once planning progresses.',
    overview: [
      'This editable sample profile outlines an upcoming residential layout concept in Visakhapatnam. Early enquiries allow prospective buyers to receive verified updates once planning progresses.',
      'All plot dimensions, layout plans, and statutory approval numbers will be added directly upon official confirmation.',
    ],
    location: 'Coastal Visakhapatnam, AP',
    locality: 'Coastal Corridor',
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    pincode: '',
    corridorFilter: 'Coastal Corridor',
    plotSizeTier: 'Details Coming Soon' as const,
    plotDimensionsSummary: 'Details Coming Soon',
    availablePlotSizes: 'Details Coming Soon',
    totalLandArea: 'Details Coming Soon',
    totalExtentNote: 'Details Coming Soon',
    totalPlots: 0,
    priceDisplay: 'Details Coming Soon',
    developmentStatus: 'Upcoming' as DevelopmentStatusType,
    availabilityStatus: 'Available' as AvailabilityStatusType,
    featured: true,
    isPublished: true,
    isArchived: false,
    isSampleConcept: true,
    sampleNotice:
      'Sample Development Concept — Verified project details, plot sizes, approvals, and availability can be updated via Admin Dashboard.',
    heroImage: '/images/vizag-corridor-aerial.jpg',
    heroImageCaption: 'Illustrative visual — Coastal valley corridor and residential layout setting',
    isIllustrativeMedia: true,
    layoutPlan: {
      status: 'Details Coming Soon' as const,
      imageUrl: null,
      caption: 'Preliminary concept under planning; verified layout drawing coming soon.',
      dimensionsNote: 'Plot dimensions and setbacks remain subject to official planning confirmation.',
    },
    amenities: [
      'Residential enclave entrance concept',
      'Organised internal street layout',
      'Dedicated open park space concept',
      'Clear plot survey boundaries',
    ],
    infrastructureDetails: [
      {
        title: 'Site Survey & Planning',
        specification: 'Details Coming Soon — topographical and boundary survey details pending.',
      },
      {
        title: 'Approach & Internal Roads',
        specification: 'Details Coming Soon — road geometry specifications pending confirmation.',
      },
    ],
    approvalDetails: {
      authority: 'Details Coming Soon',
      verificationStatus: 'Details Coming Soon' as const,
      approvalNumber: null,
      note: 'Approval credentials will be displayed here only after official authority issuance.',
    },
    locationConnectivity: [
      {
        label: 'Primary Market',
        detail: 'Visakhapatnam District, Andhra Pradesh',
        verified: true,
      },
      {
        label: 'Nearby Surroundings',
        detail: 'Details Coming Soon — verified landmark details pending site confirmation',
        verified: false,
      },
    ],
    mapIntegration: {
      latitude: null,
      longitude: null,
      googleMapsEmbedUrl: null,
      googleMapsLink: null,
      regionSummary: 'Visakhapatnam Coastal Corridor (Site coordinates pending confirmation)',
    },
    gallery: [
      {
        url: '/images/vizag-corridor-aerial.jpg',
        alt: 'Illustrative coastal arterial corridor and green hill backdrop near plotted enclave',
        caption: 'Illustrative Visual: Coastal growth corridor perspective',
        isIllustrative: true,
        order: 0,
      },
      {
        url: '/images/layout-green-park.jpg',
        alt: 'Illustrative landscaped green community park with pedestrian walkway',
        caption: 'Illustrative Visual: Landscaped park & open-space layout standard',
        isIllustrative: true,
        order: 1,
      },
    ],
    whatsappInquiryText:
      'Hello Grace SRK, please notify me with verified details for your Coastal Visakhapatnam residential layout.',
  },
  {
    title: 'Suburban Residential Development',
    slug: 'suburban-residential-development',
    category: 'Coastal Corridor Land' as PropertyCategoryType,
    shortIntro:
      'Explore a planned residential development concept featuring organised internal roads, clearly defined plots and thoughtfully considered infrastructure.',
    description:
      'This editable portfolio record demonstrates how completed residential developments are presented once road laying, open spaces, and formal handover milestones are achieved.',
    overview: [
      'This editable sample profile demonstrates how completed Grace SRK developments are documented once road laying, open spaces, and handover milestones are completed.',
      'Project specifics and unit availability are updated strictly from confirmed records.',
    ],
    location: 'Visakhapatnam Suburban Belt, AP',
    locality: 'Suburban Belt',
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    pincode: '',
    corridorFilter: 'Suburban Belt',
    plotSizeTier: 'Details Coming Soon' as const,
    plotDimensionsSummary: 'Details Coming Soon',
    availablePlotSizes: 'Details Coming Soon',
    totalLandArea: 'Details Coming Soon',
    totalExtentNote: 'Details Coming Soon',
    totalPlots: 0,
    priceDisplay: 'Details Coming Soon',
    developmentStatus: 'Completed' as DevelopmentStatusType,
    availabilityStatus: 'Limited Availability' as AvailabilityStatusType,
    featured: true,
    isPublished: true,
    isArchived: false,
    isSampleConcept: true,
    sampleNotice:
      'Sample Development Concept — Verified project details, plot sizes, approvals, and availability can be updated via Admin Dashboard.',
    heroImage: '/images/layout-internal-avenue.jpg',
    heroImageCaption: 'Illustrative visual — Completed concrete internal avenue within planned residential layout',
    isIllustrativeMedia: true,
    layoutPlan: {
      status: 'Details Coming Soon' as const,
      imageUrl: null,
      caption: 'Reference layout diagram awaiting verified documentation upload.',
      dimensionsNote: 'Final layout records will populate once supplied by Grace SRK.',
    },
    amenities: [
      'Completed paved internal road concept',
      'Boundary perimeter demarcation concept',
      'Landscaped common space provisions',
    ],
    infrastructureDetails: [
      {
        title: 'Internal Road Finish',
        specification: 'Details Coming Soon — actual road finish specifications populated per project.',
      },
      {
        title: 'Open Space & Planting',
        specification: 'Details Coming Soon — landscaping and avenue plantation details populated per project.',
      },
    ],
    approvalDetails: {
      authority: 'Details Coming Soon',
      verificationStatus: 'Details Coming Soon' as const,
      approvalNumber: null,
      note: 'Verified layout reference numbers appear here only when formally confirmed.',
    },
    locationConnectivity: [
      {
        label: 'Primary Market',
        detail: 'Visakhapatnam Growth Belt, Andhra Pradesh',
        verified: true,
      },
    ],
    mapIntegration: {
      latitude: null,
      longitude: null,
      googleMapsEmbedUrl: null,
      googleMapsLink: null,
      regionSummary: 'Visakhapatnam Suburban Development Corridor',
    },
    gallery: [
      {
        url: '/images/layout-internal-avenue.jpg',
        alt: 'Illustrative paved internal road and tree-lined plot boundaries',
        caption: 'Illustrative Visual: Completed concrete road corridor and street lighting layout',
        isIllustrative: true,
        order: 0,
      },
      {
        url: '/images/layout-green-park.jpg',
        alt: 'Illustrative landscaped green community park with stone pergola',
        caption: 'Illustrative Visual: Landscaped park & pedestrian stone walkway',
        isIllustrative: true,
        order: 1,
      },
      {
        url: '/images/layout-entrance-portal.jpg',
        alt: 'Illustrative stone and concrete entrance portal',
        caption: 'Illustrative Visual: Architectural entrance structure concept',
        isIllustrative: true,
        order: 2,
      },
    ],
    beforeAfterComparisons: [
      {
        beforeImageUrl: '/images/suburban-before-avenue.jpg',
        afterImageUrl: '/images/suburban-after-avenue.jpg',
        beforeLabel: 'Before Development',
        afterLabel: 'After Development',
        caption:
          'Raw plotted land and unpaved internal corridor transformed into paved avenue roads, kerbstones, LED lighting, and demarcated plots.',
        order: 0,
      },
      {
        beforeImageUrl: '/images/suburban-before-park.jpg',
        afterImageUrl: '/images/suburban-after-park.jpg',
        beforeLabel: 'Before Development',
        afterLabel: 'After Development',
        caption:
          'Earth-graded roadside parcel transformed into a paved residential street with landscaped green park and pedestrian walkway.',
        order: 1,
      },
    ],
    whatsappInquiryText:
      'Hello Grace SRK, I would like information on your residential plotted developments in Visakhapatnam.',
  },
];

async function runSeed() {
  if (!env.seed.email) {
    throw new Error(
      'ADMIN_EMAIL (or ADMIN_SEED_EMAIL) must be configured in environment before running seed.'
    );
  }
  if (
    !env.seed.password ||
    env.seed.password.includes('ChangeMeNow') ||
    env.seed.password.length < 8
  ) {
    throw new Error(
      'INITIAL_ADMIN_PASSWORD (or ADMIN_SEED_PASSWORD) must be configured with at least 8 characters (not a placeholder) before running seed.'
    );
  }

  await connectDatabase();

  // 1. Ensure initial Super Admin user (never overwrites existing users)
  let admin = await AdminUser.findOne({ email: env.seed.email });
  if (!admin) {
    const hash = await bcrypt.hash(env.seed.password, 12);
    admin = await AdminUser.create({
      name: env.seed.name,
      email: env.seed.email,
      passwordHash: hash,
      role: 'Super Admin',
      isActive: true,
    });
    console.log(`[Seed] Created initial Super Admin: ${admin.email}`);
    await recordActivity({
      admin: { id: admin._id, email: admin.email, name: admin.name, role: admin.role },
      action: 'CREATE',
      collectionName: 'AdminUsers',
      recordId: admin._id,
      recordLabel: admin.email,
      summary: 'Seeded initial Super Admin account',
    });
  } else {
    console.log(`[Seed] Super Admin already exists: ${admin.email}`);
  }

  // 2. Ensure initial Media records
  let insertedMedia = 0;
  for (const item of INITIAL_MEDIA) {
    const exists = await Media.exists({ url: item.url });
    if (!exists) {
      await Media.create({ ...item, uploadedBy: admin._id });
      insertedMedia += 1;
    }
  }
  console.log(`[Seed] Media checked (${insertedMedia} added).`);

  // 3. Ensure initial editable sample Properties if collection is empty
  const existingPropCount = await Property.countDocuments();
  const seededIds: mongoose.Types.ObjectId[] = [];
  if (existingPropCount === 0) {
    for (const prop of INITIAL_PROPERTIES) {
      const created = await Property.create({
        ...prop,
        createdBy: admin._id,
        updatedBy: admin._id,
      });
      seededIds.push(created._id as mongoose.Types.ObjectId);
      console.log(`[Seed] Created property: ${created.title} (${created.slug})`);
    }
  } else {
    console.log(`[Seed] Properties collection already contains ${existingPropCount} records; skipping overwrite.`);
    const allProps = await Property.find({ isArchived: false }).limit(3);
    allProps.forEach((p) => seededIds.push(p._id as mongoose.Types.ObjectId));
  }

  // 4. Ensure singleton WebsiteSettings ('main')
  const existingSettings = await WebsiteSettings.findOne({ key: 'main' });
  if (!existingSettings) {
    await WebsiteSettings.create({
      key: 'main',
      home: {
        heroGallery: [
          {
            url: '/images/hero-plotted-layout.jpg',
            alt: 'Planned residential layout overview',
            caption: 'Thoughtful layout geometry & green avenues',
          },
          {
            url: '/images/layout-internal-avenue.jpg',
            alt: 'Internal avenue road standard',
            caption: 'Wide internal concrete avenues',
          },
        ],
        featuredPropertyIds: seededIds,
      },
      contact: {
        socialLinks: [
          { platform: 'LinkedIn', url: null },
          { platform: 'Instagram', url: null },
          { platform: 'Facebook', url: null },
          { platform: 'YouTube', url: null },
        ],
      },
      join: {
        tracks: INITIAL_JOIN_TRACKS,
      },
      updatedBy: admin._id,
    });
    console.log('[Seed] Created default WebsiteSettings (main).');
  } else {
    console.log('[Seed] WebsiteSettings (main) already exists.');
  }

  console.log('[Seed] Database seeding complete!');
  await mongoose.disconnect();
}

runSeed().catch(async (err) => {
  console.error('[Seed] Error:', err);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
