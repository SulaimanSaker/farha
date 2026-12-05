import { defineEntity, p } from '@mikro-orm/core';
import { LANGS } from '../../catalog/dto/lang.query.js';
import { commonProperties } from '../../catalog/entities/common-properties.js';
import {
  MAX_ADDRESS_CHARACTERS,
  MAX_EMAIL_CHARACTERS,
  MAX_NAME_CHARACTERS,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
} from '../order-limits.js';
import { OrderItem } from './order-item.entity.js';

const OrderSchema = defineEntity({
  name: 'Order',
  properties: {
    ...commonProperties(),
    // Orders older than a set age lose their personal data, so they are found by age.
    createdAt: p
      .datetime()
      .onCreate(() => new Date())
      .index(),
    number: p.string().length(13).unique(),
    language: p.enum(LANGS),
    // Personal data. Empty once erased.
    senderName: p.string().length(MAX_NAME_CHARACTERS).nullable(),
    senderEmail: p.string().length(MAX_EMAIL_CHARACTERS).nullable(),
    recipientName: p.string().length(MAX_NAME_CHARACTERS).nullable(),
    emirate: p.string().nullable(),
    address: p.string().length(MAX_ADDRESS_CHARACTERS).nullable(),
    totalFils: p.integer().check('total_fils >= 0'),
    status: p.enum(ORDER_STATUSES),
    paymentStatus: p.enum(PAYMENT_STATUSES),
    holdExpiresAt: p.datetime().index(),
    // Set in the same transaction that returns the stock, so it is returned only once.
    stockReleasedAt: p.datetime().nullable(),
    items: () => p.oneToMany(OrderItem).mappedBy('order'),
  },
});

export class Order extends OrderSchema.class {}
OrderSchema.setClass(Order);
