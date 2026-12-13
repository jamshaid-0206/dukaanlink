import { Router, type NextFunction, type Response } from 'express';
import mongoose from 'mongoose';
import {
  createOfferSchema,
  updateOfferSchema,
  updateOfferStockSchema,
} from '@dukaanlink/shared';
import { getMarketConfig } from '../config/marketConfig.js';
import {
  authenticate,
  authorize,
  requireVerifiedWholesaler,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AuditLog } from '../models/AuditLog.js';
import { Product } from '../models/Product.js';
import { StockAdjustment } from '../models/StockAdjustment.js';
import { WholesaleOffer } from '../models/WholesaleOffer.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.use(authenticate, authorize('wholesaler'));

router.get('/stock-history', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

    const filter = {
      marketCode: market.marketCode,
      wholesalerId: req.user!._id,
    };

    const [entries, total] = await Promise.all([
      StockAdjustment.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      StockAdjustment.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: entries.map((e) => ({
        id: String(e._id),
        offerId: String(e.offerId),
        wholesalerSku: e.wholesalerSku,
        previousQty: e.previousQty,
        newQty: e.newQty,
        delta: e.delta,
        reason: e.reason,
        createdAt: e.createdAt,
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

router.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    const filter: Record<string, unknown> = {
      marketCode: market.marketCode,
      wholesalerId: req.user!._id,
    };
    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      filter.moderationStatus = status;
    }

    const [offers, total] = await Promise.all([
      WholesaleOffer.find(filter)
        .populate('productId', 'canonicalSku brand name variantLabel packSize unitType unitLabel')
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      WholesaleOffer.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: offers.map((o) => {
        const prod = o.productId as unknown as {
          _id: mongoose.Types.ObjectId;
          canonicalSku: string;
          brand: string;
          name: { en: string; ur: string };
          variantLabel: string;
          packSize: string;
          unitType: string;
          unitLabel: { en: string; ur: string };
        } | null;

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
                unitType: prod.unitType,
                unitLabel: prod.unitLabel,
              }
            : null,
          wholesalePrice: o.wholesalePrice,
          moq: o.moq,
          stockQty: o.stockQty,
          reservedQty: o.reservedQty,
          availableQty: Math.max(0, o.stockQty - o.reservedQty),
          moderationStatus: o.moderationStatus,
          moderationNote: o.moderationNote || null,
          isActive: o.isActive,
          updatedAt: o.updatedAt,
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
});

router.get('/:id', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError(400, 'Invalid offer identifier.', 'INVALID_ID');
    }

    const offer = await WholesaleOffer.findOne({
      _id: req.params.id,
      wholesalerId: req.user!._id,
    })
      .populate('productId', 'canonicalSku brand name variantLabel packSize unitType unitLabel')
      .lean();

    if (!offer) {
      throw new ApiError(404, 'Offer not found in your warehouse.', 'NOT_FOUND');
    }

    const prod = offer.productId as any;
    res.status(200).json({
      success: true,
      data: {
        id: String(offer._id),
        wholesalerSku: offer.wholesalerSku,
        product: prod
          ? {
              id: String(prod._id),
              canonicalSku: prod.canonicalSku,
              brand: prod.brand,
              name: prod.name,
              variantLabel: prod.variantLabel,
              packSize: prod.packSize,
              unitType: prod.unitType,
              unitLabel: prod.unitLabel,
            }
          : null,
        wholesalePrice: offer.wholesalePrice,
        moq: offer.moq,
        stockQty: offer.stockQty,
        reservedQty: offer.reservedQty,
        availableQty: Math.max(0, offer.stockQty - offer.reservedQty),
        moderationStatus: offer.moderationStatus,
        moderationNote: offer.moderationNote || null,
        isActive: offer.isActive,
        updatedAt: offer.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/',
  requireVerifiedWholesaler,
  validateBody(createOfferSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const market = getMarketConfig();
      const product = await Product.findOne({
        _id: req.body.productId,
        marketCode: market.marketCode,
        isActive: true,
      });
      if (!product) {
        throw new ApiError(404, 'Selected canonical product does not exist.', 'NOT_FOUND');
      }

      const offer = await WholesaleOffer.create({
        marketCode: market.marketCode,
        productId: product._id,
        wholesalerId: req.user!._id,
        wholesalerSku: req.body.wholesalerSku,
        wholesalePrice: req.body.wholesalePrice,
        moq: req.body.moq,
        stockQty: req.body.stockQty,
        reservedQty: 0,
        moderationStatus: 'pending',
        isActive: true,
      });

      await Promise.all([
        StockAdjustment.create({
          marketCode: market.marketCode,
          wholesalerId: req.user!._id,
          offerId: offer._id,
          wholesalerSku: offer.wholesalerSku,
          previousQty: 0,
          newQty: offer.stockQty,
          delta: offer.stockQty,
          reason: 'Initial offer stock',
          actorId: req.user!._id,
        }),
        AuditLog.create({
          marketCode: market.marketCode,
          actorId: req.user!._id,
          actorRole: 'wholesaler',
          action: 'offer.created',
          entityType: 'offer',
          entityId: String(offer._id),
          after: {
            wholesalerSku: offer.wholesalerSku,
            wholesalePrice: offer.wholesalePrice,
            moq: offer.moq,
            stockQty: offer.stockQty,
          },
        }),
      ]);

      res.status(201).json({
        success: true,
        message: 'Supplier offer submitted for Super Admin moderation.',
        data: {
          id: String(offer._id),
          productId: String(offer.productId),
          wholesalerSku: offer.wholesalerSku,
          wholesalePrice: offer.wholesalePrice,
          moq: offer.moq,
          stockQty: offer.stockQty,
          reservedQty: offer.reservedQty,
          availableQty: offer.stockQty,
          moderationStatus: offer.moderationStatus,
          isActive: offer.isActive,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/:id',
  validateBody(updateOfferSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        throw new ApiError(400, 'Invalid offer identifier.', 'INVALID_ID');
      }

      const offer = await WholesaleOffer.findOne({
        _id: req.params.id,
        wholesalerId: req.user!._id,
      });
      if (!offer) {
        throw new ApiError(404, 'Offer not found in your warehouse.', 'NOT_FOUND');
      }

      const before = {
        wholesalePrice: offer.wholesalePrice,
        moq: offer.moq,
        isActive: offer.isActive,
      };

      if (req.body.wholesalePrice !== undefined) offer.wholesalePrice = req.body.wholesalePrice;
      if (req.body.moq !== undefined) offer.moq = req.body.moq;
      if (req.body.isActive !== undefined) offer.isActive = req.body.isActive;
      await offer.save();

      await AuditLog.create({
        marketCode: offer.marketCode,
        actorId: req.user!._id,
        actorRole: 'wholesaler',
        action: 'offer.updated',
        entityType: 'offer',
        entityId: String(offer._id),
        before,
        after: {
          wholesalePrice: offer.wholesalePrice,
          moq: offer.moq,
          isActive: offer.isActive,
        },
      });

      res.status(200).json({
        success: true,
        message: 'Supplier offer updated successfully.',
        data: {
          id: String(offer._id),
          wholesalePrice: offer.wholesalePrice,
          moq: offer.moq,
          stockQty: offer.stockQty,
          reservedQty: offer.reservedQty,
          availableQty: Math.max(0, offer.stockQty - offer.reservedQty),
          isActive: offer.isActive,
          updatedAt: offer.updatedAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/:id/stock',
  validateBody(updateOfferStockSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        throw new ApiError(400, 'Invalid offer identifier.', 'INVALID_ID');
      }

      const offer = await WholesaleOffer.findOne({
        _id: req.params.id,
        wholesalerId: req.user!._id,
      });
      if (!offer) {
        throw new ApiError(404, 'Offer not found in your warehouse.', 'NOT_FOUND');
      }

      if (req.body.stockQty < offer.reservedQty) {
        throw new ApiError(
          400,
          `Stock quantity cannot be reduced below currently reserved units (${offer.reservedQty}).`,
          'STOCK_BELOW_RESERVED'
        );
      }

      const previousQty = offer.stockQty;
      const newQty = req.body.stockQty;
      const delta = newQty - previousQty;
      const reason = req.body.reason || 'Manual warehouse stock adjustment';

      offer.stockQty = newQty;
      await offer.save();

      await Promise.all([
        StockAdjustment.create({
          marketCode: offer.marketCode,
          wholesalerId: req.user!._id,
          offerId: offer._id,
          wholesalerSku: offer.wholesalerSku,
          previousQty,
          newQty,
          delta,
          reason,
          actorId: req.user!._id,
        }),
        AuditLog.create({
          marketCode: offer.marketCode,
          actorId: req.user!._id,
          actorRole: 'wholesaler',
          action: 'stock.adjusted',
          entityType: 'stock',
          entityId: String(offer._id),
          before: { stockQty: previousQty },
          after: { stockQty: newQty, delta },
          note: reason,
        }),
      ]);

      res.status(200).json({
        success: true,
        message: 'Inventory updated and logged in audit trail.',
        data: {
          id: String(offer._id),
          stockQty: offer.stockQty,
          reservedQty: offer.reservedQty,
          availableQty: Math.max(0, offer.stockQty - offer.reservedQty),
          updatedAt: offer.updatedAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
