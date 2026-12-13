import { Router, type NextFunction, type Response } from 'express';
import { z } from 'zod';
import {
  moderateOfferSchema,
  updateUserStatusSchema,
  wholesalerVerificationDecisionSchema,
} from '@dukaanlink/shared';
import { getMarketConfig } from '../config/marketConfig.js';
import { authenticate, authorize, type AuthenticatedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AuditLog } from '../models/AuditLog.js';
import { CommissionRecord } from '../models/CommissionRecord.js';
import { Complaint } from '../models/Complaint.js';
import { Order } from '../models/Order.js';
import { PaymentTransaction } from '../models/PaymentTransaction.js';
import { SubscriptionRecord } from '../models/SubscriptionRecord.js';
import { User } from '../models/User.js';
import { WholesaleOffer } from '../models/WholesaleOffer.js';
import { getPaymentGateway } from '../modules/payments/gatewayRegistry.js';
import { revokeAllUserSessions } from '../services/auth.service.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.use(authenticate, authorize('super_admin'));

const updateComplaintSchema = z.object({
  status: z.enum(['under_review', 'resolved', 'dismissed']),
  resolutionNote: z.string().trim().min(5, 'Resolution note must be at least 5 characters').max(1000),
});

const assignSubscriptionSchema = z.object({
  wholesalerId: z.string().trim().min(12),
  planName: z.string().trim().min(2).max(80),
  status: z.enum(['trial', 'active', 'past_due', 'cancelled']),
  billingCycle: z.enum(['monthly', 'quarterly', 'annual']),
  feeAmount: z.number().min(0),
  commissionRatePct: z.number().min(0).max(100),
  periodDays: z.number().int().min(1).max(365).default(30),
  notes: z.string().trim().max(300).optional(),
});

// 1. Wholesaler Verification Queue
router.get('/wholesalers', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const statusFilter =
      typeof req.query.status === 'string' &&
      ['pending', 'verified', 'rejected'].includes(req.query.status)
        ? req.query.status
        : undefined;

    const query: Record<string, unknown> = {
      marketCode: market.marketCode,
      role: 'wholesaler',
    };
    if (statusFilter) query['businessProfile.verificationStatus'] = statusFilter;

    const wholesalers = await User.find(query).sort({ createdAt: -1 }).limit(100);
    res.status(200).json({
      success: true,
      data: wholesalers.map((w) => w.toJSON()),
      meta: { total: wholesalers.length, marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/wholesalers/:id/verify',
  validateBody(wholesalerVerificationDecisionSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const wholesaler = await User.findOne({ _id: req.params.id, role: 'wholesaler' });
      if (!wholesaler) {
        throw new ApiError(404, 'Wholesaler account not found.', 'NOT_FOUND');
      }

      const prevStatus = wholesaler.businessProfile.verificationStatus;
      const { decision, rejectionReason } = req.body;

      wholesaler.businessProfile.verificationStatus = decision;
      wholesaler.businessProfile.verifiedBy = req.user!._id as any;
      wholesaler.businessProfile.verifiedAt = new Date();
      wholesaler.businessProfile.rejectionReason =
        decision === 'rejected' ? rejectionReason : undefined;

      await wholesaler.save();

      await AuditLog.create({
        marketCode: wholesaler.marketCode,
        actorId: req.user!._id,
        actorRole: 'super_admin',
        action: `wholesaler.${decision}`,
        entityType: 'user',
        entityId: String(wholesaler._id),
        before: { verificationStatus: prevStatus },
        after: { verificationStatus: decision },
        note: rejectionReason || 'Wholesaler approved by Super Admin',
      });

      res.status(200).json({
        success: true,
        message:
          decision === 'verified'
            ? 'Wholesaler approved and verified.'
            : 'Wholesaler verification rejected.',
        data: { user: wholesaler.toJSON() },
      });
    } catch (error) {
      next(error);
    }
  }
);

// 2. Retailer & Wholesaler Account Management
router.get('/users', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const roleFilter =
      typeof req.query.role === 'string' && ['retailer', 'wholesaler'].includes(req.query.role)
        ? req.query.role
        : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const query: Record<string, unknown> = {
      marketCode: market.marketCode,
      role: roleFilter ? roleFilter : { $in: ['retailer', 'wholesaler'] },
    };
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { fullName: regex },
        { email: regex },
        { 'businessProfile.businessName': regex },
        { 'businessProfile.city': regex },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: users.map((u) => u.toJSON()),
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
});

router.patch(
  '/users/:id/status',
  validateBody(updateUserStatusSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (String(req.user!._id) === String(req.params.id)) {
        throw new ApiError(
          400,
          'You cannot suspend your own Super Admin account.',
          'SELF_SUSPEND_FORBIDDEN'
        );
      }

      const target = await User.findById(req.params.id);
      if (!target) {
        throw new ApiError(404, 'User account not found.', 'NOT_FOUND');
      }

      const prevActive = target.isActive;
      target.isActive = req.body.isActive;
      await target.save();

      if (!target.isActive) {
        await revokeAllUserSessions(String(target._id));
      }

      await AuditLog.create({
        marketCode: target.marketCode,
        actorId: req.user!._id,
        actorRole: 'super_admin',
        action: target.isActive ? 'user.reactivated' : 'user.suspended',
        entityType: 'user',
        entityId: String(target._id),
        before: { isActive: prevActive },
        after: { isActive: target.isActive },
        note:
          req.body.reason ||
          (target.isActive ? 'Account reactivated by Super Admin' : 'Account suspended by Super Admin'),
      });

      res.status(200).json({
        success: true,
        message: target.isActive
          ? 'Account reactivated successfully.'
          : 'Account suspended and all active sessions revoked.',
        data: { user: target.toJSON() },
      });
    } catch (error) {
      next(error);
    }
  }
);

