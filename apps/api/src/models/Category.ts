import mongoose, { Schema, type Document } from 'mongoose';
import type { LocalizedText } from '@dukaanlink/shared';

export interface ICategory extends Document {
  marketCode: string;
  name: LocalizedText;
  slug: string;
  description: LocalizedText;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const localizedNameSchema = new Schema<LocalizedText>(
  {
    en: { type: String, required: true, trim: true, maxlength: 120 },
    ur: { type: String, trim: true, maxlength: 120, default: '' },
  },
  { _id: false }
);

const localizedDescriptionSchema = new Schema<LocalizedText>(
  {
    en: { type: String, trim: true, maxlength: 240, default: '' },
    ur: { type: String, trim: true, maxlength: 240, default: '' },
  },
  { _id: false }
);

const categorySchema = new Schema<ICategory>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    name: { type: localizedNameSchema, required: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: localizedDescriptionSchema, default: () => ({ en: '', ur: '' }) },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

categorySchema.index({ marketCode: 1, slug: 1 }, { unique: true });

export const Category = mongoose.model<ICategory>('Category', categorySchema);
