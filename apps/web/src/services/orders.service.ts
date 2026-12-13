import type { OrderStatus, PaymentStatus } from '@dukaanlink/shared';
import { apiRequest } from './api';

/** What a wholesaler can do to an order: accept/reject a pending one, then fulfil it. */
export type OrderAction = 'confirmed' | 'rejected' | 'packing' | 'dispatched' | 'delivered';

export interface OrderListRow {
  id: string;
  orderNumber: string;
  counterpartyName: string;
  counterpartyCity: string;
  itemCount: number;
  subtotal: number;
  currency: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  marketCode: string;
  subtotal: number;
  currency: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  deliveryZoneCode?: string;
  deliveryAddress: string;
  reservationExpiresAt?: string;
  items: Array<{
    offerId: string;
    productId: string;
    productName: string;
    unitLabel: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  statusHistory: Array<{
    from?: OrderStatus;
    to: OrderStatus;
    actorRole?: string;
    note?: string;
    timestamp: string;
  }>;
  retailer: { id: string; businessName: string; city: string; phone: string };
  wholesaler: { id: string; businessName: string; city: string; phone: string };
  payment: {
    gatewayProvider: string;
    gatewaySessionId: string;
    gatewayReference: string | null;
    refundReference?: string | null;
    isLive?: boolean;
    status: PaymentStatus;
    amount: number;
    currency: string;
    verifiedAt: string | null;
    expiresAt: string;
    failureReason: string | null;
  } | null;
  createdAt: string;
}

export interface CheckoutSessionResponse {
  idempotentReplay: boolean;
  order: {
    id: string;
    orderNumber: string;
    subtotal: number;
    currency: string;
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    reservationExpiresAt?: string;
  };
  payment: {
    id: string;
    gatewayProvider: string;
    gatewaySessionId: string;
    amount: number;
    currency: string;
    status: PaymentStatus;
    expiresAt: string;
  } | null;
}

export const ordersService = {
  async initiateCheckout(
    payload: {
      supplierId: string;
      expectedPrices: Record<string, number>;
    },
    idempotencyKey: string
  ): Promise<CheckoutSessionResponse> {
    const res = await apiRequest<CheckoutSessionResponse>('/checkout/sessions', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    });
    return res.data!;
  },

  async listOrders(
    scope: 'retailer' | 'wholesaler',
    params: { page?: number; limit?: number; status?: string }
  ) {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.status && params.status !== 'all') qs.set('status', params.status);

    const res = await apiRequest<OrderListRow[]>(`/orders/${scope}?${qs.toString()}`);
    return {
      items: res.data ?? [],
      meta: res.meta as { page: number; limit: number; total: number; totalPages: number },
    };
  },

  async getOrderDetail(id: string): Promise<OrderDetail> {
    const res = await apiRequest<OrderDetail>(`/orders/${id}`);
    return res.data!;
  },

  async advanceOrderStatus(
    id: string,
    status: OrderAction,
    note?: string
  ) {
    return apiRequest(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    });
  },
};
