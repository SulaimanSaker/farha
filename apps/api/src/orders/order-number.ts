// Order numbers are random, so that they cannot be guessed or counted.
import { randomBytes } from 'node:crypto';

// Digits and letters that cannot be mistaken for each other (no I, L, O or U). There are
// 32, so that every byte picks one of them equally often.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ORDER_NUMBER = /^FR-[0-9A-HJKMNP-TV-Z]{10}$/;

export const newOrderNumber = (): string =>
  `FR-${Array.from(randomBytes(10), (byte) => ALPHABET[byte % ALPHABET.length]).join('')}`;

export const isOrderNumber = (value: string): boolean => ORDER_NUMBER.test(value);
