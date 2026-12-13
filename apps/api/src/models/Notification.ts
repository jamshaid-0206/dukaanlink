import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { LocalizedText } from '@dukaanlink/shared';

export interface INotification extends Document {
  marketCode: string;
  userId: Types.ObjectId;
  type: 'order_confirmed' | 'payment_failed' | 'order_status' | 'system';
  title: LocalizedText;
  body: LocalizedText;
  entityType?: 'order' | 'payment' | 'supplier';
  entityId?: string;
  isRead: boolean;
  createdAt: Date;
}

const localizedTextSchema = new Schema<LocalizedText>(
  {
    en: { type: String, required: true, trim: true, maxlength: 300 },
    ur: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { _id: false }
);

const notificationSchema = new Schema<INotification>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['order_confirmed', 'payment_failed', 'order_status', 'system'],
      required: true,
    },
    title: { type: localizedTextSchema, required: true },
    body: { type: localizedTextSchema, required: true },
    entityType: { type: String, enum: ['order', 'payment', 'supplier'] },
    entityId: { type: String },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
