import type { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus } from '@nestjs/common';
import { hashCartToken, isCartToken } from '../cart/cart-token.js';
import { Cart } from '../cart/entities/index.js';
import { apiError } from '../common/api-error.js';
import type { Order } from './entities/index.js';
import { isOrderNumber } from './order-number.js';

/**
 * The order with its items, only for the box that made it. A missing, wrong or expired
 * token answers like a missing order, so that numbers cannot be tried out.
 */
export async function findOrderOfBox(
  em: EntityManager,
  token: string | undefined,
  number: string,
): Promise<Order> {
  const cart =
    token && isCartToken(token) && isOrderNumber(number)
      ? await em.findOne(
          Cart,
          { tokenHash: hashCartToken(token), expiresAt: { $gt: new Date() }, order: { number } },
          { populate: ['order.items'] },
        )
      : null;
  if (!cart?.order) {
    throw apiError(HttpStatus.NOT_FOUND, 'ORDER_NOT_FOUND', 'Order not found');
  }
  return cart.order;
}
