import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { loadMarketConfig } from '../src/config/marketConfig.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { CommissionRecord } from '../src/models/CommissionRecord.js';
import { Complaint } from '../src/models/Complaint.js';
import { Order } from '../src/models/Order.js';
import { PaymentTransaction } from '../src/models/PaymentTransaction.js';
import { Session } from '../src/models/Session.js';
import { SubscriptionRecord } from '../src/models/SubscriptionRecord.js';
import { User, hashPassword } from '../src/models/User.js';

process.env.NODE_ENV = 'test';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/dukaanlink_admin_test';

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

describe('DukaanLink Super Admin Control Panel Security, Audit Logs & Governance', () => {
  let adminToken = '';
  let retailerToken = '';
  let wholesalerId = '';
  let retailerId = '';

  before(async () => {
    const market = loadMarketConfig();
    await mongoose.connect(TEST_DB_URI);
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      AuditLog.deleteMany({}),
      Complaint.deleteMany({}),
      SubscriptionRecord.deleteMany({}),
      CommissionRecord.deleteMany({}),
      Order.deleteMany({}),
      PaymentTransaction.deleteMany({}),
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
      fullName: 'Root Admin',
      email: 'root-admin@test.com',
      passwordHash: await hashPassword('AdminStrongPass123'),
      role: 'super_admin',
      isActive: true,
      businessProfile: {
        businessName: 'DukaanLink HQ',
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
        body: JSON.stringify({ email: 'root-admin@test.com', password: 'AdminStrongPass123' }),
      })
    ).body.data.token;

    const ret = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Retailer One',
        email: 'adm-ret@test.com',
        password: 'StrongPassword123',
        role: 'retailer',
        businessName: 'One Kiryana',
        zoneCode: market.serviceZones[0].code,
        city: 'Lahore',
        address: 'Shop 1',
        phone: '+923001111111',
      }),
    });
    retailerToken = ret.body.data.token;
    retailerId = ret.body.data.user.id;

    const sup = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Supplier One',
        email: 'adm-sup@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'One Wholesale',
        zoneCode: market.serviceZones[0].code,
        city: 'Lahore',
        address: 'Warehouse 1',
        phone: '+923002222222',
        registrationNumber: 'NTN-ADM1',
      }),
    });
    wholesalerId = sup.body.data.user.id;
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      AuditLog.deleteMany({}),
      Complaint.deleteMany({}),
      SubscriptionRecord.deleteMany({}),
      CommissionRecord.deleteMany({}),
      Order.deleteMany({}),
      PaymentTransaction.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('enforces server-side super_admin RBAC across all admin endpoints', async () => {
    const adminPaths = [
      '/api/v1/admin/users',
      '/api/v1/admin/orders',
      '/api/v1/admin/payments',
      '/api/v1/admin/complaints',
      '/api/v1/admin/subscriptions',
      '/api/v1/admin/commissions',
      '/api/v1/admin/market-config',
      '/api/v1/admin/audit-logs',
    ];

    for (const path of adminPaths) {
      const res = await request(path, {
        headers: { Authorization: `Bearer ${retailerToken}` },
      });
      assert.equal(res.status, 403, `Expected 403 for retailer accessing ${path}`);
      assert.equal(res.body.code, 'FORBIDDEN_ROLE');
    }
  });

  it('logs sensitive actions to AuditLog, assigns subscriptions, resolves complaints, and never leaks payment secrets', async () => {
    const market = loadMarketConfig();

    // 1. Suspend retailer with reason -> AuditLog created
    const suspend = await request(`/api/v1/admin/users/${retailerId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ isActive: false, reason: 'Repeated payment chargebacks' }),
    });
    assert.equal(suspend.status, 200);

    // 2. Assign subscription to wholesaler
    const subRes = await request('/api/v1/admin/subscriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        wholesalerId,
        planName: 'Launch Wholesale Plan',
        status: 'active',
        billingCycle: 'monthly',
        feeAmount: 5000,
        commissionRatePct: 1.5,
        periodDays: 30,
      }),
    });
    assert.equal(subRes.status, 201);

    // 3. Resolve a complaint
    const complaint = await Complaint.create({
      marketCode: market.marketCode,
      orderId: new mongoose.Types.ObjectId(),
      orderNumber: 'DL-20261208-TEST01',
      raisedByUserId: retailerId,
      againstUserId: wholesalerId,
      category: 'short_delivery',
      description: 'Received 4 bags instead of 5.',
    });

    const resolveRes = await request(`/api/v1/admin/complaints/${complaint._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        status: 'resolved',
        resolutionNote: 'Wholesaler dispatched replacement bag.',
      }),
    });
    assert.equal(resolveRes.status, 200);

    // 4. Inspect market-config and payments -> verify zero secrets exposed
    const mktRes = await request('/api/v1/admin/market-config', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(mktRes.status, 200);
    const serialized = JSON.stringify(mktRes.body);
    assert.ok(!serialized.includes('webhookSecret'));
    assert.ok(!serialized.includes('apiKey'));

    const payRes = await request('/api/v1/admin/payments', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(payRes.status, 200);
    assert.equal(payRes.body.data.summary.totalVerifiedVolume, 0);

    // 5. Audit logs contain user.suspended, subscription.assigned, and complaint.resolved
    const logsRes = await request('/api/v1/admin/audit-logs', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(logsRes.status, 200);
    const actions = logsRes.body.data.map((l: any) => l.action);
    assert.ok(actions.includes('user.suspended'));
    assert.ok(actions.includes('subscription.assigned'));
    assert.ok(actions.includes('complaint.resolved'));
  });
});
