import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';
import type { Lang } from '../catalog/dto/lang.query.js';
import type { OrderResponse } from './dto/responses.js';
import { findOrderOfBox } from './find-order-of-box.js';
import { toOrder } from './to-response.js';

@Injectable()
export class OrdersService {
  constructor(private readonly em: EntityManager) {}

  async find(token: string | undefined, number: string, lang: Lang): Promise<OrderResponse> {
    return toOrder(await findOrderOfBox(this.em, token, number), lang);
  }
}
