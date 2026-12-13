import { Router } from 'express';
import { isDatabaseConnected } from '../config/db.js';

const router = Router();

router.get('/', (_req, res) => {
  const dbConnected = isDatabaseConnected();
  res.status(200).json({
    success: true,
    service: 'dukaanlink-api',
    status: 'operational',
    database: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

export default router;
