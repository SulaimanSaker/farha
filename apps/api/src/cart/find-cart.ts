import { LockMode } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import { hashCartToken, isCartToken } from './cart-token.js';
import { Cart } from './entities/index.js';

/**
 * The box a token names, unless it expired. `lock` holds it until the transaction ends.
 * A box that became an order is closed, and is only found with `orderedToo`.
 */
export async function findCart(
  em: EntityManager,
  token: string | undefined,
  { lock = false, orderedToo = false } = {},
): Promise<Cart | null> {
  if (!token || !isCartToken(token)) return null;
  return em.findOne(
    Cart,
    {
      tokenHash: hashCartToken(token),
      expiresAt: { $gt: new Date() },
      ...(!orderedToo && { order: null }),
    },
    { lockMode: lock ? LockMode.PESSIMISTIC_WRITE : undefined },
  );
}
