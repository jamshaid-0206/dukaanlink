import type { NextFunction, Response } from 'express';
import { getMarketConfig } from '../config/marketConfig.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { Order } from '../models/Order.js';
import { User } from '../models/User.js';
import { WholesaleOffer } from '../models/WholesaleOffer.js';

export const getRetailerDashboard = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const retailerId = req.user!._id;
    const market = getMarketConfig();

    const [activeOrders, completedOrders, approvedOffers, recentOrders] = await Promise.all([
      Order.countDocuments({
        marketCode: market.marketCode,
        retailerId,
        orderStatus: { $in: ['pending', 'awaiting_payment', 'confirmed', 'packing', 'dispatched'] },
      }),
      Order.countDocuments({
        marketCode: market.marketCode,
        retailerId,
        orderStatus: 'delivered',
      }),
      WholesaleOffer.countDocuments({
        marketCode: market.marketCode,
        isActive: true,
        moderationStatus: 'approved',
      }),
      Order.find({ marketCode: market.marketCode, retailerId })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('orderNumber subtotal orderStatus createdAt items')
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        metrics: {
          activeOrders,
          completedOrders,
          approvedCatalogProducts: approvedOffers,
        },
        recentOrders: recentOrders.map((order) => ({
          id: String(order._id),
          orderNumber: order.orderNumber,
          itemCount: order.items.length,
          subtotal: order.subtotal,
          status: order.orderStatus,
          createdAt: order.createdAt,
        })),
      },
      meta: { marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
};

export const getWholesalerDashboard = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const wholesalerId = req.user!._id;
    const market = getMarketConfig();

    const [activeListings, lowStockListings, incomingOrders, recentOrders] = await Promise.all([
      WholesaleOffer.countDocuments({
        marketCode: market.marketCode,
        wholesalerId,
        isActive: true,
      }),
      WholesaleOffer.countDocuments({
        marketCode: market.marketCode,
        wholesalerId,
        isActive: true,
        stockQty: { $lte: 10 },
      }),
      Order.countDocuments({
        marketCode: market.marketCode,
        wholesalerId,
        orderStatus: { $in: ['pending', 'confirmed', 'packing', 'dispatched'] },
      }),
      Order.find({
        marketCode: market.marketCode,
        wholesalerId,
        orderStatus: { $in: ['pending', 'confirmed', 'packing', 'dispatched', 'delivered'] },
      })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('orderNumber subtotal orderStatus createdAt items')
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        verificationStatus: req.user!.businessProfile.verificationStatus,
        metrics: {
          activeListings,
          lowStockListings,
          incomingOrders,
        },
        recentOrders: recentOrders.map((order) => ({
          id: String(order._id),
          orderNumber: order.orderNumber,
          itemCount: order.items.length,
          subtotal: order.subtotal,
          status: order.orderStatus,
          createdAt: order.createdAt,
        })),
      },
      meta: { marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminDashboard = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const market = getMarketConfig();

    const [
      totalRetailers,
      totalWholesalers,
      pendingVerifications,
      pendingProducts,
      totalOrders,
      recentUsers,
    ] = await Promise.all([
      User.countDocuments({ marketCode: market.marketCode, role: 'retailer' }),
      User.countDocuments({ marketCode: market.marketCode, role: 'wholesaler' }),
      User.countDocuments({
        marketCode: market.marketCode,
        role: 'wholesaler',
        'businessProfile.verificationStatus': 'pending',
      }),
      WholesaleOffer.countDocuments({
        marketCode: market.marketCode,
        moderationStatus: 'pending',
      }),
      Order.countDocuments({ marketCode: market.marketCode }),
      User.find({
        marketCode: market.marketCode,
        role: { $in: ['retailer', 'wholesaler'] },
      })
        .sort({ createdAt: -1 })
        .limit(6)
        .select('fullName email role businessProfile createdAt isActive')
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        metrics: {
          totalRetailers,
          totalWholesalers,
          pendingVerifications,
          pendingProducts,
          totalOrders,
        },
        recentAccounts: recentUsers.map((account) => ({
          id: String(account._id),
          fullName: account.fullName,
          email: account.email,
          role: account.role,
          businessName: account.businessProfile.businessName,
          city: account.businessProfile.city,
          verificationStatus: account.businessProfile.verificationStatus,
          createdAt: account.createdAt,
        })),
      },
      meta: { marketCode: market.marketCode },
    });
  } catch (error) {
    next(error);
  }
};
