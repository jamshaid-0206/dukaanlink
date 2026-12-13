import type { UpdateBusinessProfileInput } from '@dukaanlink/shared';
import { apiRequest, tokenStorage } from './api';
import type { LoginPayload, RegisterPayload, User } from '../types/auth';

interface AuthResponseData {
  token: string;
  user: User;
}

export const authService = {
  async register(payload: RegisterPayload): Promise<{ user: User; message: string }> {
    const res = await apiRequest<AuthResponseData>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.data?.token) {
      tokenStorage.set(res.data.token);
    }
    return {
      user: res.data!.user,
      message: res.message || 'Account created successfully.',
    };
  },

  async login(payload: LoginPayload): Promise<{ user: User; message: string }> {
    const res = await apiRequest<AuthResponseData>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.data?.token) {
      tokenStorage.set(res.data.token);
    }
    return {
      user: res.data!.user,
      message: res.message || 'Signed in successfully.',
    };
  },

  async getCurrentUser(): Promise<User> {
    const res = await apiRequest<{ user: User }>('/auth/me');
    return res.data!.user;
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      tokenStorage.clear();
    }
  },

  async forgotPassword(email: string): Promise<string> {
    const res = await apiRequest<never>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return (
      res.message ||
      'If an active account exists for that email, password recovery instructions have been sent.'
    );
  },

  async resetPassword(token: string, newPassword: string): Promise<string> {
    const res = await apiRequest<never>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
    return res.message || 'Password reset successfully.';
  },

  async requestContactVerification(channel: 'email' | 'phone'): Promise<string> {
    const res = await apiRequest<never>('/auth/verification/request', {
      method: 'POST',
      body: JSON.stringify({ channel }),
    });
    return res.message || 'Verification code sent.';
  },

  async confirmContactVerification(
    channel: 'email' | 'phone',
    code: string
  ): Promise<{ user: User; message: string }> {
    const res = await apiRequest<{ user: User }>('/auth/verification/confirm', {
      method: 'POST',
      body: JSON.stringify({ channel, code }),
    });
    return {
      user: res.data!.user,
      message: res.message || 'Verified successfully.',
    };
  },

  async updateBusinessProfile(
    payload: UpdateBusinessProfileInput
  ): Promise<{ user: User; message: string }> {
    const res = await apiRequest<{ user: User }>('/users/me/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return {
      user: res.data!.user,
      message: res.message || 'Business profile updated.',
    };
  },
};
