import { Router, type NextFunction, type Response } from 'express';
import { createCheckoutSessionSchema } from '@dukaanlink/shared';
import {
  authenticate,
  authorize,
  requireCompleteRetailerProfile,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { initiateCheckoutSession } from '../services/checkout.service.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.post(
  '/sessions',
  authenticate,
  authorize('retailer'),
  requireCompleteRetailerProfile,
  validateBody(createCheckoutSessionSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const idempotencyKey = req.get('Idempotency-Key')?.trim();
      if (!idempotencyKey || idempotencyKey.length < 8) {
        throw new ApiError(
          400,
          'A unique Idempotency-Key header (minimum 8 characters) is required for checkout.',
          'MISSING_IDEMPOTENCY_KEY'
        );
      }

      const result = await initiateCheckoutSession(req.user!, idempotencyKey, req.body);

      res.status(result.idempotentReplay ? 200 : 201).json({
        success: true,
        message: result.idempotentReplay
          ? 'Existing checkout session returned.'
          : result.payment
            ? 'Stock reserved and payment session initiated.'
            : 'Order placed. Waiting for the wholesaler to accept it.',
        data: {
          idempotentReplay: result.idempotentReplay,
          order: {
            id: String(result.order._id),
            orderNumber: result.order.orderNumber,
            subtotal: result.order.subtotal,
            currency: result.order.currency,
            orderStatus: result.order.orderStatus,
            paymentStatus: result.order.paymentStatus,
            reservationExpiresAt: result.order.reservationExpiresAt,
            items: result.order.items,
          },
          payment: result.payment
            ? {
                id: String(result.payment._id),
                gatewayProvider: result.payment.gatewayProvider,
                gatewaySessionId: result.payment.gatewaySessionId,
                amount: result.payment.amount,
                currency: result.payment.currency,
                status: result.payment.status,
                expiresAt: result.payment.expiresAt,
              }
            : null,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
