import type { LoginInput, RegisterInput } from '@dukaanlink/shared';
import { getMarketConfig } from '../config/marketConfig.js';
import { Session } from '../models/Session.js';
import {
  User,
  computeBusinessProfileComplete,
  hashPassword,
  type IUser,
} from '../models/User.js';
import { VerificationToken } from '../models/VerificationToken.js';
import { ApiError } from '../utils/ApiError.js';
import { generateNumericCode, generateSecureToken, sha256 } from '../utils/crypto.js';
import { signAuthToken } from '../utils/jwt.js';
import { deliverNotification } from '../utils/notifications.js';

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes
const CONTACT_VERIFY_TTL_MS = 15 * 60 * 1000; // 15 minutes

export interface SessionContext {
  userAgent?: string;
  ip?: string;
}

export interface AuthResult {
  token: string;
  user: IUser;
}

const createSessionAndToken = async (
  user: IUser,
  context?: SessionContext
): Promise<string> => {
  const tokenId = generateSecureToken(24);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await Session.create({
    userId: user._id,
    tokenId,
    userAgent: context?.userAgent?.slice(0, 300),
    ip: context?.ip?.slice(0, 80),
    expiresAt,
  });

  return signAuthToken({
    sub: String(user._id),
    sid: tokenId,
    role: user.role,
    email: user.email,
    marketCode: user.marketCode,
  });
};

export const registerUser = async (
  input: RegisterInput,
  context?: SessionContext
): Promise<AuthResult> => {
  const market = getMarketConfig();
  const normalizedEmail = input.email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });

  if (existing) {
    throw new ApiError(409, 'An account with this email address already exists.', 'EMAIL_EXISTS');
  }

  const resolvedZoneCode = input.zoneCode || market.serviceZones[0]?.code;
  if (resolvedZoneCode && !market.serviceZones.some((z) => z.code === resolvedZoneCode)) {
    throw new ApiError(
      400,
      'Selected commercial zone is not valid for the active market.',
      'INVALID_ZONE'
    );
  }

  const passwordHash = await hashPassword(input.password);
  const businessProfile = {
    businessName: input.businessName,
    zoneCode: resolvedZoneCode,
    city: input.city,
    address: input.address || '',
    phone: input.phone,
    registrationNumber: input.registrationNumber || undefined,
    verificationStatus: (input.role === 'wholesaler' ? 'pending' : 'verified') as
      | 'pending'
      | 'verified',
    isComplete: false,
  };
  businessProfile.isComplete = computeBusinessProfileComplete(input.role, businessProfile);

  const user = await User.create({
    marketCode: market.marketCode,
    fullName: input.fullName,
    email: normalizedEmail,
    passwordHash,
    role: input.role,
    preferredLocale: input.preferredLocale || market.defaultLocale,
    businessProfile,
  });

  const token = await createSessionAndToken(user, context);
  return { token, user };
};

export const loginUser = async (
  input: LoginInput,
  context?: SessionContext
): Promise<AuthResult> => {
  const normalizedEmail = input.email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select(
    '+passwordHash +failedLoginAttempts +lockUntil'
  );

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new ApiError(
      403,
      'This account has been suspended. Please contact DukaanLink support.',
      'ACCOUNT_SUSPENDED'
    );
  }

  if (user.isLocked()) {
    throw new ApiError(
      423,
      'Account temporarily locked due to repeated failed login attempts. Try again in 15 minutes or reset your password.',
      'ACCOUNT_LOCKED'
    );
  }

  const isValid = await user.comparePassword(input.password);
  if (!isValid) {
    const nextAttempts = (user.failedLoginAttempts || 0) + 1;
    const updates: { failedLoginAttempts: number; lockUntil?: Date | null } = {
      failedLoginAttempts: nextAttempts,
    };
    if (nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
      updates.lockUntil = new Date(Date.now() + ACCOUNT_LOCK_DURATION_MS);
    }
    await User.updateOne({ _id: user._id }, { $set: updates });

    if (nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
      throw new ApiError(
        423,
        'Account temporarily locked due to repeated failed login attempts. Try again in 15 minutes or reset your password.',
        'ACCOUNT_LOCKED'
      );
    }

    throw new ApiError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (user.failedLoginAttempts > 0 || user.lockUntil) {
    await User.updateOne(
      { _id: user._id },
      { $set: { failedLoginAttempts: 0, lockUntil: null } }
    );
  }

  const token = await createSessionAndToken(user, context);
  return { token, user };
};

