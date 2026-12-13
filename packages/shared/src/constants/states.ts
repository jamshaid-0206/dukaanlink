export const USER_ROLES = ['retailer', 'wholesaler', 'super_admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PUBLIC_REGISTRATION_ROLES = ['retailer', 'wholesaler'] as const;
export type PublicRegistrationRole = (typeof PUBLIC_REGISTRATION_ROLES)[number];

export const VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const MODERATION_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type ModerationStatus = (typeof MODERATION_STATUSES)[number];

export const ORDER_STATUSES = [
  'pending',
  'awaiting_payment',
  'confirmed',
  'rejected',
  'packing',
  'dispatched',
  'delivered',
  'cancelled',
  'payment_failed',
  'expired',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  'initiated',
  // Default MVP mode: no online gateway, retailer settles with the wholesaler on delivery.
  'pay_on_delivery',
  'pending_gateway',
  'verified_paid',
  'failed',
  'expired',
  'refund_pending',
  'refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const INVENTORY_RESERVATION_STATUSES = [
  'active',
  'committed',
  'released',
  'expired',
] as const;
export type InventoryReservationStatus = (typeof INVENTORY_RESERVATION_STATUSES)[number];

/** Order statuses that count as accepted business (paid online or accepted for pay-on-delivery). */
export const ACCEPTED_ORDER_STATUSES = ['confirmed', 'packing', 'dispatched', 'delivered'] as const;

/** Payment statuses that count as settled or committed for reporting. */
export const COMMITTED_PAYMENT_STATUSES = ['verified_paid', 'pay_on_delivery'] as const;

export const VALID_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  // Placed by the retailer; waiting for the wholesaler to accept or reject.
  pending: ['confirmed', 'rejected', 'expired'],
  rejected: [],
  awaiting_payment: ['confirmed', 'payment_failed', 'expired'],
  confirmed: ['packing', 'cancelled'],
  packing: ['dispatched'],
  dispatched: ['delivered'],
  delivered: [],
  cancelled: [],
  payment_failed: [],
  expired: [],
};
