import mongoose, { Schema, type Document, type Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import {
  USER_ROLES,
  VERIFICATION_STATUSES,
  type Locale,
  type UserRole,
  type VerificationStatus,
} from '@dukaanlink/shared';

export interface IBusinessProfile {
  businessName: string;
  zoneCode?: string;
  city: string;
  address: string;
  phone: string;
  registrationNumber?: string;
  verificationStatus: VerificationStatus;
  verifiedBy?: Types.ObjectId;
  verifiedAt?: Date;
  rejectionReason?: string;
  isComplete: boolean;
}

export interface IContactVerification {
  emailVerified: boolean;
  emailVerifiedAt?: Date;
  phoneVerified: boolean;
  phoneVerifiedAt?: Date;
}

export interface IUser extends Document {
  marketCode: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  preferredLocale: Locale;
  isActive: boolean;
  failedLoginAttempts: number;
  lockUntil?: Date | null;
  contactVerification: IContactVerification;
  businessProfile: IBusinessProfile;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
  isLocked(): boolean;
}

export const computeBusinessProfileComplete = (
  role: UserRole,
  profile: Partial<IBusinessProfile>
): boolean => {
  const hasBase =
    Boolean(profile.businessName && profile.businessName.trim().length >= 2) &&
    Boolean(profile.city && profile.city.trim().length >= 2) &&
    Boolean(profile.zoneCode && profile.zoneCode.trim().length >= 2) &&
    Boolean(profile.address && profile.address.trim().length >= 5) &&
    Boolean(profile.phone && profile.phone.trim().length >= 7);

  if (role === 'wholesaler') {
    return hasBase && Boolean(profile.registrationNumber && profile.registrationNumber.trim().length >= 3);
  }
  return hasBase;
};

const businessProfileSchema = new Schema<IBusinessProfile>(
  {
    businessName: { type: String, required: true, trim: true, maxlength: 140 },
    zoneCode: { type: String, trim: true, maxlength: 40 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    address: { type: String, trim: true, maxlength: 240, default: '' },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    registrationNumber: { type: String, trim: true, maxlength: 60 },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'verified',
    },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    rejectionReason: { type: String, trim: true, maxlength: 300 },
    isComplete: { type: Boolean, default: false },
  },
  { _id: false }
);

const contactVerificationSchema = new Schema<IContactVerification>(
  {
    emailVerified: { type: Boolean, default: false },
    emailVerifiedAt: { type: Date },
    phoneVerified: { type: Boolean, default: false },
    phoneVerifiedAt: { type: Date },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    marketCode: { type: String, required: true, trim: true, index: true },
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
      index: true,
    },
    preferredLocale: {
      type: String,
      enum: ['en', 'ur'],
      default: 'en',
    },
    isActive: { type: Boolean, default: true },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },
    contactVerification: {
      type: contactVerificationSchema,
      default: () => ({ emailVerified: false, phoneVerified: false }),
    },
    businessProfile: { type: businessProfileSchema, required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.failedLoginAttempts;
        delete ret.lockUntil;
        return ret;
      },
    },
  }
);

userSchema.methods.comparePassword = async function (candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash);
};

userSchema.methods.isLocked = function (): boolean {
  return Boolean(this.lockUntil && this.lockUntil.getTime() > Date.now());
};

export const hashPassword = async (plainText: string): Promise<string> => {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(plainText, salt);
};

export const User = mongoose.model<IUser>('User', userSchema);
