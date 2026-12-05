// Everything the shop asks of Stripe. Tests put a stand-in here, so none of them calls it.
import type { Lang } from '../catalog/dto/lang.query.js';
import type { SessionState } from './session-state.js';

export interface NewSession {
  orderNumber: string;
  /** The language of the page. */
  lang: Lang;
  lines: { name: string; unitFils: number; quantity: number }[];
  expiresAt: Date;
  successUrl: string;
  cancelUrl: string;
}

export interface PaymentGateway {
  createSession(session: NewSession): Promise<SessionState>;
  findSession(id: string): Promise<SessionState>;
  /** Closes an open page, so that nobody can pay on it. Fails if it is no longer open. */
  expireSession(id: string): Promise<SessionState>;
  /** Sends the whole payment back. Succeeds if it was already sent back. */
  refund(paymentIntentId: string): Promise<void>;
}

/**
 * A failed request to Stripe. Stripe's own message is left behind, because it can quote
 * what was sent, keys included.
 */
export class GatewayError extends Error {
  constructor(readonly code: string) {
    super('A request to Stripe failed');
  }
}

/** Where the payment settings are injected. Null when there are no Stripe keys. */
export const PAYMENTS = Symbol('payments');

export interface Payments {
  gateway: PaymentGateway;
  webhookSecret: string;
  webUrl: string;
}
