import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { loadMarketConfig } from '../src/config/marketConfig.js';
import { Cart } from '../src/models/Cart.js';
import { Category } from '../src/models/Category.js';
import { InventoryReservation } from '../src/models/InventoryReservation.js';
import { Order } from '../src/models/Order.js';
import { PaymentEvent } from '../src/models/PaymentEvent.js';
import { PaymentTransaction } from '../src/models/PaymentTransaction.js';
import { Product } from '../src/models/Product.js';
import { Session } from '../src/models/Session.js';
import { User, hashPassword } from '../src/models/User.js';
import { WholesaleOffer } from '../src/models/WholesaleOffer.js';
import {
  registerPaymentGateway,
  resetPaymentGatewayRegistry,
} from '../src/modules/payments/gatewayRegistry.js';
import { SandboxPaymentGatewayAdapter } from '../src/modules/payments/sandbox.adapter.js';
import { signWebhookPayload } from '../src/services/checkout.service.js';

process.env.NODE_ENV = 'test';
// These suites cover the optional online-payment checkout mode.
process.env.ONLINE_PAYMENTS_ENABLED = 'true';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/dukaanlink_payments_test';

let server: Server;
let baseUrl = '';

async function request(path: string, options: RequestInit = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = (await res.json()) as Record<string, any>;
  return { status: res.status, body };
}

