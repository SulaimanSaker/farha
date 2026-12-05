// Reading an order, from the server only.
import type { Locale } from '../i18n/config';
import { TOKEN_HEADER } from './change';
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
  paymentStatus: 'unpaid' | 'paid';
  placedAt: string;
  holdExpiresAt: string;
  totalFils: number;
  items: OrderLine[];
}

// The same as the API's, so that nothing else is ever put into the address.
const ORDER_NUMBER = /^FR-[0-9A-HJKMNP-TV-Z]{10}$/;

export const isOrderNumber = (value: string): boolean => ORDER_NUMBER.test(value);

/** Null when there is no such order for this gift box. */
export async function getOrder(
  number: string,
  token: string,
  locale: Locale,
): Promise<Order | null> {
  if (!isOrderNumber(number)) return null;
  const response = await apiRequest(`/orders/${number}?lang=${locale}`, {
    headers: { [TOKEN_HEADER]: token },
  });
  return response.status === 404 ? null : readJson<Order>(response);
}
