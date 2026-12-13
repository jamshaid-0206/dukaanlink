import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { loadMarketConfig } from '../src/config/marketConfig.js';
import { Cart } from '../src/models/Cart.js';
import { Category } from '../src/models/Category.js';
import { InventoryReservation } from '../src/models/InventoryReservation.js';
import { Notification } from '../src/models/Notification.js';
import { Order } from '../src/models/Order.js';
import { PaymentEvent } from '../src/models/PaymentEvent.js';
import { PaymentTransaction } from '../src/models/PaymentTransaction.js';
import { Product } from '../src/models/Product.js';
import { SavedSupplier } from '../src/models/SavedSupplier.js';
import { Session } from '../src/models/Session.js';
import { User } from '../src/models/User.js';
import { WholesaleOffer } from '../src/models/WholesaleOffer.js';
import { signWebhookPayload } from '../src/services/checkout.service.js';

process.env.NODE_ENV = 'test';
// These suites cover the optional online-payment checkout mode.
process.env.ONLINE_PAYMENTS_ENABLED = 'true';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/dukaanlink_retailer_test';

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

describe('DukaanLink Retailer Dashboard Metrics, Reorder, Saved Suppliers & Notifications', () => {
  let retailerToken = '';
  let supplierId = '';
  let offerId = '';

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
      PaymentEvent.deleteMany({}),
      SavedSupplier.deleteMany({}),
      Notification.deleteMany({}),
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

    retailerToken = (
      await request('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Kiryana Owner',
          email: 'ret-dash@test.com',
          password: 'StrongPassword123',
          role: 'retailer',
          businessName: 'Madina General Store',
          zoneCode: market.serviceZones[0].code,
          city: 'Lahore',
          address: 'Shop 7, Bazaar Street',
          phone: '+923001239999',
        }),
      })
    ).body.data.token;

    const sup = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Verified Supplier',
        email: 'sup-dash@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'Lahore Staples Depot',
        zoneCode: market.serviceZones[0].code,
        city: 'Lahore',
        address: 'Warehouse 10',
        phone: '+923009870000',
        registrationNumber: 'NTN-RD1',
      }),
    });
    supplierId = sup.body.data.user.id;
    await User.updateOne(
      { _id: supplierId },
      { $set: { 'businessProfile.verificationStatus': 'verified' } }
    );

    const cat = await Category.create({
      marketCode: market.marketCode,
      name: { en: 'Tea & Dairy', ur: 'چائے اور دودھ' },
      slug: 'tea-dairy',
    });

    const prod = await Product.create({
      marketCode: market.marketCode,
      categoryId: cat._id,
      canonicalSku: 'TEA-TAPAL-24X900G',
      brand: 'Tapal',
      name: { en: 'Danedar Black Tea Case', ur: 'دانے دار چائے کارٹن' },
      variantLabel: '900g Pack',
      packSize: '24 x 900g',
      unitType: 'carton',
      unitLabel: { en: '24-pack carton', ur: '24 پیک کارٹن' },
    });

    const off = await WholesaleOffer.create({
      marketCode: market.marketCode,
      productId: prod._id,
      wholesalerId: supplierId,
      wholesalerSku: 'SUP-TAPAL-24',
      wholesalePrice: 12000,
      moq: 2,
      stockQty: 50,
      reservedQty: 0,
      moderationStatus: 'approved',
      isActive: true,
    });
    offerId = String(off._id);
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
      PaymentEvent.deleteMany({}),
      SavedSupplier.deleteMany({}),
      Notification.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('never counts failed payments as confirmed orders and accurately tracks verified paid purchases + reorder', async () => {
    await request('/api/v1/cart/items', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${retailerToken}` },
      body: JSON.stringify({ offerId, quantity: 2 }),
    });

    // 1. Place order whose payment FAILS
    const failedChk = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'ret-dash-fail-001',
      },
      body: JSON.stringify({ supplierId }),
    });
    const failBody = JSON.stringify({
      eventId: 'evt_ret_fail_001',
      eventType: 'payment.failed',
      gatewaySessionId: failedChk.body.data.payment.gatewaySessionId,
      amount: 24000,
      currency: 'PKR',
      failureReason: 'Insufficient funds',
    });
    await request('/api/v1/payments/webhooks/sandbox_gateway', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': signWebhookPayload(failBody) },
      body: failBody,
    });

    const overviewAfterFail = await request('/api/v1/retailer/overview', {
      headers: { Authorization: `Bearer ${retailerToken}` },
    });
    assert.equal(overviewAfterFail.status, 200);
    // Failed payment must NEVER count as confirmed order or purchase value
    assert.equal(overviewAfterFail.body.data.metrics.ordersPlaced, 0);
    assert.equal(overviewAfterFail.body.data.metrics.totalPurchaseValue, 0);
    assert.equal(overviewAfterFail.body.data.recentlyPurchasedProducts.length, 0);

    // 2. Place order whose payment SUCCEEDS
    const okChk = await request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${retailerToken}`,
        'Idempotency-Key': 'ret-dash-ok-002',
      },
      body: JSON.stringify({ supplierId }),
    });
    const okOrderId = okChk.body.data.order.id as string;
    const okBody = JSON.stringify({
      eventId: 'evt_ret_ok_002',
      eventType: 'payment.succeeded',
      gatewaySessionId: okChk.body.data.payment.gatewaySessionId,
      gatewayReference: 'GW-OK-002',
      amount: 24000,
      currency: 'PKR',
    });
    await request('/api/v1/payments/webhooks/sandbox_gateway', {
      method: 'POST',
      headers: { 'X-DukaanLink-Signature': signWebhookPayload(okBody) },
      body: okBody,
    });

    const overviewAfterOk = await request('/api/v1/retailer/overview', {
      headers: { Authorization: `Bearer ${retailerToken}` },
    });
    assert.equal(overviewAfterOk.body.data.metrics.ordersPlaced, 1);
    assert.equal(overviewAfterOk.body.data.metrics.totalPurchaseValue, 24000);
    assert.equal(overviewAfterOk.body.data.recentlyPurchasedProducts.length, 1);

    // 3. Reorder from previous confirmed order
    const reorder = await request(`/api/v1/retailer/orders/${okOrderId}/reorder`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailerToken}` },
    });
    assert.equal(reorder.status, 200);
    assert.equal(reorder.body.data.addedCount, 1);

    const cartAfterReorder = await request('/api/v1/cart', {
      headers: { Authorization: `Bearer ${retailerToken}` },
    });
    assert.equal(cartAfterReorder.body.data.items.length, 1);
    assert.equal(cartAfterReorder.body.data.subtotal, 24000);
  });

  it('supports Saved Suppliers and persisted bilingual Notifications', async () => {
    const saveRes = await request(`/api/v1/retailer/saved-suppliers/${supplierId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailerToken}` },
    });
    assert.equal(saveRes.status, 201);

    const listSaved = await request('/api/v1/retailer/saved-suppliers', {
      headers: { Authorization: `Bearer ${retailerToken}` },
    });
    assert.equal(listSaved.status, 200);
    assert.equal(listSaved.body.data.length, 1);
    assert.equal(listSaved.body.data[0].activeOfferCount, 1);

    const delSaved = await request(`/api/v1/retailer/saved-suppliers/${supplierId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${retailerToken}` },
    });
    assert.equal(delSaved.status, 200);

    // Notifications persisted from both failed & confirmed payment events
    const notifs = await request('/api/v1/retailer/notifications', {
      headers: { Authorization: `Bearer ${retailerToken}` },
    });
    assert.equal(notifs.status, 200);
    assert.ok(notifs.body.data.items.length >= 2);
    assert.ok(notifs.body.data.items[0].title.en);
    assert.ok(notifs.body.data.items[0].title.ur);

    const readAll = await request('/api/v1/retailer/notifications/read-all', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${retailerToken}` },
    });
    assert.equal(readAll.status, 200);

    const notifsAfterRead = await request('/api/v1/retailer/notifications', {
      headers: { Authorization: `Bearer ${retailerToken}` },
    });
    assert.equal(notifsAfterRead.body.data.unreadCount, 0);
  });
});