describe('DukaanLink Extensible Payment Module, Events, Reconciliation & Refunds', () => {
  let adminToken = '';
  let retailerToken = '';
  let supplierId = '';
  let offerId = '';

  before(async () => {
    resetPaymentGatewayRegistry();
    const market = loadMarketConfig();
    await mongoose.connect(TEST_DB_URI);
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      WholesaleOffer.deleteMany({}),
      Cart.deleteMany({}),
      Order.deleteMany({}),
      InventoryReservation.deleteMany({}),
      PaymentTransaction.deleteMany({}),
      PaymentEvent.deleteMany({}),
    ]);

    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    await User.create({
      marketCode: market.marketCode,
      fullName: 'Payment Admin',
      email: 'pay-admin@test.com',
      passwordHash: await hashPassword('AdminStrongPass123'),
      role: 'super_admin',
      isActive: true,
      businessProfile: {
        businessName: 'DukaanLink Ops',
        zoneCode: market.serviceZones[0].code,
        city: market.city.en,
        address: 'HQ',
        phone: '+923000000000',
        verificationStatus: 'verified',
        isComplete: true,
      },
    });

    adminToken = (
      await request('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'pay-admin@test.com', password: 'AdminStrongPass123' }),
      })
    ).body.data.token;

    retailerToken = (
      await request('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Pay Retailer',
          email: 'pay-ret@test.com',
          password: 'StrongPassword123',
          role: 'retailer',
          businessName: 'Pay Store',
          zoneCode: market.serviceZones[0].code,
          city: 'Lahore',
          address: 'Shop 22, Market Road',
          phone: '+923001112299',
        }),
      })
    ).body.data.token;

    const sup = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Pay Supplier',
        email: 'pay-sup@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'Pay Traders',
        zoneCode: market.serviceZones[0].code,
        city: 'Lahore',
        address: 'Warehouse 99',
        phone: '+923009998877',
        registrationNumber: 'NTN-P1',
      }),
    });
    supplierId = sup.body.data.user.id;
    await User.updateOne(
      { _id: supplierId },
      { $set: { 'businessProfile.verificationStatus': 'verified' } }
    );

    const cat = await Category.create({
      marketCode: market.marketCode,
      name: { en: 'Oils', ur: 'تیل' },
      slug: 'oils',
    });

    const prod = await Product.create({
      marketCode: market.marketCode,
      categoryId: cat._id,
      canonicalSku: 'OIL-16KG-TIN',
      brand: 'Dalda',
      name: { en: 'Banaspati Ghee Tin', ur: 'بناسپتی گھی ٹن' },
      variantLabel: 'Standard',
      packSize: '16 kg',
      unitType: 'tin',
      unitLabel: { en: '16 kg tin', ur: '16 کلو ٹن' },
    });

    const off = await WholesaleOffer.create({
      marketCode: market.marketCode,
      productId: prod._id,
      wholesalerId: supplierId,
      wholesalerSku: 'PAY-GHEE-16',
      wholesalePrice: 8000,
      moq: 2,
      stockQty: 40,
      reservedQty: 0,
      moderationStatus: 'approved',
      isActive: true,
    });
    offerId = String(off._id);
  });

  after(async () => {
    resetPaymentGatewayRegistry();
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      WholesaleOffer.deleteMany({}),
      Cart.deleteMany({}),
      Order.deleteMany({}),
      InventoryReservation.deleteMany({}),
      PaymentTransaction.deleteMany({}),
      PaymentEvent.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('explicitly reports NOT LIVE sandbox status and never fakes payment success', async () => {
    const statusRes = await request('/api/v1/payments/status');
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.isLive, false);
    assert.match(statusRes.body.data.integrationStatus, /^NOT_LIVE/);
  });

  it('persists rejected events on invalid signature / amount / order mismatch and handles success + duplicate + refund', async () => {
    await request('/api/v1/cart/items', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${retailerToken}` },
      body: JSON.stringify({ offerId, quantity: 2 }),
    });

    const chk = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'pay-mod-order-001',
      },
      body: JSON.stringify({ supplierId }),
    });
    assert.equal(chk.status, 201);
    const orderId = chk.body.data.order.id as string;
    const orderNumber = chk.body.data.order.orderNumber as string;
    const sessionId = chk.body.data.payment.gatewaySessionId as string;

    // 1. Invalid signature -> 401 + rejected PaymentEvent
    const badBody = JSON.stringify({
      eventId: 'evt_bad_sig',
      eventType: 'payment.succeeded',
      gatewaySessionId: sessionId,
      orderNumber,
      amount: 16000,
      currency: 'PKR',
    });
    const badSigRes = await request('/api/v1/payments/webhooks/sandbox_gateway', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': 'tampered' },
      body: badBody,
    });
    assert.equal(badSigRes.status, 401);

    // 2. Tampered amount -> 400 AMOUNT_MISMATCH
    const wrongAmtBody = JSON.stringify({
      eventId: 'evt_wrong_amt',
      eventType: 'payment.succeeded',
      gatewaySessionId: sessionId,
      orderNumber,
      amount: 100,
      currency: 'PKR',
    });
    const wrongAmtRes = await request('/api/v1/payments/webhooks/sandbox_gateway', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': signWebhookPayload(wrongAmtBody) },
      body: wrongAmtBody,
    });
    assert.equal(wrongAmtRes.status, 400);
    assert.equal(wrongAmtRes.body.code, 'AMOUNT_MISMATCH');

    // 3. Mismatched orderNumber -> 400 ORDER_REFERENCE_MISMATCH
    const wrongRefBody = JSON.stringify({
      eventId: 'evt_wrong_ref',
      eventType: 'payment.succeeded',
      gatewaySessionId: sessionId,
      orderNumber: 'DL-WRONG-999999',
      amount: 16000,
      currency: 'PKR',
    });
    const wrongRefRes = await request('/api/v1/payments/webhooks/sandbox_gateway', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': signWebhookPayload(wrongRefBody) },
      body: wrongRefBody,
    });
    assert.equal(wrongRefRes.status, 400);
    assert.equal(wrongRefRes.body.code, 'ORDER_REFERENCE_MISMATCH');

    // 4. Valid signed payment.succeeded -> confirms order & commits stock
    const goodBody = JSON.stringify({
      eventId: 'evt_good_001',
      eventType: 'payment.succeeded',
      gatewaySessionId: sessionId,
      gatewayReference: 'PROV-TX-7788',
      orderNumber,
      amount: 16000,
      currency: 'PKR',
    });
    const goodRes = await request('/api/v1/payments/webhooks/sandbox_gateway', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': signWebhookPayload(goodBody) },
      body: goodBody,
    });
    assert.equal(goodRes.status, 200);
    assert.equal(goodRes.body.data.orderStatus, 'confirmed');
    assert.equal(goodRes.body.data.gatewayReference, 'PROV-TX-7788');

    // 5. Duplicate webhook -> idempotentReplay: true + duplicate event logged
    const dupRes = await request('/api/v1/payments/webhooks/sandbox_gateway', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': signWebhookPayload(goodBody) },
      body: goodBody,
    });
    assert.equal(dupRes.status, 200);
    assert.equal(dupRes.body.data.idempotentReplay, true);

    // 6. Super Admin refund via adapter
    const refundRes = await request(`/api/v1/payments/orders/${orderId}/refund`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ reason: 'Short delivery confirmed by warehouse' }),
    });
    assert.equal(refundRes.status, 200);
    assert.equal(refundRes.body.data.orderStatus, 'cancelled');
    assert.ok(refundRes.body.data.refundReference);

    // Verify full persisted PaymentEvent audit trail
    const eventsRes = await request(`/api/v1/payments/orders/${orderId}/events`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(eventsRes.status, 200);
    assert.ok(eventsRes.body.data.some((e: any) => e.processingStatus === 'rejected'));
    assert.ok(eventsRes.body.data.some((e: any) => e.processingStatus === 'duplicate'));
    assert.ok(eventsRes.body.data.some((e: any) => e.direction === 'refund'));
  });

  it('reconciles delayed/missing webhooks authoritatively via provider adapter', async () => {
    await request('/api/v1/cart/items', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${retailerToken}` },
      body: JSON.stringify({ offerId, quantity: 3 }),
    });

    const chk = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'pay-mod-recon-002',
      },
      body: JSON.stringify({ supplierId }),
    });
    assert.equal(chk.status, 201);
    const orderId = chk.body.data.order.id as string;
    const orderNumber = chk.body.data.order.orderNumber as string;
    const sessionId = chk.body.data.payment.gatewaySessionId as string;

    // Register a test adapter simulating an authoritative provider status response (missed webhook)
    class ReconcilingTestAdapter extends SandboxPaymentGatewayAdapter {
      override async queryTransactionStatus(id: string) {
        if (id === sessionId) {
          return {
            gatewaySessionId: id,
            status: 'verified_paid' as const,
            gatewayReference: 'RECON-PROV-909',
            orderNumber,
            amount: 24000,
            currency: 'PKR',
          };
        }
        return super.queryTransactionStatus(id);
      }
    }
    registerPaymentGateway(new ReconcilingTestAdapter(), true);

    const reconRes = await request('/api/v1/payments/reconcile', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(reconRes.status, 200);
    assert.equal(reconRes.body.data.confirmedCount, 1);

    const reconciledOrder = await Order.findById(orderId).lean();
    assert.equal(reconciledOrder?.orderStatus, 'confirmed');
    assert.equal(reconciledOrder?.paymentStatus, 'verified_paid');
  });

  it('releases reserved stock on payment.failed webhook', async () => {
    const beforeOffer = await WholesaleOffer.findById(offerId).lean();
    const initialStock = beforeOffer!.stockQty;

    await request('/api/v1/cart/items', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${retailerToken}` },
      body: JSON.stringify({ offerId, quantity: 4 }),
    });

    const chk = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'pay-mod-fail-003',
      },
      body: JSON.stringify({ supplierId }),
    });
    const sessionId = chk.body.data.payment.gatewaySessionId as string;

    const failBody = JSON.stringify({
      eventId: 'evt_failed_003',
      eventType: 'payment.failed',
      gatewaySessionId: sessionId,
      amount: 32000,
      currency: 'PKR',
      failureReason: 'Card declined by issuing bank',
    });

    const failRes = await request('/api/v1/payments/webhooks/sandbox_gateway', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': signWebhookPayload(failBody) },
      body: failBody,
    });
    assert.equal(failRes.status, 200);
    assert.equal(failRes.body.data.orderStatus, 'payment_failed');

    const afterOffer = await WholesaleOffer.findById(offerId).lean();
    assert.equal(afterOffer?.stockQty, initialStock);
    assert.equal(afterOffer?.reservedQty, 0);
  });
});
