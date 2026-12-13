import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { loadMarketConfig } from '../src/config/marketConfig.js';
import { Cart } from '../src/models/Cart.js';
import { Category } from '../src/models/Category.js';
import { Product } from '../src/models/Product.js';
import { Session } from '../src/models/Session.js';
import { User, hashPassword } from '../src/models/User.js';
import { WholesaleOffer } from '../src/models/WholesaleOffer.js';

process.env.NODE_ENV = 'test';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/dukaanlink_marketplace_test';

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

describe('DukaanLink Wholesale Product Marketplace & Comparison Integration', () => {
  let adminToken = '';
  let retailerToken = '';
  let supplierAToken = '';
  let supplierBToken = '';
  let supplierAId = '';
  let supplierBId = '';
  let categoryRiceId = '';
  let categoryOilId = '';
  let productRiceId = '';
  let productOilId = '';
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

    // Provision Super Admin
    await User.create({
      marketCode: market.marketCode,
      fullName: 'Market Admin',
      email: 'mkt-admin@test.com',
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
        body: JSON.stringify({ email: 'mkt-admin@test.com', password: 'AdminStrongPass123' }),
      })
    ).body.data.token;

    retailerToken = (
      await request('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Usman Kiryana',
          email: 'usman@test.com',
          password: 'StrongPassword123',
          role: 'retailer',
          businessName: 'Usman General Store',
          city: 'Lahore',
          address: 'Shop 4, Main Road',
          phone: '+923001112233',
        }),
      })
    ).body.data.token;

    const supA = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Supplier Alpha',
        email: 'supA@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'Alpha Grain Depot',
        city: 'Lahore',
        address: 'Plot 12, Grain Market',
        phone: '+923002223344',
        registrationNumber: 'NTN-1001',
      }),
    });
    supplierAToken = supA.body.data.token;
    supplierAId = supA.body.data.user.id;

    const supB = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Supplier Beta',
        email: 'supB@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'Beta Wholesale Foods',
        city: 'Lahore',
        address: 'Plot 45, Commercial Mandi',
        phone: '+923003334455',
        registrationNumber: 'NTN-1002',
      }),
    });
    supplierBToken = supB.body.data.token;
    supplierBId = supB.body.data.user.id;
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      WholesaleOffer.deleteMany({}),
      Cart.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('returns empty catalogue cleanly without fabricating prices when DB has no offers', async () => {
    const res = await request('/api/v1/products');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, []);
    assert.equal(res.body.meta.total, 0);
  });

  it('blocks unverified wholesalers from publishing offers, then allows after Super Admin approval', async () => {
    // Admin creates two bilingual categories
    const catRice = await request('/api/v1/categories', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: { en: 'Grains & Rice', ur: 'چاول اور اجناس' },
        slug: 'grains-rice',
      }),
    });
    assert.equal(catRice.status, 201);
    categoryRiceId = catRice.body.data.id;

    const catOil = await request('/api/v1/categories', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: { en: 'Cooking Oils', ur: 'خوردنی تیل' },
        slug: 'cooking-oils',
      }),
    });
    assert.equal(catOil.status, 201);
    categoryOilId = catOil.body.data.id;

    // Admin creates canonical products (no universal price)
    const pRice = await request('/api/v1/products', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        categoryId: categoryRiceId,
        canonicalSku: 'RICE-SK-25KG',
        brand: 'Guard',
        name: { en: 'Super Kernel Basmati Rice', ur: 'سپر کرنل باسمتی چاول' },
        variantLabel: 'Super Kernel',
        packSize: '25 kg',
        unitType: 'bag',
        unitLabel: { en: '25 kg bag', ur: '25 کلو بوری' },
      }),
    });
    assert.equal(pRice.status, 201);
    productRiceId = pRice.body.data.id;

    const pOil = await request('/api/v1/products', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        categoryId: categoryOilId,
        canonicalSku: 'OIL-DALDA-12X1L',
        brand: 'Dalda',
        name: { en: 'Cooking Oil Pouch Case', ur: 'کوکنگ آئل کارٹن' },
        variantLabel: 'Refined Cooking Oil',
        packSize: '12 x 1L',
        unitType: 'carton',
        unitLabel: { en: '12 x 1L carton', ur: '12×1 لیٹر کارٹن' },
      }),
    });
    assert.equal(pOil.status, 201);
    productOilId = pOil.body.data.id;

    // Unverified Supplier A must be blocked (403)
    const blockedOffer = await request('/api/v1/wholesaler/offers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${supplierAToken}` },
      body: JSON.stringify({
        productId: productRiceId,
        wholesalerSku: 'ALPHA-RICE-25',
        wholesalePrice: 7400,
        moq: 5,
        stockQty: 100,
      }),
    });
    assert.equal(blockedOffer.status, 403);
    assert.equal(blockedOffer.body.code, 'WHOLESALER_NOT_VERIFIED');

    // Approve both suppliers
    await request(`/api/v1/admin/wholesalers/${supplierAId}/verify`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ decision: 'verified' }),
    });
    await request(`/api/v1/admin/wholesalers/${supplierBId}/verify`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ decision: 'verified' }),
    });

    // Both verified suppliers post different prices/MOQs for the SAME canonical Rice product
    const offA = await request('/api/v1/wholesaler/offers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${supplierAToken}` },
      body: JSON.stringify({
        productId: productRiceId,
        wholesalerSku: 'ALPHA-RICE-25',
        wholesalePrice: 7450,
        moq: 5,
        stockQty: 80,
      }),
    });
    assert.equal(offA.status, 201);
    offerAId = offA.body.data.id;

    const offB = await request('/api/v1/wholesaler/offers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${supplierBToken}` },
      body: JSON.stringify({
        productId: productRiceId,
        wholesalerSku: 'BETA-RICE-25',
        wholesalePrice: 7200,
        moq: 10,
        stockQty: 50,
      }),
    });
    assert.equal(offB.status, 201);
    offerBId = offB.body.data.id;

    // Supplier B also lists Oil
    const offOil = await request('/api/v1/wholesaler/offers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${supplierBToken}` },
      body: JSON.stringify({
        productId: productOilId,
        wholesalerSku: 'BETA-OIL-12',
        wholesalePrice: 6300,
        moq: 3,
        stockQty: 40,
      }),
    });
    assert.equal(offOil.status, 201);

    // Before moderation, offers must NOT appear in retailer catalogue
    const preMod = await request('/api/v1/products');
    assert.equal(preMod.body.data.length, 0);

    // Super Admin approves all three offers
    for (const offerId of [offerAId, offerBId, offOil.body.data.id]) {
      const mod = await request(`/api/v1/admin/offers/${offerId}/moderate`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ decision: 'approved' }),
      });
      assert.equal(mod.status, 200);
    }
  });

  it('supports search, category/brand/supplier filters, price sorting, pagination, and offer comparison', async () => {
    // Sort by price_asc: Oil (6300) before Rice (7200)
    const sortedAsc = await request('/api/v1/products?sort=price_asc&page=1&limit=10');
    assert.equal(sortedAsc.status, 200);
    assert.equal(sortedAsc.body.data.length, 2);
    assert.equal(sortedAsc.body.data[0].canonicalSku, 'OIL-DALDA-12X1L');
    assert.equal(sortedAsc.body.data[1].canonicalSku, 'RICE-SK-25KG');
    assert.equal(sortedAsc.body.data[1].offerSummary.offerCount, 2);
    assert.equal(sortedAsc.body.data[1].offerSummary.lowestPrice, 7200);
    assert.equal(sortedAsc.body.data[1].offerSummary.highestPrice, 7450);

    // Brand filter
    const byBrand = await request('/api/v1/products?brand=Guard');
    assert.equal(byBrand.body.data.length, 1);
    assert.equal(byBrand.body.data[0].brand, 'Guard');

    // Supplier filter (Supplier A only offers Rice)
    const bySupplier = await request(`/api/v1/products?supplierId=${supplierAId}`);
    assert.equal(bySupplier.body.data.length, 1);
    assert.equal(bySupplier.body.data[0].id, productRiceId);

    // Pagination (limit=1)
    const page2 = await request('/api/v1/products?sort=price_asc&page=2&limit=1');
    assert.equal(page2.body.data.length, 1);
    assert.equal(page2.body.meta.total, 2);
    assert.equal(page2.body.meta.totalPages, 2);

    // Product detail comparison: sorted by lowest wholesale price (Beta 7200 first, Alpha 7450 second)
    const detail = await request(`/api/v1/products/${productRiceId}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.comparableOffers.length, 2);
    assert.equal(detail.body.data.comparableOffers[0].supplier.businessName, 'Beta Wholesale Foods');
    assert.equal(detail.body.data.comparableOffers[0].wholesalePrice, 7200);
    assert.equal(detail.body.data.comparableOffers[0].moq, 10);
    assert.equal(detail.body.data.comparableOffers[0].packSize, '25 kg');
    assert.equal(detail.body.data.comparableOffers[0].supplier.verificationStatus, 'verified');
    assert.ok(detail.body.data.comparableOffers[0].updatedAt);

    // Supplier business profile endpoint
    const supProfile = await request(`/api/v1/suppliers/${supplierBId}`);
    assert.equal(supProfile.status, 200);
    assert.equal(supProfile.body.data.supplier.businessName, 'Beta Wholesale Foods');
    assert.equal(supProfile.body.data.offers.length, 2);
  });

  it('enforces supplier controls (edit price, stock, disable) and retailer cart MOQ/stock validation', async () => {
    // Retailer tries to add quantity below MOQ (Beta Rice MOQ = 10)
    const belowMoq = await request('/api/v1/cart/items', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${retailerToken}` },
      body: JSON.stringify({ offerId: offerBId, quantity: 4 }),
    });
    assert.equal(belowMoq.status, 400);
    assert.equal(belowMoq.body.code, 'MOQ_NOT_MET');

    // Retailer tries to add quantity above available stock (50)
    const overStock = await request('/api/v1/cart/items', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${retailerToken}` },
      body: JSON.stringify({ offerId: offerBId, quantity: 99 }),
    });
    assert.equal(overStock.status, 400);
    assert.equal(overStock.body.code, 'INSUFFICIENT_STOCK');

    // Valid add to cart (qty = 10, price = 7200 -> subtotal = 72000)
    const added = await request('/api/v1/cart/items', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${retailerToken}` },
      body: JSON.stringify({ offerId: offerBId, quantity: 10 }),
    });
    assert.equal(added.status, 200);
    assert.equal(added.body.data.subtotal, 72000);
    assert.equal(added.body.data.allEligible, true);

    // Supplier A edits price & disables offer
    const editA = await request(`/api/v1/wholesaler/offers/${offerAId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${supplierAToken}` },
      body: JSON.stringify({ wholesalePrice: 7100, isActive: false }),
    });
    assert.equal(editA.status, 200);
    assert.equal(editA.body.data.isActive, false);

    // Disabled offer disappears from public comparison
    const detailAfterDisable = await request(`/api/v1/products/${productRiceId}`);
    assert.equal(detailAfterDisable.body.data.comparableOffers.length, 1);

    // Stock cannot drop below reservedQty
    await WholesaleOffer.updateOne({ _id: offerBId }, { $set: { reservedQty: 15 } });
    const badStock = await request(`/api/v1/wholesaler/offers/${offerBId}/stock`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${supplierBToken}` },
      body: JSON.stringify({ stockQty: 10 }),
    });
    assert.equal(badStock.status, 400);
    assert.equal(badStock.body.code, 'STOCK_BELOW_RESERVED');
  });
});
