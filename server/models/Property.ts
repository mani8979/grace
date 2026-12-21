import mongoose, { Schema, Document, Types } from 'mongoose';

export type PropertyCategoryType =
  | 'Residential Plots'
  | 'Gated Plotted Layouts'
  | 'Land Development'
  | 'Commercial Plots'
  | 'Other'
  | 'Gated Plotted Layout'
  | 'Coastal Corridor Land';

export type DevelopmentStatusType = 'Upcoming' | 'Ongoing' | 'Completed';
export type AvailabilityStatusType = 'Available' | 'Limited Availability' | 'Sold Out' | 'Unavailable';

export interface IPropertyGalleryItem {
  url: string;
  alt: string;
  caption: string;
  isIllustrative: boolean;
  order: number;
}

export interface IPropertyBeforeAfterItem {
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeLabel: string;
  afterLabel: string;
  caption: string;
  order: number;
}

export interface IPropertyInfrastructure {
  title: string;
  specification: string;
}

export interface IPropertyConnectivity {
  label: string;
  detail: string;
  verified: boolean;
}

export interface IPropertyLocationHighlightImage {
  url: string;
  label: string;
  order: number;
}

export interface IProperty extends Document {
  title: string;
  slug: string;
  category: PropertyCategoryType;
  shortIntro: string;
  description: string;
  overview: string[];
  location: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  corridorFilter: string;
  mapIntegration: {
    latitude: number | null;
    longitude: number | null;
    googleMapsEmbedUrl: string | null;
    googleMapsLink: string | null;
    regionSummary: string;
  };
  totalLandArea: string;
  totalPlots: number;
  plotSizeOptions: string;
  plotSizeTier: 'Under 200 Sq. Yds.' | '200 – 300 Sq. Yds.' | '300+ Sq. Yds.' | 'Details Coming Soon';
  plotDimensionsSummary: string;
  availablePlotSizes: string;
  totalExtentNote: string;
  priceDisplay: string;
  priceMin: number | null;
  priceMax: number | null;
  developmentStatus: DevelopmentStatusType;
  availabilityStatus: AvailabilityStatusType;
  isPublished: boolean;
  isArchived: boolean;
  archivedAt: Date | null;
  featured: boolean;
  displayOrder?: number | null;
  offerTag: string;
  offerDetails: string;
  isSampleConcept: boolean;
  sampleNotice: string;
  heroImage: string;
  heroImageCaption: string;
  isIllustrativeMedia: boolean;
  brochureUrl: string | null;
  brochureName: string;
  brochureSizeBytes: number | null;
  brochurePublicId: string | null;
  youtubeVideoUrl: string | null;
  layoutPlan: {
    status: 'Details Coming Soon' | 'Available';
    imageUrl: string | null;
    caption: string;
    dimensionsNote: string;
  };
  gallery: IPropertyGalleryItem[];
  developmentPhotos: IPropertyGalleryItem[];
  beforeAfterComparisons: IPropertyBeforeAfterItem[];
  amenities: string[];
  amenityItems?: { label: string; icon: string; imageUrl?: string }[];
  infrastructureDetails: IPropertyInfrastructure[];
  approvalDetails: {
    authority: string;
    verificationStatus: 'Details Coming Soon' | 'Verified';
    approvalNumber: string | null;
    note: string;
    verifiedBy: Types.ObjectId | null;
    verifiedAt: Date | null;
  };
  locationConnectivity: IPropertyConnectivity[];
  locationHighlightImages: IPropertyLocationHighlightImage[];
  plotInventoryNote: string;
  whatsappInquiryText: string;
  seoTitle: string;
  seoDescription: string;
  plotStats: {
    totalCount: number;
    availableCount: number;
    bookedCount?: number;
    reservedCount: number;
    soldCount: number;
    registeredCount?: number;
    blockedCount: number;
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
    roads: unknown[];
    parks: unknown[];
    amenities: unknown[];
    boundaryPolygon?: unknown;
    referencePoints?: unknown[];
    calibration?: unknown;
    ventureBounds: unknown;
    statusColors?: Record<string, string>;
    sourceType: string;
    sourceName: string;
  };
  createdBy: Types.ObjectId | null;
  updatedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const PropertySchema = new Schema<IProperty>(
  {
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 180 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    category: {
      type: String,
      enum: [
        'Residential Plots',
        'Gated Plotted Layouts',
        'Land Development',
        'Commercial Plots',
        'Other',
        'Gated Plotted Layout',
        'Coastal Corridor Land',
      ],
      default: 'Residential Plots',
      required: true,
    },
    shortIntro: { type: String, required: true, trim: true, maxlength: 600 },
    description: { type: String, trim: true, default: '' },
    overview: { type: [String], default: [] },
    location: { type: String, required: true, trim: true, maxlength: 180 },
    locality: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: 'Visakhapatnam' },
    state: { type: String, trim: true, default: 'Andhra Pradesh' },
    pincode: { type: String, trim: true, default: '' },
    corridorFilter: { type: String, trim: true, default: 'Visakhapatnam' },
    mapIntegration: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      googleMapsEmbedUrl: { type: String, trim: true, default: null },
      googleMapsLink: { type: String, trim: true, default: null },
      regionSummary: { type: String, trim: true, default: '' },
    },
    totalLandArea: { type: String, trim: true, default: 'Details Coming Soon' },
    totalPlots: { type: Number, min: 0, default: 0 },
    plotSizeOptions: { type: String, trim: true, default: 'Details Coming Soon' },
    plotSizeTier: {
      type: String,
      enum: ['Under 200 Sq. Yds.', '200 – 300 Sq. Yds.', '300+ Sq. Yds.', 'Details Coming Soon'],
      default: 'Details Coming Soon',
    },
    plotDimensionsSummary: { type: String, trim: true, default: 'Details Coming Soon' },
    availablePlotSizes: { type: String, trim: true, default: 'Details Coming Soon' },
    totalExtentNote: { type: String, trim: true, default: 'Details Coming Soon' },
    priceDisplay: { type: String, trim: true, default: 'Details Coming Soon' },
    priceMin: { type: Number, min: 0, default: null },
    priceMax: { type: Number, min: 0, default: null },
    developmentStatus: {
      type: String,
      enum: ['Upcoming', 'Ongoing', 'Completed'],
      default: 'Upcoming',
      required: true,
      index: true,
    },
    availabilityStatus: {
      type: String,
      enum: ['Available', 'Limited Availability', 'Sold Out', 'Unavailable'],
      default: 'Available',
      required: true,
      index: true,
    },
    isPublished: { type: Boolean, default: true, index: true },
    isArchived: { type: Boolean, default: false, index: true },
    archivedAt: { type: Date, default: null },
    featured: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, default: null, index: true },
    offerTag: { type: String, trim: true, maxlength: 60, default: '' },
    offerDetails: { type: String, trim: true, maxlength: 600, default: '' },
    isSampleConcept: { type: Boolean, default: false },
    sampleNotice: {
      type: String,
      trim: true,
      default:
        'Sample Development Concept — Verified project details, plot sizes, approvals, and availability will be published here once confirmed by Grace SRK Builders & Developers.',
    },
    heroImage: { type: String, trim: true, default: '/images/hero-plotted-layout.jpg' },
    heroImageCaption: { type: String, trim: true, default: '' },
    isIllustrativeMedia: { type: Boolean, default: false },
    brochureUrl: { type: String, trim: true, default: null },
    brochureName: { type: String, trim: true, default: '' },
    brochureSizeBytes: { type: Number, min: 0, default: null },
    brochurePublicId: { type: String, trim: true, default: null },
    youtubeVideoUrl: { type: String, trim: true, default: null },
    layoutPlan: {
      status: { type: String, enum: ['Details Coming Soon', 'Available'], default: 'Details Coming Soon' },
      imageUrl: { type: String, trim: true, default: null },
      caption: {
        type: String,
        trim: true,
        default: 'Master layout plan will be published once official documentation is supplied.',
      },
      dimensionsNote: {
        type: String,
        trim: true,
        default: 'Plot numbering and dimensions are published only after verification.',
      },
    },
    gallery: [
      {
        url: { type: String, required: true, trim: true },
        alt: { type: String, trim: true, default: '' },
        caption: { type: String, trim: true, default: '' },
        isIllustrative: { type: Boolean, default: false },
        order: { type: Number, default: 0 },
      },
    ],
    developmentPhotos: [
      {
        url: { type: String, required: true, trim: true },
        alt: { type: String, trim: true, default: '' },
        caption: { type: String, trim: true, default: '' },
        isIllustrative: { type: Boolean, default: false },
        order: { type: Number, default: 0 },
      },
    ],
    beforeAfterComparisons: [
      {
        beforeImageUrl: { type: String, required: true, trim: true },
        afterImageUrl: { type: String, required: true, trim: true },
        beforeLabel: { type: String, trim: true, default: 'Before Development' },
        afterLabel: { type: String, trim: true, default: 'After Development' },
        caption: { type: String, trim: true, default: '' },
        order: { type: Number, default: 0 },
      },
    ],
    amenities: { type: [String], default: [] },
    amenityItems: [
      {
        label: { type: String, required: true, trim: true },
        icon: { type: String, trim: true, default: 'auto' },
        imageUrl: { type: String, trim: true, default: '' },
      },
    ],
    infrastructureDetails: [
      {
        title: { type: String, required: true, trim: true },
        specification: { type: String, required: true, trim: true },
      },
    ],
    approvalDetails: {
      authority: { type: String, trim: true, default: 'Details Coming Soon' },
      verificationStatus: {
        type: String,
        enum: ['Details Coming Soon', 'Verified'],
        default: 'Details Coming Soon',
      },
      approvalNumber: { type: String, trim: true, default: null },
      note: {
        type: String,
        trim: true,
        default: 'Grace SRK publishes official approval details only after direct administrative verification.',
      },
      verifiedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser', default: null },
      verifiedAt: { type: Date, default: null },
    },
    locationConnectivity: [
      {
        label: { type: String, required: true, trim: true },
        detail: { type: String, trim: true, default: '' },
        verified: { type: Boolean, default: false },
      },
    ],
    locationHighlightImages: [
      {
        url: { type: String, required: true, trim: true },
        label: { type: String, trim: true, default: '' },
        order: { type: Number, default: 0 },
      },
    ],
    plotInventoryNote: {
      type: String,
      trim: true,
      default: 'Plot inventory and dimensions reflect confirmed records.',
    },
    whatsappInquiryText: { type: String, trim: true, default: '' },
    seoTitle: { type: String, trim: true, default: '' },
    seoDescription: { type: String, trim: true, default: '' },
    plotStats: {
      totalCount: { type: Number, default: 0 },
      availableCount: { type: Number, default: 0 },
      bookedCount: { type: Number, default: 0 },
      reservedCount: { type: Number, default: 0 },
      soldCount: { type: Number, default: 0 },
      registeredCount: { type: Number, default: 0 },
      blockedCount: { type: Number, default: 0 },
    },
    ventureGeo: {
      enabled: { type: Boolean, default: false },
      anchor: {
        lat: { type: Number, default: 17.781 },
        lng: { type: Number, default: 83.344 },
        bearingDeg: { type: Number, default: 0 },
        scaleFactor: { type: Number, default: 1.0 },
        label: { type: String, trim: true, default: '' },
      },
      roads: { type: Schema.Types.Mixed, default: [] },
      parks: { type: Schema.Types.Mixed, default: [] },
      amenities: { type: Schema.Types.Mixed, default: [] },
      boundaryPolygon: { type: Schema.Types.Mixed, default: null },
      referencePoints: { type: Schema.Types.Mixed, default: [] },
      calibration: { type: Schema.Types.Mixed, default: null },
      ventureBounds: { type: Schema.Types.Mixed, default: null },
      statusColors: { type: Schema.Types.Mixed, default: {} },
      sourceType: { type: String, trim: true, default: 'manual' },
      sourceName: { type: String, trim: true, default: '' },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'AdminUser', default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser', default: null },
  },
  {
    collection: 'Properties',
    timestamps: true,
  }
);

PropertySchema.index({ title: 'text', location: 'text', locality: 'text', shortIntro: 'text' });
PropertySchema.index({ isPublished: 1, isArchived: 1, featured: 1 });
PropertySchema.index({ isPublished: 1, isArchived: 1, featured: -1, createdAt: 1 });
PropertySchema.index({ isPublished: 1, isArchived: 1, displayOrder: 1, featured: -1, createdAt: 1 });
PropertySchema.index({ category: 1, developmentStatus: 1, availabilityStatus: 1 });

export const Property = mongoose.model<IProperty>('Property', PropertySchema);
