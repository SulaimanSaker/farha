import { LockMode } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import { ProductVariant } from '../catalog/entities/index.js';
import { type Order, OrderItem } from './entities/index.js';

/**
 * Cancels an unpaid order and gives its stock back. The caller holds the lock on the
 * order and has checked that its stock was not given back before. Variants are locked in
 * the same order as at checkout.
 */
export async function cancelOrder(tx: EntityManager, order: Order, now: Date): Promise<void> {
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
}
