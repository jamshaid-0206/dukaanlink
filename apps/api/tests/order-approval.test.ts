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
import { User } from '../src/models/User.js';
import { WholesaleOffer } from '../src/models/WholesaleOffer.js';
import { releaseExpiredReservations } from '../src/services/checkout.service.js';
import {
  setNotificationAdapter,
  type NotificationDeliveryPayload,
} from '../src/utils/notifications.js';

process.env.NODE_ENV = 'test';
// Default proposal MVP mode: no online payment at checkout.
delete process.env.ONLINE_PAYMENTS_ENABLED;

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/dukaanlink_order_approval_test';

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

const clearAll = () =>
  Promise.all([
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

describe('Pay-on-delivery ordering: wholesaler accepts or rejects pending orders', () => {
  let retailerToken = '';
  let supplierAToken = '';
  let supplierBToken = '';
  let supplierAId = '';
  let offerAId = '';

  const addToCartAndPlace = async (quantity: number, key: string) => {
    await request('/api/v1/cart/items', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${retailerToken}` },
      body: JSON.stringify({ offerId: offerAId, quantity }),
    });
    return request('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailerToken}`, 'Idempotency-Key': key },
      body: JSON.stringify({ supplierId: supplierAId, expectedPrices: { [offerAId]: 7000 } }),
    });
  };

  const decide = (orderId: string, token: string, status: string) =>
    request(`/api/v1/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });

  before(async () => {
    const market = loadMarketConfig();
    await mongoose.connect(TEST_DB_URI);
    await clearAll();

    setNotificationAdapter({
      async deliver(payload) {
        notifications.push(payload);
      },
    });

    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const zoneCode = market.serviceZones[0].code;
    retailerToken = (
      await request('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Approval Retailer',
          email: 'ret-approval@test.com',
          password: 'StrongPassword123',
          role: 'retailer',
          businessName: 'Corner Kiryana',
          zoneCode,
          city: 'Lahore',
          address: 'Shop 4, Main Bazaar',
          phone: '+923001110000',
        }),
      })
    ).body.data.token;

    const registerSupplier = (suffix: string) =>
      request('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: `Wholesaler ${suffix}`,
          email: `sup-approval-${suffix}@test.com`,
          password: 'StrongPassword123',
          role: 'wholesaler',
          businessName: `${suffix} Traders`,
          zoneCode,
          city: 'Lahore',
          address: `Warehouse ${suffix}, Grain Market`,
          phone: suffix === 'A' ? '+923002220000' : '+923003330000',
          registrationNumber: `NTN-${suffix}9`,
        }),
      });

    const supA = await registerSupplier('A');
    const supB = await registerSupplier('B');
    supplierAToken = supA.body.data.token;
    supplierBToken = supB.body.data.token;
    supplierAId = supA.body.data.user.id;

    await User.updateMany(
      { _id: { $in: [supplierAId, supB.body.data.user.id] } },
      { $set: { 'businessProfile.verificationStatus': 'verified' } }
    );

    const category = await Category.create({
      marketCode: market.marketCode,
      name: { en: 'Staples', ur: 'اجناس' },
      slug: 'staples-approval',
    });
    const product = await Product.create({
      marketCode: market.marketCode,
      categoryId: category._id,
      canonicalSku: 'RICE-25KG-APR',
      brand: 'Guard',
      name: { en: 'Basmati Rice', ur: 'باسمتی چاول' },
      variantLabel: 'Super Kernel',
      packSize: '25 kg',
      unitType: 'bag',
      unitLabel: { en: '25 kg bag', ur: '25 کلو بوری' },
    });
    const offer = await WholesaleOffer.create({
      marketCode: market.marketCode,
      productId: product._id,
      wholesalerId: supplierAId,
      wholesalerSku: 'A-RICE-APR',
      wholesalePrice: 7000,
      moq: 5,
      stockQty: 50,
      reservedQty: 0,
      moderationStatus: 'approved',
      isActive: true,
    });
    offerAId = String(offer._id);
  });

  after(async () => {
    await clearAll();
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('places a pending order without payment, reserves stock and clears the cart', async () => {
    const placed = await addToCartAndPlace(5, 'apr-order-001');
    assert.equal(placed.status, 201);
    assert.equal(placed.body.data.order.orderStatus, 'pending');
    assert.equal(placed.body.data.order.paymentStatus, 'pay_on_delivery');
    assert.equal(placed.body.data.payment, null);
    assert.equal(await PaymentTransaction.countDocuments({}), 0);

    const offer = await WholesaleOffer.findById(offerAId).lean();
    assert.equal(offer?.reservedQty, 5);
    assert.equal(offer?.stockQty, 50);

    const cart = await Cart.findOne({}).lean();
    assert.equal(cart?.items.length ?? 0, 0);
    assert.ok(notifications.some((n) => n.purpose === 'order_placed_wholesaler'));

    // The wholesaler sees it in their order list
    const list = await request('/api/v1/orders/wholesaler?status=pending', {
      headers: { Authorization: `Bearer ${supplierAToken}` },
    });
    assert.equal(list.status, 200);
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.data[0].orderStatus, 'pending');
  });

  it('only the owning wholesaler can accept, packing needs acceptance first, and accept commits stock once', async () => {
    const order = await Order.findOne({ orderStatus: 'pending' }).lean();
    const orderId = String(order!._id);

    const tooEarly = await decide(orderId, supplierAToken, 'packing');
    assert.equal(tooEarly.status, 400);

    const otherSupplier = await decide(orderId, supplierBToken, 'confirmed');
    assert.equal(otherSupplier.status, 403);

    const byRetailer = await decide(orderId, retailerToken, 'confirmed');
    assert.equal(byRetailer.status, 403);

    const accepted = await decide(orderId, supplierAToken, 'confirmed');
    assert.equal(accepted.status, 200);
    assert.equal(accepted.body.data.orderStatus, 'confirmed');

    const again = await decide(orderId, supplierAToken, 'confirmed');
    assert.equal(again.status, 400);

    const offer = await WholesaleOffer.findById(offerAId).lean();
    assert.equal(offer?.stockQty, 45);
    assert.equal(offer?.reservedQty, 0);

    const packing = await decide(orderId, supplierAToken, 'packing');
    assert.equal(packing.status, 200);
    assert.equal(packing.body.data.orderStatus, 'packing');
  });

  it('reject releases reserved stock without touching stockQty', async () => {
    const placed = await addToCartAndPlace(6, 'apr-order-002');
    assert.equal(placed.status, 201);
    const orderId = placed.body.data.order.id as string;
    assert.equal((await WholesaleOffer.findById(offerAId).lean())?.reservedQty, 6);

    const rejected = await decide(orderId, supplierAToken, 'rejected');
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.data.orderStatus, 'rejected');

    const offer = await WholesaleOffer.findById(offerAId).lean();
    assert.equal(offer?.stockQty, 45);
    assert.equal(offer?.reservedQty, 0);
    assert.ok(notifications.some((n) => n.purpose === 'order_rejected_retailer'));

    const acceptAfterReject = await decide(orderId, supplierAToken, 'confirmed');
    assert.equal(acceptAfterReject.status, 400);
  });

  it('expires a pending order the wholesaler never answered and releases its stock', async () => {
    const placed = await addToCartAndPlace(5, 'apr-order-003');
    assert.equal(placed.status, 201);
    const orderId = placed.body.data.order.id as string;

    const past = new Date(Date.now() - 60_000);
    await Order.updateOne({ _id: orderId }, { $set: { reservationExpiresAt: past } });
    await InventoryReservation.updateMany({ orderId }, { $set: { expiresAt: past } });

    // Late accept is refused even before the sweeper runs
    const lateAccept = await decide(orderId, supplierAToken, 'confirmed');
    assert.equal(lateAccept.status, 409);

    await releaseExpiredReservations();
    const expired = await Order.findById(orderId).lean();
    assert.equal(expired?.orderStatus, 'expired');

    const offer = await WholesaleOffer.findById(offerAId).lean();
    assert.equal(offer?.reservedQty, 0);
    assert.equal(offer?.stockQty, 45);
  });
});
