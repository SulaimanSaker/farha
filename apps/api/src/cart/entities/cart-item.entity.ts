import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from '../../catalog/entities/common-properties.js';
import { GiftWrap } from '../../catalog/entities/gift-wrap.entity.js';
import { ProductVariant } from '../../catalog/entities/product-variant.entity.js';
import { MAX_MESSAGE_CHARACTERS, MAX_QUANTITY_PER_LINE } from '../cart-limits.js';
import { Cart } from './cart.entity.js';

// One line of a gift box. It holds no price: prices are read when they are needed.
const CartItemSchema = defineEntity({
  name: 'CartItem',
  properties: {
    ...commonProperties(),
    cart: () => p.manyToOne(Cart).deleteRule('cascade').index(),
    variant: () => p.manyToOne(ProductVariant).deleteRule('cascade'),
    // A wrap in a gift box cannot be deleted, only made inactive.
    wrap: () => p.manyToOne(GiftWrap).nullable().deleteRule('restrict'),
    cardMessage: p.string().length(MAX_MESSAGE_CHARACTERS).nullable(),
    quantity: p.integer().check(`quantity between 1 and ${MAX_QUANTITY_PER_LINE}`),
  },
});

export class CartItem extends CartItemSchema.class {}
CartItemSchema.setClass(CartItem);
