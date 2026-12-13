import mongoose, { Schema, Document, Types } from 'mongoose';

export type ActivityAction =
  | 'LOGIN'
  | 'LOGOUT'
  | 'PASSWORD_CHANGE'
  | 'CREATE'
  | 'UPDATE'
  | 'ARCHIVE'
  | 'RESTORE'
  | 'DELETE'
  | 'DUPLICATE'
  | 'STATUS_CHANGE'
  | 'BULK_IMPORT'
  | 'BULK_UPDATE';

export type ActivityCollection =
  | 'AdminUsers'
  | 'Properties'
  | 'Plots'
  | 'Enquiries'
  | 'SiteVisitRequests'
  | 'Testimonials'
  | 'WebsiteSettings'
  | 'Media';

export interface IActivityLog extends Document {
  adminId: Types.ObjectId | null;
  adminEmail: string;
  adminName: string;
  adminRole: string;
  action: ActivityAction;
  collectionName: ActivityCollection;
  recordId: string | null;
  recordLabel: string;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

const ActivityLogSchema = new Schema<IActivityLog>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'AdminUser', default: null, index: true },
    adminEmail: { type: String, required: true, trim: true },
    adminName: { type: String, required: true, trim: true },
    adminRole: { type: String, required: true, trim: true },
    action: {
      type: String,
      enum: [
        'LOGIN',
        'LOGOUT',
        'PASSWORD_CHANGE',
        'CREATE',
        'UPDATE',
        'ARCHIVE',
        'RESTORE',
        'DELETE',
        'DUPLICATE',
        'STATUS_CHANGE',
        'BULK_IMPORT',
        'BULK_UPDATE',
      ],
      required: true,
      index: true,
    },
    collectionName: {
      type: String,
      enum: [
        'AdminUsers',
        'Properties',
        'Plots',
        'Enquiries',
        'SiteVisitRequests',
        'Testimonials',
        'WebsiteSettings',
        'Media',
      ],
      required: true,
      index: true,
    },
    recordId: { type: String, default: null },
    recordLabel: { type: String, trim: true, default: '' },
    summary: { type: String, required: true, trim: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    collection: 'ActivityLogs',
    timestamps: { createdAt: true, updatedAt: false },
  }
);

ActivityLogSchema.index({ createdAt: -1 });

export const ActivityLog = mongoose.model<IActivityLog>('ActivityLog', ActivityLogSchema);
