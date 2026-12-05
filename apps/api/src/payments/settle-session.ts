// Records how a payment page ended. Every change locks the order first and happens only
// from the state it expects, so a repeated or late answer changes nothing twice.
import { LockMode } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import { Logger } from '@nestjs/common';
import { describeError } from '../common/describe-error.js';
import { cancelOrder } from '../orders/cancel-order.js';
import { Order } from '../orders/entities/index.js';
import { Payment } from './entities/index.js';
import type { PaymentGateway } from './payment-gateway.js';
import { CURRENCY } from './payment-limits.js';
import type { SessionState } from './session-state.js';

const logger = new Logger('Payments');

interface Settled {
  /** This answer cancelled the order and returned its stock. */
  cancelled: boolean;
  /** Set when money has to be sent back. */
  refundOf: number | null;
}

const NOTHING: Settled = { cancelled: false, refundOf: null };

/** Records what Stripe says of a page, and sends a late payment back. */
export async function settleSession(
  em: EntityManager,
  gateway: PaymentGateway,
  session: SessionState,
  now = new Date(),
): Promise<{ cancelled: boolean }> {
  const { cancelled, refundOf } = await em.fork().transactional(async (tx) => {
    const found = await findLocked(tx, { sessionId: session.id });
    if (!found) {
      logger.warn('A payment page that belongs to no order was ignored');
      return NOTHING;
    }
    return record(tx, found.order, found.payment, session, now);
  });
  if (refundOf !== null) await tryRefund(em, gateway, refundOf);
  return { cancelled };
}

/** Closes the page, so that nobody can pay any more, and records how it ended. */
export async function closeSession(
  em: EntityManager,
  gateway: PaymentGateway,
  sessionId: string,
  now: Date,
): Promise<{ cancelled: boolean }> {
  let session: SessionState;
  try {
    session = await gateway.expireSession(sessionId);
  } catch (error) {
    // Perhaps not open any more, because it was paid. If Stripe cannot be reached this
    // fails too, and the stock stays held.
    session = await gateway.findSession(sessionId);
    if (session.status === 'open') {
      logger.warn(`A payment page was not closed: ${describeError(error)}`);
    }
  }
  return settleSession(em, gateway, session, now);
}

/** Sends a late payment back. A failure is logged, and the next task tries again. */
export async function tryRefund(
  em: EntityManager,
  gateway: PaymentGateway,
  paymentId: number,
): Promise<boolean> {
  try {
    const due = await em.fork().findOne(Payment, { id: paymentId, state: 'refund_due' });
    if (!due?.paymentIntentId) return false;
    await gateway.refund(due.paymentIntentId);

    return await em.fork().transactional(async (tx) => {
      const found = await findLocked(tx, { id: paymentId });
      if (found?.payment.state !== 'refund_due') return false;
      found.payment.state = 'refunded';
      found.order.paymentStatus = 'refunded';
      return true;
    });
  } catch (error) {
    logger.error(`Payment id ${paymentId} was not refunded: ${describeError(error)}`);
    return false;
  }
}

/** The payment and its order, with the order locked and both read after the lock. */
async function findLocked(tx: EntityManager, where: { id: number } | { sessionId: string }) {
  const known = await tx.findOne(Payment, where, { fields: ['order'], disableIdentityMap: true });
  if (!known) return null;
  const order = await tx.findOneOrFail(Order, known.order.id, {
    lockMode: LockMode.PESSIMISTIC_WRITE,
  });
  const payment = await tx.findOneOrFail(Payment, where);
  return { order, payment };
}

async function record(
  tx: EntityManager,
  order: Order,
  payment: Payment,
  session: SessionState,
  now: Date,
): Promise<Settled> {
  if (session.paid) return recordPaid(order, payment, session);
  if (session.status !== 'expired' || payment.state !== 'open') return NOTHING;

  payment.state = 'closed';
  const held =
    order.status === 'placed' && order.paymentStatus === 'unpaid' && !order.stockReleasedAt;
  if (!held) return NOTHING;
  await cancelOrder(tx, order, now);
  return { cancelled: true, refundOf: null };
}

function recordPaid(order: Order, payment: Payment, session: SessionState): Settled {
  // The same news again: a refund that is still owed is tried again.
  if (payment.state === 'refund_due') return { cancelled: false, refundOf: payment.id };
  if (payment.state !== 'open' && payment.state !== 'closed') return NOTHING;

  payment.paymentIntentId = session.paymentIntentId;
  if (session.amountTotal !== order.totalFils || session.currency !== CURRENCY) {
    payment.state = 'mismatch';
    logger.error(`Order id ${order.id} was paid another amount or currency. Check it in Stripe.`);
    return NOTHING;
  }
  if (order.status === 'cancelled') {
    payment.state = 'refund_due';
    return { cancelled: false, refundOf: payment.id };
  }
  payment.state = 'paid';
  order.paymentStatus = 'paid';
  return NOTHING;
}
