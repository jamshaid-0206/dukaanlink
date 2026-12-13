import type { MarketConfig, OrderStatus, PaymentStatus, VerificationStatus } from '@dukaanlink/shared';
import { apiRequest } from './api';
import type { User } from '../types/auth';

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  retailerName: string;
  wholesalerName: string;
  itemCount: number;
  subtotal: number;
  currency: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
}

export interface AdminPaymentRow {
  id: string;
  orderId: string;
  orderNumber: string;
  gatewayProvider: string;
  gatewaySessionId: string;
  gatewayReference: string | null;
  refundReference: string | null;
  isLive: boolean;
  amount: number;
  currency: string;
  status: PaymentStatus;
  verifiedAt: string | null;
  failureReason: string | null;
  createdAt: string;
}

export interface AdminPaymentsResponse {
  summary: {
    currency: string;
    totalVerifiedVolume: number;
    verifiedCount: number;
    pendingCount: number;
    failedOrExpiredCount: number;
    refundedCount: number;
  };
  transactions: AdminPaymentRow[];
}

export interface AdminComplaintRow {
  id: string;
  orderId: string;
  orderNumber: string;
  raisedBy: string;
  against: string;
  category: string;
  description: string;
  status: 'open' | 'under_review' | 'resolved' | 'dismissed';
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface AdminSubscriptionRow {
  id: string;
  wholesalerId: string;
  wholesalerName: string;
  planName: string;
  status: 'trial' | 'active' | 'past_due' | 'cancelled';
  billingCycle: string;
  feeAmount: number;
  currency: string;
  commissionRatePct: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
}

export interface AdminCommissionResponse {
  currency: string;
  summary: { totalAccrued: number; totalSettled: number; totalCount: number };
  records: Array<{
    id: string;
    orderNumber: string;
    wholesalerName: string;
    grossOrderAmount: number;
    commissionRatePct: number;
    commissionAmount: number;
    currency: string;
    status: string;
    createdAt: string;
  }>;
}

export interface AdminAuditLogRow {
  id: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  note: string | null;
  createdAt: string;
}

export const adminService = {
  async listWholesalers(status?: VerificationStatus): Promise<User[]> {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    const res = await apiRequest<User[]>(`/admin/wholesalers${query}`);
    return res.data ?? [];
  },

  async verifyWholesaler(
    id: string,
    payload: { decision: 'verified' | 'rejected'; rejectionReason?: string }
  ): Promise<{ user: User; message: string }> {
    const res = await apiRequest<{ user: User }>(`/admin/wholesalers/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return {
      user: res.data!.user,
      message: res.message || 'Verification updated.',
    };
  },

  async listUsers(params: { role?: 'retailer' | 'wholesaler'; search?: string; page?: number }) {
    const qs = new URLSearchParams();
    if (params.role) qs.set('role', params.role);
    if (params.search) qs.set('search', params.search);
    if (params.page) qs.set('page', String(params.page));
    const res = await apiRequest<User[]>(`/admin/users?${qs.toString()}`);
    return {
      items: res.data ?? [],
      meta: res.meta as { page: number; limit: number; total: number; totalPages: number },
    };
  },

  async updateUserStatus(
    id: string,
    isActive: boolean,
    reason?: string
  ): Promise<{ user: User; message: string }> {
    const res = await apiRequest<{ user: User }>(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive, reason }),
    });
    return {
      user: res.data!.user,
      message: res.message || 'Account status updated.',
    };
  },

  async listOrders(params: { status?: string; search?: string; page?: number }) {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.search) qs.set('search', params.search);
    if (params.page) qs.set('page', String(params.page));
    const res = await apiRequest<AdminOrderRow[]>(`/admin/orders?${qs.toString()}`);
    return {
      items: res.data ?? [],
      meta: res.meta as { page: number; limit: number; total: number; totalPages: number },
    };
  },

  async listPayments(params: { status?: string; page?: number }) {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.page) qs.set('page', String(params.page));
    const res = await apiRequest<AdminPaymentsResponse>(`/admin/payments?${qs.toString()}`);
    return {
      data: res.data!,
      meta: res.meta as { page: number; limit: number; total: number; totalPages: number },
    };
  },

  async reconcilePayments() {
    return apiRequest<{ checked: number; confirmedCount: number; failedCount: number }>(
      '/payments/reconcile',
      { method: 'POST' }
    );
  },

  async refundOrder(orderId: string, reason: string) {
    return apiRequest(`/payments/orders/${orderId}/refund`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async listComplaints(status?: string): Promise<AdminComplaintRow[]> {
    const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    const res = await apiRequest<AdminComplaintRow[]>(`/admin/complaints${qs}`);
    return res.data ?? [];
  },

  async updateComplaint(
    id: string,
    payload: { status: 'under_review' | 'resolved' | 'dismissed'; resolutionNote: string }
  ) {
    return apiRequest(`/admin/complaints/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async listSubscriptions(): Promise<AdminSubscriptionRow[]> {
    const res = await apiRequest<AdminSubscriptionRow[]>('/admin/subscriptions');
    return res.data ?? [];
  },

  async assignSubscription(payload: {
    wholesalerId: string;
    planName: string;
    status: 'trial' | 'active' | 'past_due' | 'cancelled';
    billingCycle: 'monthly' | 'quarterly' | 'annual';
    feeAmount: number;
    commissionRatePct: number;
    periodDays: number;
    notes?: string;
  }) {
    return apiRequest('/admin/subscriptions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getCommissions(): Promise<AdminCommissionResponse> {
    const res = await apiRequest<AdminCommissionResponse>('/admin/commissions');
    return res.data!;
  },

  async getMarketConfig() {
    const res = await apiRequest<{
      market: MarketConfig;
      gatewayReadiness: { provider: string; isLive: boolean; integrationStatus: string };
    }>('/admin/market-config');
    return res.data!;
  },

  async listAuditLogs(params: { entityType?: string; page?: number }) {
    const qs = new URLSearchParams();
    if (params.entityType && params.entityType !== 'all') qs.set('entityType', params.entityType);
    if (params.page) qs.set('page', String(params.page));
    const res = await apiRequest<AdminAuditLogRow[]>(`/admin/audit-logs?${qs.toString()}`);
    return {
      items: res.data ?? [],
      meta: res.meta as { page: number; limit: number; total: number; totalPages: number },
    };
  },
};
