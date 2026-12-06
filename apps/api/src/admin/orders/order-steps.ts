import type { OrderStatus, PaymentStatus } from '../../orders/order-limits.js';

const STEPS: OrderStatus[] = ['placed', 'packed', 'shipped', 'delivered'];

/**
 * The status the next step makes. Null when there is none: the order is delivered or
 * cancelled, or it is placed and not paid for yet (an unpaid order cannot be packed).
 */
export function nextStatus(status: OrderStatus, payment: PaymentStatus): OrderStatus | null {
  if (status === 'placed' && payment !== 'paid') return null;
  const index = STEPS.indexOf(status);
  return index === -1 ? null : (STEPS[index + 1] ?? null);
}

/** Before it is shipped. */
export const canCancel = (status: OrderStatus): boolean =>
  status === 'placed' || status === 'packed';
