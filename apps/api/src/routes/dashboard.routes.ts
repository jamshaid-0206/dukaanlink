import { Router } from 'express';
import {
  getAdminDashboard,
  getRetailerDashboard,
  getWholesalerDashboard,
} from '../controllers/dashboard.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/retailer', authenticate, authorize('retailer'), getRetailerDashboard);
router.get('/wholesaler', authenticate, authorize('wholesaler'), getWholesalerDashboard);
router.get('/admin', authenticate, authorize('super_admin'), getAdminDashboard);

export default router;
