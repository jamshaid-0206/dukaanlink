import { apiRequest } from './api';
import type { WholesalerOfferRow } from './marketplace.service';

export interface StockAdjustmentRow {
  id: string;
  offerId: string;
  wholesalerSku: string;
  previousQty: number;
  newQty: number;
  delta: number;
  reason: string;
  createdAt: string;
}

export interface WholesalerSalesSummary {
  currency: string;
  totalConfirmedOrders: number;
  deliveredOrders: number;
  inProgressOrders: number;
  grossSalesAmount: number;
  deliveredSalesAmount: number;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    note: string | null;
    createdAt: string;
  }>;
}

export interface WholesalerSubscription {
  id: string;
  planName: string;
  status: 'trial' | 'active' | 'past_due' | 'cancelled';
  billingCycle: 'monthly' | 'quarterly' | 'annual';
  feeAmount: number;
  currency: string;
  commissionRatePct: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  notes: string | null;
}

export const wholesalerService = {
  async getOfferById(id: string): Promise<WholesalerOfferRow> {
    const res = await apiRequest<WholesalerOfferRow>(`/wholesaler/offers/${id}`);
    return res.data!;
  },

  async updateStockWithReason(id: string, stockQty: number, reason: string) {
    return apiRequest(`/wholesaler/offers/${id}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ stockQty, reason }),
    });
  },

  async getStockHistory(page = 1, limit = 20) {
    const res = await apiRequest<StockAdjustmentRow[]>(
      `/wholesaler/offers/stock-history?page=${page}&limit=${limit}`
    );
    return {
      items: res.data ?? [],
      meta: res.meta as { page: number; limit: number; total: number; totalPages: number },
    };
  },

  async getSalesSummary(): Promise<WholesalerSalesSummary> {
    const res = await apiRequest<WholesalerSalesSummary>('/wholesaler/sales/summary');
    return res.data!;
  },

  async getSubscription(): Promise<WholesalerSubscription | null> {
    const res = await apiRequest<WholesalerSubscription | null>('/wholesaler/subscription');
    return res.data ?? null;
  },
};
