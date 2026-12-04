import { Controller, Get, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import { LangQuery } from './dto/lang.query.js';
import type { TagsResponse } from './dto/responses.js';

@Controller('tags')
export class TagsController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@Query() query: LangQuery): Promise<TagsResponse> {
    return this.catalog.listTags(query.lang);
  }
}
