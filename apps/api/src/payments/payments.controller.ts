import {
  Controller,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  type RawBodyRequest,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { IncomingMessage } from 'node:http';
import { CART_TOKEN_HEADER } from '../cart/cart-token.js';
import { LangQuery } from '../catalog/dto/lang.query.js';
import { NoBodyGuard } from '../common/no-body.guard.js';
import { RateLimitGuard } from '../common/rate-limit.guard.js';
import type { OrderViewResponse } from '../orders/dto/responses.js';
import { PaymentsService } from './payments.service.js';

// Fewer than other changes, because each of these asks Stripe.
const PAYMENT_LIMIT = { ttl: 60_000, limit: 20 };

@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('orders/:number/pay')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, NoBodyGuard)
  @Throttle({ default: PAYMENT_LIMIT })
  pay(
    @Headers(CART_TOKEN_HEADER) token: string | undefined,
    @Param('number') number: string,
    @Query() { lang }: LangQuery,
  ): Promise<{ url: string }> {
    return this.payments.pay(token, number, lang);
  }

  @Post('orders/:number/payment-check')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, NoBodyGuard)
  @Throttle({ default: PAYMENT_LIMIT })
  check(
    @Headers(CART_TOKEN_HEADER) token: string | undefined,
    @Param('number') number: string,
    @Query() { lang }: LangQuery,
  ): Promise<OrderViewResponse> {
    return this.payments.check(token, number, lang);
  }

  /** Not rate limited: Stripe sends many at once, and the signature says who sent them. */
  @Post('payments/webhook')
  @HttpCode(200)
  async webhook(
    @Headers('stripe-signature') signature: string | undefined,
    @Req() request: RawBodyRequest<IncomingMessage>,
  ): Promise<{ received: true }> {
    await this.payments.receive(request.rawBody, signature);
    return { received: true };
  }
}
