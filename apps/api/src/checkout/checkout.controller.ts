import { Body, Controller, Headers, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CART_TOKEN_HEADER } from '../cart/cart-token.js';
import { LangQuery } from '../catalog/dto/lang.query.js';
import { RateLimitGuard } from '../common/rate-limit.guard.js';
import type { OrderResponse } from '../orders/dto/responses.js';
import { CheckoutService } from './checkout.service.js';
import { CheckoutBody } from './dto/checkout.body.js';

// Fewer than other changes, because each success holds stock.
const CHECKOUT_LIMIT = { ttl: 60_000, limit: 20 };

@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post()
  @UseGuards(RateLimitGuard)
  @Throttle({ default: CHECKOUT_LIMIT })
  checkout(
    @Headers(CART_TOKEN_HEADER) token: string | undefined,
    @Query() { lang }: LangQuery,
    @Body() body: CheckoutBody,
  ): Promise<OrderResponse> {
    return this.checkoutService.checkout(token, body, lang);
  }
}
