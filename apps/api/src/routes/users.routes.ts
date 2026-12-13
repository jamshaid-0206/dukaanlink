import { Router, type NextFunction, type Response } from 'express';
import { updateBusinessProfileSchema, userPreferencesSchema } from '@dukaanlink/shared';
import { getMarketConfig } from '../config/marketConfig.js';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { User, computeBusinessProfileComplete } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.patch(
  '/me/preferences',
  authenticate,
  validateBody(userPreferencesSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await User.findByIdAndUpdate(
        req.user!._id,
        { preferredLocale: req.body.preferredLocale },
        { new: true }
      );
      res.status(200).json({
        success: true,
        message: 'Language preference updated.',
        data: { user: updated?.toJSON() },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/me/profile',
  authenticate,
  validateBody(updateBusinessProfileSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const market = getMarketConfig();
      const { fullName, businessName, zoneCode, city, address, phone, registrationNumber } =
        req.body;

      if (!market.serviceZones.some((z) => z.code === zoneCode)) {
        throw new ApiError(
          400,
          'Selected commercial zone is not valid for the active market.',
          'INVALID_ZONE'
        );
      }

      const nextProfile = {
        ...req.user!.businessProfile,
        businessName,
        zoneCode,
        city,
        address,
        phone,
        registrationNumber: registrationNumber || req.user!.businessProfile.registrationNumber,
      };
      const isComplete = computeBusinessProfileComplete(req.user!.role, nextProfile);

      const updated = await User.findByIdAndUpdate(
        req.user!._id,
        {
          $set: {
            ...(fullName ? { fullName } : {}),
            'businessProfile.businessName': businessName,
            'businessProfile.zoneCode': zoneCode,
            'businessProfile.city': city,
            'businessProfile.address': address,
            'businessProfile.phone': phone,
            ...(registrationNumber !== undefined
              ? { 'businessProfile.registrationNumber': registrationNumber }
              : {}),
            'businessProfile.isComplete': isComplete,
          },
        },
        { new: true }
      );

      res.status(200).json({
        success: true,
        message: 'Business profile updated successfully.',
        data: { user: updated?.toJSON() },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
