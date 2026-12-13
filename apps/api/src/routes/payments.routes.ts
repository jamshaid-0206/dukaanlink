import { Router, type NextFunction, type Request, type Response } from 'express';
import { paymentWebhookSchema, refundOrderSchema } from '@dukaanlink/shared';
import { authenticate, authorize, type AuthenticatedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { Order } from '../models/Order.js';
import { PaymentEvent } from '../models/PaymentEvent.js';
import { PaymentTransaction } from '../models/PaymentTransaction.js';
import { getPaymentGateway } from '../modules/payments/gatewayRegistry.js';
import {
  handleGatewayWebhook,
  initiateOrderRefund,
  reconcilePendingTransactions,
} from '../modules/payments/payment.service.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

/**
 * Public non-secret gateway readiness indicator.
 * Clearly exposes NOT_LIVE status when running on sandbox/unconfigured adapter.
 */
router.get('/status', (_req: Request, res: Response) => {
  const gateway = getPaymentGateway();
  res.status(200).json({
    success: true,
    data: {
      provider: gateway.providerName,
      isLive: gateway.isLive,
      integrationStatus: gateway.integrationStatus,
    },
  });
});

/**
 * Trusted server-to-server Payment Gateway Webhook.
 * Delegates signature verification, normalization, event logging, and atomic state changes
 * to the decoupled PaymentGateway adapter + payment service.
 */
router.post(
  '/webhooks/:provider',
  validateBody(paymentWebhookSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawBody = (req as Request & { rawBody?: string }).rawBody || JSON.stringify(req.body);
      const result = await handleGatewayWebhook(
        String(req.params.provider),
        rawBody,
        req.headers,
        req.body
      );

      res.status(200).json({
        success: true,
        message: result.idempotentReplay
          ? 'Webhook event already processed.'
          : 'Payment webhook processed.',
        data: {
          idempotentReplay: result.idempotentReplay,
          orderId: result.order ? String(result.order._id) : null,
          orderStatus: result.order?.orderStatus || null,
          paymentStatus: result.payment.status,
          gatewayReference: result.payment.gatewayReference || null,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Poll authoritative payment & instant order confirmation status (owner retailer only).
 */
router.get(
  '/sessions/:gatewaySessionId',
  authenticate,
  authorize('retailer'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const payment = await PaymentTransaction.findOne({
        gatewaySessionId: req.params.gatewaySessionId,
        retailerId: req.user!._id,
      }).lean();

      if (!payment) {
        throw new ApiError(404, 'Payment session not found.', 'NOT_FOUND');
      }

      const order = await Order.findById(payment.orderId)
        .select('orderNumber orderStatus paymentStatus subtotal currency reservationExpiresAt')
        .lean();

      res.status(200).json({
        success: true,
        data: {
          payment: {
            gatewayProvider: payment.gatewayProvider,
            gatewaySessionId: payment.gatewaySessionId,
            gatewayReference: payment.gatewayReference || null,
            isLive: payment.isLive,
            status: payment.status,
            amount: payment.amount,
            currency: payment.currency,
            expiresAt: payment.expiresAt,
            verifiedAt: payment.verifiedAt,
          },
          order: order
            ? {
                id: String(order._id),
                orderNumber: order.orderNumber,
                orderStatus: order.orderStatus,
                paymentStatus: order.paymentStatus,
                subtotal: order.subtotal,
                currency: order.currency,
              }
            : null,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Super Admin reconciliation trigger for delayed or missing webhooks.
 */
router.post(
  '/reconcile',
  authenticate,
  authorize('super_admin'),
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const summary = await reconcilePendingTransactions();
      res.status(200).json({
        success: true,
        message: 'Payment reconciliation completed.',
        data: summary,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Super Admin refund initiation through the PaymentGateway adapter.
 */
router.post(
  '/orders/:orderId/refund',
  authenticate,
  authorize('super_admin'),
  validateBody(refundOrderSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await initiateOrderRefund(String(req.params.orderId), req.user!, req.body.reason);
      res.status(200).json({
        success: true,
        message: 'Refund processed via payment gateway adapter.',
        data: {
          orderStatus: result.order?.orderStatus,
          paymentStatus: result.payment.status,
          refundReference: result.refund.refundReference,
          isLive: result.refund.isLive,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Super Admin audit log of persisted PaymentEvents for an order.
 */
router.get(
  '/orders/:orderId/events',
  authenticate,
  authorize('super_admin'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const events = await PaymentEvent.find({ orderId: req.params.orderId })
        .sort({ createdAt: -1 })
        .lean();
      res.status(200).json({
        success: true,
        data: events.map((e) => ({
          id: String(e._id),
          eventId: e.eventId,
          eventType: e.eventType,
          direction: e.direction,
          signatureValid: e.signatureValid,
          amount: e.amount,
          currency: e.currency,
          orderReference: e.orderReference,
          providerReference: e.providerReference,
          processingStatus: e.processingStatus,
          errorCode: e.errorCode || null,
          createdAt: e.createdAt,
        })),
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
