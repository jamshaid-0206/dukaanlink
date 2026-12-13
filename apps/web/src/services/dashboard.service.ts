import { apiRequest } from './api';
import type { UserRole, VerificationStatus } from '../types/auth';

export interface RecentOrderRow {
  id: string;
  orderNumber: string;
  itemCount: number;
  subtotal: number;
  status: string;
  createdAt: string;
}

export interface RetailerDashboardData {
  metrics: {
    activeOrders: number;
    completedOrders: number;
    approvedCatalogProducts: number;
  };
  recentOrders: RecentOrderRow[];
}

export interface WholesalerDashboardData {
  verificationStatus: VerificationStatus;
  metrics: {
    activeListings: number;
    lowStockListings: number;
    incomingOrders: number;
  };
  recentOrders: RecentOrderRow[];
}

export interface AdminDashboardData {
  metrics: {
    totalRetailers: number;
    totalWholesalers: number;
    pendingVerifications: number;
    pendingProducts: number;
    totalOrders: number;
  };
  recentAccounts: Array<{
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
    businessName: string;
    city: string;
    verificationStatus: VerificationStatus;
    createdAt: string;
  }>;
}

export const dashboardService = {
  async getRetailerSummary(): Promise<RetailerDashboardData> {
    const res = await apiRequest<RetailerDashboardData>('/dashboard/retailer');
    return res.data!;
  },
  async getWholesalerSummary(): Promise<WholesalerDashboardData> {
    const res = await apiRequest<WholesalerDashboardData>('/dashboard/wholesaler');
    return res.data!;
  },
  async getAdminSummary(): Promise<AdminDashboardData> {
    const res = await apiRequest<AdminDashboardData>('/dashboard/admin');
    return res.data!;
  },
};
