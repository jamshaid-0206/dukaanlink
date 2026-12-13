import { Router } from 'express';
import {
  confirmContactVerificationSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  requestContactVerificationSchema,
  resetPasswordSchema,
} from '@dukaanlink/shared';
import {
  confirmVerificationHandler,
  forgotPasswordHandler,
  loginHandler,
  logoutAllHandler,
  logoutHandler,
  meHandler,
  registerHandler,
  requestVerificationHandler,
  resetPasswordHandler,
} from '../controllers/auth.controller.js';
import { authenticate, requireDatabase } from '../middleware/auth.js';
import { authRateLimiter, recoveryRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post(
  '/register',
  authRateLimiter,
  requireDatabase,
  validateBody(registerSchema),
  registerHandler
);
router.post('/login', authRateLimiter, requireDatabase, validateBody(loginSchema), loginHandler);
router.get('/me', authenticate, meHandler);
router.post('/logout', authenticate, logoutHandler);
router.post('/logout-all', authenticate, logoutAllHandler);

router.post(
  '/forgot-password',
  recoveryRateLimiter,
  requireDatabase,
  validateBody(forgotPasswordSchema),
  forgotPasswordHandler
);
router.post(
  '/reset-password',
  recoveryRateLimiter,
  requireDatabase,
  validateBody(resetPasswordSchema),
  resetPasswordHandler
);

router.post(
  '/verification/request',
  recoveryRateLimiter,
  authenticate,
  validateBody(requestContactVerificationSchema),
  requestVerificationHandler
);
router.post(
  '/verification/confirm',
  recoveryRateLimiter,
  authenticate,
  validateBody(confirmContactVerificationSchema),
  confirmVerificationHandler
);

export default router;
