import { Router, type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { getMarketConfig } from '../config/marketConfig.js';
import { requireDatabase } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { WholesaleOffer } from '../models/WholesaleOffer.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

/**
 * Public/Retailer view of a Supplier Business Profile and its approved active offers.
 */
router.get('/:id', requireDatabase, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError(400, 'Invalid supplier identifier.', 'INVALID_ID');
    }

    const market = getMarketConfig();
    const supplier = await User.findOne({
      _id: req.params.id,
      marketCode: market.marketCode,
      role: 'wholesaler',
      isActive: true,
    })
      .select('fullName businessProfile createdAt')
      .lean();

    if (!supplier) {
      throw new ApiError(404, 'Supplier profile not found.', 'NOT_FOUND');
    }

    const offers = await WholesaleOffer.find({
      marketCode: market.marketCode,
      wholesalerId: supplier._id,
      isActive: true,
      moderationStatus: 'approved',
    })
      .populate('productId', 'canonicalSku brand name variantLabel packSize unitType unitLabel')
      .sort({ updatedAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: {
        supplier: {
          id: String(supplier._id),
          businessName: supplier.businessProfile.businessName,
          contactName: supplier.fullName,
          city: supplier.businessProfile.city,
          zoneCode: supplier.businessProfile.zoneCode || null,
          address: supplier.businessProfile.address,
          verificationStatus: supplier.businessProfile.verificationStatus,
          verifiedAt: supplier.businessProfile.verifiedAt || null,
          memberSince: supplier.createdAt,
        },
        offers: offers
          .filter((o) => Boolean(o.productId))
          .map((o) => {
            const prod = o.productId as unknown as {
              _id: mongoose.Types.ObjectId;
              canonicalSku: string;
              brand: string;
              name: { en: string; ur: string };
              variantLabel: string;
              packSize: string;
              unitType: string;
              unitLabel: { en: string; ur: string };
            };
            const availableQty = Math.max(0, o.stockQty - o.reservedQty);
            return {
              id: String(o._id),
              productId: String(prod._id),
              canonicalSku: prod.canonicalSku,
              brand: prod.brand,
              productName: prod.name,
              variantLabel: prod.variantLabel,
              packSize: prod.packSize,
              unitLabel: prod.unitLabel,
              wholesalePrice: o.wholesalePrice,
              moq: o.moq,
              availableQty,
              eligibleForOrder: availableQty >= o.moq,
              updatedAt: o.updatedAt,
            };
          }),
      },
      meta: { marketCode: market.marketCode, total: offers.length },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
