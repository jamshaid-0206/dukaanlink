import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { ApiError } from '../utils/ApiError.js';

export const validateBody = (schema: ZodSchema) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      next(new ApiError(400, 'Please correct the highlighted fields.', 'VALIDATION_ERROR', fieldErrors));
      return;
    }
    req.body = parsed.data;
    next();
  };
};
