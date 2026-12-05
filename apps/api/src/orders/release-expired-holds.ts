// Cancels unpaid orders whose hold ran out, and gives their stock back (ADR 0009). An
// order with a payment page is released only once Stripe has closed it (ADR 0014).
import { type FilterQuery, LockMode } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import { Logger } from '@nestjs/common';
import { describeError } from '../common/describe-error.js';
import { Payment } from '../payments/entities/index.js';
import type { PaymentGateway } from '../payments/payment-gateway.js';
import { closeSession } from '../payments/settle-session.js';
import { cancelOrder } from './cancel-order.js';
import { Order } from './entities/index.js';

const logger = new Logger('ReleaseExpiredHolds');

const due = (now: Date) =>
  ({
    status: 'placed',
    paymentStatus: 'unpaid',
    stockReleasedAt: null,
    holdExpiresAt: { $lte: now },
  }) satisfies FilterQuery<Order>;

/** Returns how many orders were released. */
export async function releaseExpiredHolds(
  em: EntityManager,
  now: Date,
  gateway: PaymentGateway | null = null,
): Promise<number> {
  const orders = await em.find(Order, due(now), {
    fields: ['id'],
    orderBy: { id: 'asc' },
    disableIdentityMap: true,
  });
  // Only of orders still due: saving a page moves the end of the hold, so a page made
  // since the orders were listed is not closed.
  const payments = await em.find(
    Payment,
    { order: { id: { $in: orders.map((order) => order.id) }, ...due(now) } },
    { disableIdentityMap: true },
  );
  const paymentOf = new Map(payments.map((payment) => [payment.order.id, payment]));

  let released = 0;
  for (const { id } of orders) {
    // One at a time, so that one failure does not hold up the rest.
    try {
      const payment = paymentOf.get(id);
      if (!payment) {
        if (await release(em, id, now)) released += 1;
      } else if (payment.state === 'open') {
        // Without Stripe it is not known whether the page was paid, so the stock stays.
        if (!gateway) logger.warn(`Order id ${id} stays held: there are no Stripe keys`);
        else if ((await closeSession(em, gateway, payment.sessionId, now)).cancelled) released += 1;
      }
      // Any other payment waits for a person, such as one of the wrong amount.
    } catch (error) {
      logger.error(`Order id ${id} was not released: ${describeError(error)}`);
    }
  }
  return released;
}

/**
 * The order is locked and asked for again, so that of two tasks running at once only one
 * finds it still due. Saving a payment page moves the end of the hold, so an order that
 * got one since the orders were listed is not due either.
 */
function release(em: EntityManager, id: number, now: Date): Promise<boolean> {
  return em.fork().transactional(async (tx) => {
    const order = await tx.findOne(
      Order,
      { id, ...due(now) },
      { lockMode: LockMode.PESSIMISTIC_WRITE },
    );
    if (!order) return false;
    await cancelOrder(tx, order, now);
    return true;
  });
}
