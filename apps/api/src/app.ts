import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import marketRoutes from './routes/market.routes.js';
import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import adminRoutes from './routes/admin.routes.js';
import categoriesRoutes from './routes/categories.routes.js';
import productsRoutes from './routes/products.routes.js';
import suppliersRoutes from './routes/suppliers.routes.js';
import wholesalerOffersRoutes from './routes/wholesalerOffers.routes.js';
import wholesalerPortalRoutes from './routes/wholesalerPortal.routes.js';
import retailerPortalRoutes from './routes/retailerPortal.routes.js';
import cartRoutes from './routes/cart.routes.js';
import checkoutRoutes from './routes/checkout.routes.js';
import paymentsRoutes from './routes/payments.routes.js';
import ordersRoutes from './routes/orders.routes.js';
import contactRoutes from './routes/contact.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRateLimiter, checkoutRateLimiter } from './middleware/rateLimit.js';
import {
  csrfOriginGuard,
  requestIdMiddleware,
  sanitizeRequestPayload,
} from './middleware/security.js';

export const createApp = () => {
  const app = express();

  app.disable('x-powered-by');
  if (env.isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );
  app.use(cookieParser());
  app.use(sanitizeRequestPayload);
  app.use(csrfOriginGuard);
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
  app.use('/api/v1', apiRateLimiter);

  app.use('/api/health', healthRoutes);

  // Versioned API v1
  app.use('/api/v1/market', marketRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', usersRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/categories', categoriesRoutes);
  app.use('/api/v1/products', productsRoutes);
  app.use('/api/v1/suppliers', suppliersRoutes);
  app.use('/api/v1/wholesaler/offers', wholesalerOffersRoutes);
  app.use('/api/v1/wholesaler', wholesalerPortalRoutes);
  app.use('/api/v1/retailer', retailerPortalRoutes);
  app.use('/api/v1/cart', cartRoutes);
  app.use('/api/v1/checkout', checkoutRateLimiter, checkoutRoutes);
  app.use('/api/v1/payments', paymentsRoutes);
  app.use('/api/v1/orders', ordersRoutes);
  app.use('/api/v1/contact', contactRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
