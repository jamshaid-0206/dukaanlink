import type { PaymentStatus } from '@dukaanlink/shared';

export interface CreateGatewaySessionRequest {
  orderId: string;
  orderNumber: string;
  amount: number;
  currency: string;
  customerEmail: string;
  idempotencyKey: string;
  expiresAt: Date;
}

export interface CreateGatewaySessionResult {
  gatewayProvider: string;
  gatewaySessionId: string;
  checkoutUrl: string | null;
  isLive: boolean;
  integrationStatus: 'LIVE' | 'NOT_LIVE_SANDBOX' | 'NOT_LIVE_UNCONFIGURED';
}

export interface NormalizedPaymentEvent {
  eventId: string;
  eventType: 'payment.succeeded' | 'payment.failed' | 'payment.timeout';
  gatewaySessionId: string;
  gatewayReference?: string;
  orderNumber?: string;
  amount: number;
  currency: string;
  failureReason?: string;
}

export interface GatewayStatusResult {
  gatewaySessionId: string;
  status: Extract<PaymentStatus, 'pending_gateway' | 'verified_paid' | 'failed' | 'expired'>;
  gatewayReference?: string;
  orderNumber?: string;
  amount?: number;
  currency?: string;
  failureReason?: string;
}

export interface InitiateRefundRequest {
  gatewaySessionId: string;
  gatewayReference?: string;
  amount: number;
  currency: string;
  reason: string;
  idempotencyKey: string;
}

export interface RefundResult {
  status: 'refund_pending' | 'refunded';
  refundReference: string;
  isLive: boolean;
}

export interface PaymentGateway {
  readonly providerName: string;
  readonly isLive: boolean;
  readonly integrationStatus: 'LIVE' | 'NOT_LIVE_SANDBOX' | 'NOT_LIVE_UNCONFIGURED';

  createPaymentSession(req: CreateGatewaySessionRequest): Promise<CreateGatewaySessionResult>;

  verifyWebhookSignature(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>
  ): boolean;

  parseWebhookEvent(body: Record<string, unknown>): NormalizedPaymentEvent;

  queryTransactionStatus(gatewaySessionId: string): Promise<GatewayStatusResult>;

  initiateRefund(req: InitiateRefundRequest): Promise<RefundResult>;
}
