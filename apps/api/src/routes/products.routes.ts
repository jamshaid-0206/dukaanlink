import { Router, type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { createProductSchema } from '@dukaanlink/shared';
import { getMarketConfig } from '../config/marketConfig.js';
import {
  authenticate,
  authorize,
  requireDatabase,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { WholesaleOffer } from '../models/WholesaleOffer.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

/**
 * Distinct live filter values (brands, categories, verified suppliers) for the active market.
 */
router.get('/filters', requireDatabase, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();

    const [categories, brands, suppliers] = await Promise.all([
      Category.find({ marketCode: market.marketCode, isActive: true })
        .sort({ sortOrder: 1, 'name.en': 1 })
        .select('name slug')
        .lean(),
      Product.distinct('brand', { marketCode: market.marketCode, isActive: true }),
      User.find({
        marketCode: market.marketCode,
        role: 'wholesaler',
        isActive: true,
        'businessProfile.verificationStatus': 'verified',
      })
        .select('businessProfile.businessName businessProfile.city businessProfile.zoneCode')
        .sort({ 'businessProfile.businessName': 1 })
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        categories: categories.map((c) => ({ id: String(c._id), name: c.name, slug: c.slug })),
        brands: brands.filter(Boolean).sort(),
        suppliers: suppliers.map((s) => ({
          id: String(s._id),
          businessName: s.businessProfile.businessName,
          city: s.businessProfile.city,
          zoneCode: s.businessProfile.zoneCode,
        })),
      },
      meta: { marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Paginated wholesale product catalogue.
 * Enriches each canonical Product with real aggregate pricing/stock strictly from
 * approved, active offers belonging to active, verified wholesalers.
 */
router.get('/', requireDatabase, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId.trim() : '';
    const brand = typeof req.query.brand === 'string' ? req.query.brand.trim() : '';
    const supplierId = typeof req.query.supplierId === 'string' ? req.query.supplierId.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
    const includeWithoutOffers = req.query.includeWithoutOffers === 'true';

    // Find all active verified wholesalers in this market
    const verifiedWholesalerQuery: Record<string, unknown> = {
      marketCode: market.marketCode,
      role: 'wholesaler',
      isActive: true,
      'businessProfile.verificationStatus': 'verified',
    };
    if (supplierId && mongoose.isValidObjectId(supplierId)) {
      verifiedWholesalerQuery._id = new mongoose.Types.ObjectId(supplierId);
    }
    const verifiedWholesalers = await User.find(verifiedWholesalerQuery)
      .select('_id businessProfile.businessName businessProfile.city')
      .lean();
    const verifiedWholesalerIds = verifiedWholesalers.map((w) => w._id);
    const wholesalerById = new Map(verifiedWholesalers.map((w) => [String(w._id), w]));

    // Build product match filter
    const productFilter: Record<string, unknown> = {
      marketCode: market.marketCode,
      isActive: true,
    };
    if (categoryId && mongoose.isValidObjectId(categoryId)) {
      productFilter.categoryId = new mongoose.Types.ObjectId(categoryId);
    }
    if (brand) {
      productFilter.brand = brand;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      productFilter.$or = [
        { 'name.en': regex },
        { 'name.ur': regex },
        { brand: regex },
        { canonicalSku: regex },
        { variantLabel: regex },
        { packSize: regex },
      ];
    }

    // Fetch matching products & live approved offers
    const [products, offers, categories] = await Promise.all([
      Product.find(productFilter).lean(),
      WholesaleOffer.find({
        marketCode: market.marketCode,
        isActive: true,
        moderationStatus: 'approved',
        wholesalerId: { $in: verifiedWholesalerIds },
      }).lean(),
      Category.find({ marketCode: market.marketCode }).select('name slug').lean(),
    ]);

    const categoryMap = new Map(categories.map((c) => [String(c._id), c]));
    const offersByProduct = new Map<string, typeof offers>();
    for (const offer of offers) {
      const key = String(offer.productId);
      const list = offersByProduct.get(key) || [];
      list.push(offer);
      offersByProduct.set(key, list);
    }

    let enriched = products.map((product) => {
      const prodOffers = offersByProduct.get(String(product._id)) || [];
      const prices = prodOffers.map((o) => o.wholesalePrice);
      const moqs = prodOffers.map((o) => o.moq);
      const totalAvailableQty = prodOffers.reduce(
        (sum, o) => sum + Math.max(0, o.stockQty - o.reservedQty),
        0
      );
      const cat = categoryMap.get(String(product.categoryId));

      // Best offer = lowest price, then lowest MOQ. Every offer here belongs to a verified wholesaler.
      const best = [...prodOffers].sort(
        (a, b) => a.wholesalePrice - b.wholesalePrice || a.moq - b.moq
      )[0];
      const bestSupplier = best ? wholesalerById.get(String(best.wholesalerId)) : undefined;
      const bestOffer =
        best && bestSupplier
          ? {
              offerId: String(best._id),
              wholesalePrice: best.wholesalePrice,
              moq: best.moq,
              availableQty: Math.max(0, best.stockQty - best.reservedQty),
              supplier: {
                id: String(bestSupplier._id),
                businessName: bestSupplier.businessProfile?.businessName ?? '',
                city: bestSupplier.businessProfile?.city ?? '',
                verificationStatus: 'verified' as const,
              },
            }
          : null;

      return {
        id: String(product._id),
        canonicalSku: product.canonicalSku,
        brand: product.brand,
        name: product.name,
        description: product.description,
        variantLabel: product.variantLabel,
        packSize: product.packSize,
        unitType: product.unitType,
        unitLabel: product.unitLabel,
        imageUrl: product.imageUrl || null,
        category: cat ? { id: String(cat._id), name: cat.name, slug: cat.slug } : null,
        offerSummary: {
          offerCount: prodOffers.length,
          lowestPrice: prices.length > 0 ? Math.min(...prices) : null,
          highestPrice: prices.length > 0 ? Math.max(...prices) : null,
          minMoq: moqs.length > 0 ? Math.min(...moqs) : null,
          totalAvailableQty,
          supplierCount: new Set(prodOffers.map((o) => String(o.wholesalerId))).size,
          bestOffer,
        },
        createdAt: product.createdAt,
      };
    });

    if (supplierId || !includeWithoutOffers) {
      enriched = enriched.filter((p) => p.offerSummary.offerCount > 0);
    }

    // Sort
    enriched.sort((a, b) => {
      if (sort === 'price_asc') {
        return (a.offerSummary.lowestPrice ?? Infinity) - (b.offerSummary.lowestPrice ?? Infinity);
      }
      if (sort === 'price_desc') {
        return (b.offerSummary.lowestPrice ?? -1) - (a.offerSummary.lowestPrice ?? -1);
      }
      if (sort === 'name_asc') {
        return a.name.en.localeCompare(b.name.en);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const total = enriched.length;
    const start = (page - 1) * limit;
    const paged = enriched.slice(start, start + limit);

    res.status(200).json({
      success: true,
      data: paged,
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

/**
 * Product Details + Equivalent Supplier Offer Comparison.
 * Every offer returned belongs to this exact canonical Product (same variantLabel, packSize, unitType).
 */
router.get('/:id', requireDatabase, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError(400, 'Invalid product identifier.', 'INVALID_ID');
    }

    const market = getMarketConfig();
    const product = await Product.findOne({
      _id: req.params.id,
      marketCode: market.marketCode,
      isActive: true,
    })
      .populate('categoryId', 'name slug')
      .lean();

    if (!product) {
      throw new ApiError(404, 'Product not found in active market.', 'NOT_FOUND');
    }

    const rawOffers = await WholesaleOffer.find({
      marketCode: market.marketCode,
      productId: product._id,
      isActive: true,
      moderationStatus: 'approved',
    })
      .populate('wholesalerId', 'businessProfile isActive')
      .sort({ wholesalePrice: 1, moq: 1 })
      .lean();

    const comparableOffers = rawOffers
      .filter((offer) => {
        const supplier = offer.wholesalerId as unknown as {
          _id: mongoose.Types.ObjectId;
          isActive: boolean;
          businessProfile: {
            businessName: string;
            city: string;
            zoneCode?: string;
            verificationStatus: string;
          };
        } | null;
        return (
          supplier &&
          supplier.isActive &&
          supplier.businessProfile?.verificationStatus === 'verified'
        );
      })
      .map((offer) => {
        const supplier = offer.wholesalerId as unknown as {
          _id: mongoose.Types.ObjectId;
          businessProfile: {
            businessName: string;
            city: string;
            zoneCode?: string;
            verificationStatus: string;
          };
        };
        const availableQty = Math.max(0, offer.stockQty - offer.reservedQty);

        return {
          id: String(offer._id),
          wholesalerSku: offer.wholesalerSku,
          supplier: {
            id: String(supplier._id),
            businessName: supplier.businessProfile.businessName,
            city: supplier.businessProfile.city,
            zoneCode: supplier.businessProfile.zoneCode || null,
            verificationStatus: supplier.businessProfile.verificationStatus,
          },
          variantLabel: product.variantLabel,
          packSize: product.packSize,
          unitType: product.unitType,
          unitLabel: product.unitLabel,
          wholesalePrice: offer.wholesalePrice,
          moq: offer.moq,
          stockQty: offer.stockQty,
          reservedQty: offer.reservedQty,
          availableQty,
          eligibleForOrder: availableQty >= offer.moq,
          updatedAt: offer.updatedAt,
        };
      });

    const cat = product.categoryId as unknown as {
      _id: mongoose.Types.ObjectId;
      name: { en: string; ur: string };
      slug: string;
    } | null;

    res.status(200).json({
      success: true,
      data: {
        product: {
          id: String(product._id),
          canonicalSku: product.canonicalSku,
          brand: product.brand,
          name: product.name,
          description: product.description,
          variantLabel: product.variantLabel,
          packSize: product.packSize,
          unitType: product.unitType,
          unitLabel: product.unitLabel,
          imageUrl: product.imageUrl || null,
          category: cat ? { id: String(cat._id), name: cat.name, slug: cat.slug } : null,
        },
        comparableOffers,
      },
      meta: {
        marketCode: market.marketCode,
        total: comparableOffers.length,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Create a canonical Product identity (no universal price).
 * Allowed for Super Admin and verified Wholesalers.
 */
router.post(
  '/',
  authenticate,
  authorize('super_admin', 'wholesaler'),
  validateBody(createProductSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (
        req.user!.role === 'wholesaler' &&
        req.user!.businessProfile.verificationStatus !== 'verified'
      ) {
        throw new ApiError(
          403,
          'Only verified wholesalers or Super Admins can create canonical catalog products.',
          'WHOLESALER_NOT_VERIFIED'
        );
      }

      const market = getMarketConfig();
      const category = await Category.findOne({
        _id: req.body.categoryId,
        marketCode: market.marketCode,
        isActive: true,
      });
      if (!category) {
        throw new ApiError(400, 'Selected category does not exist in active market.', 'INVALID_CATEGORY');
      }

      const product = await Product.create({
        marketCode: market.marketCode,
        ...req.body,
      });

      res.status(201).json({
        success: true,
        message: 'Canonical product created successfully.',
        data: {
          id: String(product._id),
          canonicalSku: product.canonicalSku,
          brand: product.brand,
          name: product.name,
          variantLabel: product.variantLabel,
          packSize: product.packSize,
          unitType: product.unitType,
          unitLabel: product.unitLabel,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
