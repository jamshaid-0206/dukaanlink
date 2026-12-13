import { apiRequest } from './api';

export interface ContactInquiryPayload {
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  accountType: 'retailer' | 'wholesaler' | 'other';
  message: string;
}

export const contactService = {
  async submit(payload: ContactInquiryPayload): Promise<{ message: string }> {
    const res = await apiRequest<{ id: string }>('/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { message: res.message || 'Inquiry submitted.' };
  },
};
