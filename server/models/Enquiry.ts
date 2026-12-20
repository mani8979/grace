import mongoose, { Schema, Document, Types } from 'mongoose';

export type EnquiryStatus = 'New' | 'Contacted' | 'Follow-up' | 'Converted' | 'Closed';
export type EnquiryCategory =
  | 'Plot Enquiry'
  | 'Project Information'
  | 'Price Details'
  | 'Site Visit'
  | 'General Enquiry'
  | 'Join Network';

export interface IEnquiry extends Document {
  customerName: string;
  phone: string;
  email: string;
  interestedPropertyId: Types.ObjectId | null;
  interestedPropertySlug: string;
  interestedPropertyTitle: string;
  interestedPlotNumber: string;
  enquiryType: EnquiryCategory;
  preferredPlotSize: string;
  areaOfInterest: string;
  experience: string;
  joinMode?: 'Individual' | 'Team' | '';
  teamName?: string;
  teamSize?: string;
  preferredCadre?: string;
  message: string;
  enquiryDate: Date;
  status: EnquiryStatus;
  adminNotes: string;
  isArchived: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const EnquirySchema = new Schema<IEnquiry>(
  {
    customerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 24 },
    email: {
      type: String,
      required: false,
      default: '',
      trim: true,
      lowercase: true,
      validate: {
        validator: (v: string) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
        message: 'Invalid email address.',
      },
    },
    interestedPropertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
      default: null,
      index: true,
    },
    interestedPropertySlug: { type: String, trim: true, default: '' },
    interestedPropertyTitle: { type: String, trim: true, default: 'General / All Projects' },
    interestedPlotNumber: { type: String, trim: true, default: '' },
    enquiryType: {
      type: String,
      enum: [
        'Plot Enquiry',
        'Project Information',
        'Price Details',
        'Site Visit',
        'General Enquiry',
        'Join Network',
      ],
      default: 'Plot Enquiry',
    },
    preferredPlotSize: { type: String, trim: true, default: '' },
    areaOfInterest: { type: String, trim: true, default: '' },
    experience: { type: String, trim: true, default: '' },
    joinMode: { type: String, enum: ['Individual', 'Team', ''], default: '' },
    teamName: { type: String, trim: true, default: '' },
    teamSize: { type: String, trim: true, default: '' },
    preferredCadre: { type: String, trim: true, default: '' },
    message: { type: String, required: true, trim: true, minlength: 4, maxlength: 2500 },
    enquiryDate: { type: Date, default: () => new Date(), index: true },
    status: {
      type: String,
      enum: ['New', 'Contacted', 'Follow-up', 'Converted', 'Closed'],
      default: 'New',
      index: true,
    },
    adminNotes: { type: String, trim: true, default: '' },
    isArchived: { type: Boolean, default: false, index: true },
    archivedAt: { type: Date, default: null },
  },
  {
    collection: 'Enquiries',
    timestamps: true,
  }
);

EnquirySchema.index({ customerName: 'text', phone: 'text', email: 'text', interestedPropertyTitle: 'text' });
EnquirySchema.index({ status: 1, enquiryDate: -1 });
EnquirySchema.index({ isArchived: 1, status: 1, enquiryDate: -1 });
EnquirySchema.index({ isArchived: 1, enquiryDate: -1 });

export const Enquiry = mongoose.model<IEnquiry>('Enquiry', EnquirySchema);
