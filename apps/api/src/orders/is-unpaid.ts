import type { Order } from './entities/index.js';

/** Placed, not paid for, and its stock still set aside. */
export const isUnpaid = (order: Order): boolean =>
  order.status === 'placed' && order.paymentStatus === 'unpaid' && !order.stockReleasedAt;
