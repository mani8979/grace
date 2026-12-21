import mongoose, { Schema, Document, Types } from 'mongoose';

export type PlotUnit = 'sq. yd.' | 'sq. ft.';
export type PlotAvailability = 'Available' | 'Booked' | 'Reserved' | 'Sold' | 'Registered' | 'Blocked';

export interface PlotBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  width: number;
  depth: number;
  centerX: number;
  centerZ: number;
}

export interface IPlot extends Document {
  propertyId: Types.ObjectId;
  plotNumber: string;
  plotSize: number;
  unit: PlotUnit;
  facing: string;
  dimensions: string;
  roadWidthFt: number;
  frontageFt: number | null;
  depthFt: number | null;
  price: number | null;
  priceDisplay: string;
  pricePublic: boolean;
  availabilityStatus: PlotAvailability;
  geometryType: 'Polygon' | 'MultiPolygon';
  polygons: unknown;
  bounds: PlotBounds | null;
  centroid: number[] | null;
  isRealGeoCRS: boolean;
  rawCoordinates: unknown;
  anchorCentroid: number[] | null;
  render3D?: Record<string, unknown>;
  plotId?: string;
  blockId?: string;
  blockColor?: string;
  customColor?: string;
  geometrySource?: string;
  geometryAccuracy?: string;
  imageUrl?: string | null;
  offerTag: string;
  offerDetails: string;
  description: string;
  notes: string;
  isArchived: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const PlotSchema = new Schema<IPlot>(
  {
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    plotNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    plotSize: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      enum: ['sq. yd.', 'sq. ft.'],
      default: 'sq. yd.',
      required: true,
    },
    facing: {
      type: String,
      trim: true,
      default: 'East',
    },
    dimensions: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    roadWidthFt: {
      type: Number,
      min: 0,
      default: 20,
    },
    frontageFt: { type: Number, default: null },
    depthFt: { type: Number, default: null },
    price: {
      type: Number,
      min: 0,
      default: null,
    },
    priceDisplay: {
      type: String,
      trim: true,
      default: 'Price on Request',
    },
    pricePublic: {
      type: Boolean,
      default: true,
    },
    availabilityStatus: {
      type: String,
      enum: ['Available', 'Booked', 'Reserved', 'Sold', 'Registered', 'Blocked'],
      default: 'Available',
      required: true,
      index: true,
    },
    geometryType: {
      type: String,
      enum: ['Polygon', 'MultiPolygon'],
      default: 'Polygon',
    },
    polygons: { type: Schema.Types.Mixed, default: [] },
    bounds: { type: Schema.Types.Mixed, default: null },
    centroid: { type: [Number], default: null },
    isRealGeoCRS: { type: Boolean, default: false },
    rawCoordinates: { type: Schema.Types.Mixed, default: [] },
    anchorCentroid: { type: [Number], default: null },
    render3D: { type: Schema.Types.Mixed, default: undefined },
    plotId: { type: String, trim: true, default: '' },
    blockId: { type: String, trim: true, default: '' },
    blockColor: { type: String, trim: true, default: '' },
    customColor: { type: String, trim: true, default: '' },
    geometrySource: { type: String, trim: true, default: '' },
    geometryAccuracy: { type: String, trim: true, default: '' },
    imageUrl: { type: String, trim: true, default: null },
    offerTag: { type: String, trim: true, maxlength: 60, default: '' },
    offerDetails: { type: String, trim: true, maxlength: 600, default: '' },
    description: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    isArchived: { type: Boolean, default: false, index: true },
    archivedAt: { type: Date, default: null },
  },
  {
    collection: 'Plots',
    timestamps: true,
  }
);

PlotSchema.index({ propertyId: 1, plotNumber: 1 }, { unique: true });
PlotSchema.index({ propertyId: 1, availabilityStatus: 1, isArchived: 1 });
PlotSchema.index({ propertyId: 1, isArchived: 1, plotNumber: 1 });
PlotSchema.index({ isArchived: 1, availabilityStatus: 1, propertyId: 1, plotNumber: 1 });

export const Plot = mongoose.model<IPlot>('Plot', PlotSchema);
