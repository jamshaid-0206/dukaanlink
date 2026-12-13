import { Router, type NextFunction, type Response } from 'express';
import { COMMITTED_PAYMENT_STATUSES } from '@dukaanlink/shared';
import { getMarketConfig } from '../config/marketConfig.js';
import { authenticate, authorize, type AuthenticatedRequest } from '../middleware/auth.js';
import { AuditLog } from '../models/AuditLog.js';
import { Order } from '../models/Order.js';
import { SubscriptionRecord } from '../models/SubscriptionRecord.js';

const router = Router();

router.use(authenticate, authorize('wholesaler'));

/**
 * Real sales & order summary strictly from verified paid orders belonging to this wholesaler.
 * Never fabricates numbers — returns 0 when no paid orders exist.
 */
router.get('/sales/summary', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const wholesalerId = req.user!._id;

    const paidStatuses = ['confirmed', 'packing', 'dispatched', 'delivered'];

    const [paidOrders, recentAuditLogs] = await Promise.all([
      Order.find({
        marketCode: market.marketCode,
        wholesalerId,
        orderStatus: { $in: paidStatuses },
        paymentStatus: { $in: COMMITTED_PAYMENT_STATUSES },
      })
        .select('subtotal orderStatus createdAt')
        .lean(),
      AuditLog.find({
        marketCode: market.marketCode,
        actorId: wholesalerId,
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const totalConfirmedOrders = paidOrders.length;
    const deliveredOrders = paidOrders.filter((o) => o.orderStatus === 'delivered').length;
    const inProgressOrders = totalConfirmedOrders - deliveredOrders;
    const grossSalesAmount = paidOrders.reduce((sum, o) => sum + o.subtotal, 0);
    const deliveredSalesAmount = paidOrders
      .filter((o) => o.orderStatus === 'delivered')
      .reduce((sum, o) => sum + o.subtotal, 0);

    res.status(200).json({
      success: true,
      data: {
        currency: market.currency.code,
        totalConfirmedOrders,
        deliveredOrders,
        inProgressOrders,
        grossSalesAmount,
        deliveredSalesAmount,
        recentAuditLogs: recentAuditLogs.map((log) => ({
          id: String(log._id),
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          note: log.note || null,
          createdAt: log.createdAt,
        })),
      },
      meta: { marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Real wholesaler subscription record (or null when no plan is assigned yet).
 */
router.get('/subscription', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const record = await SubscriptionRecord.findOne({
      marketCode: market.marketCode,
      wholesalerId: req.user!._id,
    })
      .sort({ updatedAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: record
        ? {
            id: String(record._id),
            planName: record.planName,
            status: record.status,
            billingCycle: record.billingCycle,
            feeAmount: record.feeAmount,
            currency: record.currency,
            commissionRatePct: record.commissionRatePct,
            currentPeriodStart: record.currentPeriodStart,
            currentPeriodEnd: record.currentPeriodEnd,
            notes: record.notes || null,
          }
        : null,
      meta: { marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
