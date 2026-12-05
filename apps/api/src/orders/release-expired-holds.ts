// Cancels unpaid orders whose hold ran out, and gives their stock back (ADR 0009).
import { type FilterQuery, LockMode } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import { Logger } from '@nestjs/common';
import { ProductVariant } from '../catalog/entities/index.js';
import { describeError } from '../common/describe-error.js';
import { Order, OrderItem } from './entities/index.js';

const logger = new Logger('ReleaseExpiredHolds');

const due = (now: Date) =>
  ({
    status: 'placed',
    paymentStatus: 'unpaid',
    stockReleasedAt: null,
    holdExpiresAt: { $lte: now },
  }) satisfies FilterQuery<Order>;

/** Returns how many orders were released. */
export async function releaseExpiredHolds(em: EntityManager, now: Date): Promise<number> {
  const orders = await em.find(Order, due(now), {
    fields: ['id'],
    orderBy: { id: 'asc' },
    disableIdentityMap: true,
  });
  let released = 0;
  for (const { id } of orders) {
    // One transaction each, so that one failure does not hold up the rest.
    try {
      if (await release(em, id, now)) released += 1;
    } catch (error) {
      logger.error(`Order id ${id} was not released: ${describeError(error)}`);
    }
  }
  return released;
}

/**
 * The order is locked and asked for again, so that of two tasks running at once only one
 * finds it still due. Variants are locked in the same order as at checkout.
 */
function release(em: EntityManager, id: number, now: Date): Promise<boolean> {
  return em.fork().transactional(async (tx) => {
    const order = await tx.findOne(
      Order,
      { id, ...due(now) },
      { lockMode: LockMode.PESSIMISTIC_WRITE },
    );
    if (!order) return false;

    const items = await tx.find(OrderItem, { order });
    const variants = await tx.find(
      ProductVariant,
      { id: { $in: items.flatMap((item) => (item.variant ? [item.variant.id] : [])) } },
      { orderBy: { id: 'asc' }, lockMode: LockMode.PESSIMISTIC_WRITE },
    );
    for (const variant of variants) {
      for (const item of items) {
        if (item.variant?.id === variant.id) variant.stock += item.quantity;
      }
    }
    order.status = 'cancelled';
    order.stockReleasedAt = now;
    return true;
  });
}
