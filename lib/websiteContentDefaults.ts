import {
  DEFAULT_OFFICE_LAT,
  DEFAULT_OFFICE_LNG,
  DEFAULT_OFFICE_MAPS_URL,
} from './officeLocation.js';

export type FocusIconKey = 'compass' | 'layers' | 'shield' | 'users';
export type AlbumIconKey = 'building' | 'layers' | 'compass' | 'map';

export interface LeadershipStatItem {
  label: string;
  value: string;
}

export interface AboutFocusCardItem {
  iconKey: FocusIconKey;
  title: string;
  text: string;
}

export interface AboutCoreValueItem {
  code: string;
  title: string;
  description: string;
}

export interface AboutAlbumCategoryItem {
  id: string;
  label: string;
  subtitle: string;
  iconKey: AlbumIconKey;
  subCategories: string[];
}

export interface AboutAlbumPhotoItem {
  id: string;
  src: string;
  title: string;
  caption: string;
  mainCategoryId: string;
  subCategory: string | null;
}

export interface AboutOldLandItem {
  id: string;
  imageUrl: string;
  brochureUrl: string;
  brochureName?: string;
  location: string;
}

export interface LandPillarItem {
  code: string;
  title: string;
  description: string;
  image: string;
  caption: string;
}

export interface JoinTrackItem {
  id: string;
  code: string;
  title: string;
  status: 'Configurable — Confirm Directly' | 'Active';
  summary: string;
  suitableFor: string[];
  verifiedBenefitsNote: string;
}

export interface EarthPinLabelItem {
  propertyId: string;
  label: string;
}

export interface CommissionEmployeeItem {
  id: string;
  sNo: string;
  name: string;
}

export interface CommissionCadreStepItem {
  id: string;
  sNo: string;
  cadre: string;
  employees: CommissionEmployeeItem[];
}

export interface WebsiteSettingsShape {
  home: {
    heroLocationLabel: string;
    heroHeadlineTe: string;
    heroHeadlineEn: string;
    heroSupportingText: string;
    heroBgImage: string;
    heroScrollLabel: string;
    heroPrimaryCtaLabel: string;
    heroPrimaryCtaLink: string;
    heroSecondaryCtaLabel: string;
    heroSecondaryCtaLink: string;
    heroGallery: { url: string; alt: string; caption: string }[];
    featuredPropertyIds: string[];
    companyIntroEyebrow: string;
    companyIntroHeading: string;
    companyIntroText: string;
    showcaseEyebrow: string;
    showcaseHighlightSingular: string;
    showcaseHighlightPlural: string;
    showcaseSuffix: string;
    earthBadgeLabel: string;
    earthLocationsLabel: string;
    earthHintText: string;
    earthLoadButtonPrefix: string;
    earthBackButtonLabel: string;
    earthDetailsButtonLabel: string;
    earthExploreBelowLabel: string;
    earthPinLabels: EarthPinLabelItem[];
    officeEyebrow: string;
    officeHeading: string;
    officeBadgeLabel: string;
    footerDarkDescription: string;
    footerLightDescription: string;
    footerComplianceNote: string;
  };
  about: {
    eyebrow: string;
    headline: string;
    introParagraph: string;
    secondaryParagraph: string;
    heroImage: string;
    heroImageCaption: string;
    visionTitle: string;
    visionText: string;
    missionTitle: string;
    missionText: string;
    leadershipBgImage: string;
    leadershipPortraitImage: string;
    leadershipFounderName: string;
    leadershipRoleLabel: string;
    leadershipBadge: string;
    leadershipEyebrow: string;
    leadershipHeading: string;
    leadershipOrganization: string;
    leadershipQuote: string;
    leadershipBioParagraph1: string;
    leadershipBioParagraph2: string;
    leadershipStats: LeadershipStatItem[];
    leadershipFootnote: string;
    focusEyebrow: string;
    focusTitle: string;
    focusSubtitle: string;
    focusCards: AboutFocusCardItem[];
    valuesEyebrow: string;
    valuesTitle: string;
    valuesSubtitle: string;
    coreValues: AboutCoreValueItem[];
    ctaHeadline: string;
    ctaBody: string;
    oldLandsEyebrow: string;
    oldLandsTitle: string;
    oldLandsSubtitle: string;
    oldLandsConfigured: boolean;
    oldLands: AboutOldLandItem[];
    albumEyebrow: string;
    albumTitle: string;
    albumSubtitle: string;
    albumCategories: AboutAlbumCategoryItem[];
    albumPhotos: AboutAlbumPhotoItem[];
  };
  contact: {
    phone: string | null;
    alternatePhone: string | null;
    email: string | null;
    officeAddress: string | null;
    officeHours: string;
    whatsappNumber: string | null;
    whatsappDefaultMessage: string;
    googleMapsEmbedUrl: string | null;
    googleMapsDirectionsUrl: string | null;
    officeLat?: number | null;
    officeLng?: number | null;
    callEnabled: boolean;
    callDisabledTitle: string;
    callDisabledMessage: string;
    socialLinks: {
      platform: 'LinkedIn' | 'Instagram' | 'Facebook' | 'YouTube';
      url: string | null;
    }[];
    pageEyebrow: string;
    pageHeading: string;
    pageSubtitle: string;
    formHeading: string;
    deskEyebrow: string;
    deskHeading: string;
  };
  join: {
    eyebrow: string;
    headline: string;
    supportingText: string;
    isApplicationsOpen: boolean;
    tracks: JoinTrackItem[];
    rulesHeading: string;
    rulesConfigured: boolean;
    rulesItems: string[];
    commissionSubheading: string;
    commissionHeading: string;
    commissionStepsConfigured: boolean;
    commissionSteps: CommissionCadreStepItem[];
  };
  brand: {
    legalName: string;
    shortName: string;
    tagline: string;
    primaryMarket: string;
    state: string;
    foundedYearNote: string;
  };
  pages: {
    propertiesEyebrow: string;
    propertiesTitle: string;
    propertiesSubtitle: string;
    landEyebrow: string;
    landTitle: string;
    landSubtitle: string;
    landPillars: LandPillarItem[];
    landCtaTitle: string;
    galleryEyebrow: string;
    galleryTitle: string;
    gallerySubtitle: string;
  };
}

