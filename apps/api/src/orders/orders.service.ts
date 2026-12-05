import { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { findCart } from '../cart/find-cart.js';
import type { Lang } from '../catalog/dto/lang.query.js';
import { apiError } from '../common/api-error.js';
import { PAYMENTS, type Payments } from '../payments/payment-gateway.js';
import type { OrderViewResponse, TrackedOrderResponse } from './dto/responses.js';
import type { TrackBody } from './dto/track.body.js';
import { Order } from './entities/index.js';
import { findOrderOfBox } from './find-order-of-box.js';
import { trackOrder } from './track-order.js';
import { viewOrder } from './view-order.js';

@Injectable()
export class OrdersService {
  constructor(
    private readonly em: EntityManager,
    @Inject(PAYMENTS) private readonly payments: Payments | null,
  ) {}

  async find(token: string | undefined, number: string, lang: Lang): Promise<OrderViewResponse> {
    const order = await findOrderOfBox(this.em, token, number);
    return viewOrder(this.em, order, lang, this.payments !== null);
  }

  /** The number of the order this box became, for a browser that missed the answer. */
  async latest(token: string | undefined): Promise<{ number: string }> {
    const cart = await findCart(this.em, token, { orderedToo: true });
    if (!cart?.order) {
      throw apiError(HttpStatus.NOT_FOUND, 'ORDER_NOT_FOUND', 'Order not found');
    }
    const { number } = await this.em.findOneOrFail(Order, cart.order.id);
    return { number };
  }

  track(body: TrackBody, lang: Lang): Promise<TrackedOrderResponse> {
    return trackOrder(this.em, body, lang, this.payments !== null);
  }
}
