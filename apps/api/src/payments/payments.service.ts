import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import type { Lang } from '../catalog/dto/lang.query.js';
import { apiError } from '../common/api-error.js';
import { describeError } from '../common/describe-error.js';
import type { OrderResponse, OrderViewResponse } from '../orders/dto/responses.js';
import { Order } from '../orders/entities/index.js';
import { findOrderOfBox } from '../orders/find-order-of-box.js';
import { isUnpaid } from '../orders/is-unpaid.js';
import { toOrder } from '../orders/to-response.js';
import { viewOrder } from '../orders/view-order.js';
import { Payment } from './entities/index.js';
import { PAYMENTS, type Payments } from './payment-gateway.js';
import { HOLD_AFTER_SESSION_MINUTES, SESSION_MINUTES } from './payment-limits.js';
import { type SessionState, toSessionState } from './session-state.js';
import { settleSession, tryRefund } from './settle-session.js';

const MINUTE_MS = 60_000;
// The messages that say how a payment page ended. Others are accepted and ignored.
const SESSION_EVENTS = new Set(['checkout.session.completed', 'checkout.session.expired']);

const unavailable = () =>
  apiError(
    HttpStatus.SERVICE_UNAVAILABLE,
    'PAYMENT_UNAVAILABLE',
    'Payment is not available just now',
  );
const notPayable = () =>
  apiError(HttpStatus.CONFLICT, 'ORDER_NOT_PAYABLE', 'This order cannot be paid');

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly em: EntityManager,
    @Inject(PAYMENTS) private readonly payments: Payments | null,
  ) {}

  /**
   * The Stripe page to pay the order on. There is one page per order, and its address is
   * given out only once it is saved, so a page that was not saved can never be paid.
   */
  async pay(token: string | undefined, number: string, lang: Lang): Promise<{ url: string }> {
    const order = await findOrderOfBox(this.em, token, number);
    const { gateway, webUrl } = this.settings();
    if (!isUnpaid(order)) throw notPayable();

    const saved = await this.em.findOne(Payment, { order });
    if (saved) return this.reopen(saved);
    if (order.holdExpiresAt <= new Date()) throw notPayable();

    const back = `${webUrl}/${lang}/orders/${order.number}`;
    // Asked outside any transaction, so that nothing stays locked while Stripe answers.
    const made = await this.askStripe(() =>
      gateway.createSession({
        orderNumber: order.number,
        lang,
        lines: toLines(toOrder(order, lang)),
        expiresAt: new Date(Date.now() + SESSION_MINUTES * MINUTE_MS),
        successUrl: `${back}?payment=return`,
        cancelUrl: `${back}?payment=cancelled`,
      }),
    );
    const kept = await this.keep(order.id, made);
    if (kept?.sessionId !== made.id) await this.discard(made.id);
    if (!kept) throw notPayable();
    // Another request saved its page first.
    if (kept.sessionId !== made.id) return this.reopen(kept);
    return toAddress(made);
  }

  /** Asks Stripe how the order's page ended, in case its message is late. */
  async check(token: string | undefined, number: string, lang: Lang): Promise<OrderViewResponse> {
    const order = await findOrderOfBox(this.em, token, number);
    const payment = await this.em.findOne(Payment, { order });
    if (payment?.state === 'open') {
      const { gateway } = this.settings();
      const session = await this.askStripe(() => gateway.findSession(payment.sessionId));
      await settleSession(this.em, gateway, session);
    } else if (payment?.state === 'refund_due' && this.payments) {
      await tryRefund(this.em, this.payments.gateway, payment.id);
    }
    const em = this.em.fork();
    const settled = await findOrderOfBox(em, token, number);
    return viewOrder(em, settled, lang, this.payments !== null);
  }

  /** A message from Stripe. Nothing in it is believed before the signature is checked. */
  async receive(body: Buffer | undefined, signature: string | undefined): Promise<void> {
    const { gateway, webhookSecret } = this.settings();
    const event = readEvent(body, signature, webhookSecret);
    if (!event) {
      // Why is not said, and nothing of what was sent is logged.
      this.logger.warn('A message with a wrong signature was refused');
      throw apiError(HttpStatus.BAD_REQUEST, 'INVALID_SIGNATURE', 'The signature is not valid');
    }
    if (event.livemode) {
      this.logger.warn('A message about real money was ignored');
      return;
    }
    if (!SESSION_EVENTS.has(event.type)) return;
    const session = event.data.object as Stripe.Checkout.Session;
    await settleSession(this.em, gateway, toSessionState(session));
  }

  private settings(): Payments {
    if (!this.payments) throw unavailable();
    return this.payments;
  }

  private async askStripe<Answer>(ask: () => Promise<Answer>): Promise<Answer> {
    try {
      return await ask();
    } catch (error) {
      this.logger.error(describeError(error));
      throw unavailable();
    }
  }

  /** Opens the saved page again, unless it has ended. */
  private async reopen(payment: Payment): Promise<{ url: string }> {
    if (payment.state !== 'open') throw notPayable();
    const { gateway } = this.settings();
    const session = await this.askStripe(() => gateway.findSession(payment.sessionId));
    if (session.status === 'open') return toAddress(session);
    await settleSession(this.em, gateway, session);
    throw notPayable();
  }

  /**
   * Saves the page and holds the stock until shortly after it closes. Gives the page that
   * was saved first, if there is one, and null when the order stopped being payable while
   * Stripe was asked.
   */
  private keep(orderId: number, session: SessionState): Promise<Payment | null> {
    return this.em.fork().transactional(async (tx) => {
      const order = await tx.findOne(
        Order,
        { id: orderId },
        { lockMode: LockMode.PESSIMISTIC_WRITE },
      );
      if (!order || !isUnpaid(order)) return null;
      const first = await tx.findOne(Payment, { order });
      if (first) return first;
      if (order.holdExpiresAt <= new Date()) return null;

      order.holdExpiresAt = new Date(
        session.expiresAt.getTime() + HOLD_AFTER_SESSION_MINUTES * MINUTE_MS,
      );
      return tx.create(Payment, {
        order,
        sessionId: session.id,
        amountFils: order.totalFils,
        state: 'open',
      });
    });
  }

  /** Closes a page nobody was given. If that fails, Stripe closes it by itself. */
  private async discard(sessionId: string): Promise<void> {
    try {
      await this.settings().gateway.expireSession(sessionId);
    } catch (error) {
      this.logger.warn(`An unused payment page stays open: ${describeError(error)}`);
    }
  }
}

/** One line per order line, its wrap counted into the price of the gift. */
function toLines(order: OrderResponse) {
  return order.items.map((item) => ({
    name: [
      item.name,
      item.variantName && `(${item.variantName})`,
      item.wrap && `+ ${item.wrap.name}`,
    ]
      .filter(Boolean)
      .join(' '),
    unitFils: item.priceFils + (item.wrap?.priceFils ?? 0),
    quantity: item.quantity,
  }));
}

function toAddress(session: SessionState): { url: string } {
  if (!session.url) throw unavailable();
  return { url: session.url };
}

function readEvent(
  body: Buffer | undefined,
  signature: string | undefined,
  secret: string,
): Stripe.Event | null {
  try {
    return Stripe.webhooks.constructEvent(body ?? '', signature ?? '', secret);
  } catch {
    return null;
  }
}
