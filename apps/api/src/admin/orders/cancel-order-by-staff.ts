// Cancelling a placed or packed order for a member of staff: the stock goes back once,
// and money that came in is refunded in full.
import { LockMode } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import { Logger } from '@nestjs/common';
import { describeError } from '../../common/describe-error.js';
import { cancelOrder } from '../../orders/cancel-order.js';
import { Order } from '../../orders/entities/index.js';
import { Payment } from '../../payments/entities/index.js';
import {
  GatewayError,
  type PaymentGateway,
  type Payments,
} from '../../payments/payment-gateway.js';
import type { PaymentState } from '../../payments/payment-states.js';
import { closeSession, tryRefund } from '../../payments/settle-session.js';
import { canCancel } from './order-steps.js';
import { cannotCancel, orderChanged, orderNotFound, paymentUnavailable } from './order-errors.js';

const logger = new Logger('CancelOrderByStaff');

// Where Stripe has to be asked, to close a page or to send money back.
const NEEDS_STRIPE: PaymentState[] = ['open', 'paid', 'mismatch'];

function assertCancellable(order: Order): void {
  if (order.status === 'cancelled') throw orderChanged();
  if (!canCancel(order.status)) throw cannotCancel();
}

/**
 * 1. An open payment page is closed first (ADR 0014), outside any transaction. If Stripe
 *    cannot be reached, nothing changes.
 * 2. In one transaction the order is locked, cancelled and its stock returned, and a
 *    payment that came in is marked to be refunded.
 * 3. The refund is asked for. If that fails, the refund stays due and the task that sends
 *    refunds tries again.
 */
export async function cancelOrderByStaff(
  em: EntityManager,
  payments: Payments | null,
  number: string,
  now = new Date(),
): Promise<void> {
  const reader = em.fork();
  const order = await reader.findOne(Order, { number });
  if (!order) throw orderNotFound();
  assertCancellable(order);

  const payment = await reader.findOne(Payment, { order });
  const stripe = needsStripe(payment) ? payments : null;
  if (needsStripe(payment) && !stripe) throw paymentUnavailable();
  if (payment?.state === 'open' && stripe) {
    const { cancelled } = await closePage(em, stripe.gateway, payment.sessionId, now);
    // An unpaid page that Stripe closed cancels the order and returns its stock itself.
    if (cancelled) return;
    // Stripe could be read but would not close it: someone may still be paying on it.
    const current = await em.fork().findOne(Payment, { id: payment.id });
    if (current?.state === 'open') throw paymentUnavailable();
  }

  const refundOf = await cancelAndMarkRefund(em, number, now);
  if (refundOf !== null && payments) await tryRefund(em, payments.gateway, refundOf);
}

const needsStripe = (payment: Payment | null): boolean =>
  payment !== null && NEEDS_STRIPE.includes(payment.state);

async function closePage(
  em: EntityManager,
  gateway: PaymentGateway,
  sessionId: string,
  now: Date,
): Promise<{ cancelled: boolean }> {
  try {
    return await closeSession(em, gateway, sessionId, now);
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    logger.error(describeError(error));
    throw paymentUnavailable();
  }
}

/** Returns the payment to refund, or null when no money came in. */
function cancelAndMarkRefund(em: EntityManager, number: string, now: Date): Promise<number | null> {
  return em.fork().transactional(async (tx) => {
    const order = await tx.findOne(Order, { number }, { lockMode: LockMode.PESSIMISTIC_WRITE });
    if (!order) throw orderNotFound();
    assertCancellable(order);
    // The stock of a placed or packed order is always still set aside.
    if (order.stockReleasedAt) throw orderChanged();
    const payment = await tx.findOne(Payment, { order });
    // A page made since Stripe was asked: the shopper may be paying on it now.
    if (payment?.state === 'open') throw orderChanged();

    await cancelOrder(tx, order, now);
    if (payment?.state !== 'paid' && payment?.state !== 'mismatch') return null;
    payment.state = 'refund_due';
    return payment.id;
  });
}
