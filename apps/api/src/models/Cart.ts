import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ICartItem {
  offerId: Types.ObjectId;
  quantity: number;
}

export interface ICart extends Document {
  marketCode: string;
  retailerId: Types.ObjectId;
  items: ICartItem[];
  updatedAt: Date;
  createdAt: Date;
}

const cartItemSchema = new Schema<ICartItem>(
  {
    offerId: { type: Schema.Types.ObjectId, ref: 'WholesaleOffer', required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const cartSchema = new Schema<ICart>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    retailerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true }
);

export const Cart = mongoose.model<ICart>('Cart', cartSchema);
