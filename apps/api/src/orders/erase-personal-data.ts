import type { EntityManager } from '@mikro-orm/postgresql';
import { Order, OrderItem } from './entities/index.js';
import { PERSONAL_DATA_DAYS } from './order-limits.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Empties the names, email, address and card messages of old orders. Everything else
 * stays. Returns how many orders were erased.
 */
export function erasePersonalData(em: EntityManager, now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - PERSONAL_DATA_DAYS * DAY_MS);
  return em.transactional(async (tx) => {
    const orders = await tx.find(
      Order,
      // The sender's name is always set until erased.
      { createdAt: { $lte: cutoff }, senderName: { $ne: null } },
      { fields: ['id'], disableIdentityMap: true },
    );
    const ids = orders.map((order) => order.id);
    if (ids.length === 0) return 0;

    await tx.nativeUpdate(OrderItem, { order: { $in: ids } }, { cardMessage: null });
    return tx.nativeUpdate(
      Order,
      { id: { $in: ids } },
      {
        senderName: null,
        senderEmail: null,
        recipientName: null,
        emirate: null,
        address: null,
      },
    );
  });
}
