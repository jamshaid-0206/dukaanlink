import type { LocalizedText, OrderStatus, PaymentStatus, VerificationStatus } from '@dukaanlink/shared';
import { apiRequest } from './api';

export interface RetailerOverviewData {
  currency: string;
  metrics: {
    ordersPlaced: number;
    totalPurchaseValue: number;
    pendingOrders: number;
    unreadNotifications: number;
  };
  recentlyPurchasedProducts: Array<{
    productId: string;
    offerId: string;
    productName: string;
    unitLabel: string;
    lastUnitPrice: number;
    lastQuantity: number;
    orderId: string;
    orderNumber: string;
    purchasedAt: string;
  }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    itemCount: number;
    subtotal: number;
    currency: string;
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    createdAt: string;
  }>;
}

export interface SavedSupplierRow {
  id: string;
  businessName: string;
  city: string;
  zoneCode: string | null;
  verificationStatus: VerificationStatus;
  isActive: boolean;
  activeOfferCount: number;
  savedAt: string;
}

export interface RetailerNotificationRow {
  id: string;
  type: 'order_confirmed' | 'payment_failed' | 'order_status' | 'system';
  title: LocalizedText;
  body: LocalizedText;
  entityType: 'order' | 'payment' | 'supplier' | null;
  entityId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface PaymentSessionStatusResponse {
  payment: {
    gatewayProvider: string;
    gatewaySessionId: string;
    gatewayReference: string | null;
    isLive: boolean;
    status: PaymentStatus;
    amount: number;
    currency: string;
    expiresAt: string;
    verifiedAt: string | null;
  };
  order: {
    id: string;
    orderNumber: string;
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    subtotal: number;
    currency: string;
  } | null;
}

export const retailerService = {
  async getOverview(): Promise<RetailerOverviewData> {
    const res = await apiRequest<RetailerOverviewData>('/retailer/overview');
    return res.data!;
  },

  async reorderFromOrder(orderId: string) {
    return apiRequest<{
      addedCount: number;
      skippedItems: Array<{ productName: string; reason: string }>;
    }>(`/retailer/orders/${orderId}/reorder`, { method: 'POST' });
  },

  async getSavedSuppliers(): Promise<SavedSupplierRow[]> {
    const res = await apiRequest<SavedSupplierRow[]>('/retailer/saved-suppliers');
    return res.data ?? [];
  },

  async saveSupplier(wholesalerId: string) {
    return apiRequest(`/retailer/saved-suppliers/${wholesalerId}`, { method: 'POST' });
  },

  async removeSavedSupplier(wholesalerId: string) {
    return apiRequest(`/retailer/saved-suppliers/${wholesalerId}`, { method: 'DELETE' });
  },

  async getNotifications(): Promise<{ unreadCount: number; items: RetailerNotificationRow[] }> {
    const res = await apiRequest<{ unreadCount: number; items: RetailerNotificationRow[] }>(
      '/retailer/notifications'
    );
    return res.data ?? { unreadCount: 0, items: [] };
  },

  async markNotificationRead(id: string) {
    return apiRequest(`/retailer/notifications/${id}/read`, { method: 'PATCH' });
  },

  async markAllNotificationsRead() {
    return apiRequest('/retailer/notifications/read-all', { method: 'PATCH' });
  },

  async getPaymentSessionStatus(gatewaySessionId: string): Promise<PaymentSessionStatusResponse> {
    const res = await apiRequest<PaymentSessionStatusResponse>(
      `/payments/sessions/${gatewaySessionId}`
    );
    return res.data!;
  },
};
