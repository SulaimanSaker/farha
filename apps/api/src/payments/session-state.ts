// What the shop needs to know about a Stripe Checkout Session, whether it came from a
// request of ours or from a message of Stripe's.
import type Stripe from 'stripe';

export interface SessionState {
  id: string;
  status: 'open' | 'complete' | 'expired';
  paid: boolean;
  amountTotal: number | null;
  currency: string | null;
  paymentIntentId: string | null;
  /** The page to pay on, while open. */
  url: string | null;
  expiresAt: Date;
}

export function toSessionState(session: Stripe.Checkout.Session): SessionState {
  const intent = session.payment_intent;
  return {
    id: session.id,
    status: session.status as SessionState['status'],
    paid: session.payment_status === 'paid',
    amountTotal: session.amount_total,
    currency: session.currency,
    paymentIntentId: typeof intent === 'string' ? intent : (intent?.id ?? null),
    url: session.url,
    expiresAt: new Date(session.expires_at * 1000),
  };
}
