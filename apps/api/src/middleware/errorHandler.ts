import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError.js';

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));
};

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const requestId = (req as Request & { requestId?: string }).requestId;

  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(requestId ? { requestId } : {}),
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: number }).code === 11000
  ) {
    res.status(409).json({
      success: false,
      code: 'DUPLICATE_KEY',
      message: 'An account or record with that unique value already exists.',
      ...(requestId ? { requestId } : {}),
    });
    return;
  }

  console.error(
    JSON.stringify({
      level: 'error',
      event: 'unhandled_server_error',
      requestId,
      method: req.method,
      path: req.originalUrl,
      error: err instanceof Error ? err.message : String(err),
    })
  );

  res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected server error occurred. Please try again shortly.',
    ...(requestId ? { requestId } : {}),
  });
};
