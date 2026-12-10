import { Body, Controller, Headers, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import { CART_TOKEN_HEADER } from '../cart/cart-token.js';
import { LangQuery } from '../catalog/dto/lang.query.js';
import { CardMessageBody } from './dto/card-message.body.js';
import { MessagesBody } from './dto/messages.body.js';
import type { CardMessageResponse, FarfoorResponse } from './dto/responses.js';
import { FarfoorLimitGuard } from './farfoor-limit.guard.js';
import { FarfoorService } from './farfoor.service.js';

@Controller('farfoor')
export class FarfoorController {
  constructor(private readonly farfoor: FarfoorService) {}

  /** Posted, so that nothing typed is ever in an address. */
  @Post('messages')
  @HttpCode(200)
  @UseGuards(FarfoorLimitGuard)
  messages(
    @Headers(CART_TOKEN_HEADER) token: string | undefined,
    @Query() { lang }: LangQuery,
    @Body() { turns }: MessagesBody,
  ): Promise<FarfoorResponse> {
    return this.farfoor.chat(turns, lang, token);
  }

  /** Counts as a message, against the same limits. */
  @Post('card-message')
  @HttpCode(200)
  @UseGuards(FarfoorLimitGuard)
  cardMessage(
    @Headers(CART_TOKEN_HEADER) token: string | undefined,
    @Query() { lang }: LangQuery,
    @Body() body: CardMessageBody,
  ): Promise<CardMessageResponse> {
    return this.farfoor.cardMessage(body, lang, token);
  }
}
