import { EntityManager } from '@mikro-orm/postgresql';
import { Inject, Injectable } from '@nestjs/common';
import type { Lang } from '../catalog/dto/lang.query.js';
import { PAYMENTS, type Payments } from '../payments/payment-gateway.js';
import type { OrderViewResponse } from './dto/responses.js';
import { findOrderOfBox } from './find-order-of-box.js';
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
}
