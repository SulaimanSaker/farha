import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from './common-properties.js';
import { ProductVariant } from './product-variant.entity.js';
import { Product } from './product.entity.js';

const ProductImageSchema = defineEntity({
  name: 'ProductImage',
  properties: {
    ...commonProperties(),
    product: () => p.manyToOne(Product).deleteRule('cascade'),
    variant: () => p.manyToOne(ProductVariant).deleteRule('set null').nullable().index(),
    path: p.string(),
    altEn: p.string(),
    altAr: p.string(),
    position: p.integer().check('position >= 0'),
  },
  uniques: [{ properties: ['product', 'position'] }],
});

export class ProductImage extends ProductImageSchema.class {}
ProductImageSchema.setClass(ProductImage);
