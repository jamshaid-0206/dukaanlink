import mongoose, { Schema, type Document } from 'mongoose';

export interface IContactInquiry extends Document {
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  accountType: 'retailer' | 'wholesaler' | 'other';
  message: string;
  createdAt: Date;
}

const contactInquirySchema = new Schema<IContactInquiry>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    businessName: { type: String, required: true, trim: true, maxlength: 140 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    accountType: {
      type: String,
      enum: ['retailer', 'wholesaler', 'other'],
      default: 'retailer',
    },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

contactInquirySchema.index({ email: 1, createdAt: -1 });
contactInquirySchema.index({ createdAt: -1 });

export const ContactInquiry = mongoose.model<IContactInquiry>(
  'ContactInquiry',
  contactInquirySchema
);
