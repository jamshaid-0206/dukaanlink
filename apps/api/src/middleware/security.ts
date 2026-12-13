import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.startsWith('$') || k.includes('.') || FORBIDDEN_KEYS.has(k)) {
        continue;
      }
      clean[k] = sanitizeValue(v);
    }
    return clean;
  }
  return value;
}

/**
 * Attaches a unique request correlation ID for structured server logging and incident triage.
 */
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const incoming = req.get('x-request-id');
  const requestId =
    incoming && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  (req as Request & { requestId?: string }).requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};

/**
 * Strips MongoDB operator keys ($...) and prototype pollution keys from JSON request bodies.
 */
export const sanitizeRequestPayload = (req: Request, _res: Response, next: NextFunction): void => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  next();
};

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Defense-in-depth CSRF protection for cookie-authenticated mutations.
 * Verifies Origin / Sec-Fetch-Site against configured CLIENT_ORIGIN allowlist.
 * Signed server-to-server payment webhooks are exempt (they enforce HMAC signatures).
 */
export const csrfOriginGuard = (req: Request, _res: Response, next: NextFunction): void => {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    next();
    return;
  }

  if (req.path.startsWith('/api/v1/payments/webhooks/')) {
    next();
    return;
  }

  const hasCookieAuth = typeof req.cookies?.dukaanlink_token === 'string';
  const hasBearerAuth = Boolean(req.headers.authorization?.startsWith('Bearer '));
  if (!hasCookieAuth || hasBearerAuth) {
    next();
    return;
  }

  const secFetchSite = req.get('sec-fetch-site');
  if (secFetchSite && secFetchSite === 'cross-site') {
    next(new ApiError(403, 'Cross-site state-changing request blocked.', 'CSRF_ORIGIN_MISMATCH'));
    return;
  }

  const origin = req.get('origin');
  const referer = req.get('referer');
  let requestOrigin: string | null = null;
  if (origin) {
    requestOrigin = origin;
  } else if (referer) {
    try {
      requestOrigin = new URL(referer).origin;
    } catch {
      requestOrigin = null;
    }
  }

  if (requestOrigin && !env.allowedOrigins.includes(requestOrigin)) {
    next(
      new ApiError(
        403,
        'Request origin is not permitted for cookie-authenticated mutations.',
        'CSRF_ORIGIN_MISMATCH'
      )
    );
    return;
  }

  next();
};