export const DEFAULT_HOME_HERO_BG = '/images/hero-sunrise-clouds.jpg';

const LEGACY_HOME_HERO_SUFFIXES = [
  '/assets/hero-coastal-valley.png',
  'hero-coastal-valley.webp',
];

export function resolveHomeHeroBgImage(raw?: string | null): string {
  const val = String(raw || '').trim();
  if (!val) return DEFAULT_HOME_HERO_BG;
  if (LEGACY_HOME_HERO_SUFFIXES.some((s) => val === s || val.endsWith(s))) {
    return DEFAULT_HOME_HERO_BG;
  }
  return val;
}

export const DEFAULT_LEADERSHIP_STATS: LeadershipStatItem[] = [
  { label: 'Focus Area', value: 'Plotted Layouts' },
  { label: 'Approach', value: 'Site-First Planning' },
  { label: 'Primary Market', value: 'Visakhapatnam' },
];

export const DEFAULT_ABOUT_FOCUS_CARDS: AboutFocusCardItem[] = [
  {
    iconKey: 'compass',
    title: 'Corridor Evaluation',
    text: 'Studying road links, neighborhood development, and site topography in Visakhapatnam.',
  },
  {
    iconKey: 'layers',
    title: 'Layout Geometry',
    text: 'Efficient plot proportions, usable dimensions, and clean avenue circulation.',
  },
  {
    iconKey: 'shield',
    title: 'Documentation Clarity',
    text: 'Publishing verified approvals and clear site boundaries rather than vague assertions.',
  },
  {
    iconKey: 'users',
    title: 'Customer Guidance',
    text: 'On-site layout walkthroughs and responsive enquiry coordination for plot buyers.',
  },
];

export const DEFAULT_ABOUT_CORE_VALUES: AboutCoreValueItem[] = [
  {
    code: '01',
    title: 'Clarity Before Commitment',
    description:
      'Every buyer deserves clear layout drawings, honest plot measurements, and verified approval status before making a decision.',
  },
  {
    code: '02',
    title: 'Site-First Engineering Discipline',
    description:
      'Careful grading, internal road widths, kerb demarcation, and drainage considerations shape usable, lasting communities.',
  },
  {
    code: '03',
    title: 'Respect for Visakhapatnam’s Context',
    description:
      'We evaluate corridors across Visakhapatnam with attention to real road connectivity, topography, and residential suitability.',
  },
  {
    code: '04',
    title: 'Direct, Accountable Relationships',
    description:
      'Straightforward enquiries, guided site visits, and clear point-of-contact communication from first inspection onward.',
  },
];

export const DEFAULT_ALBUM_CATEGORIES: AboutAlbumCategoryItem[] = [
  {
    id: 'office',
    label: 'Office Photos',
    subtitle: 'Reception, consultation & planning studio',
    iconKey: 'building',
    subCategories: ['Reception & Lounge', 'Client Consultation', 'Planning Studio'],
  },
  {
    id: 'developments',
    label: 'Layout Developments',
    subtitle: 'Internal roads, avenues, parks & portals',
    iconKey: 'layers',
    subCategories: ['Internal Roads & Avenues', 'Parks & Entrance Portals'],
  },
  {
    id: 'engineering',
    label: 'Site Engineering & Survey',
    subtitle: 'Sub-base earthworks, grading & survey marking',
    iconKey: 'compass',
    subCategories: [],
  },
  {
    id: 'locations',
    label: 'Visakhapatnam Corridors',
    subtitle: 'Coastal & Eastern Ghats regional perspectives',
    iconKey: 'map',
    subCategories: [],
  },
];

