import { env } from '../config/env.js';

export interface NotificationDeliveryPayload {
  channel: 'email' | 'phone';
  recipient: string;
  purpose:
    | 'password_reset'
    | 'email_verification'
    | 'phone_verification'
    | 'order_confirmed_retailer'
    | 'order_confirmed_wholesaler'
    | 'order_placed_wholesaler'
    | 'order_rejected_retailer';
  secretValue: string;
  expiresAt?: Date;
}

export interface NotificationDeliveryAdapter {
  deliver(payload: NotificationDeliveryPayload): Promise<void>;
}

class ServerLogNotificationAdapter implements NotificationDeliveryAdapter {
  async deliver(payload: NotificationDeliveryPayload): Promise<void> {
    if (env.nodeEnv === 'development') {
      console.log(
        `[notify:${payload.purpose}] channel=${payload.channel} to=${payload.recipient} ref=${payload.secretValue}`
      );
    }
  }
}

let activeAdapter: NotificationDeliveryAdapter = new ServerLogNotificationAdapter();

export const setNotificationAdapter = (adapter: NotificationDeliveryAdapter): void => {
  activeAdapter = adapter;
};

export const deliverNotification = async (
  payload: NotificationDeliveryPayload
): Promise<void> => {
  await activeAdapter.deliver(payload);
};
