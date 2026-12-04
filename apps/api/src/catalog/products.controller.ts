import { Controller, Get, Param, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import { LangQuery } from './dto/lang.query.js';
import { ListProductsQuery } from './dto/list-products.query.js';
import type { ProductListResponse, ProductResponse } from './dto/responses.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@Query() query: ListProductsQuery): Promise<ProductListResponse> {
    return this.catalog.listProducts(query);
  }

  @Get(':slug')
  find(@Param('slug') slug: string, @Query() query: LangQuery): Promise<ProductResponse> {
    return this.catalog.findProduct(slug, query.lang);
  }
}
