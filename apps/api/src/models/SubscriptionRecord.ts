import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'cancelled';

export interface ISubscriptionRecord extends Document {
  marketCode: string;
  wholesalerId: Types.ObjectId;
  planName: string;
  status: SubscriptionStatus;
  billingCycle: 'monthly' | 'quarterly' | 'annual';
  feeAmount: number;
  currency: string;
  commissionRatePct: number;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionRecordSchema = new Schema<ISubscriptionRecord>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    wholesalerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planName: { type: String, required: true, trim: true, maxlength: 80 },
    status: {
      type: String,
      enum: ['trial', 'active', 'past_due', 'cancelled'],
      required: true,
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'quarterly', 'annual'],
      default: 'monthly',
    },
    feeAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'PKR' },
    commissionRatePct: { type: Number, required: true, min: 0, max: 100, default: 0 },
    currentPeriodStart: { type: Date, required: true },
    currentPeriodEnd: { type: Date, required: true },
    notes: { type: String, maxlength: 300 },
  },
  { timestamps: true }
);

export const SubscriptionRecord = mongoose.model<ISubscriptionRecord>(
  'SubscriptionRecord',
  subscriptionRecordSchema
);
