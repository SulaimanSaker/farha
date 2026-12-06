// Finding an order by its number and email, for a shopper without the browser that made it.
import type { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus } from '@nestjs/common';
import type { Lang } from '../catalog/dto/lang.query.js';
import { apiError } from '../common/api-error.js';
import { Payment } from '../payments/entities/index.js';
import type { PaymentState } from '../payments/payment-states.js';
import type { TrackedOrderResponse, TrackedPayment } from './dto/responses.js';
import type { TrackBody } from './dto/track.body.js';
import { Order } from './entities/index.js';
import { isOrderNumber } from './order-number.js';
import { toOrder } from './to-response.js';
import { paymentStep } from './view-order.js';

// What a copied text can bring along unseen, such as the marks of right-to-left text.
const UNSEEN = /\p{Cf}/gu;

/**
 * A wrong number and a wrong email give the same answer, so that neither can be found out.
 * Capitals do not matter in either.
 */
export async function trackOrder(
  em: EntityManager,
  { number, email }: TrackBody,
  lang: Lang,
  paymentsOn: boolean,
): Promise<TrackedOrderResponse> {
  const wanted = number.replace(UNSEEN, '').replace(/\s+/g, '').toUpperCase();
  const given = email.replace(UNSEEN, '').toLowerCase();
  const order = isOrderNumber(wanted) ? await em.findOne(Order, { number: wanted }) : null;
  // The email is compared here, never searched for. It is null once erased.
  if (!order || order.senderEmail?.toLowerCase() !== given) {
    throw apiError(HttpStatus.NOT_FOUND, 'ORDER_NOT_FOUND', 'Order not found');
  }
  // Only now, so that a wrong email costs the same work whatever the number.
  await em.populate(order, ['items']);
  const page = (await em.findOne(Payment, { order }))?.state ?? null;
  return toTracked(order, page, lang, paymentStep(order, page, paymentsOn) === 'ready');
}

function toTracked(
  order: Order,
  page: PaymentState | null,
  lang: Lang,
  payable: boolean,
): TrackedOrderResponse {
  const { status, totalFils, items } = toOrder(order, lang);
  return {
    number: order.number,
    status,
    payment: moneyOf(order, page),
    payable,
    totalFils,
    // Named one by one, so that a field added to an order's line is not shown by itself.
    items: items.map(({ name, variantName, wrap, quantity, totalFils }) => ({
      name,
      variantName,
      wrap,
      quantity,
      totalFils,
    })),
  };
}

/** What became of the money, in words a shopper or a member of staff can be told. */
export function moneyOf(order: Order, page: PaymentState | null): TrackedPayment {
  if (page === 'refund_due') return 'refunding';
  if (page === 'mismatch') return 'review';
  return order.paymentStatus;
}
