import type { AmenityItemConfig } from '../../lib/amenityIconKeys';

export type ProjectStatus = 'Ongoing' | 'Upcoming' | 'Completed' | 'Sold Out';
export type PropertyCategory =
  | 'Residential Plots'
  | 'Gated Plotted Layouts'
  | 'Land Development'
  | 'Commercial Plots'
  | 'Other'
  | 'Gated Plotted Layout'
  | 'Coastal Corridor Land';

export interface PlotRecord {
  _id?: string;
  plotNo: string;
  dimensions: string;
  areaSqYds: string;
  plotSize?: number;
  unit?: 'sq. yd.' | 'sq. ft.';
  facing: string;
  roadWidthFt?: number;
  availability:
    | 'Details Coming Soon'
    | 'Available'
    | 'Booked'
    | 'Reserved'
    | 'Sold'
    | 'Registered';
  price?: number | null;
  pricePublic?: boolean;
  priceNote: string;
  imageUrl?: string | null;
  offerTag?: string;
  offerDetails?: string;
  description?: string;
  geometryType?: 'Polygon' | 'MultiPolygon';
  polygons?: number[][][][];
  bounds?: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    width: number;
    depth: number;
    centerX: number;
    centerZ: number;
  } | null;
  centroid?: [number, number] | null;
  isRealGeoCRS?: boolean;
  rawCoordinates?: unknown[];
  anchorCentroid?: [number, number] | null;
  render3D?: Record<string, unknown>;
  plotId?: string;
  blockId?: string;
  blockColor?: string;
  customColor?: string;
  geometrySource?: string;
  geometryAccuracy?: string;
}

export interface PropertyVentureGeo {
  enabled: boolean;
  anchor: {
    lat: number;
    lng: number;
    bearingDeg: number;
    scaleFactor?: number;
    label: string;
  };
  roads: unknown[];
  parks: unknown[];
  amenities: unknown[];
  boundaryPolygon?: number[][][] | null;
  referencePoints?: unknown[];
  calibration?: Record<string, unknown> | null;
  ventureBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    width: number;
    depth: number;
    centerX: number;
    centerZ: number;
  } | null;
  statusColors?: Record<string, string>;
  sourceType?: string;
  sourceName?: string;
}

export interface BeforeAfterComparisonItem {
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeLabel: string;
  afterLabel: string;
  caption: string;
}

export interface LocationHighlightImageItem {
  url: string;
  label: string;
}

export interface PropertyProject {
  id: string;
  slug: string;
  /**
   * True until verified project records, plot schedules, and approvals are supplied by Grace SRK.
   */
  isSampleConcept: boolean;
  sampleNotice: string;
  title: string;
  category: PropertyCategory;
  location: string;
  locality?: string;
  city?: string;
  state?: string;
  pincode?: string;
  corridorFilter: string;
  plotSizeTier: 'Under 200 Sq. Yds.' | '200 – 300 Sq. Yds.' | '300+ Sq. Yds.' | 'Details Coming Soon';
  status: ProjectStatus;
  developmentStatus?: 'Upcoming' | 'Ongoing' | 'Completed';
  availabilityStatus?: 'Available' | 'Limited Availability' | 'Sold Out' | 'Unavailable';
  featured: boolean;
  displayOrder?: number | null;
  offerTag?: string;
  offerDetails?: string;
  heroImage: string;
  heroImageCaption: string;
  isIllustrativeMedia: boolean;
  brochureUrl?: string | null;
  brochureName?: string;
  brochureSizeBytes?: number | null;
  youtubeVideoUrl?: string | null;
  plotDimensionsSummary: string;
  availablePlotSizes: string;
  totalExtentNote: string;
  totalLandArea?: string;
  totalPlots?: number;
  plotStats?: {
    totalCount: number;
    availableCount: number;
    bookedCount?: number;
    reservedCount: number;
    soldCount: number;
    registeredCount?: number;
    blockedCount: number;
  };
  ventureGeo?: PropertyVentureGeo;
  hasInteractiveLayout?: boolean;
  priceDisplay: string;
  shortIntro: string;
  description?: string;
  overview: string[];
  layoutPlan: {
    status: 'Details Coming Soon' | 'Available';
    imageUrl?: string | null;
    caption: string;
    dimensionsNote: string;
  };
  amenities: string[];
  amenityItems?: AmenityItemConfig[];
  infrastructureDetails: {
    title: string;
    specification: string;
  }[];
  approvalDetails: {
    authority: string;
    verificationStatus: 'Details Coming Soon' | 'Verified';
    approvalNumber: string | null;
    note: string;
  };
  locationConnectivity: {
    label: string;
    detail: string;
    verified: boolean;
  }[];
  mapIntegration: {
    latitude: number | null;
    longitude: number | null;
    googleMapsEmbedUrl: string | null;
    googleMapsLink?: string | null;
    regionSummary: string;
  };
  gallery: {
    src: string;
    alt: string;
    caption: string;
    isIllustrative: boolean;
  }[];
  developmentPhotos?: {
    src: string;
    alt: string;
    caption: string;
    isIllustrative: boolean;
  }[];
  beforeAfterComparisons?: BeforeAfterComparisonItem[];
  locationHighlightImages?: LocationHighlightImageItem[];
  plotInventoryNote: string;
  plots: PlotRecord[];
  whatsappInquiryText: string;
  seoTitle?: string;
  seoDescription?: string;
}

