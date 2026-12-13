import { Router, type NextFunction, type Response } from 'express';
import mongoose from 'mongoose';
import {
  VALID_ORDER_TRANSITIONS,
  advanceOrderStatusSchema,
  type OrderStatus,
} from '@dukaanlink/shared';
import { getMarketConfig } from '../config/marketConfig.js';
import { authenticate, authorize, type AuthenticatedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AuditLog } from '../models/AuditLog.js';
import { Order } from '../models/Order.js';
import { PaymentTransaction } from '../models/PaymentTransaction.js';
import { decidePendingOrder } from '../services/checkout.service.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.use(authenticate);

router.get(
  '/retailer',
  authorize('retailer'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const market = getMarketConfig();
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;

      const filter: Record<string, unknown> = {
        marketCode: market.marketCode,
        retailerId: req.user!._id,
      };
      if (status && status !== 'all') {
        filter.orderStatus = status;
      }

      const [orders, total] = await Promise.all([
        Order.find(filter)
          .populate('wholesalerId', 'businessProfile.businessName businessProfile.city')
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Order.countDocuments(filter),
      ]);

      res.status(200).json({
        success: true,
        data: orders.map((o) => {
          const sup = o.wholesalerId as any;
          return {
            id: String(o._id),
            orderNumber: o.orderNumber,
            counterpartyName: sup?.businessProfile?.businessName || 'Wholesaler',
            counterpartyCity: sup?.businessProfile?.city || '',
            itemCount: o.items.length,
            subtotal: o.subtotal,
            currency: o.currency,
            orderStatus: o.orderStatus,
            paymentStatus: o.paymentStatus,
            createdAt: o.createdAt,
          };
        }),
        meta: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
          marketCode: market.marketCode,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/wholesaler',
  authorize('wholesaler'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const market = getMarketConfig();
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;

      // Wholesalers see orders waiting for their decision plus accepted/paid ones.
      // Unpaid online-checkout orders (awaiting_payment) stay hidden until payment is verified.
      const visibleStatuses: OrderStatus[] = [
        'pending',
        'confirmed',
        'packing',
        'dispatched',
        'delivered',
        'rejected',
      ];
      const filter: Record<string, unknown> = {
        marketCode: market.marketCode,
        wholesalerId: req.user!._id,
        orderStatus:
          status && visibleStatuses.includes(status as OrderStatus)
            ? status
            : { $in: visibleStatuses },
      };

      const [orders, total] = await Promise.all([
        Order.find(filter)
          .populate('retailerId', 'businessProfile.businessName businessProfile.city')
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Order.countDocuments(filter),
      ]);

      res.status(200).json({
        success: true,
        data: orders.map((o) => {
          const ret = o.retailerId as any;
          return {
            id: String(o._id),
            orderNumber: o.orderNumber,
            counterpartyName: ret?.businessProfile?.businessName || 'Retailer',
            counterpartyCity: ret?.businessProfile?.city || '',
            itemCount: o.items.length,
            subtotal: o.subtotal,
            currency: o.currency,
            orderStatus: o.orderStatus,
            paymentStatus: o.paymentStatus,
            createdAt: o.createdAt,
          };
        }),
        meta: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
          marketCode: market.marketCode,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/:id', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError(400, 'Invalid order identifier.', 'INVALID_ID');
    }

    const order = await Order.findById(req.params.id)
      .populate('retailerId', 'fullName email businessProfile')
      .populate('wholesalerId', 'fullName email businessProfile')
      .lean();

    if (!order) {
      throw new ApiError(404, 'Order not found.', 'NOT_FOUND');
    }

    const userId = String(req.user!._id);
    const isOwnerRetailer = String((order.retailerId as any)?._id) === userId;
    const isOwnerWholesaler = String((order.wholesalerId as any)?._id) === userId;
    const isAdmin = req.user!.role === 'super_admin';

    if (!isOwnerRetailer && !isOwnerWholesaler && !isAdmin) {
      throw new ApiError(403, 'You are not authorized to view this order.', 'FORBIDDEN_ORDER');
    }

    const payment = await PaymentTransaction.findOne({ orderId: order._id }).lean();

    res.status(200).json({
      success: true,
      data: {
        id: String(order._id),
        orderNumber: order.orderNumber,
        marketCode: order.marketCode,
        subtotal: order.subtotal,
        currency: order.currency,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        deliveryZoneCode: order.deliveryZoneCode,
        deliveryAddress: order.deliveryAddress,
        reservationExpiresAt: order.reservationExpiresAt,
        items: order.items,
        statusHistory: order.statusHistory,
        retailer: {
          id: String((order.retailerId as any)?._id),
          businessName: (order.retailerId as any)?.businessProfile?.businessName,
          city: (order.retailerId as any)?.businessProfile?.city,
          phone: (order.retailerId as any)?.businessProfile?.phone,
        },
        wholesaler: {
          id: String((order.wholesalerId as any)?._id),
          businessName: (order.wholesalerId as any)?.businessProfile?.businessName,
          city: (order.wholesalerId as any)?.businessProfile?.city,
          phone: (order.wholesalerId as any)?.businessProfile?.phone,
        },
        payment: payment
          ? {
              gatewayProvider: payment.gatewayProvider,
              gatewaySessionId: payment.gatewaySessionId,
              gatewayReference: payment.gatewayReference || null,
              refundReference: payment.refundReference || null,
              isLive: payment.isLive,
              status: payment.status,
              amount: payment.amount,
              currency: payment.currency,
              verifiedAt: payment.verifiedAt,
              expiresAt: payment.expiresAt,
              failureReason: payment.failureReason || null,
            }
          : null,
        createdAt: order.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/:id/status',
  authorize('wholesaler', 'super_admin'),
  validateBody(advanceOrderStatusSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        throw new ApiError(400, 'Invalid order identifier.', 'INVALID_ID');
      }

      const order = await Order.findById(req.params.id);
      if (!order) {
        throw new ApiError(404, 'Order not found.', 'NOT_FOUND');
      }

      if (
        req.user!.role === 'wholesaler' &&
        String(order.wholesalerId) !== String(req.user!._id)
      ) {
        throw new ApiError(403, 'You can only update fulfillment for your own orders.', 'FORBIDDEN_ORDER');
      }

      // Accept / reject: only for orders placed without online payment and still pending.
      // (An unpaid 'awaiting_payment' order can only be confirmed by a verified payment.)
      if (req.body.status === 'confirmed' || req.body.status === 'rejected') {
        if (order.orderStatus !== 'pending') {
          throw new ApiError(
            400,
            `Only pending orders can be accepted or rejected (this order is '${order.orderStatus}').`,
            'INVALID_STATUS_TRANSITION'
          );
        }
        const prevStatus = order.orderStatus;
        const decided = await decidePendingOrder(
          String(order._id),
          req.body.status,
          req.user!,
          req.body.note
        );
        if (!decided) {
          throw new ApiError(
            409,
            'This order was already answered or has expired. Refresh to see its status.',
            'ORDER_NO_LONGER_PENDING'
          );
        }

        await AuditLog.create({
          marketCode: decided.marketCode,
          actorId: req.user!._id,
          actorRole: req.user!.role,
          action: req.body.status === 'confirmed' ? 'order.accepted' : 'order.rejected',
          entityType: 'order',
          entityId: String(decided._id),
          before: { orderStatus: prevStatus },
          after: { orderStatus: decided.orderStatus },
          note: req.body.note || `Order ${decided.orderNumber} ${decided.orderStatus}`,
        });

        res.status(200).json({
          success: true,
          message:
            decided.orderStatus === 'confirmed' ? 'Order accepted.' : 'Order rejected.',
          data: {
            id: String(decided._id),
            orderStatus: decided.orderStatus,
            statusHistory: decided.statusHistory,
          },
        });
        return;
      }

      const allowedNext = VALID_ORDER_TRANSITIONS[order.orderStatus] || [];
      if (!allowedNext.includes(req.body.status)) {
        throw new ApiError(
          400,
          `Invalid order status transition from '${order.orderStatus}' to '${req.body.status}'.`,
          'INVALID_STATUS_TRANSITION'
        );
      }

      const prevStatus = order.orderStatus;
      order.orderStatus = req.body.status;
      order.statusHistory.push({
        from: prevStatus,
        to: req.body.status,
        actorId: req.user!._id as mongoose.Types.ObjectId,
        actorRole: req.user!.role,
        note: req.body.note || `Status advanced to ${req.body.status}.`,
        timestamp: new Date(),
      });
      await order.save();

      await AuditLog.create({
        marketCode: order.marketCode,
        actorId: req.user!._id,
        actorRole: req.user!.role,
        action: 'order.status_advanced',
        entityType: 'order',
        entityId: String(order._id),
        before: { orderStatus: prevStatus },
        after: { orderStatus: order.orderStatus },
        note: req.body.note || `Order ${order.orderNumber} marked ${order.orderStatus}`,
      });

      res.status(200).json({
        success: true,
        message: `Order status updated to ${order.orderStatus}.`,
        data: {
          id: String(order._id),
          orderStatus: order.orderStatus,
          statusHistory: order.statusHistory,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
