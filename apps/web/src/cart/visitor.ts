import { isIP } from 'node:net';

/**
 * The visitor's address, or null when we cannot vouch for one. A browser may send any
 * X-Forwarded-For it likes, and Next.js keeps it. Only behind a proxy of our own is the
 * last entry known to be what that proxy saw.
 */
export function visitorAddress(forwardedFor: string | null, behindProxy: boolean): string | null {
  if (!behindProxy) return null;
  const last = forwardedFor?.split(',').at(-1)?.trim() ?? '';
  return isIP(last) ? last : null;
}
