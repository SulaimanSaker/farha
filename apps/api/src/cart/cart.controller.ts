import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { LangQuery } from '../catalog/dto/lang.query.js';
import { RateLimitGuard } from '../common/rate-limit.guard.js';
import { CartService } from './cart.service.js';
import { AddItemBody } from './dto/add-item.body.js';
import type { CartResponse } from './dto/responses.js';
import { UpdateItemBody } from './dto/update-item.body.js';

// A header, never part of an address, so that the token does not end up in logs.
const TOKEN_HEADER = 'x-cart-token';

@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  view(
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Query() { lang }: LangQuery,
  ): Promise<CartResponse> {
    return this.cart.view(token, lang);
  }

  /** The response carries the token in a header when this request made the box. */
  @Post('items')
  @UseGuards(RateLimitGuard)
  async add(
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Query() { lang }: LangQuery,
    @Body() body: AddItemBody,
    @Res({ passthrough: true }) response: { setHeader(name: string, value: string): void },
  ): Promise<CartResponse> {
    const { cart, newToken } = await this.cart.addItem(token, body, lang);
    if (newToken) response.setHeader(TOKEN_HEADER, newToken);
    return cart;
  }

  @Patch('items/:id')
  @UseGuards(RateLimitGuard)
  update(
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Param('id') id: string,
    @Query() { lang }: LangQuery,
    @Body() { quantity }: UpdateItemBody,
  ): Promise<CartResponse> {
    return this.cart.updateItem(token, id, quantity, lang);
  }

  @Delete('items/:id')
  @UseGuards(RateLimitGuard)
  remove(
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Param('id') id: string,
    @Query() { lang }: LangQuery,
  ): Promise<CartResponse> {
    return this.cart.removeItem(token, id, lang);
  }
}
