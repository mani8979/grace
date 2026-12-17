import mongoose, { Schema, Document, Types } from 'mongoose';

export type MediaCategory =
  | 'property-cover'
  | 'property-gallery'
  | 'layout-map'
  | 'website-cms'
  | 'testimonial'
  | 'brochure-pdf'
  | 'general';

export interface IMedia extends Document {
  filename: string;
  originalName: string;
  url: string;
  storageProvider: 'local' | 'cloudinary';
  publicId: string | null;
  responsiveUrls?: {
    thumbnail?: string;
    card?: string;
    hero?: string;
  } | null;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altText: string;
  category: MediaCategory;
  uploadedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const MediaSchema = new Schema<IMedia>(
  {
    filename: { type: String, required: true, trim: true },
    originalName: { type: String, required: true, trim: true },
    url: { type: String, required: true, unique: true, trim: true },
    storageProvider: { type: String, enum: ['local', 'cloudinary'], default: 'local' },
    publicId: { type: String, default: null },
    responsiveUrls: {
      thumbnail: { type: String, default: null },
      card: { type: String, default: null },
      hero: { type: String, default: null },
    },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    altText: { type: String, trim: true, default: '' },
    category: {
      type: String,
      enum: [
        'property-cover',
        'property-gallery',
        'layout-map',
        'website-cms',
        'testimonial',
        'brochure-pdf',
        'general',
      ],
      default: 'general',
      index: true,
    },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser', default: null },
  },
  {
    collection: 'Media',
    timestamps: true,
  }
);

MediaSchema.index({ createdAt: -1 });

export const Media = mongoose.model<IMedia>('Media', MediaSchema);
