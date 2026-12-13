import mongoose, { Schema, type Document, type Types } from 'mongoose';
import {
  INVENTORY_RESERVATION_STATUSES,
  type InventoryReservationStatus,
} from '@dukaanlink/shared';

export interface IInventoryReservation extends Document {
  marketCode: string;
  orderId: Types.ObjectId;
  offerId: Types.ObjectId;
  retailerId: Types.ObjectId;
  quantity: number;
  status: InventoryReservationStatus;
  expiresAt: Date;
  resolvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const inventoryReservationSchema = new Schema<IInventoryReservation>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    offerId: { type: Schema.Types.ObjectId, ref: 'WholesaleOffer', required: true, index: true },
    retailerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    quantity: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: INVENTORY_RESERVATION_STATUSES,
      default: 'active',
      index: true,
    },
    expiresAt: { type: Date, required: true, index: true },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

inventoryReservationSchema.index({ status: 1, expiresAt: 1 });

export const InventoryReservation = mongoose.model<IInventoryReservation>(
  'InventoryReservation',
  inventoryReservationSchema
);
