import { Router, type NextFunction, type Response } from 'express';
import mongoose from 'mongoose';
import { COMMITTED_PAYMENT_STATUSES } from '@dukaanlink/shared';
import { getMarketConfig } from '../config/marketConfig.js';
import { authenticate, authorize, type AuthenticatedRequest } from '../middleware/auth.js';
import { Cart } from '../models/Cart.js';
import { Notification } from '../models/Notification.js';
import { Order } from '../models/Order.js';
import { SavedSupplier } from '../models/SavedSupplier.js';
import { User } from '../models/User.js';
import { WholesaleOffer } from '../models/WholesaleOffer.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.use(authenticate, authorize('retailer'));

/**
 * Real database-backed Retailer Overview.
 * Strictly excludes failed/expired payments from confirmed ordersPlaced and totalPurchaseValue.
 */
router.get('/overview', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const retailerId = req.user!._id;

    const confirmedPaidStatuses = ['confirmed', 'packing', 'dispatched', 'delivered'];
    const pendingStatuses = ['pending', 'awaiting_payment', 'confirmed', 'packing', 'dispatched'];

    const [verifiedPaidOrders, pendingOrdersCount, recentOrders, unreadNotifications] =
      await Promise.all([
        Order.find({
          marketCode: market.marketCode,
          retailerId,
          paymentStatus: { $in: COMMITTED_PAYMENT_STATUSES },
          orderStatus: { $in: confirmedPaidStatuses },
        })
          .sort({ createdAt: -1 })
          .select('orderNumber subtotal items orderStatus createdAt')
          .lean(),
        Order.countDocuments({
          marketCode: market.marketCode,
          retailerId,
          orderStatus: { $in: pendingStatuses },
        }),
        Order.find({ marketCode: market.marketCode, retailerId })
          .sort({ createdAt: -1 })
          .limit(5)
          .select('orderNumber subtotal currency orderStatus paymentStatus createdAt items')
          .lean(),
        Notification.countDocuments({
          marketCode: market.marketCode,
          userId: retailerId,
          isRead: false,
        }),
      ]);

    const ordersPlaced = verifiedPaidOrders.length;
    const totalPurchaseValue = verifiedPaidOrders.reduce((sum, o) => sum + o.subtotal, 0);

    // Build distinct recently purchased products strictly from verified paid orders
    const seenProducts = new Set<string>();
    const recentlyPurchasedProducts: Array<{
      productId: string;
      offerId: string;
      productName: string;
      unitLabel: string;
      lastUnitPrice: number;
      lastQuantity: number;
      orderId: string;
      orderNumber: string;
      purchasedAt: Date;
    }> = [];

    for (const order of verifiedPaidOrders) {
      for (const item of order.items) {
        const pid = String(item.productId);
        if (seenProducts.has(pid)) continue;
        seenProducts.add(pid);
        recentlyPurchasedProducts.push({
          productId: pid,
          offerId: String(item.offerId),
          productName: item.productName,
          unitLabel: item.unitLabel,
          lastUnitPrice: item.unitPrice,
          lastQuantity: item.quantity,
          orderId: String(order._id),
          orderNumber: order.orderNumber,
          purchasedAt: order.createdAt,
        });
        if (recentlyPurchasedProducts.length >= 6) break;
      }
      if (recentlyPurchasedProducts.length >= 6) break;
    }

    res.status(200).json({
      success: true,
      data: {
        currency: market.currency.code,
        metrics: {
          ordersPlaced,
          totalPurchaseValue,
          pendingOrders: pendingOrdersCount,
          unreadNotifications,
        },
        recentlyPurchasedProducts,
        recentOrders: recentOrders.map((o) => ({
          id: String(o._id),
          orderNumber: o.orderNumber,
          itemCount: o.items.length,
          subtotal: o.subtotal,
          currency: o.currency,
          orderStatus: o.orderStatus,
          paymentStatus: o.paymentStatus,
          createdAt: o.createdAt,
        })),
      },
      meta: { marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Reorder eligible items from a previous retailer order into the active shopping cart.
 */
router.post(
  '/orders/:orderId/reorder',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!mongoose.isValidObjectId(req.params.orderId)) {
        throw new ApiError(400, 'Invalid order identifier.', 'INVALID_ID');
      }

      const market = getMarketConfig();
      const order = await Order.findOne({
        _id: req.params.orderId,
        retailerId: req.user!._id,
        marketCode: market.marketCode,
      }).lean();

      if (!order) {
        throw new ApiError(404, 'Previous order not found.', 'NOT_FOUND');
      }

      let cart = await Cart.findOne({
        retailerId: req.user!._id,
        marketCode: market.marketCode,
      });
      if (!cart) {
        cart = await Cart.create({
          marketCode: market.marketCode,
          retailerId: req.user!._id,
          items: [],
        });
      }

      let addedCount = 0;
      const skippedItems: Array<{ productName: string; reason: string }> = [];

      for (const item of order.items) {
        const offer = await WholesaleOffer.findOne({
          _id: item.offerId,
          marketCode: market.marketCode,
          isActive: true,
          moderationStatus: 'approved',
        }).populate('wholesalerId', 'isActive businessProfile.verificationStatus');

        const supplier = offer?.wholesalerId as any;
        if (
          !offer ||
          !supplier?.isActive ||
          supplier.businessProfile?.verificationStatus !== 'verified'
        ) {
          skippedItems.push({ productName: item.productName, reason: 'Offer no longer available' });
          continue;
        }

        const availableQty = Math.max(0, offer.stockQty - offer.reservedQty);
        const targetQty = Math.max(item.quantity, offer.moq);
        if (availableQty < targetQty) {
          skippedItems.push({
            productName: item.productName,
            reason: `Insufficient stock (available: ${availableQty}, MOQ: ${offer.moq})`,
          });
          continue;
        }

        const existingIdx = cart.items.findIndex(
          (ci) => String(ci.offerId) === String(offer._id)
        );
        if (existingIdx >= 0) {
          cart.items[existingIdx].quantity = targetQty;
        } else {
          cart.items.push({ offerId: offer._id as mongoose.Types.ObjectId, quantity: targetQty });
        }
        addedCount += 1;
      }

      await cart.save();

      res.status(200).json({
        success: true,
        message:
          addedCount > 0
            ? `${addedCount} item(s) added to your cart from order ${order.orderNumber}.`
            : 'No items from that order are currently eligible to reorder.',
        data: { addedCount, skippedItems },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Saved Suppliers CRUD
 */
router.get('/saved-suppliers', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const saved = await SavedSupplier.find({
      marketCode: market.marketCode,
      retailerId: req.user!._id,
    })
      .populate('wholesalerId', 'businessProfile isActive')
      .sort({ createdAt: -1 })
      .lean();

    const supplierIds = saved
      .map((s) => (s.wholesalerId as any)?._id)
      .filter(Boolean);

    const offerCounts = await WholesaleOffer.aggregate([
      {
        $match: {
          marketCode: market.marketCode,
          wholesalerId: { $in: supplierIds },
          isActive: true,
          moderationStatus: 'approved',
        },
      },
      { $group: { _id: '$wholesalerId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(offerCounts.map((c) => [String(c._id), c.count as number]));

    res.status(200).json({
      success: true,
      data: saved
        .filter((s) => Boolean(s.wholesalerId))
        .map((s) => {
          const sup = s.wholesalerId as any;
          return {
            id: String(sup._id),
            businessName: sup.businessProfile?.businessName || 'Supplier',
            city: sup.businessProfile?.city || '',
            zoneCode: sup.businessProfile?.zoneCode || null,
            verificationStatus: sup.businessProfile?.verificationStatus || 'pending',
            isActive: Boolean(sup.isActive),
            activeOfferCount: countMap.get(String(sup._id)) || 0,
            savedAt: s.createdAt,
          };
        }),
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/saved-suppliers/:wholesalerId',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!mongoose.isValidObjectId(req.params.wholesalerId)) {
        throw new ApiError(400, 'Invalid supplier identifier.', 'INVALID_ID');
      }
      const market = getMarketConfig();
      const supplier = await User.findOne({
        _id: req.params.wholesalerId,
        marketCode: market.marketCode,
        role: 'wholesaler',
        isActive: true,
      });
      if (!supplier) {
        throw new ApiError(404, 'Supplier not found.', 'NOT_FOUND');
      }

      await SavedSupplier.updateOne(
        { retailerId: req.user!._id, wholesalerId: supplier._id },
        {
          $setOnInsert: {
            marketCode: market.marketCode,
            retailerId: req.user!._id,
            wholesalerId: supplier._id,
          },
        },
        { upsert: true }
      );

      res.status(201).json({
        success: true,
        message: `${supplier.businessProfile.businessName} saved to your suppliers.`,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/saved-suppliers/:wholesalerId',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await SavedSupplier.deleteOne({
        retailerId: req.user!._id,
        wholesalerId: req.params.wholesalerId,
      });
      res.status(200).json({
        success: true,
        message: 'Supplier removed from saved list.',
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Retailer Notifications
 */
router.get('/notifications', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const items = await Notification.find({
      marketCode: market.marketCode,
      userId: req.user!._id,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const unreadCount = items.filter((i) => !i.isRead).length;

    res.status(200).json({
      success: true,
      data: {
        unreadCount,
        items: items.map((n) => ({
          id: String(n._id),
          type: n.type,
          title: n.title,
          body: n.body,
          entityType: n.entityType || null,
          entityId: n.entityId || null,
          isRead: n.isRead,
          createdAt: n.createdAt,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/notifications/read-all',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await Notification.updateMany(
        { userId: req.user!._id, isRead: false },
        { $set: { isRead: true } }
      );
      res.status(200).json({ success: true, message: 'All notifications marked as read.' });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/notifications/:id/read',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await Notification.updateOne(
        { _id: req.params.id, userId: req.user!._id },
        { $set: { isRead: true } }
      );
      res.status(200).json({ success: true, message: 'Notification marked as read.' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
