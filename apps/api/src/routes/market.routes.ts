import { Router } from 'express';
import { env } from '../config/env.js';
import { getMarketConfig } from '../config/marketConfig.js';

const router = Router();

router.get('/config', (_req, res) => {
  const market = getMarketConfig();
  res.status(200).json({
    success: true,
    data: market,
    meta: {
      marketCode: market.marketCode,
      // Lets the web app word checkout correctly (pay on delivery vs pay online).
      onlinePaymentsEnabled: env.onlinePaymentsEnabled,
    },
  });
});

export default router;
