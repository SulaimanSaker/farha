// Server only.
import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';
import { type Cart, EMPTY_CART, getCart } from '../api/cart';
import type { Locale } from '../i18n/config';
import { readBoxToken } from './token';

// The header is on every page, so a slow API must not hold them up for long.
const TIMEOUT_MS = 3000;

/**
 * The visitor's gift box, or null when it could not be loaded. Asked once per request, for
 * both the header and the page. A visitor with no box costs no call to the API.
 */
export const loadBox = cache(async (locale: Locale): Promise<Cart | null> => {
  const token = await readBoxToken();
  if (!token) return EMPTY_CART;
  try {
    const cart = await getCart(token, locale, TIMEOUT_MS);
    if (!Array.isArray(cart.items)) throw new Error('The API sent no gift box');
    return cart;
  } catch (error) {
    unstable_rethrow(error);
    console.error('The gift box could not load:', error);
    return null;
  }
});
