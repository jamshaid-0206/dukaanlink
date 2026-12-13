import { Router } from 'express';
import { contactInquirySchema } from '@dukaanlink/shared';
import { submitContactInquiry } from '../controllers/contact.controller.js';
import { requireDatabase } from '../middleware/auth.js';
import { contactRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post(
  '/',
  contactRateLimiter,
  requireDatabase,
  validateBody(contactInquirySchema),
  submitContactInquiry
);

export default router;
