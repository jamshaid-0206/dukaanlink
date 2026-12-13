import mongoose, { Schema, type Document, type Types } from 'mongoose';
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type OrderStatus,
  type PaymentStatus,
  type UserRole,
} from '@dukaanlink/shared';

export interface IOrderItem {
  offerId: Types.ObjectId;
  productId: Types.ObjectId;
  productName: string;
  unitLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface IOrderStatusHistoryEntry {
  from?: OrderStatus;
  to: OrderStatus;
  actorId?: Types.ObjectId;
  actorRole?: UserRole | 'system';
  note?: string;
  timestamp: Date;
}

export interface IOrder extends Document {
  orderNumber: string;
  marketCode: string;
  idempotencyKey: string;
  retailerId: Types.ObjectId;
  wholesalerId: Types.ObjectId;
  items: IOrderItem[];
  subtotal: number;
  currency: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  deliveryZoneCode?: string;
  deliveryAddress: string;
  reservationExpiresAt?: Date;
  statusHistory: IOrderStatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    offerId: { type: Schema.Types.ObjectId, ref: 'WholesaleOffer', required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    unitLabel: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const statusHistorySchema = new Schema<IOrderStatusHistoryEntry>(
  {
    from: { type: String, enum: ORDER_STATUSES },
    to: { type: String, enum: ORDER_STATUSES, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    actorRole: { type: String },
    note: { type: String, maxlength: 300 },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    marketCode: { type: String, required: true, trim: true, index: true },
    idempotencyKey: { type: String, required: true, trim: true },
    retailerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    wholesalerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'PKR' },
    orderStatus: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'pending',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'initiated',
      index: true,
    },
    deliveryZoneCode: { type: String, trim: true },
    deliveryAddress: { type: String, required: true, trim: true },
    reservationExpiresAt: { type: Date },
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  { timestamps: true }
);

orderSchema.index({ retailerId: 1, idempotencyKey: 1 }, { unique: true });

export const Order = mongoose.model<IOrder>('Order', orderSchema);
