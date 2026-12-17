import mongoose, { Schema, Document, Types } from 'mongoose';

export type SiteVisitStatus = 'Pending' | 'Confirmed' | 'Rescheduled' | 'Completed' | 'Cancelled';

export interface ISiteVisitRequest extends Document {
  customerName: string;
  phone: string;
  email: string;
  propertyId: Types.ObjectId | null;
  propertySlug: string;
  propertyTitle: string;
  interestedPlotNumber: string;
  preferredVisitDate: string;
  preferredTime: string;
  message: string;
  status: SiteVisitStatus;
  rescheduledDate: string;
  rescheduledTime: string;
  adminNotes: string;
  isArchived: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const SiteVisitRequestSchema = new Schema<ISiteVisitRequest>(
  {
    customerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 24 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
      default: null,
      index: true,
    },
    propertySlug: { type: String, trim: true, default: '' },
    propertyTitle: { type: String, trim: true, default: 'General Visakhapatnam Corridor Visit' },
    interestedPlotNumber: { type: String, trim: true, default: '' },
    preferredVisitDate: { type: String, trim: true, default: '' },
    preferredTime: { type: String, trim: true, default: 'Morning (10:00 AM – 12:30 PM)' },
    message: { type: String, trim: true, default: '', maxlength: 2000 },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Rescheduled', 'Completed', 'Cancelled'],
      default: 'Pending',
      index: true,
    },
    rescheduledDate: { type: String, trim: true, default: '' },
    rescheduledTime: { type: String, trim: true, default: '' },
    adminNotes: { type: String, trim: true, default: '' },
    isArchived: { type: Boolean, default: false, index: true },
    archivedAt: { type: Date, default: null },
  },
  {
    collection: 'SiteVisitRequests',
    timestamps: true,
  }
);

SiteVisitRequestSchema.index({ customerName: 'text', phone: 'text', email: 'text', propertyTitle: 'text' });
SiteVisitRequestSchema.index({ status: 1, createdAt: -1 });
SiteVisitRequestSchema.index({ isArchived: 1, status: 1, createdAt: -1 });
SiteVisitRequestSchema.index({ isArchived: 1, createdAt: -1 });

export const SiteVisitRequest = mongoose.model<ISiteVisitRequest>(
  'SiteVisitRequest',
  SiteVisitRequestSchema
);
