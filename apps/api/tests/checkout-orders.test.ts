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
import { PaymentTransaction } from '../src/models/PaymentTransaction.js';
import { Product } from '../src/models/Product.js';
import { Session } from '../src/models/Session.js';
import { User, hashPassword } from '../src/models/User.js';
import { WholesaleOffer } from '../src/models/WholesaleOffer.js';
import {
  releaseExpiredReservations,
  signWebhookPayload,
} from '../src/services/checkout.service.js';
import {
  setNotificationAdapter,
  type NotificationDeliveryPayload,
} from '../src/utils/notifications.js';

process.env.NODE_ENV = 'test';
// These suites cover the optional online-payment checkout mode.
process.env.ONLINE_PAYMENTS_ENABLED = 'true';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/dukaanlink_checkout_test';

let server: Server;
let baseUrl = '';
const notifications: NotificationDeliveryPayload[] = [];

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

describe('DukaanLink Checkout, Atomic Reservation, Webhook & Failure Scenarios', () => {
  let retailerToken = '';
  let supplierAToken = '';
  let supplierAId = '';
  let supplierBId = '';
  let offerAId = '';
  let offerBId = '';

  before(async () => {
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
    ]);

    setNotificationAdapter({
      async deliver(payload) {
        notifications.push(payload);
      },
    });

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

    // Register primary retailer (with complete business profile)
    retailerToken = (
      await request('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Main Retailer',
          email: 'ret-main@test.com',
          password: 'StrongPassword123',
          role: 'retailer',
          businessName: 'Main Kiryana Store',
          zoneCode: market.serviceZones[0].code,
          city: 'Lahore',
          address: 'Shop 9, Commercial Market',
          phone: '+923001112233',
        }),
      })
    ).body.data.token;

    // Create two verified wholesalers
    const supAReg = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Wholesaler A',
        email: 'sup-a@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'Alpha Traders',
        zoneCode: market.serviceZones[0].code,
        city: 'Lahore',
        address: 'Warehouse A, Grain Market',
        phone: '+923002223344',
        registrationNumber: 'NTN-A1',
      }),
    });
    supplierAToken = supAReg.body.data.token;
    supplierAId = supAReg.body.data.user.id;

    const supBReg = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Wholesaler B',
        email: 'sup-b@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'Beta Traders',
        zoneCode: market.serviceZones[0].code,
        city: 'Lahore',
        address: 'Warehouse B, Grain Market',
        phone: '+923003334455',
        registrationNumber: 'NTN-B1',
      }),
    });
    supplierBId = supBReg.body.data.user.id;

    await User.updateMany(
      { _id: { $in: [supplierAId, supplierBId] } },
      { $set: { 'businessProfile.verificationStatus': 'verified' } }
    );

    const category = await Category.create({
      marketCode: market.marketCode,
      name: { en: 'Staples', ur: 'اجناس' },
      slug: 'staples',
    });

    const product = await Product.create({
      marketCode: market.marketCode,
      categoryId: category._id,
      canonicalSku: 'RICE-25KG',
      brand: 'Guard',
      name: { en: 'Basmati Rice', ur: 'باسمتی چاول' },
      variantLabel: 'Super Kernel',
      packSize: '25 kg',
      unitType: 'bag',
      unitLabel: { en: '25 kg bag', ur: '25 کلو بوری' },
    });

    const offA = await WholesaleOffer.create({
      marketCode: market.marketCode,
      productId: product._id,
      wholesalerId: supplierAId,
      wholesalerSku: 'A-RICE-25',
      wholesalePrice: 7000,
      moq: 5,
      stockQty: 50,
      reservedQty: 0,
      moderationStatus: 'approved',
      isActive: true,
    });
    offerAId = String(offA._id);

    const offB = await WholesaleOffer.create({
      marketCode: market.marketCode,
      productId: product._id,
      wholesalerId: supplierBId,
      wholesalerSku: 'B-RICE-25',
      wholesalePrice: 7100,
      moq: 5,
      stockQty: 50,
      reservedQty: 0,
      moderationStatus: 'approved',
      isActive: true,
    });
    offerBId = String(offB._id);
  });

  after(async () => {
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
    ]);
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('rejects multi-supplier combined checkout, price change, disabled offer, suspended supplier, and insufficient stock', async () => {
    // Add items from both Supplier A and Supplier B to cart
    await request('/api/v1/cart/items', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${retailerToken}` },
      body: JSON.stringify({ offerId: offerAId, quantity: 5 }),
    });
    await request('/api/v1/cart/items', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${retailerToken}` },
      body: JSON.stringify({ offerId: offerBId, quantity: 5 }),
    });

    // Combined checkout without supplierId must fail with MULTI_SUPPLIER_CART
    const multi = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'key-multi-001',
      },
      body: JSON.stringify({}),
    });
    assert.equal(multi.status, 400);
    assert.equal(multi.body.code, 'MULTI_SUPPLIER_CART');

    // Price changed detection
    const priceChanged = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'key-price-001',
      },
      body: JSON.stringify({
        supplierId: supplierAId,
        expectedPrices: { [offerAId]: 6500 },
      }),
    });
    assert.equal(priceChanged.status, 409);
    assert.equal(priceChanged.body.code, 'PRICE_CHANGED');

    // Offer disabled
    await WholesaleOffer.updateOne({ _id: offerAId }, { $set: { isActive: false } });
    const disabled = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'key-disabled-001',
      },
      body: JSON.stringify({ supplierId: supplierAId }),
    });
    assert.equal(disabled.status, 409);
    assert.equal(disabled.body.code, 'OFFER_DISABLED');
    await WholesaleOffer.updateOne({ _id: offerAId }, { $set: { isActive: true } });

    // Supplier suspended
    await User.updateOne({ _id: supplierAId }, { $set: { isActive: false } });
    const suspended = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'key-suspended-001',
      },
      body: JSON.stringify({ supplierId: supplierAId }),
    });
    assert.equal(suspended.status, 409);
    assert.equal(suspended.body.code, 'SUPPLIER_SUSPENDED');
    await User.updateOne({ _id: supplierAId }, { $set: { isActive: true } });

    // Insufficient stock (drop stock to 3 while cart has 5)
    await WholesaleOffer.updateOne({ _id: offerAId }, { $set: { stockQty: 3 } });
    const lowStock = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'key-lowstock-001',
      },
      body: JSON.stringify({ supplierId: supplierAId }),
    });
    assert.equal(lowStock.status, 409);
    assert.equal(lowStock.body.code, 'INSUFFICIENT_STOCK');
    const offerAfterLow = await WholesaleOffer.findById(offerAId).lean();
    assert.equal(offerAfterLow?.reservedQty, 0);
    await WholesaleOffer.updateOne({ _id: offerAId }, { $set: { stockQty: 50 } });
  });

  it('handles duplicate idempotent checkout, signed webhook instant confirmation, stock commit, notifications, and fulfillment', async () => {
    const first = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'key-idem-order-001',
      },
      body: JSON.stringify({
        supplierId: supplierAId,
        expectedPrices: { [offerAId]: 7000 },
      }),
    });
    assert.equal(first.status, 201);
    assert.equal(first.body.data.order.subtotal, 35000);
    assert.equal(first.body.data.order.orderStatus, 'awaiting_payment');

    // Duplicate checkout with same Idempotency-Key returns same order without double reservation
    const replay = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'key-idem-order-001',
      },
      body: JSON.stringify({ supplierId: supplierAId }),
    });
    assert.equal(replay.status, 200);
    assert.equal(replay.body.data.idempotentReplay, true);
    assert.equal(replay.body.data.order.id, first.body.data.order.id);

    const reservedOffer = await WholesaleOffer.findById(offerAId).lean();
    assert.equal(reservedOffer?.reservedQty, 5);
    assert.equal(reservedOffer?.stockQty, 50);

    const gatewaySessionId = first.body.data.payment.gatewaySessionId as string;
    const orderId = first.body.data.order.id as string;

    // Unsigned / forged webhook must be rejected (401)
    const webhookPayload = JSON.stringify({
      eventId: 'evt_pay_001',
      eventType: 'payment.succeeded',
      gatewaySessionId,
      gatewayReference: 'GW-REF-001',
      amount: 35000,
      currency: 'PKR',
    });

    const badSig = await request('/api/v1/payments/webhooks/testgw', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': 'forged-signature' },
      body: webhookPayload,
    });
    assert.equal(badSig.status, 401);
    assert.equal(badSig.body.code, 'INVALID_WEBHOOK_SIGNATURE');

    // Valid HMAC-signed webhook instantly confirms order & commits reserved stock
    const validSig = signWebhookPayload(webhookPayload);
    const verified = await request('/api/v1/payments/webhooks/testgw', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': validSig },
      body: webhookPayload,
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.body.data.orderStatus, 'confirmed');
    assert.equal(verified.body.data.paymentStatus, 'verified_paid');

    // Duplicate webhook delivery must be idempotent
    const dupWebhook = await request('/api/v1/payments/webhooks/testgw', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': validSig },
      body: webhookPayload,
    });
    assert.equal(dupWebhook.status, 200);
    assert.equal(dupWebhook.body.data.idempotentReplay, true);

    // Stock committed: stockQty 50 -> 45, reservedQty 5 -> 0
    const committedOffer = await WholesaleOffer.findById(offerAId).lean();
    assert.equal(committedOffer?.stockQty, 45);
    assert.equal(committedOffer?.reservedQty, 0);

    // Both retailer and wholesaler were notified
    assert.ok(notifications.some((n) => n.purpose === 'order_confirmed_retailer'));
    assert.ok(notifications.some((n) => n.purpose === 'order_confirmed_wholesaler'));

    // Wholesaler fulfills order: confirmed -> packing -> dispatched -> delivered
    for (const nextStatus of ['packing', 'dispatched', 'delivered']) {
      const adv = await request(`/api/v1/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${supplierAToken}` },
        body: JSON.stringify({ status: nextStatus }),
      });
      assert.equal(adv.status, 200);
      assert.equal(adv.body.data.orderStatus, nextStatus);
    }
  });

  it('releases stock on payment timeout and reservation expiry cleanup', async () => {
    // Cart still has Supplier B (5 units, stockQty=50)
    const chk = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'key-timeout-001',
      },
      body: JSON.stringify({ supplierId: supplierBId }),
    });
    assert.equal(chk.status, 201);
    const sessionId = chk.body.data.payment.gatewaySessionId as string;

    const timeoutBody = JSON.stringify({
      eventId: 'evt_timeout_001',
      eventType: 'payment.timeout',
      gatewaySessionId: sessionId,
      amount: 35500,
      currency: 'PKR',
      failureReason: 'Gateway session timed out',
    });

    const timeoutRes = await request('/api/v1/payments/webhooks/testgw', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': signWebhookPayload(timeoutBody) },
      body: timeoutBody,
    });
    assert.equal(timeoutRes.status, 200);
    assert.equal(timeoutRes.body.data.orderStatus, 'expired');

    const offerAfterTimeout = await WholesaleOffer.findById(offerBId).lean();
    assert.equal(offerAfterTimeout?.reservedQty, 0);
    assert.equal(offerAfterTimeout?.stockQty, 50);

    // Now test reservation expiry sweeper
    const chk2 = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'key-expiry-002',
      },
      body: JSON.stringify({ supplierId: supplierBId }),
    });
    assert.equal(chk2.status, 201);
    const orderId2 = chk2.body.data.order.id as string;

    // Force expiresAt into the past and run cleanup job
    const past = new Date(Date.now() - 60_000);
    await InventoryReservation.updateMany({ orderId: orderId2 }, { $set: { expiresAt: past } });
    await PaymentTransaction.updateMany({ orderId: orderId2 }, { $set: { expiresAt: past } });

    const releasedCount = await releaseExpiredReservations(new Date());
    assert.equal(releasedCount, 1);

    const offerAfterExpiry = await WholesaleOffer.findById(offerBId).lean();
    assert.equal(offerAfterExpiry?.reservedQty, 0);

    const expiredOrder = await Order.findById(orderId2).lean();
    assert.equal(expiredOrder?.orderStatus, 'expired');
  });

  it('prevents overselling under concurrent checkout attempts', async () => {
    const market = loadMarketConfig();
    // Set Offer A stock to exactly 20 units (MOQ = 5). 5 concurrent retailers each want 10 units.
    // Strictly 2 must succeed (20 units reserved) and 3 must fail with INSUFFICIENT_STOCK.
    await WholesaleOffer.updateOne(
      { _id: offerAId },
      { $set: { stockQty: 20, reservedQty: 0, isActive: true } }
    );

    const concurrentRetailerTokens: string[] = [];
    for (let i = 1; i <= 5; i++) {
      const reg = await request('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: `Race Retailer ${i}`,
          email: `race${i}@test.com`,
          password: 'StrongPassword123',
          role: 'retailer',
          businessName: `Race Store ${i}`,
          zoneCode: market.serviceZones[0].code,
          city: 'Lahore',
          address: `Shop ${i}, Race Block`,
          phone: `+92300999000${i}`,
        }),
      });
      const tok = reg.body.data.token as string;
      concurrentRetailerTokens.push(tok);

      const addRes = await request('/api/v1/cart/items', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ offerId: offerAId, quantity: 10 }),
      });
      assert.equal(addRes.status, 200);
    }

    const results = await Promise.all(
      concurrentRetailerTokens.map((tok, idx) =>
        request('/api/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${tok}`,
            'Idempotency-Key': `concurrent-race-key-${idx}`,
          },
          body: JSON.stringify({ supplierId: supplierAId }),
        })
      )
    );

    const succeeded = results.filter((r) => r.status === 201);
    const failedStock = results.filter(
      (r) => r.status === 409 && r.body.code === 'INSUFFICIENT_STOCK'
    );

    assert.equal(succeeded.length, 2, 'Exactly 2 of 5 concurrent checkouts should win 20 units');
    assert.equal(failedStock.length, 3, 'Remaining 3 concurrent checkouts must fail cleanly');

    const finalOffer = await WholesaleOffer.findById(offerAId).lean();
    assert.equal(finalOffer?.reservedQty, 20);
    assert.ok((finalOffer?.reservedQty ?? 0) <= (finalOffer?.stockQty ?? 0));
  });
});
