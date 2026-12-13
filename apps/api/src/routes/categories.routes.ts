import { Router, type NextFunction, type Request, type Response } from 'express';
import { createCategorySchema, updateCategorySchema } from '@dukaanlink/shared';
import { getMarketConfig } from '../config/marketConfig.js';
import { authenticate, authorize, requireDatabase } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { Category } from '../models/Category.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.get('/', requireDatabase, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const market = getMarketConfig();
    const includeInactive = req.query.includeInactive === 'true';
    const filter: Record<string, unknown> = { marketCode: market.marketCode };
    if (!includeInactive) filter.isActive = true;

    const categories = await Category.find(filter).sort({ sortOrder: 1, 'name.en': 1 }).lean();
    res.status(200).json({
      success: true,
      data: categories.map((c) => ({
        id: String(c._id),
        name: c.name,
        slug: c.slug,
        description: c.description,
        sortOrder: c.sortOrder,
        isActive: c.isActive,
      })),
      meta: { total: categories.length, marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/',
  authenticate,
  authorize('super_admin'),
  validateBody(createCategorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const market = getMarketConfig();
      const category = await Category.create({
        marketCode: market.marketCode,
        ...req.body,
      });
      res.status(201).json({
        success: true,
        message: 'Category created successfully.',
        data: {
          id: String(category._id),
          name: category.name,
          slug: category.slug,
          description: category.description,
          sortOrder: category.sortOrder,
          isActive: category.isActive,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/:id',
  authenticate,
  authorize('super_admin'),
  validateBody(updateCategorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await Category.findByIdAndUpdate(
        req.params.id,
        { $set: req.body },
        { new: true }
      );
      if (!updated) {
        throw new ApiError(404, 'Category not found.', 'NOT_FOUND');
      }
      res.status(200).json({
        success: true,
        message: 'Category updated successfully.',
        data: {
          id: String(updated._id),
          name: updated.name,
          slug: updated.slug,
          description: updated.description,
          sortOrder: updated.sortOrder,
          isActive: updated.isActive,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
