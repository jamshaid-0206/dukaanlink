import type { PaymentGateway } from './gateway.interface.js';
import { SandboxPaymentGatewayAdapter } from './sandbox.adapter.js';

const adapters = new Map<string, PaymentGateway>();
let defaultAdapter: PaymentGateway = new SandboxPaymentGatewayAdapter();

export const registerPaymentGateway = (adapter: PaymentGateway, makeDefault = false): void => {
  adapters.set(adapter.providerName, adapter);
  if (makeDefault) {
    defaultAdapter = adapter;
  }
};

export const getPaymentGateway = (providerName?: string): PaymentGateway => {
  if (providerName && adapters.has(providerName)) {
    return adapters.get(providerName)!;
  }
  return defaultAdapter;
};

export const resetPaymentGatewayRegistry = (): void => {
  adapters.clear();
  defaultAdapter = new SandboxPaymentGatewayAdapter();
};
