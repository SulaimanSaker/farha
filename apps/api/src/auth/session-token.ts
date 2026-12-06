// The secret that stands for one staff session.
import { createHash, randomBytes } from 'node:crypto';

// A header, never part of an address, so that the token does not end up in logs.
export const STAFF_TOKEN_HEADER = 'x-staff-token';

// 256 random bits in base64url.
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const newSessionToken = (): string => randomBytes(32).toString('base64url');

// A fast hash is enough: the token is random, so it cannot be guessed from the hash.
export const hashSessionToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export const isSessionToken = (value: string): boolean => TOKEN.test(value);
