import mongoose, { Schema, Document } from 'mongoose';

export type AdminRole = 'Super Admin' | 'Admin' | 'Editor';

export interface IAdminUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: Date | null;
  passwordChangedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AdminUserSchema = new Schema<IAdminUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['Super Admin', 'Admin', 'Editor'],
      default: 'Editor',
      required: true,
    },
    isActive: { type: Boolean, default: true, index: true },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: () => new Date() },
  },
  {
    collection: 'AdminUsers',
    timestamps: true,
  }
);

AdminUserSchema.index({ role: 1, isActive: 1 });

export const AdminUser = mongoose.model<IAdminUser>('AdminUser', AdminUserSchema);
