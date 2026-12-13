import { z } from 'zod';

export const createCheckoutSessionSchema = z.object({
  supplierId: z.string().trim().min(12, 'Select a specific supplier to checkout with').optional(),
  deliveryZoneCode: z.string().trim().min(2).max(40).optional(),
  deliveryAddress: z.string().trim().min(5).max(240).optional(),
  expectedPrices: z.record(z.string(), z.number().positive()).optional(),
});

export const paymentWebhookSchema = z.object({
  eventId: z.string().trim().min(4).max(120),
  eventType: z.enum(['payment.succeeded', 'payment.failed', 'payment.timeout']),
  gatewaySessionId: z.string().trim().min(4).max(120),
  gatewayReference: z.string().trim().min(2).max(120).optional(),
  orderNumber: z.string().trim().min(4).max(80).optional(),
  amount: z.number().positive(),
  currency: z.string().trim().min(3).max(6),
  failureReason: z.string().trim().max(300).optional(),
});

export const refundOrderSchema = z.object({
  reason: z.string().trim().min(5, 'Provide a refund reason (at least 5 characters)').max(300),
});

export const advanceOrderStatusSchema = z.object({
  // 'confirmed' = wholesaler accepts a pending order, 'rejected' = wholesaler declines it.
  status: z.enum(['confirmed', 'rejected', 'packing', 'dispatched', 'delivered']),
  note: z.string().trim().max(300).optional(),
});

export type CreateCheckoutSessionInput = z.infer<typeof createCheckoutSessionSchema>;
export type PaymentWebhookInput = z.infer<typeof paymentWebhookSchema>;
export type RefundOrderInput = z.infer<typeof refundOrderSchema>;
export type AdvanceOrderStatusInput = z.infer<typeof advanceOrderStatusSchema>;