export const DEFAULT_ALBUM_PHOTOS: AboutAlbumPhotoItem[] = [
  {
    id: 'about-office-1',
    src: '/images/office-reception.jpg',
    title: 'Corporate Reception & Visitor Desk',
    caption:
      'Welcoming main reception space in natural daylight where visitors check in for layout briefings and site coordination.',
    mainCategoryId: 'office',
    subCategory: 'Reception & Lounge',
  },
  {
    id: 'about-office-2',
    src: '/images/office-consultation.jpg',
    title: 'Buyer Consultation & Briefing Room',
    caption:
      'Dedicated conference room for walking plot buyers through master plans, road dimensions, and boundary orientation.',
    mainCategoryId: 'office',
    subCategory: 'Client Consultation',
  },
  {
    id: 'about-office-3',
    src: '/images/office-planning-desk.jpg',
    title: 'Engineering & Layout Planning Desk',
    caption:
      'Civil planning workspace equipped with surveyed parcel drawings, contour maps, and internal road blueprints.',
    mainCategoryId: 'office',
    subCategory: 'Planning Studio',
  },
  {
    id: 'about-office-4',
    src: '/images/contact-architectural-header.webp',
    title: 'Master Circulation & Plot Study',
    caption:
      'Architectural blueprint study illustrating block geometry, avenue road widths, and residential plot zoning.',
    mainCategoryId: 'office',
    subCategory: 'Planning Studio',
  },
  {
    id: 'about-dev-1',
    src: '/images/hero-plotted-layout.jpg',
    title: 'Planned Plotted Layout Panorama',
    caption:
      'Grid-aligned internal roads, corner plot demarcation, and central landscaped open spaces set against hills.',
    mainCategoryId: 'developments',
    subCategory: 'Internal Roads & Avenues',
  },
  {
    id: 'about-dev-2',
    src: '/images/layout-internal-avenue.jpg',
    title: 'Concrete Internal Avenue & Kerbs',
    caption:
      'Paved residential carriageways with precast kerbs, plantation strips, and crisp plot boundary pegs.',
    mainCategoryId: 'developments',
    subCategory: 'Internal Roads & Avenues',
  },
  {
    id: 'about-dev-3',
    src: '/images/road-paving-infra.jpg',
    title: 'All-Weather Roadway Execution',
    caption:
      'Heavy-duty carriageway laying and surfacing across primary layout entrance avenues.',
    mainCategoryId: 'developments',
    subCategory: 'Internal Roads & Avenues',
  },
  {
    id: 'about-dev-4',
    src: '/images/layout-entrance-portal.jpg',
    title: 'Gated Community Entrance Portal',
    caption:
      'Stone and architectural concrete entry gate structure built for structured vehicular and pedestrian access.',
    mainCategoryId: 'developments',
    subCategory: 'Parks & Entrance Portals',
  },
  {
    id: 'about-dev-5',
    src: '/images/layout-green-park.jpg',
    title: 'Landscaped Park & Stone Walkway',
    caption:
      'Open green recreation zones featuring turf lawns, mature avenue trees, and shaded pergola seating.',
    mainCategoryId: 'developments',
    subCategory: 'Parks & Entrance Portals',
  },
  {
    id: 'about-eng-1',
    src: '/images/site-progress-earthworks.jpg',
    title: 'Site Grading & Sub-Base Works',
    caption:
      'Compacted red-earth sub-base road formation and ground-level survey marking prior to surfacing.',
    mainCategoryId: 'engineering',
    subCategory: null,
  },
  {
    id: 'about-eng-2',
    src: '/images/land-surveying.jpg',
    title: 'Precision Total Station Surveying',
    caption:
      'Field survey instrumentation establishing accurate contours, corner points, and boundary benchmarks.',
    mainCategoryId: 'engineering',
    subCategory: null,
  },
  {
    id: 'about-eng-3',
    src: '/images/vizag-corridor-aerial.jpg',
    title: 'Suburban Layout Expansion Corridor',
    caption:
      'Developing residential belts positioned near arterial Visakhapatnam road links.',
    mainCategoryId: 'engineering',
    subCategory: null,
  },
  {
    id: 'about-loc-1',
    src: '/images/vizag-coast-aerial.jpg',
    title: 'Visakhapatnam Coastline Perspective',
    caption:
      'Aerial view across Rushikonda and Visakhapatnam’s coastal residential corridor.',
    mainCategoryId: 'locations',
    subCategory: null,
  },
  {
    id: 'about-loc-2',
    src: '/images/vizag-hills-aerial.jpg',
    title: 'Eastern Ghats & City Growth Basin',
    caption:
      'Broad landscape framing Visakhapatnam’s foothills and emerging residential destinations.',
    mainCategoryId: 'locations',
    subCategory: null,
  },
  {
    id: 'about-loc-3',
    src: '/images/golden-coastal-valley-development.png',
    title: 'Coastal Corridor Sunset Outlook',
    caption:
      'Sunlight over Visakhapatnam’s coastal valley corridor and planned residential pockets.',
    mainCategoryId: 'locations',
    subCategory: null,
  },
];

export const DEFAULT_LAND_PILLARS: LandPillarItem[] = [
  {
    code: '01',
    title: 'Land Development Philosophy',
    description:
      'Well-planned land precedes durable homes. Our land development philosophy begins with respecting natural terrain, practical orientation, and long-term neighborhood usability rather than maximizing dense parcel count.',
    image: '/images/hero-plotted-layout.jpg',
    caption: 'Balanced avenue layout with integrated open space',
  },
  {
    code: '02',
    title: 'Location Selection & Surveying',
    description:
      'Every prospective site is evaluated for corridor access around Visakhapatnam, legal boundary clarity, and topographical contour lines through field surveying before layout design commences.',
    image: '/images/land-surveying.jpg',
    caption: 'Real Reference Photography · Total station coastal field surveying (CC BY 4.0)',
  },
  {
    code: '03',
    title: 'Layout Planning & Site Development',
    description:
      'Internal street widths, corner turning radii, plot proportions, and open park allocations are organized cleanly on paper and translated onto the ground through disciplined earthwork grading and kerbstones.',
    image: '/images/site-progress-earthworks.jpg',
    caption: 'Road sub-base grading, kerbs, and plot survey pegs',
  },
  {
    code: '04',
    title: 'Infrastructure & Execution',
    description:
      'Planned internal carriageways, roadside verges, perimeter walls, and stormwater drainage paths form the visible backbone of a finished plotted layout. Specific materials and widths are documented per project.',
    image: '/images/layout-internal-avenue.jpg',
    caption: 'Finished concrete internal avenue and demarcated plots',
  },
];

