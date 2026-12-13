import mongoose from 'mongoose';
import { getMarketConfig } from '../../config/marketConfig.js';
import { Cart } from '../../models/Cart.js';
import { InventoryReservation } from '../../models/InventoryReservation.js';
import { Notification } from '../../models/Notification.js';
import { Order, type IOrder } from '../../models/Order.js';
import { PaymentEvent } from '../../models/PaymentEvent.js';
import { PaymentTransaction } from '../../models/PaymentTransaction.js';
import { User, type IUser } from '../../models/User.js';
import { WholesaleOffer } from '../../models/WholesaleOffer.js';
import { ApiError } from '../../utils/ApiError.js';
import { generateSecureToken } from '../../utils/crypto.js';
import { deliverNotification } from '../../utils/notifications.js';
import { getPaymentGateway } from './gatewayRegistry.js';

export const createPaymentSessionForOrder = async (
  order: IOrder,
  retailer: IUser,
  idempotencyKey: string,
  expiresAt: Date
) => {
  const gateway = getPaymentGateway();
  const sessionResult = await gateway.createPaymentSession({
    orderId: String(order._id),
    orderNumber: order.orderNumber,
    amount: order.subtotal,
    currency: order.currency,
    customerEmail: retailer.email,
    idempotencyKey,
    expiresAt,
  });

  const payment = await PaymentTransaction.create({
    marketCode: order.marketCode,
    orderId: order._id,
    orderNumber: order.orderNumber,
    retailerId: order.retailerId,
    wholesalerId: order.wholesalerId,
    gatewayProvider: sessionResult.gatewayProvider,
    gatewaySessionId: sessionResult.gatewaySessionId,
    isLive: sessionResult.isLive,
    idempotencyKey,
    amount: order.subtotal,
    currency: order.currency,
    status: 'pending_gateway',
    expiresAt,
  });

  await PaymentEvent.create({
    marketCode: order.marketCode,
    paymentTransactionId: payment._id,
    orderId: order._id,
    gatewayProvider: sessionResult.gatewayProvider,
    eventId: `sess_${sessionResult.gatewaySessionId}`,
    eventType: 'payment.session_created',
    direction: 'session_created',
    signatureValid: true,
    amount: order.subtotal,
    currency: order.currency,
    orderReference: order.orderNumber,
    processingStatus: 'processed',
  });

  return {
    payment,
    checkoutUrl: sessionResult.checkoutUrl,
    isLive: sessionResult.isLive,
    integrationStatus: sessionResult.integrationStatus,
  };
};

