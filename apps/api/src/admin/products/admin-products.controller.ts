import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { LangQuery } from '../../catalog/dto/lang.query.js';
import { NoBodyGuard } from '../../common/no-body.guard.js';
import { AdminProductsService } from './admin-products.service.js';
import { ListAdminProductsQuery } from './dto/list-products.query.js';
import { ChangeProductBody, CreateProductBody } from './dto/product-details.body.js';
import type { AdminProductListResponse, AdminProductResponse } from './dto/responses.js';
import { ChangeStockBody, ChangeVariantBody, NewVariantBody } from './dto/variant.body.js';

/**
 * Under /admin, so that the guard of ADR 0015 acts on every address here: reading is for
 * both roles, every change is for `ADMIN`.
 */
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly products: AdminProductsService) {}

  @Get()
  list(@Query() query: ListAdminProductsQuery): Promise<AdminProductListResponse> {
    return this.products.list(query);
  }

  @Get(':slug')
  find(@Param('slug') slug: string, @Query() { lang }: LangQuery): Promise<AdminProductResponse> {
    return this.products.find(slug, lang);
  }

  @Post()
  create(
    @Body() body: CreateProductBody,
    @Query() { lang }: LangQuery,
  ): Promise<AdminProductResponse> {
    return this.products.create(body, lang);
  }

  @Patch(':slug')
  change(
    @Param('slug') slug: string,
    @Body() body: ChangeProductBody,
    @Query() { lang }: LangQuery,
  ): Promise<AdminProductResponse> {
    return this.products.change(slug, body, lang);
  }

  @Post(':slug/show')
  @HttpCode(200)
  @UseGuards(NoBodyGuard)
  show(@Param('slug') slug: string, @Query() { lang }: LangQuery): Promise<AdminProductResponse> {
    return this.products.setVisible(slug, true, lang);
  }

  @Post(':slug/hide')
  @HttpCode(200)
  @UseGuards(NoBodyGuard)
  hide(@Param('slug') slug: string, @Query() { lang }: LangQuery): Promise<AdminProductResponse> {
    return this.products.setVisible(slug, false, lang);
  }

  @Post(':slug/variants')
  addVariant(
    @Param('slug') slug: string,
    @Body() body: NewVariantBody,
    @Query() { lang }: LangQuery,
  ): Promise<AdminProductResponse> {
    return this.products.addVariant(slug, body, lang);
  }

  @Patch(':slug/variants/:sku')
  changeVariant(
    @Param('slug') slug: string,
    @Param('sku') sku: string,
    @Body() body: ChangeVariantBody,
    @Query() { lang }: LangQuery,
  ): Promise<AdminProductResponse> {
    return this.products.changeVariant(slug, sku, body, lang);
  }

  @Post(':slug/variants/:sku/stock')
  @HttpCode(200)
  changeStock(
    @Param('slug') slug: string,
    @Param('sku') sku: string,
    @Body() { change }: ChangeStockBody,
    @Query() { lang }: LangQuery,
  ): Promise<AdminProductResponse> {
    return this.products.changeStock(slug, sku, change, lang);
  }
}
