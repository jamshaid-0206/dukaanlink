import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IStockAdjustment extends Document {
  marketCode: string;
  wholesalerId: Types.ObjectId;
  offerId: Types.ObjectId;
  wholesalerSku: string;
  previousQty: number;
  newQty: number;
  delta: number;
  reason: string;
  actorId: Types.ObjectId;
  createdAt: Date;
}

const stockAdjustmentSchema = new Schema<IStockAdjustment>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    wholesalerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    offerId: { type: Schema.Types.ObjectId, ref: 'WholesaleOffer', required: true, index: true },
    wholesalerSku: { type: String, required: true, trim: true },
    previousQty: { type: Number, required: true, min: 0 },
    newQty: { type: Number, required: true, min: 0 },
    delta: { type: Number, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 200 },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const StockAdjustment = mongoose.model<IStockAdjustment>(
  'StockAdjustment',
  stockAdjustmentSchema
);
