import { Router, type NextFunction, type Response } from 'express';
import mongoose from 'mongoose';
import { upsertCartItemSchema } from '@dukaanlink/shared';
import { getMarketConfig } from '../config/marketConfig.js';
import { authenticate, authorize, type AuthenticatedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { Cart } from '../models/Cart.js';
import { WholesaleOffer } from '../models/WholesaleOffer.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.use(authenticate, authorize('retailer'));

const buildHydratedCart = async (retailerId: mongoose.Types.ObjectId, marketCode: string) => {
  const cart = await Cart.findOne({ retailerId, marketCode }).lean();
  if (!cart || cart.items.length === 0) {
    return { items: [], subtotal: 0, itemCount: 0, allEligible: true };
  }

  const offerIds = cart.items.map((i) => i.offerId);
  const offers = await WholesaleOffer.find({ _id: { $in: offerIds } })
    .populate('productId', 'canonicalSku brand name variantLabel packSize unitType unitLabel')
    .populate('wholesalerId', 'businessProfile isActive')
    .lean();

  const offerMap = new Map(offers.map((o) => [String(o._id), o]));

  let subtotal = 0;
  let allEligible = true;

  const hydratedItems = cart.items
    .map((item) => {
      const offer = offerMap.get(String(item.offerId));
      if (!offer || !offer.productId || !offer.wholesalerId) return null;

      const product = offer.productId as unknown as {
        _id: mongoose.Types.ObjectId;
        canonicalSku: string;
        brand: string;
        name: { en: string; ur: string };
        variantLabel: string;
        packSize: string;
        unitLabel: { en: string; ur: string };
      };
      const supplier = offer.wholesalerId as unknown as {
        _id: mongoose.Types.ObjectId;
        isActive: boolean;
        businessProfile: { businessName: string; verificationStatus: string };
      };

      const availableQty = Math.max(0, offer.stockQty - offer.reservedQty);
      const isOfferLive =
        offer.isActive &&
        offer.moderationStatus === 'approved' &&
        supplier.isActive &&
        supplier.businessProfile.verificationStatus === 'verified';
      const meetsMoq = item.quantity >= offer.moq;
      const inStock = item.quantity <= availableQty;
      const eligible = isOfferLive && meetsMoq && inStock;

      if (!eligible) allEligible = false;
      const lineTotal = offer.wholesalePrice * item.quantity;
      subtotal += lineTotal;

      return {
        offerId: String(offer._id),
        productId: String(product._id),
        productName: product.name,
        brand: product.brand,
        variantLabel: product.variantLabel,
        packSize: product.packSize,
        unitLabel: product.unitLabel,
        supplierId: String(supplier._id),
        supplierName: supplier.businessProfile.businessName,
        wholesalePrice: offer.wholesalePrice,
        moq: offer.moq,
        availableQty,
        quantity: item.quantity,
        lineTotal,
        eligible,
        ineligibleReason: !isOfferLive
          ? 'Offer is no longer active'
          : !meetsMoq
            ? `Minimum order quantity is ${offer.moq}`
            : !inStock
              ? `Only ${availableQty} units available`
              : null,
      };
    })
    .filter((i): i is NonNullable<typeof i> => i !== null);

  return {
    items: hydratedItems,
    subtotal,
    itemCount: hydratedItems.length,
    allEligible,
  };
};

router.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const cart = await buildHydratedCart(req.user!._id as mongoose.Types.ObjectId, market.marketCode);
    res.status(200).json({
      success: true,
      data: cart,
      meta: { marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
});

router.put(
  '/items',
  validateBody(upsertCartItemSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const market = getMarketConfig();
      const { offerId, quantity } = req.body;

      if (!mongoose.isValidObjectId(offerId)) {
        throw new ApiError(400, 'Invalid supplier offer ID.', 'INVALID_ID');
      }

      const offer = await WholesaleOffer.findOne({
        _id: offerId,
        marketCode: market.marketCode,
        isActive: true,
        moderationStatus: 'approved',
      }).populate('wholesalerId', 'isActive businessProfile.verificationStatus');

      if (!offer) {
        throw new ApiError(404, 'Supplier offer is unavailable or not approved.', 'OFFER_UNAVAILABLE');
      }

      const supplier = offer.wholesalerId as unknown as {
        isActive: boolean;
        businessProfile: { verificationStatus: string };
      } | null;

      if (!supplier?.isActive || supplier.businessProfile?.verificationStatus !== 'verified') {
        throw new ApiError(400, 'Supplier is not currently verified for orders.', 'SUPPLIER_UNVERIFIED');
      }

      if (quantity < offer.moq) {
        throw new ApiError(
          400,
          `Minimum order quantity for this supplier offer is ${offer.moq}.`,
          'MOQ_NOT_MET'
        );
      }

      const availableQty = Math.max(0, offer.stockQty - offer.reservedQty);
      if (quantity > availableQty) {
        throw new ApiError(
          400,
          `Requested quantity (${quantity}) exceeds available stock (${availableQty}).`,
          'INSUFFICIENT_STOCK'
        );
      }

      let cart = await Cart.findOne({
        retailerId: req.user!._id,
        marketCode: market.marketCode,
      });

      if (!cart) {
        cart = await Cart.create({
          marketCode: market.marketCode,
          retailerId: req.user!._id,
          items: [{ offerId: offer._id, quantity }],
        });
      } else {
        const idx = cart.items.findIndex((i) => String(i.offerId) === String(offer._id));
        if (idx >= 0) {
          cart.items[idx].quantity = quantity;
        } else {
          cart.items.push({ offerId: offer._id as mongoose.Types.ObjectId, quantity });
        }
        await cart.save();
      }

      const hydrated = await buildHydratedCart(
        req.user!._id as mongoose.Types.ObjectId,
        market.marketCode
      );
      res.status(200).json({
        success: true,
        message: 'Cart updated successfully.',
        data: hydrated,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.delete('/items/:offerId', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    await Cart.updateOne(
      { retailerId: req.user!._id, marketCode: market.marketCode },
      { $pull: { items: { offerId: req.params.offerId } } }
    );
    const hydrated = await buildHydratedCart(
      req.user!._id as mongoose.Types.ObjectId,
      market.marketCode
    );
    res.status(200).json({
      success: true,
      message: 'Item removed from cart.',
      data: hydrated,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