export const projectsData: PropertyProject[] = [
  {
    id: 'grace-srk-slot-01',
    slug: 'north-vizag-plotted-development',
    isSampleConcept: true,
    sampleNotice:
      'Sample Development Concept — Verified project details, plot sizes, approvals, and availability will be published here once supplied by Grace SRK Builders & Developers.',
    title: 'North Vizag Plotted Development',
    category: 'Gated Plotted Layout',
    location: 'North Visakhapatnam, AP',
    corridorFilter: 'North Visakhapatnam',
    plotSizeTier: 'Details Coming Soon',
    status: 'Ongoing',
    featured: true,
    heroImage: '/images/hero-plotted-layout.jpg',
    heroImageCaption: 'Illustrative visual — Representative residential plotted layout',
    isIllustrativeMedia: true,
    plotDimensionsSummary: 'Details Coming Soon',
    availablePlotSizes: 'Details Coming Soon',
    totalExtentNote: 'Details Coming Soon',
    priceDisplay: 'Details Coming Soon',
    shortIntro:
      'Explore a thoughtfully planned residential plotted development designed around organised spaces, convenient access and a well-considered layout.',
    overview: [
      'This page presents an editable sample layout profile for a residential plotted development concept in North Visakhapatnam. Confirmed extent, road widths, and engineering details will appear here once supplied by Grace SRK.',
      'Guided by Grace SRK’s planning approach, the layout structure emphasizes balanced internal roads, clear boundary marking, and open spaces intended for comfortable residential living.',
    ],
    layoutPlan: {
      status: 'Details Coming Soon',
      caption: 'Master layout plan will be published once official documentation is supplied.',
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
      verificationStatus: 'Details Coming Soon',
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
      regionSummary: 'North Visakhapatnam Corridor (Exact site coordinates pending confirmation)',
    },
    gallery: [
      {
        src: '/images/hero-plotted-layout.jpg',
        alt: 'Illustrative aerial view of a planned residential plotted layout near coastal hills',
        caption: 'Illustrative Visual: Aerial layout perspective showing internal avenues and open park zone',
        isIllustrative: true,
      },
      {
        src: '/images/layout-internal-avenue.jpg',
        alt: 'Illustrative wide paved internal layout road with planted avenue verges',
        caption: 'Illustrative Visual: Paved internal road corridor with boundary demarcation stones',
        isIllustrative: true,
      },
      {
        src: '/images/site-progress-earthworks.jpg',
        alt: 'Illustrative land development road sub-base grading and kerb installation',
        caption: 'Illustrative Visual: Road bed grading and kerbstone alignment stage',
        isIllustrative: true,
      },
    ],
    plotInventoryNote:
      'Plot numbers, verified dimensions, availability, and official pricing will be updated once project records are confirmed.',
    plots: [
      {
        plotNo: 'Pending Release',
        dimensions: 'Details Coming Soon',
        areaSqYds: 'Details Coming Soon',
        facing: 'Details Coming Soon',
        availability: 'Details Coming Soon',
        priceNote: 'Details Coming Soon',
      },
    ],
    whatsappInquiryText:
      'Hello Grace SRK, I would like verified project details for your North Vizag plotted development.',
  },
  {
    id: 'grace-srk-slot-02',
    slug: 'vizag-residential-layout',
    isSampleConcept: true,
    sampleNotice:
      'Sample Development Concept — Verified project details, plot sizes, approvals, and availability will be published here once supplied by Grace SRK Builders & Developers.',
    title: 'Vizag Residential Layout',
    category: 'Residential Plots',
    location: 'Coastal Visakhapatnam, AP',
    corridorFilter: 'Coastal Corridor',
    plotSizeTier: 'Details Coming Soon',
    status: 'Upcoming',
    featured: true,
    heroImage: '/images/vizag-corridor-aerial.jpg',
    heroImageCaption: 'Illustrative visual — Coastal valley corridor and residential layout setting',
    isIllustrativeMedia: true,
    plotDimensionsSummary: 'Details Coming Soon',
    availablePlotSizes: 'Details Coming Soon',
    totalExtentNote: 'Details Coming Soon',
    priceDisplay: 'Details Coming Soon',
    shortIntro:
      'Discover a residential layout concept focused on practical plot planning, accessible surroundings and a comfortable neighbourhood environment.',
    overview: [
      'This editable sample profile outlines an upcoming residential layout concept in Visakhapatnam. Early enquiries allow prospective buyers to receive verified updates once planning progresses.',
      'All plot dimensions, layout plans, and statutory approval numbers will be added directly upon official confirmation.',
    ],
    layoutPlan: {
      status: 'Details Coming Soon',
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
      verificationStatus: 'Details Coming Soon',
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
      regionSummary: 'Visakhapatnam Coastal Corridor (Site coordinates pending confirmation)',
    },
    gallery: [
      {
        src: '/images/vizag-corridor-aerial.jpg',
        alt: 'Illustrative aerial perspective of coastal highway corridor and land layout',
        caption: 'Illustrative Visual: Regional corridor setting along coastal hills',
        isIllustrative: true,
      },
      {
        src: '/images/layout-entrance-portal.jpg',
        alt: 'Illustrative contemporary stone and concrete layout entrance portal',
        caption: 'Illustrative Visual: Architectural approach & stone perimeter concept',
        isIllustrative: true,
      },
      {
        src: '/images/land-surveying.jpg',
        alt: 'Land surveying total station instrument along coastal terrain',
        caption: 'Reference Photo: Topographical and boundary field surveying (CC BY 4.0)',
        isIllustrative: false,
      },
    ],
    plotInventoryNote:
      'Plot availability and exact dimensions will open once layout planning is finalized.',
    plots: [
      {
        plotNo: 'Pending Release',
        dimensions: 'Details Coming Soon',
        areaSqYds: 'Details Coming Soon',
        facing: 'Details Coming Soon',
        availability: 'Details Coming Soon',
        priceNote: 'Details Coming Soon',
      },
    ],
    whatsappInquiryText:
      'Hello Grace SRK, please share updates regarding upcoming Vizag Residential Layout details once finalized.',
  },
  {
    id: 'grace-srk-slot-03',
    slug: 'suburban-residential-development',
    isSampleConcept: true,
    sampleNotice:
      'Sample Development Concept — Verified project details, plot sizes, approvals, and availability will be published here once supplied by Grace SRK Builders & Developers.',
    title: 'Suburban Residential Development',
    category: 'Coastal Corridor Land',
    location: 'Suburban Visakhapatnam, AP',
    corridorFilter: 'Suburban Visakhapatnam',
    plotSizeTier: 'Details Coming Soon',
    status: 'Completed',
    featured: true,
    heroImage: '/images/layout-internal-avenue.jpg',
    heroImageCaption: 'Illustrative visual — Planned internal concrete avenue and demarcated plots',
    isIllustrativeMedia: true,
    plotDimensionsSummary: 'Details Coming Soon',
    availablePlotSizes: 'Details Coming Soon',
    totalExtentNote: 'Details Coming Soon',
    priceDisplay: 'Details Coming Soon',
    shortIntro:
      'Explore a planned residential development concept featuring organised internal roads, clearly defined plots and thoughtfully considered infrastructure.',
    overview: [
      'This editable sample profile highlights Grace SRK’s layout approach—focusing on clean internal roadways, open green spaces, and clearly demarcated residential parcels.',
      'Verified project photography, official approval references, and unit availability can be populated directly in this data record.',
    ],
    layoutPlan: {
      status: 'Details Coming Soon',
      caption: 'Master layout drawing will be published upon verification.',
      dimensionsNote: 'Exact plot measurements reflect approved layout drawings once supplied.',
    },
    amenities: [
      'Organised internal avenue network',
      'Landscaped park & open-space design',
      'Gated perimeter layout concept',
      'Clear plot corner demarcation',
    ],
    infrastructureDetails: [
      {
        title: 'Internal Road Carriageway',
        specification: 'Details Coming Soon — road specifications pending project confirmation.',
      },
      {
        title: 'Community Open Space',
        specification: 'Details Coming Soon — park and landscape specifications pending confirmation.',
      },
    ],
    approvalDetails: {
      authority: 'Details Coming Soon',
      verificationStatus: 'Details Coming Soon',
      approvalNumber: null,
      note: 'Final regulatory approval details are displayed only once verified.',
    },
    locationConnectivity: [
      {
        label: 'Primary Market',
        detail: 'Visakhapatnam Suburban Region, Andhra Pradesh',
        verified: true,
      },
      {
        label: 'Verified Landmarks',
        detail: 'Details Coming Soon — surrounding access details pending confirmation',
        verified: false,
      },
    ],
    mapIntegration: {
      latitude: null,
      longitude: null,
      googleMapsEmbedUrl: null,
      regionSummary: 'Suburban Visakhapatnam (Exact coordinates pending site entry)',
    },
    gallery: [
      {
        src: '/images/layout-internal-avenue.jpg',
        alt: 'Illustrative paved residential layout avenue road',
        caption: 'Illustrative Visual: Internal concrete road and kerb finish',
        isIllustrative: true,
      },
      {
        src: '/images/layout-green-park.jpg',
        alt: 'Illustrative landscaped green community park with stone pergola',
        caption: 'Illustrative Visual: Landscaped park & pedestrian stone walkway',
        isIllustrative: true,
      },
      {
        src: '/images/layout-entrance-portal.jpg',
        alt: 'Illustrative stone and concrete entrance portal',
        caption: 'Illustrative Visual: Architectural entrance structure concept',
        isIllustrative: true,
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
      },
      {
        beforeImageUrl: '/images/suburban-before-park.jpg',
        afterImageUrl: '/images/suburban-after-park.jpg',
        beforeLabel: 'Before Development',
        afterLabel: 'After Development',
        caption:
          'Earth-graded roadside parcel transformed into a paved residential street with landscaped green park and pedestrian walkway.',
      },
    ],
    plotInventoryNote:
      'Unit schedule details will be populated upon verification.',
    plots: [
      {
        plotNo: 'Pending Release',
        dimensions: 'Details Coming Soon',
        areaSqYds: 'Details Coming Soon',
        facing: 'Details Coming Soon',
        availability: 'Details Coming Soon',
        priceNote: 'Details Coming Soon',
      },
    ],
    whatsappInquiryText:
      'Hello Grace SRK, I would like information on your residential plotted developments in Visakhapatnam.',
  },
];

export const projectCorridors = Array.from(new Set(projectsData.map((p) => p.corridorFilter)));
export const projectCategories: PropertyCategory[] = [
  'Residential Plots',
  'Gated Plotted Layouts',
  'Land Development',
  'Commercial Plots',
  'Other',
  'Gated Plotted Layout',
  'Coastal Corridor Land',
];
export const projectStatuses: ProjectStatus[] = ['Ongoing', 'Upcoming', 'Completed', 'Sold Out'];
export const plotSizeTiers = [
  'Under 200 Sq. Yds.',
  '200 – 300 Sq. Yds.',
  '300+ Sq. Yds.',
  'Details Coming Soon',
] as const;
