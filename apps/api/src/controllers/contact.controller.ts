import type { NextFunction, Request, Response } from 'express';
import { ContactInquiry } from '../models/ContactInquiry.js';

export const submitContactInquiry = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const inquiry = await ContactInquiry.create(req.body);
    res.status(201).json({
      success: true,
      message: 'Your inquiry has been received. Our onboarding team will respond within 1 business day.',
      data: {
        id: String(inquiry._id),
        createdAt: inquiry.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};
