import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { UserRole } from '@dukaanlink/shared';

export interface IAuditLog extends Document {
  marketCode: string;
  actorId: Types.ObjectId;
  actorRole: UserRole | 'system';
  action: string;
  entityType: 'offer' | 'stock' | 'order' | 'user' | 'category' | 'payment';
  entityId: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  note?: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, trim: true, index: true },
    entityType: {
      type: String,
      enum: ['offer', 'stock', 'order', 'user', 'category', 'payment'],
      required: true,
    },
    entityId: { type: String, required: true, index: true },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
    note: { type: String, maxlength: 300 },
  },
  { timestamps: true }
);

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
