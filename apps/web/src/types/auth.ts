import type { Locale, UserRole, VerificationStatus } from '@dukaanlink/shared';

export type { Locale, UserRole, VerificationStatus };

export interface BusinessProfile {
  businessName: string;
  zoneCode?: string;
  city: string;
  address: string;
  phone: string;
  registrationNumber?: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  isComplete: boolean;
}

export interface ContactVerification {
  emailVerified: boolean;
  emailVerifiedAt?: string;
  phoneVerified: boolean;
  phoneVerifiedAt?: string;
}

export interface User {
  id: string;
  marketCode: string;
  fullName: string;
  email: string;
  role: UserRole;
  preferredLocale: Locale;
  isActive: boolean;
  contactVerification: ContactVerification;
  businessProfile: BusinessProfile;
  createdAt: string;
  updatedAt: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  role: 'retailer' | 'wholesaler';
  businessName: string;
  zoneCode?: string;
  city: string;
  address?: string;
  phone: string;
  registrationNumber?: string;
  preferredLocale?: Locale;
}

export interface LoginPayload {
  email: string;
  password: string;
}
