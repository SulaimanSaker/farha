import { Module } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import { ProductsController } from './products.controller.js';
import { TagsController } from './tags.controller.js';

@Module({
  controllers: [ProductsController, TagsController],
  providers: [CatalogService],
})
export class CatalogModule {}
