import type { NextFunction, Request, Response } from 'express';
import { isDatabaseConnected } from '../config/db.js';
import { Session } from '../models/Session.js';
import { User, type IUser } from '../models/User.js';
import type { UserRole } from '../types/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAuthToken } from '../utils/jwt.js';

export interface AuthenticatedRequest extends Request {
  user?: IUser;
  sessionId?: string;
}

export const requireDatabase = (_req: Request, _res: Response, next: NextFunction): void => {
  if (!isDatabaseConnected()) {
    next(
      new ApiError(
        503,
        'Database connection is unavailable. Verify MONGODB_URI and ensure MongoDB is running.',
        'DATABASE_UNAVAILABLE'
      )
    );
    return;
  }
  next();
};

export const authenticate = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!isDatabaseConnected()) {
      throw new ApiError(
        503,
        'Database connection is unavailable. Cannot verify session.',
        'DATABASE_UNAVAILABLE'
      );
    }

    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const cookieToken =
      typeof req.cookies?.dukaanlink_token === 'string' ? req.cookies.dukaanlink_token : null;
    const token = bearerToken || cookieToken;

    if (!token) {
      throw new ApiError(401, 'Authentication required. Please sign in.', 'UNAUTHORIZED');
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      throw new ApiError(401, 'Session expired or invalid. Please sign in again.', 'INVALID_TOKEN');
    }

    if (!payload.sid) {
      throw new ApiError(401, 'Session token is missing a valid session identifier.', 'INVALID_TOKEN');
    }

    const session = await Session.findOne({
      tokenId: payload.sid,
      userId: payload.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      throw new ApiError(401, 'Session has been invalidated or expired. Please sign in again.', 'SESSION_REVOKED');
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      throw new ApiError(403, 'Account is suspended or inactive.', 'ACCOUNT_SUSPENDED');
    }

    req.user = user;
    req.sessionId = payload.sid;
    next();
  } catch (error) {
    next(error);
  }
};

export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new ApiError(401, 'Authentication required.', 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new ApiError(
          403,
          `Access denied. This resource requires one of the following roles: ${allowedRoles.join(', ')}.`,
          'FORBIDDEN_ROLE'
        )
      );
      return;
    }

    next();
  };
};

export const requireVerifiedWholesaler = (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void => {
  if (!req.user || req.user.role !== 'wholesaler') {
    next(new ApiError(403, 'Wholesaler role required.', 'FORBIDDEN_ROLE'));
    return;
  }

  if (req.user.businessProfile.verificationStatus !== 'verified') {
    next(
      new ApiError(
        403,
        'Your wholesaler account must be approved by a Super Admin before publishing active offers.',
        'WHOLESALER_NOT_VERIFIED'
      )
    );
    return;
  }

  next();
};

export const requireCompleteRetailerProfile = (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void => {
  if (!req.user || req.user.role !== 'retailer') {
    next(new ApiError(403, 'Retailer role required.', 'FORBIDDEN_ROLE'));
    return;
  }

  if (!req.user.businessProfile.isComplete) {
    next(
      new ApiError(
        403,
        'Please complete your store business profile (delivery address, commercial zone, and phone) before checkout.',
        'PROFILE_INCOMPLETE'
      )
    );
    return;
  }

  next();
};
