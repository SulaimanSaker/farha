import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from './common-properties.js';

export const TAG_TYPES = ['recipient', 'occasion', 'mood'] as const;
export type TagType = (typeof TAG_TYPES)[number];

const TagSchema = defineEntity({
  name: 'Tag',
  properties: {
    ...commonProperties(),
    type: p.enum(TAG_TYPES),
    slug: p.string(),
    nameEn: p.string(),
    nameAr: p.string(),
  },
  uniques: [{ properties: ['type', 'slug'] }],
});

export class Tag extends TagSchema.class {}
TagSchema.setClass(Tag);
