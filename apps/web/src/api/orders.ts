// Reading an order and asking about its payment, from the server only.
import type { Locale } from '../i18n/config';
import { sendChange, TOKEN_HEADER } from './change';
import { apiRequest, readJson } from './request';

// These copy the API's response shapes (apps/api/src/orders/dto/responses.ts).
export interface OrderLine {
  slug: string;
  name: string;
  variantName: string | null;
  priceFils: number;
  wrap: { name: string; priceFils: number } | null;
  message: string | null;
  quantity: number;
  totalFils: number;
}

export interface Order {
  number: string;
  status: 'placed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  paymentStatus: 'unpaid' | 'paid' | 'refunded';
  placedAt: string;
  holdExpiresAt: string;
  totalFils: number;
  items: OrderLine[];
}

/** An order as its page reads it, with what can be done about paying. */
export interface OrderView extends Order {
  payment: 'ready' | 'unavailable' | 'refunding' | 'review' | 'none';
}

// These requests wait while the API asks Stripe, which can take far longer than the rest.
export const PAYMENT_TIMEOUT_MS = 20_000;

// The same as the API's, so that nothing else is ever put into the address.
const ORDER_NUMBER = /^FR-[0-9A-HJKMNP-TV-Z]{10}$/;

export const isOrderNumber = (value: string): boolean => ORDER_NUMBER.test(value);

/** Null when there is no such order for this gift box. */
export async function getOrder(
  number: string,
  token: string,
  locale: Locale,
): Promise<OrderView | null> {
  if (!isOrderNumber(number)) return null;
  const response = await apiRequest(`/orders/${number}?lang=${locale}`, {
    headers: { [TOKEN_HEADER]: token },
  });
  return response.status === 404 ? null : readJson<OrderView>(response);
}

/**
 * Has the API ask Stripe how the payment went, for a shopper who has just come back.
 * Null when it could not, so that the page can still show the order and say so.
 */
export async function checkPayment(
  number: string,
  token: string,
  locale: Locale,
  visitor: string | null,
): Promise<OrderView | null> {
  if (!isOrderNumber(number)) return null;
  const result = await sendChange<OrderView>({
    method: 'POST',
    path: `/orders/${number}/payment-check`,
    locale,
    token,
    visitor,
    timeoutMs: PAYMENT_TIMEOUT_MS,
  });
  return result.ok ? result.body : null;
}

// The API's answer to tracking (apps/api/src/orders/dto/responses.ts).
export interface TrackedOrder {
  number: string;
  status: Order['status'];
  payment: Order['paymentStatus'] | 'refunding' | 'review';
  payable: boolean;
  totalFils: number;
  items: Pick<OrderLine, 'name' | 'variantName' | 'wrap' | 'quantity' | 'totalFils'>[];
}

/** The number of the order this box became, or null when it became none. */
export async function getLatestOrderNumber(
  token: string,
  timeoutMs: number,
): Promise<string | null> {
  const response = await apiRequest('/orders/latest', {
    headers: { [TOKEN_HEADER]: token },
    timeoutMs,
  });
  if (response.status === 404) return null;
  const { number } = await readJson<{ number: string }>(response);
  // It becomes part of an address.
  return isOrderNumber(number) ? number : null;
}
