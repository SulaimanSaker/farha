import { LockMode } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import { Order } from '../../orders/entities/index.js';
import type { OrderStatus } from '../../orders/order-limits.js';
import { cannotAdvance, orderChanged, orderNotFound, orderNotPaid } from './order-errors.js';
import { nextStatus } from './order-steps.js';

/**
 * Moves an order one step, if it is still in the status the caller saw. The order is
 * locked first, so that two presses of the button, or two members of staff, move it once.
 */
export async function advanceOrder(
  em: EntityManager,
  number: string,
  from: OrderStatus,
): Promise<void> {
  await em.fork().transactional(async (tx) => {
    const order = await tx.findOne(Order, { number }, { lockMode: LockMode.PESSIMISTIC_WRITE });
    if (!order) throw orderNotFound();
    if (order.status !== from) throw orderChanged();
    const next = nextStatus(order.status, order.paymentStatus);
    if (!next) throw order.status === 'placed' ? orderNotPaid() : cannotAdvance();
    order.status = next;
  });
}
