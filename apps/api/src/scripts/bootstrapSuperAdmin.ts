import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { loadMarketConfig } from '../config/marketConfig.js';
import { User, hashPassword } from '../models/User.js';

/**
 * Secure Super Admin Bootstrap Script
 *
 * Never uses hardcoded credentials. Reads all values strictly from environment variables:
 *   SUPER_ADMIN_EMAIL
 *   SUPER_ADMIN_PASSWORD  (minimum 12 characters, must contain upper, lower, and digit)
 *   SUPER_ADMIN_NAME      (optional, defaults to "Platform Super Admin")
 *   SUPER_ADMIN_PHONE     (optional, defaults to "+92-000-0000000")
 */
const run = async () => {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const fullName = process.env.SUPER_ADMIN_NAME?.trim() || 'Platform Super Admin';
  const phone = process.env.SUPER_ADMIN_PHONE?.trim() || '+92-000-0000000';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('[bootstrap] Missing or invalid SUPER_ADMIN_EMAIL environment variable.');
    process.exit(1);
  }

  if (
    !password ||
    password.length < 12 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    console.error(
      '[bootstrap] SUPER_ADMIN_PASSWORD must be at least 12 characters and include uppercase, lowercase, and numeric characters.'
    );
    process.exit(1);
  }

  const market = loadMarketConfig();
  const connected = await connectDatabase();
  if (!connected) {
    console.error('[bootstrap] Cannot connect to MongoDB. Aborting.');
    process.exit(1);
  }

  try {
    const existing = await User.findOne({ email });
    if (existing) {
      console.log(`[bootstrap] Account already exists for ${email} (role=${existing.role}). No changes made.`);
      return;
    }

    const passwordHash = await hashPassword(password);
    await User.create({
      marketCode: market.marketCode,
      fullName,
      email,
      passwordHash,
      role: 'super_admin',
      preferredLocale: market.defaultLocale,
      isActive: true,
      contactVerification: {
        emailVerified: true,
        emailVerifiedAt: new Date(),
        phoneVerified: false,
      },
      businessProfile: {
        businessName: 'DukaanLink Operations',
        zoneCode: market.serviceZones[0]?.code,
        city: market.city.en,
        address: 'Platform Administration Desk',
        phone,
        verificationStatus: 'verified',
        isComplete: true,
      },
    });

    console.log(`[bootstrap] Super Admin provisioned successfully for ${email} in market ${market.marketCode}.`);
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('[bootstrap] Fatal error:', err);
  process.exit(1);
});
