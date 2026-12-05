// The gift box API, called from the server only.
import type { Locale } from '../i18n/config';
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

const TOKEN_HEADER = 'x-cart-token';

export const EMPTY_CART: Cart = { items: [], count: 0, totalFils: 0 };

export async function getCart(token: string, locale: Locale, timeoutMs?: number): Promise<Cart> {
  const response = await apiRequest(`/cart?lang=${locale}`, {
    headers: { [TOKEN_HEADER]: token },
    timeoutMs,
  });
  return readJson<Cart>(response);
}

export interface CartChange {
  method: 'POST' | 'PATCH' | 'DELETE';
  path: string;
  locale: Locale;
  token: string | null;
  /** The visitor's address, for the API's rate limit. Null when it is not known. */
  visitor: string | null;
  body?: object;
}

export type CartChangeResult =
  | { ok: true; cart: Cart; newToken: string | null }
  /** `code` is the API's, or UNAVAILABLE when it did not give one. */
  | { ok: false; code: string; fields: string[] };

const unavailable: CartChangeResult = { ok: false, code: 'UNAVAILABLE', fields: [] };

/** Never throws, so that a form can always say what happened and keep its input. */
export async function changeCart(change: CartChange): Promise<CartChangeResult> {
  const { method, path, locale, token, visitor, body } = change;
  try {
    const response = await apiRequest(`${path}?lang=${locale}`, {
      method,
      headers: {
        ...(token && { [TOKEN_HEADER]: token }),
        ...(visitor && { 'x-forwarded-for': visitor }),
        ...(body && { 'content-type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
    });
    const answer: unknown = await response.json();
    if (response.ok) {
      return { ok: true, cart: answer as Cart, newToken: response.headers.get(TOKEN_HEADER) };
    }
    const { code, errors } = answer as { code?: string; errors?: { field: string }[] };
    if (response.status >= 500 || !code) {
      // Never the request: it can hold a card message.
      console.error(`The API answered ${response.status} to a change of a gift box`);
      return unavailable;
    }
    return { ok: false, code, fields: errors?.map((error) => error.field) ?? [] };
  } catch (error) {
    console.error('A gift box could not be changed:', error);
    return unavailable;
  }
}
