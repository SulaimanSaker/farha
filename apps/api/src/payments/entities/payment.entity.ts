import { defineEntity, p } from '@mikro-orm/core';
import { commonProperties } from '../../catalog/entities/common-properties.js';
import { Order } from '../../orders/entities/order.entity.js';
import { PAYMENT_STATES } from '../payment-states.js';

// The one Stripe page made for an order, and what became of it. No card details.
const PaymentSchema = defineEntity({
  name: 'Payment',
  properties: {
    ...commonProperties(),
    // Unique: one page per order. An order with a payment is never deleted by accident.
    order: () => p.manyToOne(Order).unique().deleteRule('restrict'),
    sessionId: p.string().unique(),
    // Stripe's id for the money, known once paid. A refund is asked for with it.
    paymentIntentId: p.string().nullable(),
    amountFils: p.integer().check('amount_fils >= 0'),
    state: p.enum(PAYMENT_STATES).index(),
  },
});

export class Payment extends PaymentSchema.class {}
PaymentSchema.setClass(Payment);
