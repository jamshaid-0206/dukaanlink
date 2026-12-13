import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { loadMarketConfig } from '../src/config/marketConfig.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { Category } from '../src/models/Category.js';
import { Product } from '../src/models/Product.js';
import { Session } from '../src/models/Session.js';
import { StockAdjustment } from '../src/models/StockAdjustment.js';
import { SubscriptionRecord } from '../src/models/SubscriptionRecord.js';
import { User } from '../src/models/User.js';
import { WholesaleOffer } from '../src/models/WholesaleOffer.js';

process.env.NODE_ENV = 'test';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/dukaanlink_wholesaler_test';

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

describe('DukaanLink Wholesaler Dashboard Isolation, Audited Stock & Real Summaries', () => {
  let tokenA = '';
  let tokenB = '';
  let offerAId = '';

  before(async () => {
    const market = loadMarketConfig();
    await mongoose.connect(TEST_DB_URI);
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      WholesaleOffer.deleteMany({}),
      StockAdjustment.deleteMany({}),
      AuditLog.deleteMany({}),
      SubscriptionRecord.deleteMany({}),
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

    const regA = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Wholesaler One',
        email: 'w1@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'One Traders',
        zoneCode: market.serviceZones[0].code,
        city: 'Lahore',
        address: 'Warehouse 1',
        phone: '+923001110001',
        registrationNumber: 'NTN-W1',
      }),
    });
    tokenA = regA.body.data.token;

    const regB = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Wholesaler Two',
        email: 'w2@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'Two Traders',
        zoneCode: market.serviceZones[0].code,
        city: 'Lahore',
        address: 'Warehouse 2',
        phone: '+923001110002',
        registrationNumber: 'NTN-W2',
      }),
    });
    tokenB = regB.body.data.token;

    await User.updateMany(
      { _id: { $in: [regA.body.data.user.id, regB.body.data.user.id] } },
      { $set: { 'businessProfile.verificationStatus': 'verified' } }
    );

    const cat = await Category.create({
      marketCode: market.marketCode,
      name: { en: 'Pulses', ur: 'دالیں' },
      slug: 'pulses',
    });

    const prod = await Product.create({
      marketCode: market.marketCode,
      categoryId: cat._id,
      canonicalSku: 'DAAL-CHANA-40KG',
      brand: 'Local Grade A',
      name: { en: 'Chana Daal', ur: 'چنا دال' },
      variantLabel: 'Cleaned',
      packSize: '40 kg',
      unitType: 'bag',
      unitLabel: { en: '40 kg bag', ur: '40 کلو بوری' },
    });

    const offerRes = await request('/api/v1/wholesaler/offers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        productId: String(prod._id),
        wholesalerSku: 'W1-CHANA-40',
        wholesalePrice: 9200,
        moq: 3,
        stockQty: 30,
      }),
    });
    assert.equal(offerRes.status, 201);
    offerAId = offerRes.body.data.id;
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      WholesaleOffer.deleteMany({}),
      StockAdjustment.deleteMany({}),
      AuditLog.deleteMany({}),
      SubscriptionRecord.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('enforces strict wholesaler data isolation across offers and stock', async () => {
    const readOther = await request(`/api/v1/wholesaler/offers/${offerAId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(readOther.status, 404);

    const editOther = await request(`/api/v1/wholesaler/offers/${offerAId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ wholesalePrice: 100 }),
    });
    assert.equal(editOther.status, 404);

    const stockOther = await request(`/api/v1/wholesaler/offers/${offerAId}/stock`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ stockQty: 999, reason: 'Unauthorized attempt' }),
    });
    assert.equal(stockOther.status, 404);
  });

  it('records auditable StockAdjustment and AuditLog entries and returns honest zero sales & null subscription', async () => {
    const adj = await request(`/api/v1/wholesaler/offers/${offerAId}/stock`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ stockQty: 45, reason: 'Mill restock batch #4' }),
    });
    assert.equal(adj.status, 200);
    assert.equal(adj.body.data.stockQty, 45);

    const hist = await request('/api/v1/wholesaler/offers/stock-history', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(hist.status, 200);
    assert.equal(hist.body.data.length, 2); // initial + restock
    assert.equal(hist.body.data[0].delta, 15);
    assert.equal(hist.body.data[0].reason, 'Mill restock batch #4');

    const sales = await request('/api/v1/wholesaler/sales/summary', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(sales.status, 200);
    assert.equal(sales.body.data.grossSalesAmount, 0);
    assert.equal(sales.body.data.totalConfirmedOrders, 0);
    assert.ok(sales.body.data.recentAuditLogs.length >= 2);

    const sub = await request('/api/v1/wholesaler/subscription', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(sub.status, 200);
    assert.equal(sub.body.data, null);
  });
});
