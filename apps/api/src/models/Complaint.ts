import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type ComplaintStatus = 'open' | 'under_review' | 'resolved' | 'dismissed';

export interface IComplaint extends Document {
  marketCode: string;
  orderId: Types.ObjectId;
  orderNumber: string;
  raisedByUserId: Types.ObjectId;
  againstUserId: Types.ObjectId;
  category:
    | 'short_delivery'
    | 'quality_issue'
    | 'pricing_dispute'
    | 'delayed_dispatch'
    | 'other';
  description: string;
  status: ComplaintStatus;
  resolutionNote?: string;
  resolvedBy?: Types.ObjectId;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const complaintSchema = new Schema<IComplaint>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderNumber: { type: String, required: true, trim: true },
    raisedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    againstUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: ['short_delivery', 'quality_issue', 'pricing_dispute', 'delayed_dispatch', 'other'],
      required: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 1500 },
    status: {
      type: String,
      enum: ['open', 'under_review', 'resolved', 'dismissed'],
      default: 'open',
      index: true,
    },
    resolutionNote: { type: String, trim: true, maxlength: 1000 },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

export const Complaint = mongoose.model<IComplaint>('Complaint', complaintSchema);
