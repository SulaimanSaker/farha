import { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus, Injectable } from '@nestjs/common';
import { hashCartToken, isCartToken } from '../cart/cart-token.js';
import { Cart } from '../cart/entities/index.js';
import type { Lang } from '../catalog/dto/lang.query.js';
import { apiError } from '../common/api-error.js';
import type { OrderResponse } from './dto/responses.js';
import { isOrderNumber } from './order-number.js';
import { toOrder } from './to-response.js';

@Injectable()
export class OrdersService {
  constructor(private readonly em: EntityManager) {}

  /**
   * Only for the box that made the order. A missing, wrong or expired token answers like
   * a missing order, so that numbers cannot be tried out.
   */
  async find(token: string | undefined, number: string, lang: Lang): Promise<OrderResponse> {
    const cart =
      token && isCartToken(token) && isOrderNumber(number)
        ? await this.em.findOne(
            Cart,
            { tokenHash: hashCartToken(token), expiresAt: { $gt: new Date() }, order: { number } },
            { populate: ['order.items'] },
          )
        : null;
    if (!cart?.order) {
      throw apiError(HttpStatus.NOT_FOUND, 'ORDER_NOT_FOUND', 'Order not found');
    }
    return toOrder(cart.order, lang);
  }
}
