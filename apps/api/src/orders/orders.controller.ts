import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CART_TOKEN_HEADER } from '../cart/cart-token.js';
import { LangQuery } from '../catalog/dto/lang.query.js';
import { RateLimitGuard } from '../common/rate-limit.guard.js';
import type { OrderViewResponse, TrackedOrderResponse } from './dto/responses.js';
import { TrackBody } from './dto/track.body.js';
import { OrdersService } from './orders.service.js';

// Few, because each is a guess at somebody's order number and email.
const TRACK_LIMIT = { ttl: 60_000, limit: 10 };

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  // Before ':number', which would take "latest" for a number.
  @Get('latest')
  latest(@Headers(CART_TOKEN_HEADER) token: string | undefined): Promise<{ number: string }> {
    return this.orders.latest(token);
  }

  /** Posted, so that neither value is ever in an address. */
  @Post('track')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @Throttle({ default: TRACK_LIMIT })
  track(@Query() { lang }: LangQuery, @Body() body: TrackBody): Promise<TrackedOrderResponse> {
    return this.orders.track(body, lang);
  }

  @Get(':number')
  find(
    @Headers(CART_TOKEN_HEADER) token: string | undefined,
    @Param('number') number: string,
    @Query() { lang }: LangQuery,
  ): Promise<OrderViewResponse> {
    return this.orders.find(token, number, lang);
  }
}
