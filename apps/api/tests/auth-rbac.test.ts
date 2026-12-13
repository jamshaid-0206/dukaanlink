import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { loadMarketConfig } from '../src/config/marketConfig.js';
import { User, hashPassword } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { VerificationToken } from '../src/models/VerificationToken.js';
import {
  setNotificationAdapter,
  type NotificationDeliveryPayload,
} from '../src/utils/notifications.js';

process.env.NODE_ENV = 'test';

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/dukaanlink_test';

let server: Server;
let baseUrl = '';
const deliveredNotifications: NotificationDeliveryPayload[] = [];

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

describe('DukaanLink Auth, Session Invalidation & RBAC Integration', () => {
  before(async () => {
    loadMarketConfig();
    await mongoose.connect(TEST_DB_URI);
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      VerificationToken.deleteMany({}),
    ]);

    setNotificationAdapter({
      async deliver(payload) {
        deliveredNotifications.push(payload);
      },
    });

    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          baseUrl = `http://127.0.0.1:${address.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      VerificationToken.deleteMany({}),
    ]);
    await mongoose.disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('blocks public super_admin registration', async () => {
    const res = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Unauthorized Admin',
        email: 'fakeadmin@test.com',
        password: 'StrongPassword123',
        role: 'super_admin',
        businessName: 'Fake Ops',
        city: 'Lahore',
        phone: '+923001112222',
      }),
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.code, 'VALIDATION_ERROR');
  });

  it('registers retailer, enforces profile completion, and blocks role self-escalation', async () => {
    const reg = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Tariq Store Owner',
        email: 'retailer@test.com',
        password: 'StrongPassword123',
        role: 'retailer',
        businessName: 'Tariq Kiryana',
        city: 'Lahore',
        phone: '+923001234567',
      }),
    });

    assert.equal(reg.status, 201);
    const token = reg.body.data.token as string;
    assert.equal(reg.body.data.user.role, 'retailer');
    // Address was omitted so businessProfile.isComplete must be false
    assert.equal(reg.body.data.user.businessProfile.isComplete, false);

    // Attempt to escalate own role via profile update (strict Zod schema must reject)
    const escalate = await request('/api/v1/users/me/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        businessName: 'Tariq Kiryana',
        zoneCode: 'ZONE_CENTRAL',
        city: 'Lahore',
        address: 'Shop 14, Main Commercial Block',
        phone: '+923001234567',
        role: 'super_admin',
      }),
    });
    assert.equal(escalate.status, 400);

    // Complete profile properly
    const complete = await request('/api/v1/users/me/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        businessName: 'Tariq Kiryana',
        zoneCode: 'ZONE_CENTRAL',
        city: 'Lahore',
        address: 'Shop 14, Main Commercial Block',
        phone: '+923001234567',
      }),
    });
    assert.equal(complete.status, 200);
    assert.equal(complete.body.data.user.businessProfile.isComplete, true);
    assert.equal(complete.body.data.user.role, 'retailer');

    // Cross-role access to admin endpoint must return 403
    const forbidden = await request('/api/v1/admin/wholesalers', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.body.code, 'FORBIDDEN_ROLE');
  });

  it('starts new wholesalers as pending and supports Super Admin verification workflow', async () => {
    // Register wholesaler
    const wReg = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Kamran Distributor',
        email: 'wholesaler@test.com',
        password: 'StrongPassword123',
        role: 'wholesaler',
        businessName: 'Kamran Grain Traders',
        city: 'Lahore',
        address: 'Warehouse 8, Wholesale Market',
        phone: '+923007654321',
        registrationNumber: 'NTN-998877',
      }),
    });
    assert.equal(wReg.status, 201);
    assert.equal(wReg.body.data.user.businessProfile.verificationStatus, 'pending');
    const wholesalerId = wReg.body.data.user.id as string;

    // Provision Super Admin directly in test DB (simulating bootstrap script)
    const market = loadMarketConfig();
    await User.create({
      marketCode: market.marketCode,
      fullName: 'Test Super Admin',
      email: 'superadmin@test.com',
      passwordHash: await hashPassword('AdminStrongPass123'),
      role: 'super_admin',
      isActive: true,
      businessProfile: {
        businessName: 'DukaanLink Ops',
        zoneCode: market.serviceZones[0].code,
        city: market.city.en,
        address: 'HQ Desk',
        phone: '+923000000000',
        verificationStatus: 'verified',
        isComplete: true,
      },
    });

    const adminLogin = await request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'superadmin@test.com',
        password: 'AdminStrongPass123',
      }),
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.body.data.token as string;

    // Super Admin approves wholesaler
    const approve = await request(`/api/v1/admin/wholesalers/${wholesalerId}/verify`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ decision: 'verified' }),
    });
    assert.equal(approve.status, 200);
    assert.equal(approve.body.data.user.businessProfile.verificationStatus, 'verified');
  });

  it('invalidates session on logout and blocks suspended users immediately', async () => {
    const login = await request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'retailer@test.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(login.status, 200);
    const token = login.body.data.token as string;

    // Logout revokes session
    const logout = await request('/api/v1/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(logout.status, 200);

    // Reusing token after logout must fail with 401 SESSION_REVOKED
    const afterLogout = await request('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(afterLogout.status, 401);
    assert.equal(afterLogout.body.code, 'SESSION_REVOKED');

    // Login again, then suspend user via Super Admin
    const login2 = await request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'retailer@test.com',
        password: 'StrongPassword123',
      }),
    });
    const activeToken = login2.body.data.token as string;
    const retailerId = login2.body.data.user.id as string;

    const adminLogin = await request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'superadmin@test.com',
        password: 'AdminStrongPass123',
      }),
    });
    const adminToken = adminLogin.body.data.token as string;

    const suspend = await request(`/api/v1/admin/users/${retailerId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(suspend.status, 200);

    // Suspended user's active token must be immediately rejected
    const blocked = await request('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${activeToken}` },
    });
    assert.equal(blocked.status, 401);

    // Reactivate for remaining tests
    await request(`/api/v1/admin/users/${retailerId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ isActive: true }),
    });
  });

  it('prevents email enumeration on forgot-password, resets password, and revokes old sessions', async () => {
    const loginBefore = await request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'wholesaler@test.com',
        password: 'StrongPassword123',
      }),
    });
    const oldToken = loginBefore.body.data.token as string;

    const nonExisting = await request('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'does-not-exist@test.com' }),
    });
    const existing = await request('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'wholesaler@test.com' }),
    });

    assert.equal(nonExisting.status, 200);
    assert.equal(existing.status, 200);
    assert.equal(nonExisting.body.message, existing.body.message);

    const resetDelivery = deliveredNotifications.find(
      (n) => n.purpose === 'password_reset' && n.recipient === 'wholesaler@test.com'
    );
    assert.ok(resetDelivery, 'Expected password reset token notification to be dispatched');

    const reset = await request('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: resetDelivery.secretValue,
        newPassword: 'NewStrongPassword456',
      }),
    });
    assert.equal(reset.status, 200);

    // Old session token must be invalidated
    const oldSessionCheck = await request('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${oldToken}` },
    });
    assert.equal(oldSessionCheck.status, 401);

    // New password works
    const newLogin = await request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'wholesaler@test.com',
        password: 'NewStrongPassword456',
      }),
    });
    assert.equal(newLogin.status, 200);
  });

  it('verifies contact email via OTP and enforces brute-force login lockout', async () => {
    const login = await request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'retailer@test.com',
        password: 'StrongPassword123',
      }),
    });
    const token = login.body.data.token as string;

    const reqOtp = await request('/api/v1/auth/verification/request', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ channel: 'email' }),
    });
    assert.equal(reqOtp.status, 200);

    const otpDelivery = deliveredNotifications.find(
      (n) => n.purpose === 'email_verification' && n.recipient === 'retailer@test.com'
    );
    assert.ok(otpDelivery, 'Expected email verification OTP to be dispatched');

    const confirmOtp = await request('/api/v1/auth/verification/confirm', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ channel: 'email', code: otpDelivery.secretValue }),
    });
    assert.equal(confirmOtp.status, 200);
    assert.equal(confirmOtp.body.data.user.contactVerification.emailVerified, true);

    // 5 consecutive wrong passwords must lock the account (423 ACCOUNT_LOCKED)
    let lastStatus = 0;
    let lastCode = '';
    for (let i = 0; i < 5; i++) {
      const attempt = await request('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'retailer@test.com',
          password: 'WrongPassword999',
        }),
      });
      lastStatus = attempt.status;
      lastCode = attempt.body.code;
    }
    assert.equal(lastStatus, 423);
    assert.equal(lastCode, 'ACCOUNT_LOCKED');
  });
});
