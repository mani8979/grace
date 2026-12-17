import mongoose, { Schema, Document } from 'mongoose';

export interface ITestimonial extends Document {
  customerName: string;
  location: string;
  projectTitle: string;
  quote: string;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const TestimonialSchema = new Schema<ITestimonial>(
  {
    customerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    location: { type: String, trim: true, default: 'Visakhapatnam' },
    projectTitle: { type: String, trim: true, default: '' },
    quote: { type: String, required: true, trim: true, minlength: 10, maxlength: 1200 },
    imageUrl: { type: String, trim: true, default: null },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  {
    collection: 'Testimonials',
    timestamps: true,
  }
);

TestimonialSchema.index({ isActive: 1, sortOrder: 1, createdAt: -1 });

export const Testimonial = mongoose.model<ITestimonial>('Testimonial', TestimonialSchema);
