import { defineEntity, p } from '@mikro-orm/core';
import { buildSearchText, refreshSearchText } from '../search-text.js';
import { commonProperties } from './common-properties.js';
import { ProductImage } from './product-image.entity.js';
import { ProductTag } from './product-tag.entity.js';
import { ProductVariant } from './product-variant.entity.js';
import { Tag } from './tag.entity.js';

const ProductSchema = defineEntity({
  name: 'Product',
  properties: {
    ...commonProperties(),
    slug: p.string().unique(),
    nameEn: p.string(),
    nameAr: p.string(),
    descriptionEn: p.text(),
    descriptionAr: p.text(),
    priceFils: p.integer().check('price_fils > 0').index(),
    isActive: p.boolean().default(true),
    // Made from the names and descriptions, for search. nativeUpdate would skip this.
    searchText: p.text().default('').onCreate(buildSearchText).onUpdate(refreshSearchText),
    // Every product needs at least one variant, because stock lives on variants.
    // The database cannot express that, so the code that creates products must.
    variants: () => p.oneToMany(ProductVariant).mappedBy('product'),
    images: () => p.oneToMany(ProductImage).mappedBy('product'),
    tags: () => p.manyToMany(Tag).pivotEntity(() => ProductTag),
  },
});

export class Product extends ProductSchema.class {}
ProductSchema.setClass(Product);