export const revokeSession = async (sessionId?: string): Promise<void> => {
  if (!sessionId) return;
  await Session.updateOne({ tokenId: sessionId }, { $set: { revokedAt: new Date() } });
};

export const revokeAllUserSessions = async (userId: string): Promise<void> => {
  await Session.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
};

export const requestPasswordReset = async (email: string): Promise<void> => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail, isActive: true });

  // Never leak whether the email exists.
  if (!user) return;

  await VerificationToken.deleteMany({
    userId: user._id,
    type: 'password_reset',
    usedAt: null,
  });

  const rawToken = generateSecureToken(32);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

  await VerificationToken.create({
    userId: user._id,
    type: 'password_reset',
    tokenHash: sha256(rawToken),
    expiresAt,
  });

  await deliverNotification({
    channel: 'email',
    recipient: user.email,
    purpose: 'password_reset',
    secretValue: rawToken,
    expiresAt,
  });
};

export const resetPasswordWithToken = async (
  rawToken: string,
  newPassword: string
): Promise<void> => {
  const tokenHash = sha256(rawToken.trim());
  const record = await VerificationToken.findOne({
    type: 'password_reset',
    tokenHash,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!record) {
    throw new ApiError(
      400,
      'Password reset link or token is invalid or has expired.',
      'INVALID_RESET_TOKEN'
    );
  }

  const passwordHash = await hashPassword(newPassword);
  await User.updateOne(
    { _id: record.userId },
    {
      $set: {
        passwordHash,
        failedLoginAttempts: 0,
        lockUntil: null,
      },
    }
  );

  record.usedAt = new Date();
  await record.save();

  // Invalidate all existing sessions across devices after password reset.
  await revokeAllUserSessions(String(record.userId));
};

export const requestContactVerification = async (
  user: IUser,
  channel: 'email' | 'phone'
): Promise<void> => {
  const type = channel === 'email' ? 'email_verification' : 'phone_verification';
  const recipient = channel === 'email' ? user.email : user.businessProfile.phone;

  await VerificationToken.deleteMany({
    userId: user._id,
    type,
    usedAt: null,
  });

  const code = generateNumericCode(6);
  const expiresAt = new Date(Date.now() + CONTACT_VERIFY_TTL_MS);

  await VerificationToken.create({
    userId: user._id,
    type,
    tokenHash: sha256(`${String(user._id)}:${type}:${code}`),
    expiresAt,
  });

  await deliverNotification({
    channel,
    recipient,
    purpose: type,
    secretValue: code,
    expiresAt,
  });
};

export const confirmContactVerification = async (
  user: IUser,
  channel: 'email' | 'phone',
  code: string
): Promise<IUser> => {
  const type = channel === 'email' ? 'email_verification' : 'phone_verification';
  const tokenHash = sha256(`${String(user._id)}:${type}:${code.trim()}`);

  const record = await VerificationToken.findOne({
    userId: user._id,
    type,
    tokenHash,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!record) {
    throw new ApiError(400, 'Verification code is invalid or expired.', 'INVALID_VERIFICATION_CODE');
  }

  record.usedAt = new Date();
  await record.save();

  const updateFields =
    channel === 'email'
      ? {
          'contactVerification.emailVerified': true,
          'contactVerification.emailVerifiedAt': new Date(),
        }
      : {
          'contactVerification.phoneVerified': true,
          'contactVerification.phoneVerifiedAt': new Date(),
        };

  const updated = await User.findByIdAndUpdate(
    user._id,
    { $set: updateFields },
    { new: true }
  );

  return updated!;
};
