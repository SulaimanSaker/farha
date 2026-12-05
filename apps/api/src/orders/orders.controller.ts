import { Controller, Get, Headers, Param, Query } from '@nestjs/common';
import { CART_TOKEN_HEADER } from '../cart/cart-token.js';
import { LangQuery } from '../catalog/dto/lang.query.js';
import type { OrderViewResponse } from './dto/responses.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get(':number')
  find(
    @Headers(CART_TOKEN_HEADER) token: string | undefined,
    @Param('number') number: string,
    @Query() { lang }: LangQuery,
  ): Promise<OrderViewResponse> {
    return this.orders.find(token, number, lang);
  }
}
