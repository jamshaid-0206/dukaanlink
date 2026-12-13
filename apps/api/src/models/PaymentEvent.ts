import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type PaymentEventDirection = 'session_created' | 'webhook' | 'reconciliation' | 'refund';
export type PaymentEventProcessingStatus = 'processed' | 'duplicate' | 'rejected';

export interface IPaymentEvent extends Document {
  marketCode: string;
  paymentTransactionId?: Types.ObjectId;
  orderId?: Types.ObjectId;
  gatewayProvider: string;
  eventId: string;
  eventType: string;
  direction: PaymentEventDirection;
  signatureValid: boolean;
  amount?: number;
  currency?: string;
  orderReference?: string;
  providerReference?: string;
  processingStatus: PaymentEventProcessingStatus;
  errorCode?: string;
  rawPayload?: Record<string, unknown>;
  createdAt: Date;
}

const paymentEventSchema = new Schema<IPaymentEvent>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    paymentTransactionId: { type: Schema.Types.ObjectId, ref: 'PaymentTransaction', index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', index: true },
    gatewayProvider: { type: String, required: true, trim: true },
    eventId: { type: String, required: true, trim: true, index: true },
    eventType: { type: String, required: true, trim: true },
    direction: {
      type: String,
      enum: ['session_created', 'webhook', 'reconciliation', 'refund'],
      required: true,
    },
    signatureValid: { type: Boolean, default: false },
    amount: { type: Number },
    currency: { type: String },
    orderReference: { type: String },
    providerReference: { type: String },
    processingStatus: {
      type: String,
      enum: ['processed', 'duplicate', 'rejected'],
      required: true,
    },
    errorCode: { type: String },
    rawPayload: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

paymentEventSchema.index({ gatewayProvider: 1, eventId: 1, direction: 1 });

export const PaymentEvent = mongoose.model<IPaymentEvent>('PaymentEvent', paymentEventSchema);
