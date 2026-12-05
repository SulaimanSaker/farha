// Stripe for tests: keeps pages in memory and behaves as Stripe documents. It exists only
// here, and no test reaches the real one.
import {
  GatewayError,
  type NewSession,
  type PaymentGateway,
} from '../src/payments/payment-gateway.js';
import type { SessionState } from '../src/payments/session-state.js';

export class StripeStandIn implements PaymentGateway {
  private readonly pages = new Map<string, SessionState>();
  private made = 0;
  /** What was asked to be put on each page, by page id. */
  readonly asked = new Map<string, NewSession>();
  /** Every payment a refund was asked for, so that asking twice shows. */
  readonly refunds: string[] = [];
  /** While true, every request fails, as when Stripe cannot be reached. */
  unreachable = false;
  /** While true, only refunds fail. */
  refusingRefunds = false;
  /** While true, pages cannot be closed, though they can still be read. */
  refusingToClose = false;
  /** Run once, just before the next page is closed. */
  beforeClose: (() => Promise<unknown>) | null = null;
  /** Run before the next page is handed back, to change things while Stripe "answers". */
  beforeAnswer: (() => Promise<unknown>) | null = null;

  async createSession(session: NewSession): Promise<SessionState> {
    this.reach();
    this.made += 1;
    const id = `cs_test_${this.made}`;
    const total = session.lines.reduce((sum, line) => sum + line.unitFils * line.quantity, 0);
    this.asked.set(id, session);
    this.pages.set(id, {
      id,
      status: 'open',
      paid: false,
      amountTotal: total,
      currency: 'aed',
      paymentIntentId: null,
      url: `https://checkout.stripe.test/${id}`,
      // Stripe counts in whole seconds.
      expiresAt: new Date(Math.floor(session.expiresAt.getTime() / 1000) * 1000),
    });
    const page = this.page(id);
    await this.beforeAnswer?.();
    return page;
  }

  async findSession(id: string): Promise<SessionState> {
    this.reach();
    return this.page(id);
  }

  async expireSession(id: string): Promise<SessionState> {
    this.reach();
    const first = this.beforeClose;
    this.beforeClose = null;
    await first?.();
    if (this.refusingToClose) throw new GatewayError('rate_limit');
    if (this.page(id).status !== 'open') throw new GatewayError('not_open');
    this.change(id, { status: 'expired', url: null });
    return this.page(id);
  }

  async refund(paymentIntentId: string): Promise<void> {
    this.reach();
    if (this.refusingRefunds) throw new GatewayError('refund_failed');
    this.refunds.push(paymentIntentId);
  }

  /** The shopper pays on the page. */
  pay(id: string, change: Partial<SessionState> = {}): void {
    this.change(id, {
      status: 'complete',
      paid: true,
      url: null,
      paymentIntentId: `pi_${id}`,
      ...change,
    });
  }

  /** A page as it is now; a copy, so that later changes do not reach into it. */
  page(id: string): SessionState {
    const page = this.pages.get(id);
    if (!page) throw new GatewayError('resource_missing');
    return { ...page };
  }

  get count(): number {
    return this.pages.size;
  }

  private change(id: string, change: Partial<SessionState>): void {
    this.pages.set(id, { ...this.page(id), ...change });
  }

  private reach(): void {
    if (this.unreachable) throw new GatewayError('StripeConnectionError');
  }
}
