import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  confirmContactVerification,
  loginUser,
  registerUser,
  requestContactVerification,
  requestPasswordReset,
  resetPasswordWithToken,
  revokeAllUserSessions,
  revokeSession,
} from '../services/auth.service.js';

const COOKIE_NAME = 'dukaanlink_token';

const baseCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: env.isProduction,
};

const cookieOptions = {
  ...baseCookieOptions,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const registerHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await registerUser(req.body, {
      userAgent: req.get('user-agent'),
      ip: req.ip,
    });
    res.cookie(COOKIE_NAME, result.token, cookieOptions);
    res.status(201).json({
      success: true,
      message:
        result.user.role === 'wholesaler'
          ? 'Wholesaler account created. Verification is pending Super Admin review.'
          : 'Retailer account created successfully.',
      data: {
        token: result.token,
        user: result.user.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const loginHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await loginUser(req.body, {
      userAgent: req.get('user-agent'),
      ip: req.ip,
    });
    res.cookie(COOKIE_NAME, result.token, cookieOptions);
    res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      data: {
        token: result.token,
        user: result.user.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const meHandler = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      success: true,
      data: {
        user: req.user?.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const logoutHandler = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await revokeSession(req.sessionId);
    res.clearCookie(COOKIE_NAME, baseCookieOptions);
    res.status(200).json({
      success: true,
      message: 'Signed out and session invalidated.',
    });
  } catch (error) {
    next(error);
  }
};

export const logoutAllHandler = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (req.user) {
      await revokeAllUserSessions(String(req.user._id));
    }
    res.clearCookie(COOKIE_NAME, baseCookieOptions);
    res.status(200).json({
      success: true,
      message: 'All active sessions have been signed out.',
    });
  } catch (error) {
    next(error);
  }
};

export const forgotPasswordHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await requestPasswordReset(req.body.email);
    // Identical response regardless of whether the account exists.
    res.status(200).json({
      success: true,
      message:
        'If an active account is registered with that email address, password recovery instructions have been sent.',
    });
  } catch (error) {
    next(error);
  }
};

export const resetPasswordHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await resetPasswordWithToken(req.body.token, req.body.newPassword);
    res.clearCookie(COOKIE_NAME, baseCookieOptions);
    res.status(200).json({
      success: true,
      message: 'Password reset successfully. Please sign in with your new password.',
    });
  } catch (error) {
    next(error);
  }
};

export const requestVerificationHandler = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await requestContactVerification(req.user!, req.body.channel);
    res.status(200).json({
      success: true,
      message: `Verification code sent to your registered ${req.body.channel}.`,
    });
  } catch (error) {
    next(error);
  }
};

export const confirmVerificationHandler = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await confirmContactVerification(
      req.user!,
      req.body.channel,
      req.body.code
    );
    res.status(200).json({
      success: true,
      message: `${req.body.channel === 'email' ? 'Email' : 'Phone'} verified successfully.`,
      data: { user: user.toJSON() },
    });
  } catch (error) {
    next(error);
  }
};
