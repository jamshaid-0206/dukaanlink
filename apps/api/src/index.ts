import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { loadMarketConfig } from './config/marketConfig.js';
import { releaseExpiredReservations } from './services/checkout.service.js';

const RESERVATION_CLEANUP_INTERVAL_MS = 60 * 1000;

const startServer = async () => {
  loadMarketConfig();
  const dbReady = await connectDatabase();
  const app = createApp();

  if (dbReady) {
    setInterval(() => {
      void releaseExpiredReservations().catch((err) => {
        console.error('[reservation-cleanup] Error releasing expired reservations:', err);
      });
    }, RESERVATION_CLEANUP_INTERVAL_MS);
  }

  app.listen(env.port, () => {
    console.log(`[api] DukaanLink API listening on http://localhost:${env.port}`);
  });
};

startServer();
