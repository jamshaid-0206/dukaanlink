import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { PAYMENT_STATUSES, type PaymentStatus } from '@dukaanlink/shared';

export interface IPaymentTransaction extends Document {
  marketCode: string;
  orderId: Types.ObjectId;
  retailerId: Types.ObjectId;
  wholesalerId: Types.ObjectId;
  gatewayProvider: string;
  gatewaySessionId: string;
  gatewayReference?: string;
  refundReference?: string;
  isLive: boolean;
  orderNumber: string;
  idempotencyKey: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  processedEventIds: string[];
  expiresAt: Date;
  verifiedAt?: Date | null;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const paymentTransactionSchema = new Schema<IPaymentTransaction>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    retailerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    wholesalerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    gatewayProvider: { type: String, required: true, trim: true },
    gatewaySessionId: { type: String, required: true, unique: true, index: true },
    gatewayReference: { type: String, trim: true, sparse: true },
    refundReference: { type: String, trim: true, sparse: true },
    isLive: { type: Boolean, default: false },
    orderNumber: { type: String, required: true, trim: true, index: true },
    idempotencyKey: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'pending_gateway',
      index: true,
    },
    processedEventIds: { type: [String], default: [] },
    expiresAt: { type: Date, required: true, index: true },
    verifiedAt: { type: Date, default: null },
    failureReason: { type: String, maxlength: 300 },
  },
  { timestamps: true }
);

export const PaymentTransaction = mongoose.model<IPaymentTransaction>(
  'PaymentTransaction',
  paymentTransactionSchema
);
