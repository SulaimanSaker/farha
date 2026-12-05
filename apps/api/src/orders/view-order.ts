// An order as its page shows it: the order, and what can be done about paying for it.
import type { EntityManager } from '@mikro-orm/postgresql';
import type { Lang } from '../catalog/dto/lang.query.js';
import { Payment } from '../payments/entities/index.js';
import type { PaymentState } from '../payments/payment-states.js';
import type { OrderViewResponse, PaymentStep } from './dto/responses.js';
import type { Order } from './entities/index.js';
import { isUnpaid } from './is-unpaid.js';
import { toOrder } from './to-response.js';

export async function viewOrder(
  em: EntityManager,
  order: Order,
  lang: Lang,
  paymentsOn: boolean,
): Promise<OrderViewResponse> {
  const payment = await em.findOne(Payment, { order });
  return {
    ...toOrder(order, lang),
    payment: paymentStep(order, payment?.state ?? null, paymentsOn),
  };
}

/** `ready` is what can be paid now. */
export function paymentStep(
  order: Order,
  page: PaymentState | null,
  paymentsOn: boolean,
): PaymentStep {
  if (page === 'refund_due') return 'refunding';
  if (page === 'mismatch') return 'review';
  // The same orders that "pay" accepts: it gives the saved page only while it is open.
  const payable =
    isUnpaid(order) && order.holdExpiresAt > new Date() && (page === null || page === 'open');
  if (!payable) return 'none';
  return paymentsOn ? 'ready' : 'unavailable';
}
