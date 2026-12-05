import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from '../../catalog/entities/common-properties.js';
import { Order } from '../../orders/entities/order.entity.js';

// A shopper's gift box.
const CartSchema = defineEntity({
  name: 'Cart',
  properties: {
    ...commonProperties(),
    // Only a hash, so that reading the database does not give access to anyone's box.
    tokenHash: p.string().length(64).unique(),
    expiresAt: p.datetime().index(),
    // Set at checkout: the box is then closed. Deleting a box never deletes its order.
    order: () => p.manyToOne(Order).nullable().unique().deleteRule('restrict'),
  },
});

export class Cart extends CartSchema.class {}
CartSchema.setClass(Cart);
