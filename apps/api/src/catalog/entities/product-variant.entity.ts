import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from './common-properties.js';
import { Product } from './product.entity.js';

const ProductVariantSchema = defineEntity({
  name: 'ProductVariant',
  properties: {
    ...commonProperties(),
    product: () => p.manyToOne(Product).deleteRule('cascade').index(),
    sku: p.string().unique(),
    nameEn: p.string(),
    nameAr: p.string(),
    colorHex: p.string().length(7).nullable(),
    stock: p.integer().check('stock >= 0'),
  },
});

export class ProductVariant extends ProductVariantSchema.class {}
ProductVariantSchema.setClass(ProductVariant);
