import crypto from 'crypto';
import mongoose from 'mongoose';
import type { CreateCheckoutSessionInput, PaymentWebhookInput } from '@dukaanlink/shared';
import { env } from '../config/env.js';
import { getMarketConfig } from '../config/marketConfig.js';
import { Cart } from '../models/Cart.js';
import { InventoryReservation } from '../models/InventoryReservation.js';
import { Order, type IOrderItem } from '../models/Order.js';
import { PaymentTransaction } from '../models/PaymentTransaction.js';
import { User, type IUser } from '../models/User.js';
import { WholesaleOffer } from '../models/WholesaleOffer.js';
import { ApiError } from '../utils/ApiError.js';
import { generateSecureToken } from '../utils/crypto.js';
import { deliverNotification } from '../utils/notifications.js';
import { createPaymentSessionForOrder } from '../modules/payments/payment.service.js';

const buildOrderNumber = (): string => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DL-${datePart}-${randPart}`;
};

export const signWebhookPayload = (rawPayload: string): string => {
  return crypto
    .createHmac('sha256', env.paymentWebhookSecret)
    .update(rawPayload)
    .digest('hex');
};

export const verifyWebhookSignature = (rawPayload: string, providedSignature?: string): boolean => {
  if (!providedSignature) return false;
  const expected = signWebhookPayload(rawPayload);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(providedSignature.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
};

export const initiateCheckoutSession = async (
  retailer: IUser,
  idempotencyKey: string,
  input: CreateCheckoutSessionInput
) => {
  const market = getMarketConfig();

  // 1. Idempotency check — return existing order & payment session if already created
  const existingOrder = await Order.findOne({
    retailerId: retailer._id,
    idempotencyKey,
  }).lean();

  if (existingOrder) {
    const existingPayment = await PaymentTransaction.findOne({
      orderId: existingOrder._id,
    }).lean();
    return {
      idempotentReplay: true,
      order: existingOrder,
      payment: existingPayment,
    };
  }

  // 2. Load live cart
  const cart = await Cart.findOne({
    retailerId: retailer._id,
    marketCode: market.marketCode,
  }).lean();

  if (!cart || cart.items.length === 0) {
    throw new ApiError(400, 'Your shopping cart is empty.', 'EMPTY_CART');
  }

  const offerIds = cart.items.map((i) => i.offerId);
  const offers = await WholesaleOffer.find({ _id: { $in: offerIds } })
    .populate('productId', 'name unitLabel packSize variantLabel isActive marketCode')
    .populate('wholesalerId', 'isActive marketCode businessProfile')
    .lean();

  const offerMap = new Map(offers.map((o) => [String(o._id), o]));

  // 3. Enforce one-order-one-supplier MVP rule
  const supplierIdsInCart = new Set<string>();
  for (const item of cart.items) {
    const offer = offerMap.get(String(item.offerId));
    if (offer?.wholesalerId) {
      supplierIdsInCart.add(String((offer.wholesalerId as any)._id));
    }
  }

  let targetSupplierId = input.supplierId;
  if (!targetSupplierId) {
    if (supplierIdsInCart.size > 1) {
      throw new ApiError(
        400,
        'Your cart contains items from multiple wholesalers. Please checkout one supplier at a time.',
        'MULTI_SUPPLIER_CART'
      );
    }
    targetSupplierId = Array.from(supplierIdsInCart)[0];
  }

  const scopedCartItems = cart.items.filter((item) => {
    const offer = offerMap.get(String(item.offerId));
    return offer && String((offer.wholesalerId as any)?._id) === targetSupplierId;
  });

  if (scopedCartItems.length === 0) {
    throw new ApiError(400, 'No cart items found for the selected supplier.', 'EMPTY_SUPPLIER_CART');
  }

  // 4. Fresh server-side validation of supplier, offers, prices, MOQs, and market eligibility
  const validatedItems: Array<{
    offerId: mongoose.Types.ObjectId;
    productId: mongoose.Types.ObjectId;
    productName: string;
    unitLabel: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }> = [];

  let subtotal = 0;

  for (const item of scopedCartItems) {
    const offer = offerMap.get(String(item.offerId));
    if (!offer || offer.marketCode !== market.marketCode) {
      throw new ApiError(409, 'One of the selected offers is no longer available in this market.', 'OFFER_DISABLED');
    }

    const supplier = offer.wholesalerId as any;
    if (!supplier || !supplier.isActive) {
      throw new ApiError(
        409,
        'This supplier account is currently suspended and cannot accept orders.',
        'SUPPLIER_SUSPENDED'
      );
    }
    if (
      supplier.marketCode !== market.marketCode ||
      supplier.businessProfile?.verificationStatus !== 'verified'
    ) {
      throw new ApiError(
        409,
        'This supplier is not verified for active market orders.',
        'SUPPLIER_UNVERIFIED'
      );
    }

    if (!offer.isActive || offer.moderationStatus !== 'approved') {
      throw new ApiError(
        409,
        'One of the selected supplier offers has been disabled or is no longer approved.',
        'OFFER_DISABLED'
      );
    }

    const product = offer.productId as any;
    if (!product || !product.isActive) {
      throw new ApiError(409, 'One of the selected products is no longer active.', 'PRODUCT_INACTIVE');
    }

    if (
      input.expectedPrices &&
      input.expectedPrices[String(offer._id)] !== undefined &&
      input.expectedPrices[String(offer._id)] !== offer.wholesalePrice
    ) {
      throw new ApiError(
        409,
        `Wholesale price changed for ${product.name?.en || 'an item'}. Please review updated cart prices before checkout.`,
        'PRICE_CHANGED',
        {
          offerId: String(offer._id),
          expectedPrice: input.expectedPrices[String(offer._id)],
          currentPrice: offer.wholesalePrice,
        }
      );
    }

    if (item.quantity < offer.moq) {
      throw new ApiError(
        400,
        `Minimum order quantity for ${product.name?.en || 'item'} is ${offer.moq}.`,
        'MOQ_NOT_MET'
      );
    }

    const lineTotal = offer.wholesalePrice * item.quantity;
    subtotal += lineTotal;

    validatedItems.push({
      offerId: offer._id as mongoose.Types.ObjectId,
      productId: product._id as mongoose.Types.ObjectId,
      productName: product.name?.en || offer.wholesalerSku,
      unitLabel: product.unitLabel?.en || product.packSize,
      quantity: item.quantity,
      unitPrice: offer.wholesalePrice,
      lineTotal,
    });
  }

  // 5. Conditional atomic inventory reservation (prevents overselling under concurrent checkout)
  const reservedSoFar: Array<{ offerId: mongoose.Types.ObjectId; quantity: number }> = [];

  const rollbackReservations = async () => {
    for (const r of reservedSoFar) {
      await WholesaleOffer.updateOne(
        { _id: r.offerId, reservedQty: { $gte: r.quantity } },
        { $inc: { reservedQty: -r.quantity } }
      );
    }
  };

  try {
    for (const line of validatedItems) {
      const updated = await WholesaleOffer.findOneAndUpdate(
        {
          _id: line.offerId,
          isActive: true,
          moderationStatus: 'approved',
          $expr: { $gte: [{ $subtract: ['$stockQty', '$reservedQty'] }, line.quantity] },
        },
        { $inc: { reservedQty: line.quantity } },
        { new: true }
      );

      if (!updated) {
        await rollbackReservations();
        throw new ApiError(
          409,
          `Insufficient available stock for ${line.productName}. Please adjust your quantity.`,
          'INSUFFICIENT_STOCK'
        );
      }
      reservedSoFar.push({ offerId: line.offerId, quantity: line.quantity });
    }

    // 6. Create the Order + InventoryReservation records.
    //    Default (proposal MVP): order is 'pending' until the wholesaler accepts or rejects it,
    //    and the retailer pays on delivery. With ONLINE_PAYMENTS_ENABLED it is 'awaiting_payment'
    //    and a gateway session is created; it is confirmed only by a verified payment.
    const onlinePayments = env.onlinePaymentsEnabled;
    const reservationExpiresAt = new Date(
      Date.now() +
        (onlinePayments
          ? env.reservationTtlMinutes * 60 * 1000
          : env.pendingOrderTtlHours * 60 * 60 * 1000)
    );
    const initialStatus = onlinePayments ? 'awaiting_payment' : 'pending';

    const deliveryAddress =
      input.deliveryAddress?.trim() || retailer.businessProfile.address;
    const deliveryZoneCode =
      input.deliveryZoneCode?.trim() || retailer.businessProfile.zoneCode;

    const orderItems: IOrderItem[] = validatedItems;

    const order = await Order.create({
      orderNumber: buildOrderNumber(),
      marketCode: market.marketCode,
      idempotencyKey,
      retailerId: retailer._id,
      wholesalerId: new mongoose.Types.ObjectId(targetSupplierId),
      items: orderItems,
      subtotal,
      currency: market.currency.code,
      orderStatus: initialStatus,
      paymentStatus: onlinePayments ? 'pending_gateway' : 'pay_on_delivery',
      deliveryZoneCode,
      deliveryAddress,
      reservationExpiresAt,
      statusHistory: [
        {
          to: initialStatus,
          actorId: retailer._id as mongoose.Types.ObjectId,
          actorRole: 'retailer',
          note: onlinePayments
            ? 'Stock reserved and payment session initiated.'
            : 'Order placed. Stock reserved while the wholesaler reviews it.',
          timestamp: new Date(),
        },
      ],
    });

    await InventoryReservation.insertMany(
      validatedItems.map((line) => ({
        marketCode: market.marketCode,
        orderId: order._id,
        offerId: line.offerId,
        retailerId: retailer._id,
        quantity: line.quantity,
        status: 'active',
        expiresAt: reservationExpiresAt,
      }))
    );

    if (!onlinePayments) {
      // No payment step: the order is placed now, so take its items out of the cart.
      await Cart.updateOne(
        { retailerId: retailer._id, marketCode: market.marketCode },
        { $pull: { items: { offerId: { $in: validatedItems.map((l) => l.offerId) } } } }
      );

      const wholesalerUser = await User.findById(targetSupplierId).select('email').lean();
      if (wholesalerUser?.email) {
        await deliverNotification({
          channel: 'email',
          recipient: wholesalerUser.email,
          purpose: 'order_placed_wholesaler',
          secretValue: order.orderNumber,
        });
      }

      return { idempotentReplay: false, order: order.toObject(), payment: null };
    }

    const { payment } = await createPaymentSessionForOrder(
      order,
      retailer,
      idempotencyKey,
      reservationExpiresAt
    );

    return {
      idempotentReplay: false,
      order: order.toObject(),
      payment: payment.toObject(),
    };
  } catch (error) {
    // Handle race on duplicate idempotencyKey cleanly
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code: number }).code === 11000
    ) {
      await rollbackReservations();
      const raceOrder = await Order.findOne({ retailerId: retailer._id, idempotencyKey }).lean();
      if (raceOrder) {
        const racePayment = await PaymentTransaction.findOne({ orderId: raceOrder._id }).lean();
        return { idempotentReplay: true, order: raceOrder, payment: racePayment };
      }
    }
    if (!(error instanceof ApiError)) {
      await rollbackReservations();
    }
    throw error;
  }
};

export const releaseExpiredReservations = async (now = new Date()): Promise<number> => {
  const staleReservations = await InventoryReservation.find({
    status: 'active',
    expiresAt: { $lte: now },
  }).lean();

  let releasedCount = 0;
  const expiredOrderIds = new Set<string>();

  for (const resv of staleReservations) {
    // Atomic claim so concurrent webhook or sweeper never double-releases stock
    const claimed = await InventoryReservation.findOneAndUpdate(
      { _id: resv._id, status: 'active' },
      { $set: { status: 'expired', resolvedAt: now } },
      { new: true }
    );
    if (!claimed) continue;

    await WholesaleOffer.updateOne(
      { _id: resv.offerId, reservedQty: { $gte: resv.quantity } },
      { $inc: { reservedQty: -resv.quantity } }
    );

    releasedCount += 1;
    expiredOrderIds.add(String(resv.orderId));
  }

  for (const orderId of expiredOrderIds) {
    await PaymentTransaction.updateOne(
      { orderId, status: 'pending_gateway' },
      { $set: { status: 'expired', failureReason: 'Reservation expired before payment verification' } }
    );

    await Order.updateOne(
      { _id: orderId, orderStatus: 'awaiting_payment' },
      {
        $set: { orderStatus: 'expired', paymentStatus: 'expired' },
        $push: {
          statusHistory: {
            from: 'awaiting_payment',
            to: 'expired',
            actorRole: 'system',
            note: 'Payment window expired; reserved stock released.',
            timestamp: now,
          },
        },
      }
    );

    // Pending (pay-on-delivery) orders the wholesaler never answered
    await Order.updateOne(
      { _id: orderId, orderStatus: 'pending' },
      {
        $set: { orderStatus: 'expired' },
        $push: {
          statusHistory: {
            from: 'pending',
            to: 'expired',
            actorRole: 'system',
            note: 'Wholesaler did not respond in time; reserved stock released.',
            timestamp: now,
          },
        },
      }
    );
  }

  return releasedCount;
};

/**
 * Wholesaler decision on a 'pending' order (pay-on-delivery flow).
 * accept -> 'confirmed' and reserved stock is deducted from stockQty.
 * reject -> 'rejected' and reserved stock is released back to availability.
 * The status claim is atomic, so a double click or a race with the expiry sweeper
 * can never commit or release stock twice.
 */
export const decidePendingOrder = async (
  orderId: string,
  decision: 'confirmed' | 'rejected',
  actor: IUser,
  note?: string
) => {
  const now = new Date();
  const claimed = await Order.findOneAndUpdate(
    {
      _id: orderId,
      orderStatus: 'pending',
      // An order whose reservation window has passed is about to be expired by the sweeper.
      reservationExpiresAt: { $gt: now },
      ...(actor.role === 'wholesaler' ? { wholesalerId: actor._id } : {}),
    },
    {
      $set: { orderStatus: decision },
      $push: {
        statusHistory: {
          from: 'pending',
          to: decision,
          actorId: actor._id,
          actorRole: actor.role,
          note:
            note ||
            (decision === 'confirmed'
              ? 'Order accepted by wholesaler. Payment due on delivery.'
              : 'Order rejected by wholesaler; reserved stock released.'),
          timestamp: now,
        },
      },
    },
    { new: true }
  );

  if (!claimed) return null;

  const reservations = await InventoryReservation.find({ orderId, status: 'active' }).lean();
  for (const r of reservations) {
    const resolved = await InventoryReservation.findOneAndUpdate(
      { _id: r._id, status: 'active' },
      {
        $set: { status: decision === 'confirmed' ? 'committed' : 'released', resolvedAt: now },
      }
    );
    if (!resolved) continue;
    await WholesaleOffer.updateOne(
      { _id: r.offerId, reservedQty: { $gte: r.quantity } },
      decision === 'confirmed'
        ? { $inc: { stockQty: -r.quantity, reservedQty: -r.quantity } }
        : { $inc: { reservedQty: -r.quantity } }
    );
  }

  const retailerUser = await User.findById(claimed.retailerId).select('email').lean();
  if (retailerUser?.email) {
    await deliverNotification({
      channel: 'email',
      recipient: retailerUser.email,
      purpose: decision === 'confirmed' ? 'order_confirmed_retailer' : 'order_rejected_retailer',
      secretValue: claimed.orderNumber,
    });
  }

  return claimed;
};

export const processPaymentWebhook = async (payload: PaymentWebhookInput) => {
  const payment = await PaymentTransaction.findOne({
    gatewaySessionId: payload.gatewaySessionId,
  });

  if (!payment) {
    throw new ApiError(404, 'Payment session not found.', 'PAYMENT_SESSION_NOT_FOUND');
  }

  // Deduplicate repeated gateway webhook deliveries
  if (payment.processedEventIds.includes(payload.eventId)) {
    const order = await Order.findById(payment.orderId).lean();
    return { idempotentReplay: true, order, payment: payment.toObject() };
  }

  if (payment.amount !== payload.amount || payment.currency !== payload.currency) {
    throw new ApiError(
      400,
      'Webhook amount or currency does not match payment session.',
      'AMOUNT_MISMATCH'
    );
  }

  const now = new Date();

  if (payment.status === 'expired' || payment.expiresAt.getTime() <= now.getTime()) {
    await releaseExpiredReservations(now);
    throw new ApiError(
      409,
      'Inventory reservation expired before payment verification.',
      'RESERVATION_EXPIRED'
    );
  }

  if (payment.status !== 'pending_gateway') {
    const order = await Order.findById(payment.orderId).lean();
    return { idempotentReplay: true, order, payment: payment.toObject() };
  }

  if (payload.eventType === 'payment.succeeded') {
    // Atomic claim on payment transaction
    const claimedPayment = await PaymentTransaction.findOneAndUpdate(
      { _id: payment._id, status: 'pending_gateway' },
      {
        $set: {
          status: 'verified_paid',
          gatewayReference: payload.gatewayReference || payload.eventId,
          verifiedAt: now,
        },
        $addToSet: { processedEventIds: payload.eventId },
      },
      { new: true }
    );

    if (!claimedPayment) {
      const order = await Order.findById(payment.orderId).lean();
      return { idempotentReplay: true, order, payment: payment.toObject() };
    }

    // Commit all active reservations & deduct real stockQty + reservedQty
    const reservations = await InventoryReservation.find({
      orderId: payment.orderId,
      status: 'active',
    }).lean();

    const orderedOfferIds: mongoose.Types.ObjectId[] = [];
    for (const r of reservations) {
      const committed = await InventoryReservation.findOneAndUpdate(
        { _id: r._id, status: 'active' },
        { $set: { status: 'committed', resolvedAt: now } }
      );
      if (committed) {
        await WholesaleOffer.updateOne(
          { _id: r.offerId },
          { $inc: { stockQty: -r.quantity, reservedQty: -r.quantity } }
        );
        orderedOfferIds.push(r.offerId);
      }
    }

    // Instantly confirm order
    const confirmedOrder = await Order.findOneAndUpdate(
      { _id: payment.orderId, orderStatus: 'awaiting_payment' },
      {
        $set: { orderStatus: 'confirmed', paymentStatus: 'verified_paid' },
        $push: {
          statusHistory: {
            from: 'awaiting_payment',
            to: 'confirmed',
            actorRole: 'system',
            note: `Payment verified (${payload.gatewayReference || payload.eventId}). Order confirmed instantly.`,
            timestamp: now,
          },
        },
      },
      { new: true }
    );

    // Clear ordered supplier items from retailer cart
    if (orderedOfferIds.length > 0) {
      await Cart.updateOne(
        { retailerId: payment.retailerId, marketCode: payment.marketCode },
        { $pull: { items: { offerId: { $in: orderedOfferIds } } } }
      );
    }

    // Notify both Retailer and Wholesaler
    if (confirmedOrder) {
      const [retailerUser, wholesalerUser] = await Promise.all([
        User.findById(confirmedOrder.retailerId).select('email').lean(),
        User.findById(confirmedOrder.wholesalerId).select('email').lean(),
      ]);

      if (retailerUser?.email) {
        await deliverNotification({
          channel: 'email',
          recipient: retailerUser.email,
          purpose: 'order_confirmed_retailer',
          secretValue: confirmedOrder.orderNumber,
        });
      }
      if (wholesalerUser?.email) {
        await deliverNotification({
          channel: 'email',
          recipient: wholesalerUser.email,
          purpose: 'order_confirmed_wholesaler',
          secretValue: confirmedOrder.orderNumber,
        });
      }
    }

    return {
      idempotentReplay: false,
      order: confirmedOrder?.toObject() || null,
      payment: claimedPayment.toObject(),
    };
  }

  // payment.failed or payment.timeout -> release reserved stock
  const isTimeout = payload.eventType === 'payment.timeout';
  const nextPaymentStatus = isTimeout ? 'expired' : 'failed';
  const nextOrderStatus = isTimeout ? 'expired' : 'payment_failed';
  const nextResvStatus = isTimeout ? 'expired' : 'released';

  const claimedFailure = await PaymentTransaction.findOneAndUpdate(
    { _id: payment._id, status: 'pending_gateway' },
    {
      $set: {
        status: nextPaymentStatus,
        failureReason: payload.failureReason || payload.eventType,
      },
      $addToSet: { processedEventIds: payload.eventId },
    },
    { new: true }
  );

  if (claimedFailure) {
    const reservations = await InventoryReservation.find({
      orderId: payment.orderId,
      status: 'active',
    }).lean();

    for (const r of reservations) {
      const released = await InventoryReservation.findOneAndUpdate(
        { _id: r._id, status: 'active' },
        { $set: { status: nextResvStatus, resolvedAt: now } }
      );
      if (released) {
        await WholesaleOffer.updateOne(
          { _id: r.offerId, reservedQty: { $gte: r.quantity } },
          { $inc: { reservedQty: -r.quantity } }
        );
      }
    }

    const updatedOrder = await Order.findOneAndUpdate(
      { _id: payment.orderId, orderStatus: 'awaiting_payment' },
      {
        $set: { orderStatus: nextOrderStatus, paymentStatus: nextPaymentStatus },
        $push: {
          statusHistory: {
            from: 'awaiting_payment',
            to: nextOrderStatus,
            actorRole: 'system',
            note: payload.failureReason || `Payment ${nextPaymentStatus}; reserved stock released.`,
            timestamp: now,
          },
        },
      },
      { new: true }
    );

    return {
      idempotentReplay: false,
      order: updatedOrder?.toObject() || null,
      payment: claimedFailure.toObject(),
    };
  }

  const order = await Order.findById(payment.orderId).lean();
  return { idempotentReplay: true, order, payment: payment.toObject() };
};
