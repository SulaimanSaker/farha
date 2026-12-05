import { Module } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import { GiftWrapsController } from './gift-wraps.controller.js';
import { ProductsController } from './products.controller.js';
import { TagsController } from './tags.controller.js';

@Module({
  controllers: [GiftWrapsController, ProductsController, TagsController],
  providers: [CatalogService],
})
export class CatalogModule {}