// 3. Offer Moderation
router.get('/offers', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const statusFilter =
      typeof req.query.status === 'string' &&
      ['pending', 'approved', 'rejected'].includes(req.query.status)
        ? req.query.status
        : undefined;

    const query: Record<string, unknown> = { marketCode: market.marketCode };
    if (statusFilter) query.moderationStatus = statusFilter;

    const offers = await WholesaleOffer.find(query)
      .populate('productId', 'canonicalSku brand name variantLabel packSize unitLabel')
      .populate('wholesalerId', 'businessProfile.businessName businessProfile.city')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.status(200).json({
      success: true,
      data: offers.map((o) => {
        const prod = o.productId as any;
        const sup = o.wholesalerId as any;
        return {
          id: String(o._id),
          wholesalerSku: o.wholesalerSku,
          product: prod
            ? {
                id: String(prod._id),
                canonicalSku: prod.canonicalSku,
                brand: prod.brand,
                name: prod.name,
                variantLabel: prod.variantLabel,
                packSize: prod.packSize,
                unitLabel: prod.unitLabel,
              }
            : null,
          supplier: sup
            ? {
                id: String(sup._id),
                businessName: sup.businessProfile?.businessName,
                city: sup.businessProfile?.city,
              }
            : null,
          wholesalePrice: o.wholesalePrice,
          moq: o.moq,
          stockQty: o.stockQty,
          moderationStatus: o.moderationStatus,
          moderationNote: o.moderationNote || null,
          isActive: o.isActive,
          createdAt: o.createdAt,
        };
      }),
      meta: { total: offers.length, marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/offers/:id/moderate',
  validateBody(moderateOfferSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const offer = await WholesaleOffer.findById(req.params.id);
      if (!offer) {
        throw new ApiError(404, 'Supplier offer not found.', 'NOT_FOUND');
      }

      const prevStatus = offer.moderationStatus;
      offer.moderationStatus = req.body.decision;
      offer.moderationNote =
        req.body.decision === 'rejected' ? req.body.moderationNote : undefined;
      await offer.save();

      await AuditLog.create({
        marketCode: offer.marketCode,
        actorId: req.user!._id,
        actorRole: 'super_admin',
        action: `offer.${req.body.decision}`,
        entityType: 'offer',
        entityId: String(offer._id),
        before: { moderationStatus: prevStatus },
        after: { moderationStatus: offer.moderationStatus },
        note: req.body.moderationNote || `Offer ${req.body.decision} by Super Admin`,
      });

      res.status(200).json({
        success: true,
        message:
          req.body.decision === 'approved'
            ? 'Offer approved and live in the wholesale marketplace.'
            : 'Offer rejected.',
        data: {
          id: String(offer._id),
          moderationStatus: offer.moderationStatus,
          moderationNote: offer.moderationNote || null,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// 4. Platform Order Monitoring (read-only historical records)
router.get('/orders', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const query: Record<string, unknown> = { marketCode: market.marketCode };
    if (status && status !== 'all') query.orderStatus = status;
    if (search) {
      query.orderNumber = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }

    const [orders, total] = await Promise.all([
      Order.find(query)
        .populate('retailerId', 'businessProfile.businessName')
        .populate('wholesalerId', 'businessProfile.businessName')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: orders.map((o) => ({
        id: String(o._id),
        orderNumber: o.orderNumber,
        retailerName: (o.retailerId as any)?.businessProfile?.businessName || 'Retailer',
        wholesalerName: (o.wholesalerId as any)?.businessProfile?.businessName || 'Wholesaler',
        itemCount: o.items.length,
        subtotal: o.subtotal,
        currency: o.currency,
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        createdAt: o.createdAt,
      })),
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
});

// 5. Payment Monitoring & Financial Summary (read-only, zero secrets)
router.get('/payments', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    const query: Record<string, unknown> = { marketCode: market.marketCode };
    if (status && status !== 'all') query.status = status;

    const [txs, total, allMarketTxs] = await Promise.all([
      PaymentTransaction.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      PaymentTransaction.countDocuments(query),
      PaymentTransaction.find({ marketCode: market.marketCode })
        .select('amount status')
        .lean(),
    ]);

    const verifiedTxs = allMarketTxs.filter((t) => t.status === 'verified_paid');
    const summary = {
      currency: market.currency.code,
      totalVerifiedVolume: verifiedTxs.reduce((s, t) => s + t.amount, 0),
      verifiedCount: verifiedTxs.length,
      pendingCount: allMarketTxs.filter((t) => t.status === 'pending_gateway').length,
      failedOrExpiredCount: allMarketTxs.filter(
        (t) => t.status === 'failed' || t.status === 'expired'
      ).length,
      refundedCount: allMarketTxs.filter(
        (t) => t.status === 'refund_pending' || t.status === 'refunded'
      ).length,
    };

    res.status(200).json({
      success: true,
      data: {
        summary,
        transactions: txs.map((t) => ({
          id: String(t._id),
          orderId: String(t.orderId),
          orderNumber: t.orderNumber,
          gatewayProvider: t.gatewayProvider,
          gatewaySessionId: t.gatewaySessionId,
          gatewayReference: t.gatewayReference || null,
          refundReference: t.refundReference || null,
          isLive: t.isLive,
          amount: t.amount,
          currency: t.currency,
          status: t.status,
          verifiedAt: t.verifiedAt || null,
          failureReason: t.failureReason || null,
          createdAt: t.createdAt,
        })),
      },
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
});

// 6. Complaints & Disputes
router.get('/complaints', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const query: Record<string, unknown> = { marketCode: market.marketCode };
    if (status && status !== 'all') query.status = status;

    const complaints = await Complaint.find(query)
      .populate('raisedByUserId', 'fullName businessProfile.businessName')
      .populate('againstUserId', 'fullName businessProfile.businessName')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.status(200).json({
      success: true,
      data: complaints.map((c) => ({
        id: String(c._id),
        orderId: String(c.orderId),
        orderNumber: c.orderNumber,
        raisedBy: (c.raisedByUserId as any)?.businessProfile?.businessName || 'User',
        against: (c.againstUserId as any)?.businessProfile?.businessName || 'User',
        category: c.category,
        description: c.description,
        status: c.status,
        resolutionNote: c.resolutionNote || null,
        resolvedAt: c.resolvedAt || null,
        createdAt: c.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/complaints/:id',
  validateBody(updateComplaintSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const complaint = await Complaint.findById(req.params.id);
      if (!complaint) {
        throw new ApiError(404, 'Complaint record not found.', 'NOT_FOUND');
      }
      const prevStatus = complaint.status;
      complaint.status = req.body.status;
      complaint.resolutionNote = req.body.resolutionNote;
      complaint.resolvedBy = req.user!._id as any;
      if (req.body.status === 'resolved' || req.body.status === 'dismissed') {
        complaint.resolvedAt = new Date();
      }
      await complaint.save();

      await AuditLog.create({
        marketCode: complaint.marketCode,
        actorId: req.user!._id,
        actorRole: 'super_admin',
        action: `complaint.${complaint.status}`,
        entityType: 'order',
        entityId: String(complaint.orderId),
        before: { status: prevStatus },
        after: { status: complaint.status },
        note: complaint.resolutionNote,
      });

      res.status(200).json({
        success: true,
        message: 'Complaint status updated.',
        data: { id: String(complaint._id), status: complaint.status },
      });
    } catch (error) {
      next(error);
    }
  }
);

// 7. Subscriptions & Commissions
router.get('/subscriptions', async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const subs = await SubscriptionRecord.find({ marketCode: market.marketCode })
      .populate('wholesalerId', 'businessProfile.businessName businessProfile.city')
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    res.status(200).json({
      success: true,
      data: subs.map((s) => ({
        id: String(s._id),
        wholesalerId: String((s.wholesalerId as any)?._id || s.wholesalerId),
        wholesalerName: (s.wholesalerId as any)?.businessProfile?.businessName || 'Wholesaler',
        planName: s.planName,
        status: s.status,
        billingCycle: s.billingCycle,
        feeAmount: s.feeAmount,
        currency: s.currency,
        commissionRatePct: s.commissionRatePct,
        currentPeriodStart: s.currentPeriodStart,
        currentPeriodEnd: s.currentPeriodEnd,
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/subscriptions',
  validateBody(assignSubscriptionSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const market = getMarketConfig();
      const wholesaler = await User.findOne({
        _id: req.body.wholesalerId,
        role: 'wholesaler',
        marketCode: market.marketCode,
      });
      if (!wholesaler) {
        throw new ApiError(404, 'Wholesaler not found in active market.', 'NOT_FOUND');
      }

      const now = new Date();
      const end = new Date(now.getTime() + req.body.periodDays * 24 * 60 * 60 * 1000);

      const record = await SubscriptionRecord.create({
        marketCode: market.marketCode,
        wholesalerId: wholesaler._id,
        planName: req.body.planName,
        status: req.body.status,
        billingCycle: req.body.billingCycle,
        feeAmount: req.body.feeAmount,
        currency: market.currency.code,
        commissionRatePct: req.body.commissionRatePct,
        currentPeriodStart: now,
        currentPeriodEnd: end,
        notes: req.body.notes,
      });

      await AuditLog.create({
        marketCode: market.marketCode,
        actorId: req.user!._id,
        actorRole: 'super_admin',
        action: 'subscription.assigned',
        entityType: 'user',
        entityId: String(wholesaler._id),
        after: {
          planName: record.planName,
          feeAmount: record.feeAmount,
          commissionRatePct: record.commissionRatePct,
        },
        note: req.body.notes || `Assigned ${record.planName}`,
      });

      res.status(201).json({
        success: true,
        message: 'Subscription plan assigned successfully.',
        data: { id: String(record._id), planName: record.planName, status: record.status },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/commissions', async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const records = await CommissionRecord.find({ marketCode: market.marketCode })
      .populate('wholesalerId', 'businessProfile.businessName')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const totalAccrued = records
      .filter((r) => r.status === 'accrued')
      .reduce((s, r) => s + r.commissionAmount, 0);
    const totalSettled = records
      .filter((r) => r.status === 'settled')
      .reduce((s, r) => s + r.commissionAmount, 0);

    res.status(200).json({
      success: true,
      data: {
        currency: market.currency.code,
        summary: { totalAccrued, totalSettled, totalCount: records.length },
        records: records.map((r) => ({
          id: String(r._id),
          orderNumber: r.orderNumber,
          wholesalerName: (r.wholesalerId as any)?.businessProfile?.businessName || 'Wholesaler',
          grossOrderAmount: r.grossOrderAmount,
          commissionRatePct: r.commissionRatePct,
          commissionAmount: r.commissionAmount,
          currency: r.currency,
          status: r.status,
          createdAt: r.createdAt,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

// 8. Market Configuration (safe non-secret view)
router.get('/market-config', (_req: AuthenticatedRequest, res: Response) => {
  const market = getMarketConfig();
  const gateway = getPaymentGateway();

  res.status(200).json({
    success: true,
    data: {
      market,
      gatewayReadiness: {
        provider: gateway.providerName,
        isLive: gateway.isLive,
        integrationStatus: gateway.integrationStatus,
      },
    },
  });
});

// 9. Immutable Audit Logs
router.get('/audit-logs', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
    const entityType = typeof req.query.entityType === 'string' ? req.query.entityType : undefined;

    const query: Record<string, unknown> = { marketCode: market.marketCode };
    if (entityType && entityType !== 'all') query.entityType = entityType;

    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .populate('actorId', 'fullName email role')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: logs.map((l) => ({
        id: String(l._id),
        actorName: (l.actorId as any)?.fullName || 'System',
        actorEmail: (l.actorId as any)?.email || '',
        actorRole: l.actorRole,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId,
        note: l.note || null,
        createdAt: l.createdAt,
      })),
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
});

export default router;
