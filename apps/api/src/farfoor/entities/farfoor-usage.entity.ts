import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from '../../catalog/entities/common-properties.js';

// How many messages Farfoor got on each day, and nothing about them or who sent them.
const FarfoorUsageSchema = defineEntity({
  name: 'FarfoorUsage',
  properties: {
    ...commonProperties(),
    day: p.date().unique(),
    messages: p.integer().check('messages > 0'),
  },
});

export class FarfoorUsage extends FarfoorUsageSchema.class {}
FarfoorUsageSchema.setClass(FarfoorUsage);