const commitStockAndConfirmOrder = async (
  paymentId: mongoose.Types.ObjectId,
  orderId: mongoose.Types.ObjectId,
  retailerId: mongoose.Types.ObjectId,
  marketCode: string,
  eventId: string,
  gatewayReference: string,
  sourceLabel: 'webhook' | 'reconciliation'
) => {
  const now = new Date();

  // Atomically claim pending_gateway -> verified_paid
  const claimedPayment = await PaymentTransaction.findOneAndUpdate(
    { _id: paymentId, status: 'pending_gateway' },
    {
      $set: {
        status: 'verified_paid',
        gatewayReference,
        verifiedAt: now,
      },
      $addToSet: { processedEventIds: eventId },
    },
    { new: true }
  );

  if (!claimedPayment) {
    const existingOrder = await Order.findById(orderId).lean();
    const existingPayment = await PaymentTransaction.findById(paymentId).lean();
    return { alreadyProcessed: true, order: existingOrder, payment: existingPayment };
  }

  // Commit all active reservations & deduct real stockQty + reservedQty
  const reservations = await InventoryReservation.find({
    orderId,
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

  // Only transition awaiting_payment -> confirmed AFTER trusted verification AND stock commitment
  const confirmedOrder = await Order.findOneAndUpdate(
    { _id: orderId, orderStatus: 'awaiting_payment' },
    {
      $set: { orderStatus: 'confirmed', paymentStatus: 'verified_paid' },
      $push: {
        statusHistory: {
          from: 'awaiting_payment',
          to: 'confirmed',
          actorRole: 'system',
          note: `Payment verified via ${sourceLabel} (${gatewayReference}). Stock committed and order confirmed.`,
          timestamp: now,
        },
      },
    },
    { new: true }
  );

  if (orderedOfferIds.length > 0) {
    await Cart.updateOne(
      { retailerId, marketCode },
      { $pull: { items: { offerId: { $in: orderedOfferIds } } } }
    );
  }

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

    await Notification.create({
      marketCode: confirmedOrder.marketCode,
      userId: confirmedOrder.retailerId,
      type: 'order_confirmed',
      title: {
        en: `Order ${confirmedOrder.orderNumber} confirmed`,
        ur: `آرڈر ${confirmedOrder.orderNumber} کی تصدیق ہو گئی`,
      },
      body: {
        en: `Your online payment (${confirmedOrder.currency} ${confirmedOrder.subtotal.toLocaleString()}) was verified and stock has been committed.`,
        ur: `آپ کی آن لائن ادائیگی (${confirmedOrder.currency} ${confirmedOrder.subtotal.toLocaleString()}) کی تصدیق ہو گئی ہے اور اسٹاک مختص کر دیا گیا ہے۔`,
      },
      entityType: 'order',
      entityId: String(confirmedOrder._id),
    });
  }

  return {
    alreadyProcessed: false,
    order: confirmedOrder?.toObject() || null,
    payment: claimedPayment.toObject(),
  };
};

const releaseStockAndFailOrder = async (
  paymentId: mongoose.Types.ObjectId,
  orderId: mongoose.Types.ObjectId,
  eventId: string,
  isTimeout: boolean,
  failureReason: string
) => {
  const now = new Date();
  const nextPaymentStatus = isTimeout ? 'expired' : 'failed';
  const nextOrderStatus = isTimeout ? 'expired' : 'payment_failed';
  const nextResvStatus = isTimeout ? 'expired' : 'released';

  const claimedFailure = await PaymentTransaction.findOneAndUpdate(
    { _id: paymentId, status: 'pending_gateway' },
    {
      $set: { status: nextPaymentStatus, failureReason },
      $addToSet: { processedEventIds: eventId },
    },
    { new: true }
  );

  if (!claimedFailure) {
    const existingOrder = await Order.findById(orderId).lean();
    const existingPayment = await PaymentTransaction.findById(paymentId).lean();
    return { alreadyProcessed: true, order: existingOrder, payment: existingPayment };
  }

  const reservations = await InventoryReservation.find({
    orderId,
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
    { _id: orderId, orderStatus: 'awaiting_payment' },
    {
      $set: { orderStatus: nextOrderStatus, paymentStatus: nextPaymentStatus },
      $push: {
        statusHistory: {
          from: 'awaiting_payment',
          to: nextOrderStatus,
          actorRole: 'system',
          note: failureReason,
          timestamp: now,
        },
      },
    },
    { new: true }
  );

  if (updatedOrder) {
    await Notification.create({
      marketCode: updatedOrder.marketCode,
      userId: updatedOrder.retailerId,
      type: 'payment_failed',
      title: {
        en: `Payment not completed for ${updatedOrder.orderNumber}`,
        ur: `آرڈر ${updatedOrder.orderNumber} کی ادائیگی مکمل نہیں ہوئی`,
      },
      body: {
        en: `Your reserved stock was released (${failureReason}). No order was confirmed.`,
        ur: `محفوظ کردہ اسٹاک واپس جاری کر دیا گیا ہے (${failureReason})۔ کوئی آرڈر کنفرم نہیں ہوا۔`,
      },
      entityType: 'order',
      entityId: String(updatedOrder._id),
    });
  }

  return {
    alreadyProcessed: false,
    order: updatedOrder?.toObject() || null,
    payment: claimedFailure.toObject(),
  };
};

export const handleGatewayWebhook = async (
  providerName: string,
  rawBody: string,
  headers: Record<string, string | string[] | undefined>,
  body: Record<string, unknown>
) => {
  const market = getMarketConfig();
  const gateway = getPaymentGateway(providerName);
  const event = gateway.parseWebhookEvent(body);

  // 1. Verify webhook authenticity first & persist rejected audit record on failure
  const signatureValid = gateway.verifyWebhookSignature(rawBody, headers);
  if (!signatureValid) {
    await PaymentEvent.create({
      marketCode: market.marketCode,
      gatewayProvider: providerName,
      eventId: event.eventId || `invalid_${generateSecureToken(8)}`,
      eventType: event.eventType || 'unknown',
      direction: 'webhook',
      signatureValid: false,
      amount: event.amount,
      currency: event.currency,
      orderReference: event.orderNumber,
      processingStatus: 'rejected',
      errorCode: 'INVALID_WEBHOOK_SIGNATURE',
      rawPayload: body,
    });
    throw new ApiError(
      401,
      'Invalid or missing payment webhook signature.',
      'INVALID_WEBHOOK_SIGNATURE'
    );
  }

  const payment = await PaymentTransaction.findOne({
    gatewaySessionId: event.gatewaySessionId,
  });
  if (!payment) {
    await PaymentEvent.create({
      marketCode: market.marketCode,
      gatewayProvider: providerName,
      eventId: event.eventId,
      eventType: event.eventType,
      direction: 'webhook',
      signatureValid: true,
      amount: event.amount,
      currency: event.currency,
      orderReference: event.orderNumber,
      processingStatus: 'rejected',
      errorCode: 'PAYMENT_SESSION_NOT_FOUND',
      rawPayload: body,
    });
    throw new ApiError(404, 'Payment session not found.', 'PAYMENT_SESSION_NOT_FOUND');
  }

  // 2. Idempotent duplicate webhook detection
  if (payment.processedEventIds.includes(event.eventId)) {
    await PaymentEvent.create({
      marketCode: payment.marketCode,
      paymentTransactionId: payment._id,
      orderId: payment.orderId,
      gatewayProvider: providerName,
      eventId: event.eventId,
      eventType: event.eventType,
      direction: 'webhook',
      signatureValid: true,
      amount: event.amount,
      currency: event.currency,
      orderReference: event.orderNumber || payment.orderNumber,
      providerReference: event.gatewayReference,
      processingStatus: 'duplicate',
      rawPayload: body,
    });
    const order = await Order.findById(payment.orderId).lean();
    return { idempotentReplay: true, order, payment: payment.toObject() };
  }

  // 3. Verify amount, currency, and order reference (when provided)
  if (payment.amount !== event.amount || payment.currency !== event.currency) {
    await PaymentEvent.create({
      marketCode: payment.marketCode,
      paymentTransactionId: payment._id,
      orderId: payment.orderId,
      gatewayProvider: providerName,
      eventId: event.eventId,
      eventType: event.eventType,
      direction: 'webhook',
      signatureValid: true,
      amount: event.amount,
      currency: event.currency,
      orderReference: event.orderNumber || payment.orderNumber,
      processingStatus: 'rejected',
      errorCode: 'AMOUNT_MISMATCH',
      rawPayload: body,
    });
    throw new ApiError(
      400,
      'Webhook amount or currency does not match payment session.',
      'AMOUNT_MISMATCH'
    );
  }

  if (event.orderNumber && event.orderNumber !== payment.orderNumber) {
    await PaymentEvent.create({
      marketCode: payment.marketCode,
      paymentTransactionId: payment._id,
      orderId: payment.orderId,
      gatewayProvider: providerName,
      eventId: event.eventId,
      eventType: event.eventType,
      direction: 'webhook',
      signatureValid: true,
      amount: event.amount,
      currency: event.currency,
      orderReference: event.orderNumber,
      processingStatus: 'rejected',
      errorCode: 'ORDER_REFERENCE_MISMATCH',
      rawPayload: body,
    });
    throw new ApiError(
      400,
      'Webhook order reference does not match payment session.',
      'ORDER_REFERENCE_MISMATCH'
    );
  }

  // 4. Verify reservation/session has not expired
  const now = new Date();
  if (payment.status === 'expired' || payment.expiresAt.getTime() <= now.getTime()) {
    await PaymentEvent.create({
      marketCode: payment.marketCode,
      paymentTransactionId: payment._id,
      orderId: payment.orderId,
      gatewayProvider: providerName,
      eventId: event.eventId,
      eventType: event.eventType,
      direction: 'webhook',
      signatureValid: true,
      amount: event.amount,
      currency: event.currency,
      orderReference: payment.orderNumber,
      processingStatus: 'rejected',
      errorCode: 'RESERVATION_EXPIRED',
      rawPayload: body,
    });
    throw new ApiError(
      409,
      'Inventory reservation expired before payment verification.',
      'RESERVATION_EXPIRED'
    );
  }

  // 5. Persist processed event & apply transition
  await PaymentEvent.create({
    marketCode: payment.marketCode,
    paymentTransactionId: payment._id,
    orderId: payment.orderId,
    gatewayProvider: providerName,
    eventId: event.eventId,
    eventType: event.eventType,
    direction: 'webhook',
    signatureValid: true,
    amount: event.amount,
    currency: event.currency,
    orderReference: payment.orderNumber,
    providerReference: event.gatewayReference || event.eventId,
    processingStatus: 'processed',
    rawPayload: body,
  });

  if (event.eventType === 'payment.succeeded') {
    const res = await commitStockAndConfirmOrder(
      payment._id as mongoose.Types.ObjectId,
      payment.orderId as mongoose.Types.ObjectId,
      payment.retailerId as mongoose.Types.ObjectId,
      payment.marketCode,
      event.eventId,
      event.gatewayReference || event.eventId,
      'webhook'
    );
    return {
      idempotentReplay: res.alreadyProcessed,
      order: res.order,
      payment: res.payment!,
    };
  }

  const res = await releaseStockAndFailOrder(
    payment._id as mongoose.Types.ObjectId,
    payment.orderId as mongoose.Types.ObjectId,
    event.eventId,
    event.eventType === 'payment.timeout',
    event.failureReason || event.eventType
  );
  return {
    idempotentReplay: res.alreadyProcessed,
    order: res.order,
    payment: res.payment!,
  };
};

/**
 * Reconciliation job for delayed or missing webhooks.
 * Queries the provider adapter for pending_gateway transactions and settles them authoritatively.
 */
export const reconcilePendingTransactions = async () => {
  const pendingTxs = await PaymentTransaction.find({
    status: 'pending_gateway',
    expiresAt: { $gt: new Date() },
  }).lean();

  let confirmedCount = 0;
  let failedCount = 0;
  let stillPendingCount = 0;

  for (const tx of pendingTxs) {
    const gateway = getPaymentGateway(tx.gatewayProvider);
    const statusRes = await gateway.queryTransactionStatus(tx.gatewaySessionId);
    const reconEventId = `recon_${tx.gatewaySessionId}_${Date.now()}`;

    if (statusRes.status === 'verified_paid') {
      const amountOk = statusRes.amount === undefined || statusRes.amount === tx.amount;
      const currencyOk = statusRes.currency === undefined || statusRes.currency === tx.currency;
      const orderRefOk =
        statusRes.orderNumber === undefined || statusRes.orderNumber === tx.orderNumber;

      if (!amountOk || !currencyOk || !orderRefOk) {
        await PaymentEvent.create({
          marketCode: tx.marketCode,
          paymentTransactionId: tx._id,
          orderId: tx.orderId,
          gatewayProvider: tx.gatewayProvider,
          eventId: reconEventId,
          eventType: 'reconciliation.mismatch',
          direction: 'reconciliation',
          signatureValid: true,
          amount: statusRes.amount,
          currency: statusRes.currency,
          orderReference: statusRes.orderNumber,
          processingStatus: 'rejected',
          errorCode: 'RECONCILIATION_MISMATCH',
        });
        continue;
      }

      await PaymentEvent.create({
        marketCode: tx.marketCode,
        paymentTransactionId: tx._id,
        orderId: tx.orderId,
        gatewayProvider: tx.gatewayProvider,
        eventId: reconEventId,
        eventType: 'reconciliation.verified_paid',
        direction: 'reconciliation',
        signatureValid: true,
        amount: tx.amount,
        currency: tx.currency,
        orderReference: tx.orderNumber,
        providerReference: statusRes.gatewayReference || reconEventId,
        processingStatus: 'processed',
      });

      const res = await commitStockAndConfirmOrder(
        tx._id as mongoose.Types.ObjectId,
        tx.orderId as mongoose.Types.ObjectId,
        tx.retailerId as mongoose.Types.ObjectId,
        tx.marketCode,
        reconEventId,
        statusRes.gatewayReference || reconEventId,
        'reconciliation'
      );
      if (!res.alreadyProcessed) confirmedCount += 1;
    } else if (statusRes.status === 'failed' || statusRes.status === 'expired') {
      await PaymentEvent.create({
        marketCode: tx.marketCode,
        paymentTransactionId: tx._id,
        orderId: tx.orderId,
        gatewayProvider: tx.gatewayProvider,
        eventId: reconEventId,
        eventType: `reconciliation.${statusRes.status}`,
        direction: 'reconciliation',
        signatureValid: true,
        amount: tx.amount,
        currency: tx.currency,
        orderReference: tx.orderNumber,
        processingStatus: 'processed',
      });

      const res = await releaseStockAndFailOrder(
        tx._id as mongoose.Types.ObjectId,
        tx.orderId as mongoose.Types.ObjectId,
        reconEventId,
        statusRes.status === 'expired',
        statusRes.failureReason || `Reconciled as ${statusRes.status}`
      );
      if (!res.alreadyProcessed) failedCount += 1;
    } else {
      stillPendingCount += 1;
    }
  }

  return {
    checked: pendingTxs.length,
    confirmedCount,
    failedCount,
    stillPendingCount,
  };
};

export const initiateOrderRefund = async (
  orderId: string,
  actor: IUser,
  reason: string
) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new ApiError(400, 'Invalid order identifier.', 'INVALID_ID');
  }

  const payment = await PaymentTransaction.findOne({ orderId });
  if (!payment) {
    throw new ApiError(404, 'Payment transaction not found for this order.', 'NOT_FOUND');
  }

  if (payment.status !== 'verified_paid') {
    throw new ApiError(
      400,
      `Only verified paid transactions can be refunded (current status: ${payment.status}).`,
      'REFUND_NOT_ALLOWED'
    );
  }

  const gateway = getPaymentGateway(payment.gatewayProvider);
  const refundRes = await gateway.initiateRefund({
    gatewaySessionId: payment.gatewaySessionId,
    gatewayReference: payment.gatewayReference,
    amount: payment.amount,
    currency: payment.currency,
    reason,
    idempotencyKey: `refund_${orderId}_${Date.now()}`,
  });

  payment.status = refundRes.status;
  payment.refundReference = refundRes.refundReference;
  await payment.save();

  await PaymentEvent.create({
    marketCode: payment.marketCode,
    paymentTransactionId: payment._id,
    orderId: payment.orderId,
    gatewayProvider: payment.gatewayProvider,
    eventId: `refund_${refundRes.refundReference}`,
    eventType: `payment.${refundRes.status}`,
    direction: 'refund',
    signatureValid: true,
    amount: payment.amount,
    currency: payment.currency,
    orderReference: payment.orderNumber,
    providerReference: refundRes.refundReference,
    processingStatus: 'processed',
  });

  const order = await Order.findByIdAndUpdate(
    orderId,
    {
      $set: { orderStatus: 'cancelled', paymentStatus: refundRes.status },
      $push: {
        statusHistory: {
          to: 'cancelled',
          actorId: actor._id,
          actorRole: actor.role,
          note: `Refund initiated (${refundRes.refundReference}): ${reason}`,
          timestamp: new Date(),
        },
      },
    },
    { new: true }
  );

  return {
    order: order?.toObject() || null,
    payment: payment.toObject(),
    refund: refundRes,
  };
};
