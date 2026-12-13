import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type CommissionStatus = 'accrued' | 'settled' | 'waived';

export interface ICommissionRecord extends Document {
  marketCode: string;
  orderId: Types.ObjectId;
  orderNumber: string;
  wholesalerId: Types.ObjectId;
  grossOrderAmount: number;
  commissionRatePct: number;
  commissionAmount: number;
  currency: string;
  status: CommissionStatus;
  note?: string;
  createdAt: Date;
}

const commissionRecordSchema = new Schema<ICommissionRecord>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    orderNumber: { type: String, required: true, trim: true },
    wholesalerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    grossOrderAmount: { type: Number, required: true, min: 0 },
    commissionRatePct: { type: Number, required: true, min: 0, max: 100 },
    commissionAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'PKR' },
    status: {
      type: String,
      enum: ['accrued', 'settled', 'waived'],
      default: 'accrued',
      index: true,
    },
    note: { type: String, maxlength: 300 },
  },
  { timestamps: true }
);

export const CommissionRecord = mongoose.model<ICommissionRecord>(
  'CommissionRecord',
  commissionRecordSchema
);
