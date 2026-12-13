import crypto from 'crypto';
import { env } from '../../config/env.js';
import { generateSecureToken } from '../../utils/crypto.js';
import type {
  CreateGatewaySessionRequest,
  CreateGatewaySessionResult,
  GatewayStatusResult,
  InitiateRefundRequest,
  NormalizedPaymentEvent,
  PaymentGateway,
  RefundResult,
} from './gateway.interface.js';

export const computeHmacSignature = (rawPayload: string, secret: string): string => {
  return crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');
};

/**
 * Sandbox-ready PaymentGateway adapter.
 *
 * Explicitly marked NOT LIVE (isLive = false).
 * Never fabricates payment success — pending transactions remain pending until
 * a signed webhook or authoritative provider status response verifies settlement.
 */
export class SandboxPaymentGatewayAdapter implements PaymentGateway {
  public readonly providerName: string;
  public readonly isLive = false;
  public readonly integrationStatus: 'NOT_LIVE_SANDBOX' | 'NOT_LIVE_UNCONFIGURED';
  private readonly webhookSecret: string;
  private readonly sandboxBaseUrl?: string;

  constructor(options?: {
    providerName?: string;
    webhookSecret?: string;
    sandboxBaseUrl?: string;
    apiKey?: string;
  }) {
    this.providerName = options?.providerName || env.paymentProvider || 'sandbox_gateway';
    this.webhookSecret = options?.webhookSecret || env.paymentWebhookSecret;
    this.sandboxBaseUrl = options?.sandboxBaseUrl || env.paymentSandboxBaseUrl;
    const hasSandboxCreds = Boolean(options?.apiKey || env.paymentApiKey);
    this.integrationStatus = hasSandboxCreds ? 'NOT_LIVE_SANDBOX' : 'NOT_LIVE_UNCONFIGURED';
  }

  async createPaymentSession(
    req: CreateGatewaySessionRequest
  ): Promise<CreateGatewaySessionResult> {
    const gatewaySessionId = `pay_${generateSecureToken(16)}`;
    const checkoutUrl = this.sandboxBaseUrl
      ? `${this.sandboxBaseUrl.replace(/\/$/, '')}/sessions/${gatewaySessionId}`
      : null;

    return {
      gatewayProvider: this.providerName,
      gatewaySessionId,
      checkoutUrl,
      isLive: this.isLive,
      integrationStatus: this.integrationStatus,
    };
  }

  verifyWebhookSignature(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>
  ): boolean {
    const rawHeader =
      headers['x-dukaanlink-signature'] || headers['X-DukaanLink-Signature'];
    const provided = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    if (!provided || !this.webhookSecret) return false;

    const expected = computeHmacSignature(rawBody, this.webhookSecret);
    const expectedBuf = Buffer.from(expected, 'utf8');
    const providedBuf = Buffer.from(provided.trim(), 'utf8');
    if (expectedBuf.length !== providedBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, providedBuf);
  }

  parseWebhookEvent(body: Record<string, unknown>): NormalizedPaymentEvent {
    return {
      eventId: String(body.eventId),
      eventType: body.eventType as NormalizedPaymentEvent['eventType'],
      gatewaySessionId: String(body.gatewaySessionId),
      gatewayReference: body.gatewayReference ? String(body.gatewayReference) : undefined,
      orderNumber: body.orderNumber ? String(body.orderNumber) : undefined,
      amount: Number(body.amount),
      currency: String(body.currency),
      failureReason: body.failureReason ? String(body.failureReason) : undefined,
    };
  }

  async queryTransactionStatus(gatewaySessionId: string): Promise<GatewayStatusResult> {
    // Sandbox adapter NEVER fabricates payment success.
    // Until a real provider API is wired with credentials, status remains pending_gateway.
    return {
      gatewaySessionId,
      status: 'pending_gateway',
    };
  }

  async initiateRefund(req: InitiateRefundRequest): Promise<RefundResult> {
    return {
      status: 'refund_pending',
      refundReference: `rfnd_sandbox_${generateSecureToken(8)}`,
      isLive: this.isLive,
    };
  }
}
