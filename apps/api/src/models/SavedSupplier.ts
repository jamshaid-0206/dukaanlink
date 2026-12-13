import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISavedSupplier extends Document {
  marketCode: string;
  retailerId: Types.ObjectId;
  wholesalerId: Types.ObjectId;
  createdAt: Date;
}

const savedSupplierSchema = new Schema<ISavedSupplier>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    retailerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    wholesalerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

savedSupplierSchema.index({ retailerId: 1, wholesalerId: 1 }, { unique: true });

export const SavedSupplier = mongoose.model<ISavedSupplier>('SavedSupplier', savedSupplierSchema);
