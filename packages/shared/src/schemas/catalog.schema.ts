import { z } from 'zod';
import { LocalizedTextSchema } from './market.schema.js';

export const createCategorySchema = z.object({
  name: LocalizedTextSchema,
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, and hyphens only'),
  description: z
    .object({
      en: z.string().max(240).default(''),
      ur: z.string().max(240).default(''),
    })
    .optional()
    .default({ en: '', ur: '' }),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
});

export const updateCategorySchema = z.object({
  name: LocalizedTextSchema.optional(),
  description: z
    .object({
      en: z.string().max(240),
      ur: z.string().max(240),
    })
    .optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
});

export const createProductSchema = z.object({
  categoryId: z.string().trim().min(12, 'Select a valid category'),
  canonicalSku: z
    .string()
    .trim()
    .min(2, 'SKU must be at least 2 characters')
    .max(40)
    .transform((v) => v.toUpperCase()),
  brand: z.string().trim().min(1, 'Brand is required').max(80),
  name: z.object({
    en: z.string().trim().min(2, 'Product name (English) is required').max(160),
    ur: z.string().trim().max(160).optional().default(''),
  }),
  description: z
    .object({
      en: z.string().trim().max(600).optional().default(''),
      ur: z.string().trim().max(600).optional().default(''),
    })
    .optional()
    .default({ en: '', ur: '' }),
  variantLabel: z.string().trim().min(1, 'Variant label is required').max(80),
  packSize: z.string().trim().min(1, 'Pack size is required (e.g. 25 kg, 12 x 1L)').max(60),
  unitType: z.enum(['bag', 'carton', 'tin', 'pack', 'crate', 'bottle', 'box']),
  unitLabel: z.object({
    en: z.string().trim().min(1, 'Unit label is required').max(60),
    ur: z.string().trim().max(60).optional().default(''),
  }),
  imageUrl: z.string().trim().max(500).optional(),
});

export const createOfferSchema = z.object({
  productId: z.string().trim().min(12, 'Select a valid product'),
  wholesalerSku: z
    .string()
    .trim()
    .min(2, 'Supplier SKU is required')
    .max(40)
    .transform((v) => v.toUpperCase()),
  wholesalePrice: z.number().positive('Wholesale price must be greater than 0'),
  moq: z.number().int().min(1, 'Minimum order quantity must be at least 1'),
  stockQty: z.number().int().min(0, 'Stock quantity cannot be negative'),
});

export const updateOfferSchema = z.object({
  wholesalePrice: z.number().positive('Wholesale price must be greater than 0').optional(),
  moq: z.number().int().min(1, 'Minimum order quantity must be at least 1').optional(),
  isActive: z.boolean().optional(),
});

export const updateOfferStockSchema = z.object({
  stockQty: z.number().int().min(0, 'Stock quantity cannot be negative'),
  reason: z.string().trim().min(3, 'Provide a brief reason for the stock adjustment').max(200).optional(),
});

export const moderateOfferSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    moderationNote: z.string().trim().max(300).optional(),
  })
  .refine(
    (data) =>
      data.decision !== 'rejected' ||
      (typeof data.moderationNote === 'string' && data.moderationNote.trim().length >= 5),
    {
      message: 'Provide a clear moderation note when rejecting an offer.',
      path: ['moderationNote'],
    }
  );

export const upsertCartItemSchema = z.object({
  offerId: z.string().trim().min(12, 'Valid supplier offer ID is required'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type CreateOfferInput = z.infer<typeof createOfferSchema>;
export type UpdateOfferInput = z.infer<typeof updateOfferSchema>;
export type UpdateOfferStockInput = z.infer<typeof updateOfferStockSchema>;
export type ModerateOfferInput = z.infer<typeof moderateOfferSchema>;
export type UpsertCartItemInput = z.infer<typeof upsertCartItemSchema>;
