import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from '../../catalog/entities/common-properties.js';
import { ProductVariant } from '../../catalog/entities/product-variant.entity.js';
import { MAX_MESSAGE_CHARACTERS, MAX_QUANTITY_PER_LINE } from '../../cart/cart-limits.js';
import { Order } from './order.entity.js';

// One line of an order. Names and prices are copies, so that later changes to the shop do
// not change what was ordered.
const OrderItemSchema = defineEntity({
  name: 'OrderItem',
  properties: {
    ...commonProperties(),
    order: () => p.manyToOne(Order).deleteRule('cascade').index(),
    // Only to give the stock back. A variant deleted since has none to give back to.
    variant: () => p.manyToOne(ProductVariant).nullable().deleteRule('set null'),
    productSlug: p.string(),
    sku: p.string(),
    nameEn: p.string(),
    nameAr: p.string(),
    // Empty when the gift came in one variant only.
    variantNameEn: p.string().nullable(),
    variantNameAr: p.string().nullable(),
    priceFils: p.integer().check('price_fils >= 0'),
    wrapNameEn: p.string().nullable(),
    wrapNameAr: p.string().nullable(),
    wrapPriceFils: p.integer().check('wrap_price_fils >= 0'),
    cardMessage: p.string().length(MAX_MESSAGE_CHARACTERS).nullable(),
    quantity: p.integer().check(`quantity between 1 and ${MAX_QUANTITY_PER_LINE}`),
  },
});

export class OrderItem extends OrderItemSchema.class {}
OrderItemSchema.setClass(OrderItem);
