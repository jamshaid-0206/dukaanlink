import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { MODERATION_STATUSES, type ModerationStatus } from '@dukaanlink/shared';

export interface IWholesaleOffer extends Document {
  marketCode: string;
  productId: Types.ObjectId;
  wholesalerId: Types.ObjectId;
  wholesalerSku: string;
  wholesalePrice: number;
  moq: number;
  stockQty: number;
  reservedQty: number;
  moderationStatus: ModerationStatus;
  moderationNote?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const wholesaleOfferSchema = new Schema<IWholesaleOffer>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    wholesalerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    wholesalerSku: { type: String, required: true, trim: true, uppercase: true },
    wholesalePrice: { type: Number, required: true, min: 0 },
    moq: { type: Number, required: true, min: 1, default: 1 },
    stockQty: { type: Number, required: true, min: 0, default: 0 },
    reservedQty: { type: Number, required: true, min: 0, default: 0 },
    moderationStatus: {
      type: String,
      enum: MODERATION_STATUSES,
      default: 'pending',
      index: true,
    },
    moderationNote: { type: String, trim: true, maxlength: 300 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

wholesaleOfferSchema.index({ wholesalerId: 1, productId: 1 }, { unique: true });

export const WholesaleOffer = mongoose.model<IWholesaleOffer>(
  'WholesaleOffer',
  wholesaleOfferSchema
);
