import { defineEntity, p } from '@mikro-orm/core';
import { Product } from './product.entity.js';
import { Tag } from './tag.entity.js';

// The join table is declared so that it can be indexed by tag, for filtering the shop.
const ProductTagSchema = defineEntity({
  name: 'ProductTag',
  tableName: 'product_tags',
  properties: {
    product: () => p.manyToOne(Product).primary().deleteRule('cascade'),
    tag: () => p.manyToOne(Tag).primary().deleteRule('cascade').index(),
  },
});

export class ProductTag extends ProductTagSchema.class {}
ProductTagSchema.setClass(ProductTag);
