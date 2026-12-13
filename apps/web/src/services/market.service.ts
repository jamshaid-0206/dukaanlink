import type { MarketConfig } from '@dukaanlink/shared';
import { apiRequest } from './api';

export const marketService = {
  async getConfig(): Promise<MarketConfig> {
    const res = await apiRequest<MarketConfig>('/market/config');
    return res.data!;
  },

  /** Whether checkout takes online payment, or (default) the retailer pays on delivery. */
  async getCheckoutMode(): Promise<{ onlinePaymentsEnabled: boolean }> {
    const res = await apiRequest<MarketConfig>('/market/config');
    const meta = res.meta as { onlinePaymentsEnabled?: boolean } | undefined;
    return { onlinePaymentsEnabled: meta?.onlinePaymentsEnabled === true };
  },
};