export const DEFAULT_JOIN_TRACKS: JoinTrackItem[] = [
  {
    id: 'channel-partner',
    code: '01',
    title: 'Channel Partner Enquiries',
    status: 'Configurable — Confirm Directly',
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
    status: 'Configurable — Confirm Directly',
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
    status: 'Configurable — Confirm Directly',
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
    status: 'Configurable — Confirm Directly',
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

export const DEFAULT_JOIN_RULES: string[] = [
  'Attend the office meeting every Wednesday evening.',
  'Be on time and try to come in as many days of the week as possible.',
  'Work together with others and build a strong team.',
  'Be respectful and honest with everyone.',
  'Always try your best and give 100% effort.',
];

export const DEFAULT_ABOUT_OLD_LANDS: AboutOldLandItem[] = [
  {
    id: 'old-land-1',
    imageUrl: '/images/hero-plotted-layout.jpg',
    brochureUrl: '/brochures/sample-old-land-brochure.pdf',
    brochureName: 'Grace-SRK-Legacy-Old-Land-Brochure.pdf',
    location: 'Madhurawada – Anandapuram Corridor, Visakhapatnam',
  },
];

export const DEFAULT_COMMISSION_STEPS: CommissionCadreStepItem[] = [
  {
    id: 'cadre-1',
    sNo: '1',
    cadre: 'SALES MANAGER (S.M)',
    employees: [
      { id: 'emp-sm-1', sNo: '1', name: 'CH.SURESH' },
      { id: 'emp-sm-2', sNo: '2', name: 'K.CHINNA RAO' },
      { id: 'emp-sm-3', sNo: '3', name: 'MOHAMMED YASEEN' },
      { id: 'emp-sm-4', sNo: '4', name: 'S.APPARAO' },
      { id: 'emp-sm-5', sNo: '5', name: 'CH.KONDA BABU' },
      { id: 'emp-sm-6', sNo: '6', name: 'M.CHINAVEERAIAH' },
      { id: 'emp-sm-7', sNo: '7', name: 'S.APPALANARASAMMA' },
      { id: 'emp-sm-8', sNo: '8', name: 'A.BHANU' },
      { id: 'emp-sm-9', sNo: '9', name: 'G.V RAMAKRISHNA' },
      { id: 'emp-sm-10', sNo: '10', name: 'K.CHINNA RAO' },
      { id: 'emp-sm-11', sNo: '11', name: 'A.BHANU' },
      { id: 'emp-sm-12', sNo: '12', name: 'SAGAR' },
      { id: 'emp-sm-13', sNo: '13', name: 'V.N.DHANUNJAYA RAO' },
      { id: 'emp-sm-14', sNo: '14', name: 'K.ARUNA KUMARI' },
      { id: 'emp-sm-15', sNo: '15', name: 'HEMA' },
      { id: 'emp-sm-16', sNo: '16', name: 'BHARATI' },
      { id: 'emp-sm-17', sNo: '17', name: 'BEGUM' },
      { id: 'emp-sm-18', sNo: '18', name: 'POLIPILLI' },
      { id: 'emp-sm-19', sNo: '19', name: 'LOKESH' },
      { id: 'emp-sm-20', sNo: '20', name: 'DEEVENA' },
      { id: 'emp-sm-21', sNo: '21', name: 'P.VENKATA RAMANA' },
      { id: 'emp-sm-22', sNo: '22', name: 'N.VARALAKSHMI' },
      { id: 'emp-sm-23', sNo: '23', name: 'POORNIMA' },
      { id: 'emp-sm-24', sNo: '24', name: 'BHAGYA' },
      { id: 'emp-sm-25', sNo: '25', name: 'VENUGOPAL' },
      { id: 'emp-sm-26', sNo: '26', name: 'DHANA' },
      { id: 'emp-sm-27', sNo: '27', name: 'RAMANI' },
      { id: 'emp-sm-28', sNo: '28', name: 'LATHA' },
      { id: 'emp-sm-29', sNo: '29', name: 'SRI LAKSHMI' },
      { id: 'emp-sm-30', sNo: '30', name: 'V.S.V RAMA RAO' },
      { id: 'emp-sm-31', sNo: '31', name: 'U.SRINIVAS' },
      { id: 'emp-sm-32', sNo: '32', name: 'JYOTHI KUMAR' },
    ],
  },
  { id: 'cadre-2', sNo: '2', cadre: 'MARKETING EXECUTIVE (M.E)', employees: [] },
  { id: 'cadre-3', sNo: '3', cadre: 'ASST. GENERAL MANAGER (A.G.M)', employees: [] },
  {
    id: 'cadre-4',
    sNo: '4',
    cadre: 'GENERAL MANAGER (G.M)',
    employees: [
      { id: 'emp-gm-1', sNo: '1', name: 'M.TATA RAO' },
    ],
  },
  { id: 'cadre-5', sNo: '5', cadre: 'SENIOR GENERAL MANAGER (S.G.M)', employees: [] },
  { id: 'cadre-6', sNo: '6', cadre: 'PROJECT DIRECTOR (P.D)', employees: [] },
  {
    id: 'cadre-7',
    sNo: '7',
    cadre: 'SENIOR PROJECT DIRECTOR (S.P.D)',
    employees: [
      { id: 'emp-spd-1', sNo: '1', name: 'A.KIRAN RAJU' },
      { id: 'emp-spd-2', sNo: '2', name: 'K.PRAKASH' },
      { id: 'emp-spd-3', sNo: '3', name: 'SK.IBRAHIM KHALIL' },
      { id: 'emp-spd-4', sNo: '4', name: 'M.A RAHMAN' },
    ],
  },
  {
    id: 'cadre-8',
    sNo: '8',
    cadre: 'EXECUTIVE DIRECTOR (E.D)',
    employees: [
      { id: 'emp-ed-1', sNo: '1', name: 'A.RAMU' },
      { id: 'emp-ed-2', sNo: '2', name: 'D.PREM KUMAR' },
      { id: 'emp-ed-3', sNo: '3', name: 'G.N MURTHY' },
      { id: 'emp-ed-4', sNo: '4', name: 'V.VENKATA RAO' },
      { id: 'emp-ed-5', sNo: '5', name: 'K.RAMARAO' },
    ],
  },
];

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettingsShape = {
  home: {
    heroLocationLabel: 'Visakhapatnam, Andhra Pradesh',
    heroHeadlineTe: 'మీకు Land కావాలా? మీ ఆశలకు సరైన స్థలం ఇక్కడే!',
    heroHeadlineEn: 'Looking for Land? Here is the right place for your dreams!',
    heroSupportingText:
      'Discover thoughtfully planned plots and residential layouts in Visakhapatnam. Find the right space for your future with Grace SRK Builders & Developers.',
    heroBgImage: DEFAULT_HOME_HERO_BG,
    heroScrollLabel: 'Scroll to Explore',
    heroPrimaryCtaLabel: 'Explore Properties',
    heroPrimaryCtaLink: '/properties',
    heroSecondaryCtaLabel: 'Schedule a Site Visit',
    heroSecondaryCtaLink: '/contact?intent=site-visit',
    heroGallery: [],
    featuredPropertyIds: [],
    companyIntroEyebrow: 'Grace SRK Builders & Developers',
    companyIntroHeading: 'Creating Better Spaces.',
    companyIntroText:
      'A Visakhapatnam land-development firm focused on organized residential plots, practical road geometry, and transparent documentation—built for lasting livability.',
    showcaseEyebrow: 'Visakhapatnam Land Showcase',
    showcaseHighlightSingular: 'Land Horizon',
    showcaseHighlightPlural: 'Land Horizons',
    showcaseSuffix: 'Across Vizag',
    earthBadgeLabel: 'Live 3D Earth · Cesium Satellite',
    earthLocationsLabel: 'Visakhapatnam Locations',
    earthHintText: 'Drag to orbit · Scroll down to continue · Click pins',
    earthLoadButtonPrefix: 'Load',
    earthBackButtonLabel: 'Back to Sky',
    earthDetailsButtonLabel: 'Details',
    earthExploreBelowLabel: 'Explore GRACE SRK Below',
    earthPinLabels: [],
    officeEyebrow: 'Visakhapatnam Presence',
    officeHeading: 'Visakhapatnam Office Location',
    officeBadgeLabel: '',
    footerDarkDescription: 'Geospatial 3D Real-Estate & Survey-Led Residential Layouts.',
    footerLightDescription:
      'Plotted developments, planned residential layouts, and disciplined land development focused on Visakhapatnam, Andhra Pradesh.',
    footerComplianceNote:
      'Visakhapatnam, Andhra Pradesh · Verified project details & approvals published only upon confirmation.',
  },
  about: {
    eyebrow: 'About Grace SRK',
    headline: 'Developing Land With Vision and Purpose.',
    introParagraph:
      'Grace SRK Builders & Developers is dedicated to plotted land developments and planned residential layouts across Visakhapatnam, Andhra Pradesh.',
    secondaryParagraph:
      'We focus on thoughtful site planning, practical infrastructure design, and straightforward communication with landowners, homebuilders, and plot buyers.',
    heroImage: '/images/layout-entrance-portal.jpg',
    heroImageCaption: 'Illustrative Visual · Architectural perimeter and gated entrance concept',
    visionTitle: 'Trusted Plotted Foundations Across Visakhapatnam',
    visionText:
      'To establish Grace SRK as a dependable, design-conscious name in land development—where organized layouts, enduring infrastructure, and transparent practices give families and property buyers clarity for generations.',
    missionTitle: 'Disciplined Site Planning & Honest Execution',
    missionText:
      'To identify promising residential corridors, execute well-structured layout planning with clear internal roads and open spaces, verify statutory documentation diligently, and support every enquiry with responsive, factual guidance.',
    leadershipBgImage: '/images/about-leadership-bg.jpg',
    leadershipPortraitImage: '/images/about-leadership-portrait.jpg',
    leadershipFounderName: 'Founder Name',
    leadershipRoleLabel: 'Founder & Managing Director',
    leadershipBadge: '',
    leadershipEyebrow: 'Leadership & Perspective',
    leadershipHeading: 'Founder & Managing Director',
    leadershipOrganization: 'Grace SRK Builders & Developers · Visakhapatnam',
    leadershipQuote:
      'Real estate is never just about land parcels—it is about earning trust through careful planning, honest communication, and lasting value for every family.',
    leadershipBioParagraph1:
      "This is placeholder biography text prepared for previewing the leadership layout. Replace this paragraph with the founder's background, journey into real estate and plotted land development, and hands-on role guiding projects across Visakhapatnam.",
    leadershipBioParagraph2:
      'Dedicated to disciplined site evaluation, transparent documentation practices, and well-organized residential infrastructure, our leadership focuses on long-term relationships with landowners, homebuilders, and plot buyers—from initial corridor assessment through on-site walkthroughs and final handover.',
    leadershipStats: DEFAULT_LEADERSHIP_STATS,
    leadershipFootnote:
      'Placeholder profile copy shown for design preview — update with the final name and verified biography when ready.',
    focusEyebrow: 'Business Focus',
    focusTitle: 'Focused Exclusively on Land & Planned Layouts.',
    focusSubtitle:
      'Every site decision is shaped around how residents will eventually build, move, and live within the layout.',
    focusCards: DEFAULT_ABOUT_FOCUS_CARDS,
    valuesEyebrow: 'Principles',
    valuesTitle: 'Core Values & Customer Commitment',
    valuesSubtitle:
      'Why discerning plot buyers consider Grace SRK when evaluating land in Vizag.',
    coreValues: DEFAULT_ABOUT_CORE_VALUES,
    ctaHeadline: 'Looking for the Right Plot?',
    ctaBody:
      'Connect with Grace SRK to explore our developments and find out more about available plots in Visakhapatnam.',
    oldLandsEyebrow: 'Legacy Land Archive',
    oldLandsTitle: 'Old Lands',
    oldLandsSubtitle:
      'Completed legacy land parcels shared for reference with site photographs, location details, and downloadable PDF brochures.',
    oldLandsConfigured: false,
    oldLands: DEFAULT_ABOUT_OLD_LANDS,
    albumEyebrow: 'Photo Albums',
    albumTitle: 'Office & Development Album Collection',
    albumSubtitle:
      'Explore organized photo albums spanning our Visakhapatnam workspace, planned layout infrastructure, and regional corridors by main category and sub-category.',
    albumCategories: DEFAULT_ALBUM_CATEGORIES,
    albumPhotos: DEFAULT_ALBUM_PHOTOS,
  },
  contact: {
    phone: null,
    alternatePhone: null,
    email: null,
    officeAddress: null,
    officeHours: 'By appointment — Visakhapatnam',
    whatsappNumber: null,
    whatsappDefaultMessage:
      'Hello Grace SRK, I am interested in learning more about your plotted development projects in Vizag. Please share the details.',
    googleMapsEmbedUrl: null,
    googleMapsDirectionsUrl: DEFAULT_OFFICE_MAPS_URL,
    officeLat: DEFAULT_OFFICE_LAT,
    officeLng: DEFAULT_OFFICE_LNG,
    callEnabled: true,
    callDisabledTitle: 'Sorry, phone calling is currently disabled.',
    callDisabledMessage: 'Please send us a WhatsApp message and we will respond as soon as possible.',
    socialLinks: [
      { platform: 'LinkedIn', url: null },
      { platform: 'YouTube', url: null },
      { platform: 'Facebook', url: null },
      { platform: 'Instagram', url: null },
    ],
    pageEyebrow: 'Enquiries & Site Visits',
    pageHeading: "Let's Find the Right Opportunity Together.",
    pageSubtitle:
      'Reach out for plot specifications, layout documentation updates, pricing requests, or to schedule a guided site visit across Visakhapatnam developments.',
    formHeading: 'Send an Enquiry or Site Visit Request',
    deskEyebrow: 'Office & Direct Desk',
    deskHeading: 'Grace SRK Contact Information',
  },
  join: {
    eyebrow: 'Collaborate & Connect',
    headline: 'Grow With Grace SRK.',
    supportingText:
      'Connect with Grace SRK and explore opportunities to build meaningful relationships in land development across Visakhapatnam.',
    isApplicationsOpen: true,
    tracks: DEFAULT_JOIN_TRACKS,
    rulesHeading: 'Rules & Regulations',
    rulesConfigured: false,
    rulesItems: DEFAULT_JOIN_RULES,
    commissionSubheading: 'GRACE SRK BUILDERS AND DEVELOPERS',
    commissionHeading: 'COMMISSION STRUCTURE',
    commissionStepsConfigured: false,
    commissionSteps: DEFAULT_COMMISSION_STEPS,
  },
  brand: {
    legalName: 'Grace SRK Builders & Developers',
    shortName: 'GRACE SRK',
    tagline: 'Building Better Tomorrow',
    primaryMarket: 'Visakhapatnam (Vizag)',
    state: 'Andhra Pradesh, India',
    foundedYearNote: 'Visakhapatnam, Andhra Pradesh',
  },
  pages: {
    propertiesEyebrow: 'Visakhapatnam Portfolio · Plots & Planned Layouts',
    propertiesTitle: 'Land & Plotted Properties',
    propertiesSubtitle:
      'Explore residential plots, planned layouts, and upcoming land developments across Visakhapatnam growth corridors. Every project page houses layout specifications, plot availability, and approval status.',
    landEyebrow: 'Land Development Practice',
    landTitle: 'Building the Foundation for Better Communities.',
    landSubtitle:
      'A structured overview of how Grace SRK approaches land identification, layout planning, site development, and customer transparency across Visakhapatnam projects.',
    landPillars: DEFAULT_LAND_PILLARS,
    landCtaTitle: 'Inspect Verified Project Specifications Directly',
    galleryEyebrow: 'Visual Archive',
    galleryTitle: 'Land, Infrastructure & Location Gallery',
    gallerySubtitle:
      'Explore Visakhapatnam growth corridors, civil infrastructure progress, and planned residential layout views across our development practice.',
  },
};

function nonEmptyArray<T>(val: unknown, fallback: T[]): T[] {
  return Array.isArray(val) && val.length > 0 ? (val as T[]) : fallback.map((x) => ({ ...x }));
}

export function mergeWebsiteSettings(raw?: Partial<WebsiteSettingsShape> | null): WebsiteSettingsShape {
  const r = (raw || {}) as Partial<WebsiteSettingsShape>;
  const rh: Partial<WebsiteSettingsShape['home']> = r.home || {};
  const ra: Partial<WebsiteSettingsShape['about']> = r.about || {};
  const rc: Partial<WebsiteSettingsShape['contact']> = r.contact || {};
  const rj: Partial<WebsiteSettingsShape['join']> = r.join || {};
  const rb: Partial<WebsiteSettingsShape['brand']> = r.brand || {};
  const rp: Partial<WebsiteSettingsShape['pages']> = r.pages || {};

  const socialPlatforms: Array<'LinkedIn' | 'Instagram' | 'Facebook' | 'YouTube'> = [
    'LinkedIn',
    'YouTube',
    'Facebook',
    'Instagram',
  ];
  const rawSocials = Array.isArray(rc.socialLinks) ? rc.socialLinks : [];

  return {
    home: {
      ...DEFAULT_WEBSITE_SETTINGS.home,
      ...rh,
      heroBgImage: resolveHomeHeroBgImage(rh.heroBgImage),
      heroScrollLabel: rh.heroScrollLabel || DEFAULT_WEBSITE_SETTINGS.home.heroScrollLabel,
      showcaseEyebrow: rh.showcaseEyebrow || DEFAULT_WEBSITE_SETTINGS.home.showcaseEyebrow,
      showcaseHighlightSingular:
        rh.showcaseHighlightSingular || DEFAULT_WEBSITE_SETTINGS.home.showcaseHighlightSingular,
      showcaseHighlightPlural:
        rh.showcaseHighlightPlural || DEFAULT_WEBSITE_SETTINGS.home.showcaseHighlightPlural,
      showcaseSuffix: rh.showcaseSuffix || DEFAULT_WEBSITE_SETTINGS.home.showcaseSuffix,
      earthBadgeLabel: rh.earthBadgeLabel || DEFAULT_WEBSITE_SETTINGS.home.earthBadgeLabel,
      earthLocationsLabel:
        rh.earthLocationsLabel || DEFAULT_WEBSITE_SETTINGS.home.earthLocationsLabel,
      earthHintText: rh.earthHintText || DEFAULT_WEBSITE_SETTINGS.home.earthHintText,
      earthLoadButtonPrefix:
        rh.earthLoadButtonPrefix || DEFAULT_WEBSITE_SETTINGS.home.earthLoadButtonPrefix,
      earthBackButtonLabel:
        rh.earthBackButtonLabel || DEFAULT_WEBSITE_SETTINGS.home.earthBackButtonLabel,
      earthDetailsButtonLabel:
        rh.earthDetailsButtonLabel || DEFAULT_WEBSITE_SETTINGS.home.earthDetailsButtonLabel,
      earthExploreBelowLabel:
        rh.earthExploreBelowLabel || DEFAULT_WEBSITE_SETTINGS.home.earthExploreBelowLabel,
      earthPinLabels: Array.isArray(rh.earthPinLabels)
        ? rh.earthPinLabels
            .filter((item) => item && item.propertyId)
            .map((item) => ({
              propertyId: String(item.propertyId).trim(),
              label: String(item.label ?? '').trim(),
            }))
        : [],
      officeEyebrow: rh.officeEyebrow || DEFAULT_WEBSITE_SETTINGS.home.officeEyebrow,
      officeHeading: rh.officeHeading || DEFAULT_WEBSITE_SETTINGS.home.officeHeading,
      officeBadgeLabel:
        rh.officeBadgeLabel && rh.officeBadgeLabel !== 'Sample Vizag Pin'
          ? rh.officeBadgeLabel
          : '',
      footerDarkDescription:
        rh.footerDarkDescription || DEFAULT_WEBSITE_SETTINGS.home.footerDarkDescription,
      footerLightDescription:
        rh.footerLightDescription || DEFAULT_WEBSITE_SETTINGS.home.footerLightDescription,
      footerComplianceNote:
        rh.footerComplianceNote || DEFAULT_WEBSITE_SETTINGS.home.footerComplianceNote,
      featuredPropertyIds: Array.isArray(rh.featuredPropertyIds)
        ? rh.featuredPropertyIds.map(String)
        : [],
    },
    about: {
      ...DEFAULT_WEBSITE_SETTINGS.about,
      ...ra,
      leadershipBgImage:
        ra.leadershipBgImage || DEFAULT_WEBSITE_SETTINGS.about.leadershipBgImage,
      leadershipPortraitImage:
        ra.leadershipPortraitImage || DEFAULT_WEBSITE_SETTINGS.about.leadershipPortraitImage,
      leadershipFounderName:
        ra.leadershipFounderName || DEFAULT_WEBSITE_SETTINGS.about.leadershipFounderName,
      leadershipRoleLabel:
        ra.leadershipRoleLabel || DEFAULT_WEBSITE_SETTINGS.about.leadershipRoleLabel,
      leadershipBadge: (() => {
        const rawBadge = typeof ra.leadershipBadge === 'string' ? ra.leadershipBadge.trim() : undefined;
        if (rawBadge === undefined) return DEFAULT_WEBSITE_SETTINGS.about.leadershipBadge;
        if (/^sample\s+profile$/i.test(rawBadge)) return '';
        return rawBadge;
      })(),
      leadershipEyebrow:
        ra.leadershipEyebrow || DEFAULT_WEBSITE_SETTINGS.about.leadershipEyebrow,
      leadershipHeading:
        ra.leadershipHeading || DEFAULT_WEBSITE_SETTINGS.about.leadershipHeading,
      leadershipOrganization:
        ra.leadershipOrganization || DEFAULT_WEBSITE_SETTINGS.about.leadershipOrganization,
      leadershipQuote: ra.leadershipQuote || DEFAULT_WEBSITE_SETTINGS.about.leadershipQuote,
      leadershipBioParagraph1:
        ra.leadershipBioParagraph1 || DEFAULT_WEBSITE_SETTINGS.about.leadershipBioParagraph1,
      leadershipBioParagraph2:
        ra.leadershipBioParagraph2 || DEFAULT_WEBSITE_SETTINGS.about.leadershipBioParagraph2,
      leadershipStats: nonEmptyArray(ra.leadershipStats, DEFAULT_LEADERSHIP_STATS),
      leadershipFootnote:
        ra.leadershipFootnote ?? DEFAULT_WEBSITE_SETTINGS.about.leadershipFootnote,
      focusEyebrow: ra.focusEyebrow || DEFAULT_WEBSITE_SETTINGS.about.focusEyebrow,
      focusTitle: ra.focusTitle || DEFAULT_WEBSITE_SETTINGS.about.focusTitle,
      focusSubtitle: ra.focusSubtitle || DEFAULT_WEBSITE_SETTINGS.about.focusSubtitle,
      focusCards: nonEmptyArray(ra.focusCards, DEFAULT_ABOUT_FOCUS_CARDS),
      valuesEyebrow: ra.valuesEyebrow || DEFAULT_WEBSITE_SETTINGS.about.valuesEyebrow,
      valuesTitle: ra.valuesTitle || DEFAULT_WEBSITE_SETTINGS.about.valuesTitle,
      valuesSubtitle: ra.valuesSubtitle || DEFAULT_WEBSITE_SETTINGS.about.valuesSubtitle,
      coreValues: nonEmptyArray(ra.coreValues, DEFAULT_ABOUT_CORE_VALUES),
      ctaHeadline: ra.ctaHeadline || DEFAULT_WEBSITE_SETTINGS.about.ctaHeadline,
      ctaBody: ra.ctaBody || DEFAULT_WEBSITE_SETTINGS.about.ctaBody,
      oldLandsEyebrow: ra.oldLandsEyebrow || DEFAULT_WEBSITE_SETTINGS.about.oldLandsEyebrow,
      oldLandsTitle: ra.oldLandsTitle || DEFAULT_WEBSITE_SETTINGS.about.oldLandsTitle,
      oldLandsSubtitle: ra.oldLandsSubtitle || DEFAULT_WEBSITE_SETTINGS.about.oldLandsSubtitle,
      oldLandsConfigured: Boolean(ra.oldLandsConfigured),
      oldLands: (() => {
        const useSaved =
          Boolean(ra.oldLandsConfigured) ||
          (Array.isArray(ra.oldLands) && ra.oldLands.length > 0);
        const rawList = useSaved
          ? (Array.isArray(ra.oldLands) ? ra.oldLands : [])
          : DEFAULT_ABOUT_OLD_LANDS;
        return rawList
          .map((item, idx) => ({
            id: String(item?.id || `old-land-${idx + 1}`).trim(),
            imageUrl: String(item?.imageUrl || '').trim(),
            brochureUrl: String(item?.brochureUrl || '').trim(),
            brochureName: String(item?.brochureName || '').trim(),
            location: String(item?.location || '').trim(),
          }))
          .filter((item) => Boolean(item.imageUrl || item.brochureUrl || item.location));
      })(),
      albumEyebrow: ra.albumEyebrow || DEFAULT_WEBSITE_SETTINGS.about.albumEyebrow,
      albumTitle: ra.albumTitle || DEFAULT_WEBSITE_SETTINGS.about.albumTitle,
      albumSubtitle: ra.albumSubtitle || DEFAULT_WEBSITE_SETTINGS.about.albumSubtitle,
      albumCategories: nonEmptyArray(ra.albumCategories, DEFAULT_ALBUM_CATEGORIES).map((c) => ({
        ...c,
        subCategories: Array.isArray(c.subCategories) ? c.subCategories : [],
      })),
      albumPhotos: nonEmptyArray(ra.albumPhotos, DEFAULT_ALBUM_PHOTOS),
    },
    contact: {
      ...DEFAULT_WEBSITE_SETTINGS.contact,
      ...rc,
      googleMapsDirectionsUrl:
        rc.googleMapsDirectionsUrl || DEFAULT_WEBSITE_SETTINGS.contact.googleMapsDirectionsUrl,
      officeLat:
        typeof rc.officeLat === 'number' && Number.isFinite(rc.officeLat)
          ? rc.officeLat
          : DEFAULT_WEBSITE_SETTINGS.contact.officeLat,
      officeLng:
        typeof rc.officeLng === 'number' && Number.isFinite(rc.officeLng)
          ? rc.officeLng
          : DEFAULT_WEBSITE_SETTINGS.contact.officeLng,
      callEnabled:
        typeof rc.callEnabled === 'boolean'
          ? rc.callEnabled
          : DEFAULT_WEBSITE_SETTINGS.contact.callEnabled,
      callDisabledTitle:
        rc.callDisabledTitle || DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle,
      callDisabledMessage:
        rc.callDisabledMessage || DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage,
      socialLinks: socialPlatforms.map((platform) => ({
        platform,
        url: rawSocials.find((s) => s.platform === platform)?.url ?? null,
      })),
      pageEyebrow: rc.pageEyebrow || DEFAULT_WEBSITE_SETTINGS.contact.pageEyebrow,
      pageHeading: rc.pageHeading || DEFAULT_WEBSITE_SETTINGS.contact.pageHeading,
      pageSubtitle: rc.pageSubtitle || DEFAULT_WEBSITE_SETTINGS.contact.pageSubtitle,
      formHeading: rc.formHeading || DEFAULT_WEBSITE_SETTINGS.contact.formHeading,
      deskEyebrow: rc.deskEyebrow || DEFAULT_WEBSITE_SETTINGS.contact.deskEyebrow,
      deskHeading: rc.deskHeading || DEFAULT_WEBSITE_SETTINGS.contact.deskHeading,
    },
    join: {
      ...DEFAULT_WEBSITE_SETTINGS.join,
      ...rj,
      eyebrow: rj.eyebrow || DEFAULT_WEBSITE_SETTINGS.join.eyebrow,
      headline: rj.headline || DEFAULT_WEBSITE_SETTINGS.join.headline,
      supportingText: rj.supportingText || DEFAULT_WEBSITE_SETTINGS.join.supportingText,
      isApplicationsOpen:
        typeof rj.isApplicationsOpen === 'boolean'
          ? rj.isApplicationsOpen
          : DEFAULT_WEBSITE_SETTINGS.join.isApplicationsOpen,
      tracks: nonEmptyArray(rj.tracks, DEFAULT_JOIN_TRACKS),
      rulesHeading: rj.rulesHeading || DEFAULT_WEBSITE_SETTINGS.join.rulesHeading,
      rulesConfigured: Boolean(rj.rulesConfigured),
      rulesItems: (() => {
        const useSaved =
          Boolean(rj.rulesConfigured) ||
          (Array.isArray(rj.rulesItems) && rj.rulesItems.length > 0);
        const rawRules = useSaved
          ? (Array.isArray(rj.rulesItems) ? rj.rulesItems : [])
          : DEFAULT_JOIN_RULES;
        return rawRules.map((s) => String(s || '').trim()).filter(Boolean);
      })(),
      commissionSubheading:
        rj.commissionSubheading || DEFAULT_WEBSITE_SETTINGS.join.commissionSubheading,
      commissionHeading:
        rj.commissionHeading || DEFAULT_WEBSITE_SETTINGS.join.commissionHeading,
      commissionStepsConfigured: Boolean(rj.commissionStepsConfigured),
      commissionSteps: (() => {
        const useSaved =
          Boolean(rj.commissionStepsConfigured) ||
          (Array.isArray(rj.commissionSteps) && rj.commissionSteps.length > 0);
        const rawSteps = useSaved
          ? (Array.isArray(rj.commissionSteps) ? rj.commissionSteps : [])
          : DEFAULT_COMMISSION_STEPS;
        return rawSteps.map((step, idx) => ({
          id: String(step?.id || `cadre-${idx + 1}`).trim(),
          sNo: String(step?.sNo ?? idx + 1).trim(),
          cadre: String(step?.cadre || '').trim(),
          employees: Array.isArray(step?.employees)
            ? step.employees.map((emp, eIdx) => ({
                id: String(emp?.id || `emp-${idx + 1}-${eIdx + 1}`).trim(),
                sNo: String(emp?.sNo ?? eIdx + 1).trim(),
                name: String(emp?.name || '').trim(),
              }))
            : [],
        }));
      })(),
    },
    brand: {
      ...DEFAULT_WEBSITE_SETTINGS.brand,
      ...rb,
    },
    pages: {
      ...DEFAULT_WEBSITE_SETTINGS.pages,
      ...rp,
      landPillars: nonEmptyArray(rp.landPillars, DEFAULT_LAND_PILLARS),
    },
  };
}
