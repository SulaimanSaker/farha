// The secret that gives access to one gift box.
import { createHash, randomBytes } from 'node:crypto';

// A header, never part of an address, so that the token does not end up in logs.
export const CART_TOKEN_HEADER = 'x-cart-token';

// 256 random bits in base64url.
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const newCartToken = (): string => randomBytes(32).toString('base64url');

// A fast hash is enough: the token is random, so it cannot be guessed from the hash.
export const hashCartToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export const isCartToken = (value: string): boolean => TOKEN.test(value);
