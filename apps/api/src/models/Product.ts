import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { LocalizedText } from '@dukaanlink/shared';

export type UnitType = 'bag' | 'carton' | 'tin' | 'pack' | 'crate' | 'bottle' | 'box';

/**
 * Canonical Product Identity.
 * Pricing, MOQ, and stock are NEVER stored here — they belong exclusively on WholesaleOffer.
 * Because variantLabel, packSize, and unitType are fixed on Product, all offers referencing
 * the same Product are guaranteed to be equivalent for side-by-side price comparison.
 */
export interface IProduct extends Document {
  marketCode: string;
  categoryId: Types.ObjectId;
  canonicalSku: string;
  brand: string;
  name: LocalizedText;
  description: LocalizedText;
  variantLabel: string;
  packSize: string;
  unitType: UnitType;
  unitLabel: LocalizedText;
  imageUrl?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const localizedFieldSchema = new Schema<LocalizedText>(
  {
    en: { type: String, required: true, trim: true, maxlength: 160 },
    ur: { type: String, trim: true, maxlength: 160, default: '' },
  },
  { _id: false }
);

const localizedDescSchema = new Schema<LocalizedText>(
  {
    en: { type: String, trim: true, maxlength: 600, default: '' },
    ur: { type: String, trim: true, maxlength: 600, default: '' },
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    canonicalSku: { type: String, required: true, trim: true, uppercase: true },
    brand: { type: String, required: true, trim: true, maxlength: 80, index: true },
    name: { type: localizedFieldSchema, required: true },
    description: { type: localizedDescSchema, default: () => ({ en: '', ur: '' }) },
    variantLabel: { type: String, required: true, trim: true, maxlength: 80, default: 'Standard' },
    packSize: { type: String, required: true, trim: true, maxlength: 60 },
    unitType: {
      type: String,
      enum: ['bag', 'carton', 'tin', 'pack', 'crate', 'bottle', 'box'],
      required: true,
      default: 'pack',
    },
    unitLabel: { type: localizedFieldSchema, required: true },
    imageUrl: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.index({ marketCode: 1, canonicalSku: 1 }, { unique: true });

export const Product = mongoose.model<IProduct>('Product', productSchema);
