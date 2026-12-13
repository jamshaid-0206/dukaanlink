import { z } from 'zod';

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid business email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password cannot exceed 72 characters'),
  role: z.enum(['retailer', 'wholesaler']),
  businessName: z.string().trim().min(2, 'Business or shop name is required').max(140),
  zoneCode: z.string().trim().min(2, 'Select a market zone').max(40).optional(),
  city: z.string().trim().min(2, 'City is required').max(80),
  address: z.string().trim().max(240).optional().default(''),
  phone: z.string().trim().min(7, 'Enter a valid phone number').max(30),
  registrationNumber: z.string().trim().max(60).optional(),
  preferredLocale: z.enum(['en', 'ur']).optional().default('en'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid business email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Reset token is invalid'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password cannot exceed 72 characters'),
});

export const requestContactVerificationSchema = z.object({
  channel: z.enum(['email', 'phone']),
});

export const confirmContactVerificationSchema = z.object({
  channel: z.enum(['email', 'phone']),
  code: z.string().trim().min(6, 'Enter the verification code').max(128),
});

export const updateBusinessProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    businessName: z.string().trim().min(2, 'Business name is required').max(140),
    zoneCode: z.string().trim().min(2, 'Select a commercial zone').max(40),
    city: z.string().trim().min(2, 'City is required').max(80),
    address: z.string().trim().min(5, 'Full delivery or warehouse address is required').max(240),
    phone: z.string().trim().min(7, 'Enter a valid phone number').max(30),
    registrationNumber: z.string().trim().max(60).optional(),
  })
  .strict();

export const wholesalerVerificationDecisionSchema = z
  .object({
    decision: z.enum(['verified', 'rejected']),
    rejectionReason: z.string().trim().max(300).optional(),
  })
  .refine(
    (data) =>
      data.decision !== 'rejected' ||
      (typeof data.rejectionReason === 'string' && data.rejectionReason.trim().length >= 5),
    {
      message: 'Please provide a clear rejection reason (at least 5 characters).',
      path: ['rejectionReason'],
    }
  );

export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().trim().max(300).optional(),
});

export const contactInquirySchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  businessName: z.string().trim().min(2, 'Business name is required').max(140),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z.string().trim().min(7, 'Enter a valid phone number').max(30),
  accountType: z.enum(['retailer', 'wholesaler', 'other']).default('retailer'),
  message: z
    .string()
    .trim()
    .min(10, 'Please share at least 10 characters about your inquiry')
    .max(2000),
});

export const userPreferencesSchema = z.object({
  preferredLocale: z.enum(['en', 'ur']),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type RequestContactVerificationInput = z.infer<typeof requestContactVerificationSchema>;
export type ConfirmContactVerificationInput = z.infer<typeof confirmContactVerificationSchema>;
export type UpdateBusinessProfileInput = z.infer<typeof updateBusinessProfileSchema>;
export type WholesalerVerificationDecisionInput = z.infer<
  typeof wholesalerVerificationDecisionSchema
>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type ContactInquiryInput = z.infer<typeof contactInquirySchema>;
export type UserPreferencesInput = z.infer<typeof userPreferencesSchema>;
