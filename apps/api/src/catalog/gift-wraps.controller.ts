import { Controller, Get, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import { LangQuery } from './dto/lang.query.js';
import type { GiftWrapResponse } from './dto/responses.js';

@Controller('gift-wraps')
export class GiftWrapsController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@Query() query: LangQuery): Promise<GiftWrapResponse[]> {
    return this.catalog.listGiftWraps(query.lang);
  }
}
