import { z } from 'zod';

export const LocalizedTextSchema = z.object({
  en: z.string().min(1),
  ur: z.string().min(1),
});

export const MarketZoneSchema = z.object({
  code: z.string().min(2).max(40),
  name: LocalizedTextSchema,
});

export const MarketConfigSchema = z.object({
  marketCode: z.string().min(2).max(40),
  name: LocalizedTextSchema,
  city: LocalizedTextSchema,
  countryCode: z.string().length(2),
  currency: z.object({
    code: z.string().min(3).max(6),
    symbol: z.string().min(1).max(8),
    minorUnit: z.number().int().min(0).max(4),
  }),
  timezone: z.string().min(3),
  defaultLocale: z.enum(['en', 'ur']),
  supportedLocales: z.array(z.enum(['en', 'ur'])).min(1),
  serviceZones: z.array(MarketZoneSchema).min(1),
  supportContact: z.object({
    email: z.string().email(),
    hours: LocalizedTextSchema,
  }),
  paymentGateway: z.object({
    provider: z.string().min(1),
    instantConfirmationOnVerifiedPayment: z.boolean(),
  }),
});

export type MarketConfig = z.infer<typeof MarketConfigSchema>;
