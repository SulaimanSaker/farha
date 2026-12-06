// Turns an order, with its items loaded, into what the dashboard shows. This is the one
// place where `DEMO` is given less: nothing else decides what is hidden.
import type { Lang } from '../../catalog/dto/lang.query.js';
import type { StaffRole } from '../../auth/auth-limits.js';
import type { Order } from '../../orders/entities/index.js';
import { moneyOf } from '../../orders/track-order.js';
import type { PaymentState } from '../../payments/payment-states.js';
import { toOrder } from '../../orders/to-response.js';
import type { AdminOrderResponse, AdminOrderSummary } from './dto/responses.js';
import { maskOptional } from './mask.js';
import { canCancel, nextStatus } from './order-steps.js';

/** Payments that wait for a person: one that does not match, and a refund not yet sent. */
export const ATTENTION_STATES: PaymentState[] = ['mismatch', 'refund_due'];

/** Only an admin sees the real values. Any other role, or none, gets the masked ones. */
export const isMasked = (role: StaffRole): boolean => role !== 'ADMIN';

const needsPerson = (page: PaymentState | null): boolean =>
  page !== null && ATTENTION_STATES.includes(page);

export function toSummary(
  order: Order,
  page: PaymentState | null,
  role: StaffRole,
): AdminOrderSummary {
  return {
    number: order.number,
    placedAt: order.createdAt.toISOString(),
    customer: isMasked(role) ? maskOptional(order.senderName) : (order.senderName ?? null),
    totalFils: order.totalFils,
    status: order.status,
    payment: moneyOf(order, page),
    needsPerson: needsPerson(page),
  };
}

export function toAdminOrder(
  order: Order,
  page: PaymentState | null,
  lang: Lang,
  role: StaffRole,
): AdminOrderResponse {
  const masked = isMasked(role);
  const { items } = toOrder(order, lang);
  return {
    number: order.number,
    placedAt: order.createdAt.toISOString(),
    status: order.status,
    payment: moneyOf(order, page),
    needsPerson: needsPerson(page),
    totalFils: order.totalFils,
    masked,
    erased: order.senderName === null,
    // Named one by one, so that a field added to an order is not shown by itself.
    customer: {
      senderName: masked ? maskOptional(order.senderName) : (order.senderName ?? null),
      senderEmail: masked ? maskOptional(order.senderEmail) : (order.senderEmail ?? null),
      recipientName: masked ? maskOptional(order.recipientName) : (order.recipientName ?? null),
      emirate: order.emirate ?? null,
      address: masked ? null : (order.address ?? null),
    },
    items: masked ? items.map((item) => ({ ...item, message: null })) : items,
    next: nextStatus(order.status, order.paymentStatus),
    canCancel: canCancel(order.status),
  };
}
