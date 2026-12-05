// The gift box API, called from the server only.
import type { Locale } from '../i18n/config';
import { TOKEN_HEADER } from './change';
import { apiRequest, readJson } from './request';

// These copy the API's response shapes (apps/api/src/cart/dto/responses.ts).
export type LineProblem = 'NOT_SOLD' | 'WRAP_NOT_SOLD' | 'SOLD_OUT' | 'NOT_ENOUGH_STOCK';

export interface CartLine {
  id: number;
  slug: string;
  sku: string;
  name: string;
  variantName: string | null;
  image: { path: string; alt: string } | null;
  priceFils: number;
  wrap: { slug: string; name: string; priceFils: number } | null;
  message: string | null;
  quantity: number;
  totalFils: number;
  problem: LineProblem | null;
}

export interface Cart {
  items: CartLine[];
  count: number;
  totalFils: number;
}

export const EMPTY_CART: Cart = { items: [], count: 0, totalFils: 0 };

export async function getCart(token: string, locale: Locale, timeoutMs?: number): Promise<Cart> {
  const response = await apiRequest(`/cart?lang=${locale}`, {
    headers: { [TOKEN_HEADER]: token },
    timeoutMs,
  });
  return readJson<Cart>(response);
}
