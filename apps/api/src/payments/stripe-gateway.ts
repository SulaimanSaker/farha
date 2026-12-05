import Stripe from 'stripe';
import { GatewayError, type NewSession, type PaymentGateway } from './payment-gateway.js';
import { CURRENCY } from './payment-limits.js';
import { type SessionState, toSessionState } from './session-state.js';

// A shopper waits for these requests, so a silent Stripe is given up on early.
const TIMEOUT_MS = 8000;

/** Where Stripe is. Only tests point it elsewhere. */
export type StripeAddress = Pick<Stripe.StripeConfig, 'host' | 'port' | 'protocol'>;

export class StripeGateway implements PaymentGateway {
  private readonly stripe: Stripe;

  constructor(secretKey: string, address: StripeAddress = {}) {
    this.stripe = new Stripe(secretKey, {
      timeout: TIMEOUT_MS,
      maxNetworkRetries: 1,
      telemetry: false,
      ...address,
    });
  }

  /** Stripe is given what is bought and the order number, and nothing about people. */
  createSession(session: NewSession): Promise<SessionState> {
    const { orderNumber, lang, lines, expiresAt, successUrl, cancelUrl } = session;
    return this.session(() =>
      this.stripe.checkout.sessions.create({
        mode: 'payment',
        // Cards only, so that a payment is known at once. Link would offer to save them.
        allowed_payment_method_types: ['card'],
        wallet_options: { link: { display: 'never' } },
        // The shopper pays in dirhams, not in a converted currency.
        adaptive_pricing: { enabled: false },
        locale: lang,
        client_reference_id: orderNumber,
        payment_intent_data: { description: `Order ${orderNumber}` },
        line_items: lines.map((line) => ({
          price_data: {
            currency: CURRENCY,
            unit_amount: line.unitFils,
            product_data: { name: line.name },
          },
          quantity: line.quantity,
        })),
        expires_at: Math.floor(expiresAt.getTime() / 1000),
        success_url: successUrl,
        cancel_url: cancelUrl,
      }),
    );
  }

  findSession(id: string): Promise<SessionState> {
    return this.session(() => this.stripe.checkout.sessions.retrieve(id));
  }

  expireSession(id: string): Promise<SessionState> {
    return this.session(() => this.stripe.checkout.sessions.expire(id));
  }

  async refund(paymentIntentId: string): Promise<void> {
    try {
      const refund = await this.stripe.refunds.create({ payment_intent: paymentIntentId });
      if (refund.status === 'failed' || refund.status === 'canceled') {
        throw new GatewayError(`refund_${refund.status}`);
      }
    } catch (error) {
      const failure = toGatewayError(error);
      if (failure.code !== 'charge_already_refunded') throw failure;
    }
  }

  private async session(ask: () => Promise<Stripe.Checkout.Session>): Promise<SessionState> {
    try {
      return toSessionState(await ask());
    } catch (error) {
      throw toGatewayError(error);
    }
  }
}

function toGatewayError(error: unknown): GatewayError {
  if (error instanceof GatewayError) return error;
  const { code, type } = (error ?? {}) as { code?: unknown; type?: unknown };
  const known = [code, type].find((value) => typeof value === 'string');
  return new GatewayError(known ?? 'unknown');
}
