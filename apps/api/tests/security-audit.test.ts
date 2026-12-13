import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Category } from '../src/models/Category.js';
import { Product } from '../src/models/Product.js';
import { WholesaleOffer } from '../src/models/WholesaleOffer.js';
import { Cart } from '../src/models/Cart.js';
import { Order } from '../src/models/Order.js';
import { InventoryReservation } from '../src/models/InventoryReservation.js';
import { PaymentTransaction } from '../src/models/PaymentTransaction.js';
import { PaymentEvent } from '../src/models/PaymentEvent.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { loadMarketConfig } from '../src/config/marketConfig.js';
import { signWebhookPayload } from '../src/services/checkout.service.js';
import { env } from '../src/config/env.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/dukaanlink_security_audit_test';

let server: Server;
let baseUrl: string;

describe('DukaanLink Independent Security & Order Integrity Audit', () => {
  before(async () => {
    process.env.NODE_ENV = 'test';
// These suites cover the optional online-payment checkout mode.
process.env.ONLINE_PAYMENTS_ENABLED = 'true';
    loadMarketConfig();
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
      AuditLog.deleteMany({}),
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
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('sets security headers, request correlation ID, and hides X-Powered-By', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.ok(res.headers.get('x-request-id'));
  });

  it('blocks cross-origin cookie-authenticated mutations (CSRF) and strips NoSQL operators', async () => {
    // NoSQL operator injection attempt on login
    const sqliRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: { $gt: '' },
        password: { $ne: '' },
      }),
    });
    assert.equal(sqliRes.status, 400);

    // Register a retailer and get the httpOnly cookie value
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'CSRF Test Retailer',
        email: 'csrf-ret@test.com',
        password: 'StrongPassword123',
        role: 'retailer',
        businessName: 'Safe Store',
        zoneCode: 'ZONE_CENTRAL',
        city: 'Target City',
        address: 'Shop 9',
        phone: '+923001112233',
      }),
    });
    assert.equal(regRes.status, 201);
    const setCookie = regRes.headers.get('set-cookie') || '';
    const tokenCookie = setCookie.split(';')[0];
    assert.ok(tokenCookie.startsWith('dukaanlink_token='));
    assert.ok(setCookie.toLowerCase().includes('httponly'));
    assert.ok(setCookie.toLowerCase().includes('samesite=lax'));

    // Cross-origin cookie-authenticated mutation must be rejected with 403 CSRF_ORIGIN_MISMATCH
    const csrfRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: tokenCookie,
        Origin: 'https://evil-attacker.example',
      },
    });
    assert.equal(csrfRes.status, 403);
    const csrfJson = (await csrfRes.json()) as { code: string };
    assert.equal(csrfJson.code, 'CSRF_ORIGIN_MISMATCH');

    // Same-origin cookie mutation succeeds
    const validRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: tokenCookie,
        Origin: env.clientOrigin,
      },
    });
    assert.equal(validRes.status, 200);
  });

  it('enforces strict paid order status transition state machine (confirmed -> packing -> dispatched -> delivered)', async () => {
    const retReg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'State Retailer',
        email: 'state-ret@test.com',
        password: 'StrongPassword123',
        role: 'retailer',
        businessName: 'State Kiryana',
        zoneCode: 'ZONE_CENTRAL',
        city: 'Target City',
        address: 'Shop 2',
        phone: '+923004445566',
      }),
    });
    const retToken = ((await retReg.json()) as { data: { token: string } }).data.token;

    const supReg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'State Supplier',
        email: 'state-sup@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'State Wholesale',
        zoneCode: 'ZONE_CENTRAL',
        city: 'Target City',
        address: 'Godown 3',
        phone: '+923007778899',
        registrationNumber: 'TL-STATE-1',
      }),
    });
    const supJson = (await supReg.json()) as { data: { token: string; user: { id: string } } };
    const supToken = supJson.data.token;
    const supId = supJson.data.user.id;
    await User.findByIdAndUpdate(supId, { 'businessProfile.verificationStatus': 'verified' });

    const cat = await Category.create({
      slug: 'state-grains',
      name: { en: 'Grains', ur: 'اجناس' },
      marketCode: 'LOCAL_MARKET_TBD',
      isActive: true,
    });
    const prod = await Product.create({
      canonicalSku: 'DL-STATE-RICE-10KG',
      slug: 'state-rice-10kg',
      name: { en: 'Basmati Rice', ur: 'باسمتی چاول' },
      brand: 'Guard',
      categoryId: cat._id,
      variantLabel: 'Super Kernel',
      packSize: '10kg Bag',
      unitType: 'bag',
      unitLabel: { en: '10kg Bag', ur: '10 کلو تھیلا' },
      marketCode: 'LOCAL_MARKET_TBD',
      isActive: true,
    });
    const offer = await WholesaleOffer.create({
      productId: prod._id,
      wholesalerId: supId,
      marketCode: 'LOCAL_MARKET_TBD',
      wholesalerSku: 'ST-RICE-10',
      wholesalePrice: 3200,
      moq: 2,
      stockQty: 20,
      reservedQty: 0,
      isActive: true,
      moderationStatus: 'approved',
    });

    await fetch(`${baseUrl}/api/v1/cart/items`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${retToken}` },
      body: JSON.stringify({ offerId: offer.id, quantity: 3 }),
    });

    const chkRes = await fetch(`${baseUrl}/api/v1/checkout/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${retToken}`,
        'Idempotency-Key': 'state-chk-001',
      },
      body: JSON.stringify({ supplierId: supId, expectedPrices: { [offer.id]: 3200 } }),
    });
    const chkJson = (await chkRes.json()) as {
      data: { order: { id: string; orderNumber: string }; payment: { gatewaySessionId: string } };
    };
    const orderId = chkJson.data.order.id;

    // Verify payment via signed webhook
    const whPayload = JSON.stringify({
      eventId: 'evt_state_001',
      eventType: 'payment.succeeded',
      gatewaySessionId: chkJson.data.payment.gatewaySessionId,
      orderNumber: chkJson.data.order.orderNumber,
      amount: 9600,
      currency: 'PKR',
      gatewayReference: 'REF-STATE-001',
    });
    const whRes = await fetch(`${baseUrl}/api/v1/payments/webhooks/sandbox_gateway`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-dukaanlink-signature': signWebhookPayload(whPayload),
      },
      body: whPayload,
    });
    assert.equal(whRes.status, 200);

    // Skipping confirmed -> delivered directly must fail (400)
    const skipRes = await fetch(`${baseUrl}/api/v1/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${supToken}` },
      body: JSON.stringify({ status: 'delivered' }),
    });
    assert.equal(skipRes.status, 400);

    // Valid sequential transitions: confirmed -> packing -> dispatched -> delivered
    for (const nextStatus of ['packing', 'dispatched', 'delivered']) {
      const stepRes = await fetch(`${baseUrl}/api/v1/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${supToken}` },
        body: JSON.stringify({ status: nextStatus }),
      });
      assert.equal(stepRes.status, 200);
    }

    // Regressing delivered -> packing must fail (400)
    const regressRes = await fetch(`${baseUrl}/api/v1/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${supToken}` },
      body: JSON.stringify({ status: 'packing' }),
    });
    assert.equal(regressRes.status, 400);
  });
});
