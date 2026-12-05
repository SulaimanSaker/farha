import type { EntityManager } from '@mikro-orm/postgresql';
import { Cart } from './entities/index.js';

/**
 * Deletes boxes past their expiry. The database deletes their lines, card messages
 * included, with them. Orders are not touched: the link is on the box.
 */
export function deleteExpiredCarts(em: EntityManager, now: Date): Promise<number> {
  return em.nativeDelete(Cart, { expiresAt: { $lte: now } });
}
