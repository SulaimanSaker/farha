import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from './common-properties.js';

const GiftWrapSchema = defineEntity({
  name: 'GiftWrap',
  properties: {
    ...commonProperties(),
    slug: p.string().unique(),
    nameEn: p.string(),
    nameAr: p.string(),
    priceFils: p.integer().check('price_fils >= 0'),
    isActive: p.boolean().default(true),
  },
});

export class GiftWrap extends GiftWrapSchema.class {}
GiftWrapSchema.setClass(GiftWrap);
