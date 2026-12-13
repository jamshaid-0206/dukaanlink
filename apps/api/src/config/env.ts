import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be defined and at least 32 characters in production.');
  }
  if (!process.env.PAYMENT_WEBHOOK_SECRET || process.env.PAYMENT_WEBHOOK_SECRET.length < 24) {
    throw new Error(
      'PAYMENT_WEBHOOK_SECRET must be defined and at least 24 characters in production.'
    );
  }
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be explicitly configured in production.');
  }
}

const rawClientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const allowedOrigins = rawClientOrigin
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dukaanlink',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-before-production-secret-key',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: allowedOrigins[0] || 'http://localhost:5173',
  allowedOrigins,
  paymentProvider: process.env.PAYMENT_PROVIDER || 'sandbox_gateway',
  paymentApiKey: process.env.PAYMENT_API_KEY || '',
  paymentSandboxBaseUrl: process.env.PAYMENT_SANDBOX_BASE_URL || '',
  paymentWebhookSecret:
    process.env.PAYMENT_WEBHOOK_SECRET || 'dev-only-payment-webhook-signing-secret',
  reservationTtlMinutes: Math.max(1, Number(process.env.RESERVATION_TTL_MINUTES) || 15),
  /**
   * Online payment at checkout is OFF by default (proposal MVP: no payment gateway).
   * Orders are placed as 'pending' and the wholesaler accepts or rejects them.
   * Read at call time so tests and ops can toggle it without a module reload.
   */
  get onlinePaymentsEnabled(): boolean {
    return process.env.ONLINE_PAYMENTS_ENABLED === 'true';
  },
  /** How long a wholesaler has to accept a pending order before stock is released. */
  get pendingOrderTtlHours(): number {
    return Math.max(1, Number(process.env.PENDING_ORDER_TTL_HOURS) || 48);
  },
  marketConfigPath:
    process.env.MARKET_CONFIG_PATH ||
    path.resolve(process.cwd(), '../../config/markets/default-market.example.json'),
};
