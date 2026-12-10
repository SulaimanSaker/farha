// Paying for orders. Stripe is a stand-in; its messages are signed with a test secret and
// checked by the real library.
import { LockMode } from '@mikro-orm/core';
import { type INestApplication, Logger, type LoggerService } from '@nestjs/common';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { inspect } from 'node:util';
import Stripe from 'stripe';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cart } from '../src/cart/entities/index.js';
import { ProductVariant } from '../src/catalog/entities/index.js';
import { createApp } from '../src/create-app.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import type { OrderViewResponse } from '../src/orders/dto/responses.js';
import { Order } from '../src/orders/entities/index.js';
import { releaseExpiredHolds } from '../src/orders/release-expired-holds.js';
import { Payment } from '../src/payments/entities/index.js';
import { sendDueRefunds } from '../src/payments/send-due-refunds.js';
import type { SessionState } from '../src/payments/session-state.js';
import { StripeGateway } from '../src/payments/stripe-gateway.js';
import { TasksService } from '../src/tasks/tasks.service.js';
import { type ErrorBody, type Options, shopClient } from './shop-client.js';
import { startApp } from './start-app.js';
import { StripeStandIn } from './stripe-stand-in.js';
import { createTemporaryDatabase } from './temporary-database.js';

const stripe = {
  secretKey: 'sk_test_standin',
  webhookSecret: 'whsec_test_only',
  webUrl: 'http://shop.test',
};
const gateway = new StripeStandIn();

let database: Awaited<ReturnType<typeof createTemporaryDatabase>>;
let app: INestApplication;
let origin: string;

beforeAll(async () => {
  database = await createTemporaryDatabase();
  await database.orm.migrator.up();
  await seedCatalog(database.orm.em.fork());
  ({ app, origin } = await startApp(database.url, { stripe, gateway }));
});

afterAll(async () => {
  await app.close();
  await database.drop();
});

const { em, call, add, newBox, makeGift, nextVisitor } = shopClient(
  () => database,
  () => origin,
);

// Each test starts with no orders, so that tasks find only its own.
beforeEach(async () => {
  await em().nativeDelete(Payment, {});
  await em().nativeDelete(Cart, {});
  await em().nativeDelete(Order, {});
  gateway.unreachable = false;
  gateway.refusingRefunds = false;
  gateway.refusingToClose = false;
  gateway.beforeAnswer = null;
  gateway.beforeClose = null;
  gateway.refunds.length = 0;
});

const MINUTE_MS = 60_000;
const after = (minutes: number) => new Date(Date.now() + minutes * MINUTE_MS);
const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const details = {
  senderName: 'Test Sender',
  senderEmail: 'sender@example.com',
  recipientName: 'Test Recipient',
  emirate: 'dubai',
  address: 'Building 1, Test Street',
};

type Answer = OrderViewResponse & ErrorBody & { url: string };

/** An order of 3 of a gift of its own, which had 10. */
async function newOrder() {
  const gift = await makeGift({ stock: 10 });
  const { token } = await newBox({ sku: gift.sku, quantity: 3 });
  const { status, body } = await call<Answer>('POST', '/checkout', {
    token,
    body: { ...details, expectedTotalFils: 300_00 },
  });
  expect(status, JSON.stringify(body)).toBe(201);
  return { gift, token, number: body.number };
}

const pay = (number: string, token: string | null, options: Options = {}, lang = 'en') =>
  call<Answer>('POST', `/orders/${number}/pay?lang=${lang}`, { token, ...options });

const check = (number: string, token: string | null) =>
  call<Answer>('POST', `/orders/${number}/payment-check`, { token });

/** An order whose payment page has been made. */
async function payingOrder() {
  const order = await newOrder();
  const { status, body } = await pay(order.number, order.token);
  expect(status, JSON.stringify(body)).toBe(200);
  return { ...order, url: body.url, session: body.url.split('/').at(-1) as string };
}

const stored = (number: string) => em().findOneOrFail(Order, { number });
const paymentOf = (number: string) => em().findOne(Payment, { order: { number } });

/** What became of an order, its payment and its stock. */
async function outcome({ number, gift }: Awaited<ReturnType<typeof newOrder>>) {
  const order = await stored(number);
  return {
    status: order.status,
    paymentStatus: order.paymentStatus,
    payment: (await paymentOf(number))?.state ?? null,
    stock: await gift.stockNow(),
  };
}

const HELD = { status: 'placed', paymentStatus: 'unpaid', payment: 'open', stock: 7 };
const PAID = { status: 'placed', paymentStatus: 'paid', payment: 'paid', stock: 7 };
const CLOSED = { status: 'cancelled', paymentStatus: 'unpaid', payment: 'closed', stock: 10 };
const REFUNDED = { status: 'cancelled', paymentStatus: 'refunded', payment: 'refunded', stock: 10 };

interface Sending {
  secret?: string;
  livemode?: boolean;
  /** Seconds since 1970, as Stripe signs it. */
  signedAt?: number;
  signature?: string | null;
  alter?: (payload: string) => string;
}

/** Sends a message as Stripe would, signed over the exact bytes. */
async function send(type: string, session: SessionState, sending: Sending = {}) {
  const { secret = stripe.webhookSecret, livemode = false, signedAt, alter } = sending;
  const payload = JSON.stringify({
    id: 'evt_test',
    object: 'event',
    type,
    livemode,
    data: {
      object: {
        id: session.id,
        object: 'checkout.session',
        status: session.status,
        payment_status: session.paid ? 'paid' : 'unpaid',
        amount_total: session.amountTotal,
        currency: session.currency,
        payment_intent: session.paymentIntentId,
        url: session.url,
        expires_at: session.expiresAt.getTime() / 1000,
      },
    },
  });
  const signature =
    sending.signature === undefined
      ? Stripe.webhooks.generateTestHeaderString({ payload, secret, timestamp: signedAt })
      : sending.signature;
  const response = await fetch(`${origin}/payments/webhook`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(signature !== null && { 'stripe-signature': signature }),
    },
    body: alter ? alter(payload) : payload,
  });
  return { status: response.status, body: (await response.json()) as ErrorBody };
}

/** The message that the page was paid. */
const paid = (session: string, change: Partial<SessionState> = {}) => {
  gateway.pay(session, change);
  return send('checkout.session.completed', gateway.page(session));
};

/** The message that the page closed unpaid. */
const expired = async (session: string) => {
  await gateway.expireSession(session);
  return send('checkout.session.expired', gateway.page(session));
};

const release = (now: Date) => releaseExpiredHolds(database.orm.em.fork(), now, gateway);

type Transaction = ReturnType<typeof em>;

const forUpdate = { lockMode: LockMode.PESSIMISTIC_WRITE };
const lockOrder = (number: string) => (tx: Transaction) =>
  tx.findOneOrFail(Order, { number }, forUpdate);

/**
 * Holds what `lock` locks while `act` starts, so that everything it sends is under way at
 * once. What `lock` changes is saved when it lets go.
 */
async function whileLocked<Result>(
  lock: (tx: Transaction) => Promise<unknown>,
  act: () => Promise<Result>,
): Promise<Result> {
  const other = em();
  await other.begin();
  await lock(other);
  const acting = act();
  await wait(500);
  await other.commit();
  return acting;
}

describe('paying', () => {
  it('gives a Stripe page and holds the stock until 5 minutes after it closes', async () => {
    const order = await payingOrder();

    expect(order.url).toMatch(/^https:\/\/checkout\.stripe\.test\/cs_test_\d+$/);
    expect(await paymentOf(order.number)).toMatchObject({
      sessionId: order.session,
      amountFils: 300_00,
      state: 'open',
      paymentIntentId: null,
    });
    const page = gateway.page(order.session);
    const lifetime = (page.expiresAt.getTime() - Date.now()) / MINUTE_MS;
    expect(lifetime).toBeGreaterThan(30.5);
    expect(lifetime).toBeLessThanOrEqual(31);
    const held = (await stored(order.number)).holdExpiresAt.getTime();
    expect(held - page.expiresAt.getTime()).toBe(5 * MINUTE_MS);
  });

  it('asks Stripe for the amounts of the order, and says nothing about people', async () => {
    const { token } = await newBox({
      sku: 'COZY-CANDLE-SET-BER',
      quantity: 2,
      wrap: 'ribbon-box',
      message: 'Happy birthday',
    });
    await add({ sku: 'HAND-PAINTED-MUG-MNT' }, token);
    const made = await call<Answer>('POST', '/checkout', {
      token,
      body: { ...details, expectedTotalFils: 32500 },
    });

    const { body } = await pay(made.body.number, token, {}, 'ar');

    const asked = gateway.asked.get(body.url.split('/').at(-1) as string);
    expect(asked).toEqual({
      orderNumber: made.body.number,
      lang: 'ar',
      lines: [
        { name: 'طقم شموع دافئ (توتي) + علبة بشريط', unitFils: 13000, quantity: 2 },
        { name: expect.stringContaining('('), unitFils: 6500, quantity: 1 },
      ],
      expiresAt: expect.any(Date),
      successUrl: `http://shop.test/ar/orders/${made.body.number}?payment=return`,
      cancelUrl: `http://shop.test/ar/orders/${made.body.number}?payment=cancelled`,
    });
    const sent = JSON.stringify(asked);
    for (const value of [...Object.values(details), 'Happy birthday']) {
      expect(sent).not.toContain(value);
    }
  });

  it('opens the same page again, and holds no longer for it', async () => {
    const order = await payingOrder();
    const held = (await stored(order.number)).holdExpiresAt;
    const pages = gateway.count;

    const again = await pay(order.number, order.token);

    expect(again.body.url).toBe(order.url);
    expect(gateway.count).toBe(pages);
    expect((await stored(order.number)).holdExpiresAt).toEqual(held);
  });

  it('gives one page to two presses at once, and closes the other', async () => {
    const order = await newOrder();
    const pages = gateway.count;
    // Neither request gets its page until both have made one.
    gateway.beforeAnswer = () => vi.waitFor(() => expect(gateway.count).toBe(pages + 2));

    const answers = await Promise.all([
      pay(order.number, order.token),
      pay(order.number, order.token),
    ]);

    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
    expect(new Set(answers.map((answer) => answer.body.url)).size).toBe(1);
    expect(await em().count(Payment)).toBe(1);
    const statuses = [1, 2].map((n) => gateway.page(`cs_test_${pages + n}`).status);
    expect(statuses.sort()).toEqual(['expired', 'open']);
  });

  it('never holds stock for more than 71 minutes', async () => {
    const order = await newOrder();
    // Pressed just before the first hold ends.
    await em().nativeUpdate(
      Order,
      { number: order.number },
      { createdAt: after(-34.9), holdExpiresAt: after(0.1) },
    );

    expect((await pay(order.number, order.token)).status).toBe(200);

    const { createdAt, holdExpiresAt } = await stored(order.number);
    expect((holdExpiresAt.getTime() - createdAt.getTime()) / MINUTE_MS).toBeLessThanOrEqual(71);
  });

  it.each([{ totalFils: 1 }, { amount: 1 }, { currency: 'usd' }])(
    'refuses %j from the browser',
    async (body) => {
      const order = await newOrder();
      const pages = gateway.count;

      const answer = await pay(order.number, order.token, { body });

      expect([answer.status, answer.body.code]).toEqual([400, 'VALIDATION_FAILED']);
      expect(gateway.count).toBe(pages);
    },
  );

  it('lets only the box that ordered pay or ask', async () => {
    const mine = await payingOrder();
    const theirs = await newOrder();
    const unpaid = await newOrder();
    const pages = gateway.count;
    const missing = { statusCode: 404, code: 'ORDER_NOT_FOUND', message: 'Order not found' };

    for (const number of [mine.number, unpaid.number, 'FR-0000000000', 'nonsense']) {
      for (const token of [theirs.token, null, 'b'.repeat(43)]) {
        for (const answer of [await pay(number, token), await check(number, token)]) {
          expect([answer.status, answer.body]).toEqual([404, missing]);
        }
      }
    }
    expect(gateway.count).toBe(pages);
    expect(gateway.page(mine.session).status).toBe('open');
  });

  it.each([
    ['paid', { paymentStatus: 'paid' as const }],
    ['cancelled', { status: 'cancelled' as const }],
    ['past its hold', { holdExpiresAt: new Date(0) }],
  ])('makes no page for an order that is %s', async (_case, change) => {
    const order = await newOrder();
    await em().nativeUpdate(Order, { number: order.number }, change);
    const pages = gateway.count;

    const answer = await pay(order.number, order.token);

    expect([answer.status, answer.body.code]).toEqual([409, 'ORDER_NOT_PAYABLE']);
    expect(gateway.count).toBe(pages);
  });

  it('gives no page when the hold ends while Stripe is answering', async () => {
    const order = await newOrder();
    const pages = gateway.count;
    gateway.beforeAnswer = () => release(after(36));

    const answer = await pay(order.number, order.token);

    expect([answer.status, answer.body.code]).toEqual([409, 'ORDER_NOT_PAYABLE']);
    expect(gateway.page(`cs_test_${pages + 1}`).status).toBe('expired');
    expect(await outcome(order)).toEqual({ ...CLOSED, payment: null });
  });

  it('gives no page for an order being cancelled as the page is saved', async () => {
    const order = await newOrder();
    const cancel = async (tx: Transaction) => {
      (await lockOrder(order.number)(tx)).status = 'cancelled';
      await tx.flush();
    };

    // Reads the order as it was, then has to wait to save its page.
    const answer = await whileLocked(cancel, () => pay(order.number, order.token));

    expect([answer.status, answer.body.code]).toEqual([409, 'ORDER_NOT_PAYABLE']);
    expect(await em().count(Payment)).toBe(0);
  });

  it('says to try later when Stripe cannot be reached, and changes nothing', async () => {
    const order = await newOrder();
    const held = (await stored(order.number)).holdExpiresAt;
    gateway.unreachable = true;

    const answer = await pay(order.number, order.token);

    expect([answer.status, answer.body.code]).toEqual([503, 'PAYMENT_UNAVAILABLE']);
    expect(await outcome(order)).toEqual({ ...HELD, payment: null });
    expect((await stored(order.number)).holdExpiresAt).toEqual(held);
    gateway.unreachable = false;
    expect((await pay(order.number, order.token)).status).toBe(200);
  });

  it.each([
    ['paid', (session: string) => gateway.pay(session), PAID],
    ['closed', (session: string) => gateway.expireSession(session), CLOSED],
  ])('records a page found %s when asked to open it again', async (_case, end, expected) => {
    const order = await payingOrder();
    await end(order.session);

    const answer = await pay(order.number, order.token);

    expect([answer.status, answer.body.code]).toEqual([409, 'ORDER_NOT_PAYABLE']);
    expect(await outcome(order)).toEqual(expected);
  });

  it('may be asked for 20 times a minute by one visitor', async () => {
    const visitor = nextVisitor();
    const attempt = () => pay('FR-0000000000', null, { visitor });

    const first = await Promise.all(Array.from({ length: 20 }, attempt));
    const next = await attempt();

    expect(new Set(first.map((answer) => answer.status))).toEqual(new Set([404]));
    expect([next.status, next.body.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
  });
});

describe('what Stripe says', () => {
  it('marks a paid order paid and keeps its stock, also after the hold', async () => {
    const order = await payingOrder();

    expect((await paid(order.session)).status).toBe(200);

    expect(await outcome(order)).toEqual(PAID);
    expect((await paymentOf(order.number))?.paymentIntentId).toBe(`pi_${order.session}`);
    expect(await release(after(120))).toBe(0);
    expect(await outcome(order)).toEqual(PAID);
  });

  it('changes nothing when told again, or told late that the page closed', async () => {
    const order = await payingOrder();
    await paid(order.session);
    const page = gateway.page(order.session);

    await Promise.all([1, 2, 3].map(() => send('checkout.session.completed', page)));
    await send('checkout.session.expired', { ...page, status: 'expired', paid: false });

    expect(await outcome(order)).toEqual(PAID);
    expect(gateway.refunds).toEqual([]);
  });

  it('returns the stock of a page closed unpaid once, however often it is told', async () => {
    const order = await payingOrder();
    await gateway.expireSession(order.session);
    const page = gateway.page(order.session);

    const lockGift = (tx: Transaction) =>
      tx.findOneOrFail(ProductVariant, { id: order.gift.variantId }, forUpdate);

    const answers = await whileLocked(lockGift, () =>
      Promise.all([1, 2, 3, 4, 5].map(() => send('checkout.session.expired', page))),
    );
    await send('checkout.session.expired', page);

    expect(answers.map((answer) => answer.status)).toEqual(Array(5).fill(200));
    expect(await outcome(order)).toEqual(CLOSED);
  });

  it('is not paid by a finished page whose money has not arrived', async () => {
    const order = await payingOrder();

    await send('checkout.session.completed', {
      ...gateway.page(order.session),
      status: 'complete',
    });

    expect(await outcome(order)).toEqual(HELD);
  });

  it.each([
    ['another amount', { amountTotal: 1 }],
    ['another currency', { currency: 'usd' }],
    ['no amount', { amountTotal: null }],
  ])('is not paid with %s, and is kept for a person to look at', async (_case, change) => {
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const order = await payingOrder();

    expect((await paid(order.session, change)).status).toBe(200);

    const mismatch = { ...HELD, payment: 'mismatch' };
    expect(await outcome(order)).toEqual(mismatch);
    expect(await release(after(120))).toBe(0);
    // Not even a later message with the right amount settles it by itself.
    await send('checkout.session.completed', {
      ...gateway.page(order.session),
      amountTotal: 300_00,
      currency: 'aed',
    });
    expect(await outcome(order)).toEqual(mismatch);
    expect((await paymentOf(order.number))?.paymentIntentId).toBe(`pi_${order.session}`);
    expect((await pay(order.number, order.token)).body.code).toBe('ORDER_NOT_PAYABLE');
    expect(errors.mock.calls.join()).toContain('another amount or currency');
    errors.mockRestore();
  });

  it('refunds a payment for a cancelled order, once', async () => {
    const order = await payingOrder();
    await expired(order.session);
    expect(await outcome(order)).toEqual(CLOSED);

    await paid(order.session);
    await send('checkout.session.completed', gateway.page(order.session));
    expect(await sendDueRefunds(em(), gateway)).toBe(0);

    expect(await outcome(order)).toEqual(REFUNDED);
    expect(gateway.refunds).toEqual([`pi_${order.session}`]);
  });

  it('tries a refund again until it goes through', async () => {
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const order = await payingOrder();
    await expired(order.session);
    gateway.refusingRefunds = true;

    expect((await paid(order.session)).status).toBe(200);
    expect(await outcome(order)).toEqual({ ...CLOSED, payment: 'refund_due' });
    expect(await sendDueRefunds(em(), gateway)).toBe(0);
    expect(await sendDueRefunds(em(), null)).toBe(0);

    gateway.refusingRefunds = false;
    expect(await sendDueRefunds(em(), gateway)).toBe(1);

    expect(await outcome(order)).toEqual(REFUNDED);
    expect(gateway.refunds).toHaveLength(1);
    errors.mockRestore();
  });

  it.each([
    [
      'Stripe repeats the message',
      (order: { session: string }) =>
        send('checkout.session.completed', gateway.page(order.session)),
    ],
    [
      'the shopper asks how it went',
      (order: { number: string; token: string }) => check(order.number, order.token),
    ],
  ])('tries a refund still owed when %s', async (_case, again) => {
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const order = await payingOrder();
    await expired(order.session);
    gateway.refusingRefunds = true;
    await paid(order.session);
    gateway.refusingRefunds = false;

    expect((await again(order)).status).toBe(200);

    expect(await outcome(order)).toEqual(REFUNDED);
    expect(gateway.refunds).toHaveLength(1);
    errors.mockRestore();
  });

  it('ends one way when "paid" and "closed" arrive at once', async () => {
    const order = await payingOrder();
    const open = gateway.page(order.session);
    const completed = {
      ...open,
      status: 'complete' as const,
      paid: true,
      paymentIntentId: 'pi_race',
    };

    await whileLocked(lockOrder(order.number), () =>
      Promise.all([
        send('checkout.session.completed', completed),
        send('checkout.session.expired', { ...open, status: 'expired' }),
      ]),
    );

    // Whichever was first: paid and held, or cancelled, given back once and refunded.
    const result = await outcome(order);
    expect([PAID, REFUNDED]).toContainEqual(result);
    expect(gateway.refunds).toHaveLength(result.paymentStatus === 'paid' ? 0 : 1);
  });

  it.each([
    ['signed with another secret', { secret: 'whsec_someone_else' }],
    ['unsigned', { signature: null }],
    ['signed with nonsense', { signature: 't=1,v1=abc' }],
    [
      'changed after signing',
      { alter: (payload: string) => payload.replace('"unpaid"', '"paid"') },
    ],
    ['signed 10 minutes ago', { signedAt: Math.floor(Date.now() / 1000) - 600 }],
  ])('believes nothing of a message that is %s', async (_case, sending) => {
    const warnings = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const order = await payingOrder();
    // Unpaid as sent; only the altered message claims otherwise.
    const message = { ...gateway.page(order.session), status: 'expired' as const };

    const answer = await send('checkout.session.expired', message, sending);

    expect([answer.status, answer.body.code]).toEqual([400, 'INVALID_SIGNATURE']);
    expect(await outcome(order)).toEqual(HELD);
    expect(warnings.mock.calls).toEqual([['A message with a wrong signature was refused']]);
    warnings.mockRestore();
  });

  it('ignores a message about real money', async () => {
    const warnings = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const order = await payingOrder();
    gateway.pay(order.session);

    const answer = await send('checkout.session.completed', gateway.page(order.session), {
      livemode: true,
    });

    expect(answer.status).toBe(200);
    expect(await outcome(order)).toEqual(HELD);
    warnings.mockRestore();
  });

  it('accepts and ignores other messages and pages it does not know', async () => {
    const warnings = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const order = await payingOrder();
    gateway.pay(order.session);
    const page = gateway.page(order.session);

    expect((await send('payment_intent.created', page)).status).toBe(200);
    const unknown = await send('checkout.session.completed', { ...page, id: 'cs_test_unknown' });

    expect(unknown.status).toBe(200);
    expect(await outcome(order)).toEqual(HELD);
    warnings.mockRestore();
  });
});

describe('asking how the payment went', () => {
  it.each([
    ['paid', (session: string) => gateway.pay(session), PAID],
    ['closed', (session: string) => gateway.expireSession(session), CLOSED],
    ['still open', () => undefined, HELD],
  ])('records a page that is %s', async (_case, end, expected) => {
    const order = await payingOrder();
    await end(order.session);

    const { status, body } = await check(order.number, order.token);

    expect(status).toBe(200);
    expect(body).toMatchObject({
      number: order.number,
      status: expected.status,
      paymentStatus: expected.paymentStatus,
    });
    expect(await outcome(order)).toEqual(expected);
  });

  it('asks Stripe nothing for an order that has no page', async () => {
    const order = await newOrder();
    gateway.unreachable = true;

    const { status, body } = await check(order.number, order.token);

    expect([status, body.paymentStatus]).toEqual([200, 'unpaid']);
  });

  it('says to try later when Stripe cannot be reached', async () => {
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const order = await payingOrder();
    gateway.unreachable = true;

    const answer = await check(order.number, order.token);

    expect([answer.status, answer.body.code]).toEqual([503, 'PAYMENT_UNAVAILABLE']);
    expect(await outcome(order)).toEqual(HELD);
    errors.mockRestore();
  });
});

describe('what the page is told about paying', () => {
  const told = async ({ number, token }: { number: string; token: string }) => {
    const read = await call<Answer>('GET', `/orders/${number}`, { token });
    const asked = await check(number, token);
    expect(asked.body.payment, 'the check says the same').toBe(read.body.payment);
    return read.body.payment;
  };

  it('can be paid, before and after the page is made', async () => {
    const order = await newOrder();
    expect(await told(order)).toBe('ready');

    await pay(order.number, order.token);

    expect(await told(order)).toBe('ready');
  });

  it.each([
    ['paid', (session: string) => paid(session)],
    ['closed unpaid', (session: string) => expired(session)],
  ])('has nothing more to pay once %s', async (_case, end) => {
    const order = await payingOrder();

    await end(order.session);

    expect(await told(order)).toBe('none');
  });

  it('cannot be paid once the hold has ended', async () => {
    const order = await newOrder();
    await em().nativeUpdate(Order, { number: order.number }, { holdExpiresAt: after(-1) });

    expect(await told(order)).toBe('none');
  });

  it('cannot be paid once cancelled, even with time left on its hold', async () => {
    const order = await newOrder();
    await em().nativeUpdate(Order, { number: order.number }, { status: 'cancelled' });

    expect(await told(order)).toBe('none');
  });

  it('is owed a refund, then has had it', async () => {
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const order = await payingOrder();
    await expired(order.session);
    gateway.refusingRefunds = true;
    await paid(order.session);

    expect(await told(order)).toBe('refunding');

    gateway.refusingRefunds = false;
    const asked = await check(order.number, order.token);

    expect(asked.body).toMatchObject({ paymentStatus: 'refunded', payment: 'none' });
    errors.mockRestore();
  });

  it('waits for a person after a payment of the wrong amount', async () => {
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const order = await payingOrder();

    await paid(order.session, { amountTotal: 1 });

    expect(await told(order)).toBe('review');
    errors.mockRestore();
  });
});

describe('releasing a hold that has a payment page', () => {
  it('closes the page first, so that nobody can pay it afterwards', async () => {
    const order = await payingOrder();

    expect(await release(after(35))).toBe(0);
    expect(gateway.page(order.session).status).toBe('open');
    expect(await release(after(37))).toBe(1);

    expect(gateway.page(order.session).status).toBe('expired');
    expect(await outcome(order)).toEqual(CLOSED);
  });

  it('marks the order paid when Stripe says the page was paid', async () => {
    const order = await payingOrder();
    gateway.pay(order.session);

    expect(await release(after(37))).toBe(0);

    expect(await outcome(order)).toEqual(PAID);
  });

  it('keeps holding while Stripe cannot be reached, and tries again', async () => {
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const order = await payingOrder();
    gateway.unreachable = true;

    expect(await release(after(37))).toBe(0);
    expect(await outcome(order)).toEqual(HELD);

    gateway.unreachable = false;
    expect(await release(after(38))).toBe(1);
    expect(await outcome(order)).toEqual(CLOSED);
    errors.mockRestore();
  });

  it('keeps holding without Stripe keys', async () => {
    const warnings = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const order = await payingOrder();

    expect(await releaseExpiredHolds(database.orm.em.fork(), after(37))).toBe(0);

    expect(await outcome(order)).toEqual(HELD);
    warnings.mockRestore();
  });

  it('returns the stock once when two releases and Stripe meet', async () => {
    const order = await payingOrder();
    await gateway.expireSession(order.session);
    const page = gateway.page(order.session);
    const lockGift = (tx: Transaction) =>
      tx.findOneOrFail(ProductVariant, { id: order.gift.variantId }, forUpdate);

    await whileLocked(lockGift, () =>
      Promise.all([release(after(37)), release(after(37)), send('checkout.session.expired', page)]),
    );

    expect(await outcome(order)).toEqual(CLOSED);
  });

  it('keeps the stock of a shopper who pays just as the page is being closed', async () => {
    const order = await payingOrder();
    gateway.beforeClose = () => paid(order.session);

    expect(await release(after(37))).toBe(0);

    expect(await outcome(order)).toEqual(PAID);
    expect(gateway.refunds).toEqual([]);
  });

  it('keeps holding, and says so, while an open page cannot be closed', async () => {
    const warnings = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const order = await payingOrder();
    gateway.refusingToClose = true;

    expect(await release(after(37))).toBe(0);

    expect(await outcome(order)).toEqual(HELD);
    expect(gateway.page(order.session).status).toBe('open');
    expect(warnings.mock.calls.join()).toContain('was not closed: GatewayError code=rate_limit');
    warnings.mockRestore();
  });

  it('leaves alone a page made after the due orders were listed', async () => {
    const order = await newOrder();
    // Between the old end of the hold and the new one.
    const now = after(35.5);
    const fork = database.orm.em.fork();
    const find = fork.find.bind(fork) as (...asked: unknown[]) => Promise<unknown>;
    vi.spyOn(fork, 'find').mockImplementationOnce((async (...asked: unknown[]) => {
      const listed = await find(...asked);
      expect((await pay(order.number, order.token)).status).toBe(200);
      return listed;
    }) as never);

    expect(await releaseExpiredHolds(fork, now, gateway)).toBe(0);

    expect(await outcome(order)).toEqual(HELD);
  });

  it('is done by the tasks, which also send refunds that are due', async () => {
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const held = await payingOrder();
    const late = await payingOrder();
    await expired(late.session);
    gateway.refusingRefunds = true;
    await paid(late.session);
    gateway.refusingRefunds = false;

    await app.get(TasksService).run(after(37));

    expect(await outcome(held)).toEqual(CLOSED);
    expect(await outcome(late)).toEqual(REFUNDED);
    errors.mockRestore();
  });
});

describe('without Stripe keys', () => {
  it('takes orders, and says payment is not available', async () => {
    const without = await startApp(database.url);
    try {
      const order = await newOrder();
      const at = { at: without.origin };

      const answer = await pay(order.number, order.token, at);
      const message = await call<ErrorBody>('POST', '/payments/webhook', { ...at, body: {} });
      const asked = await call<Answer>('POST', `/orders/${order.number}/payment-check`, {
        ...at,
        token: order.token,
      });

      expect([answer.status, answer.body.code]).toEqual([503, 'PAYMENT_UNAVAILABLE']);
      expect([message.status, message.body.code]).toEqual([503, 'PAYMENT_UNAVAILABLE']);
      expect([asked.status, asked.body.paymentStatus]).toEqual([200, 'unpaid']);
      expect(asked.body.payment).toBe('unavailable');
    } finally {
      await without.app.close();
    }
  });
});

describe('what is logged and answered when Stripe refuses', () => {
  const quoted = 'Invalid key sk_test_standin for sender@example.com';

  it('holds none of what Stripe said, no key and nothing of a refused message', async () => {
    // The real adapter, with a server of the test's own where Stripe would be.
    const refusing = createServer((_request, response) => {
      response.writeHead(401, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: { type: 'invalid_request_error', message: quoted } }));
    });
    await new Promise<void>((resolve) => refusing.listen(0, '127.0.0.1', resolve));
    const { port } = refusing.address() as AddressInfo;

    const logged: unknown[] = [];
    const record = (...parts: unknown[]) => void logged.push(...parts);
    const logger: LoggerService = { log: record, error: record, warn: record };
    const errors = vi.spyOn(process.stderr, 'write');
    const output = vi.spyOn(process.stdout, 'write');
    const second = await createApp(
      { databaseUrl: database.url, host: '127.0.0.1', port: 0, trustedProxies: [], stripe },
      { logger },
      {
        gateway: new StripeGateway(stripe.secretKey, { host: '127.0.0.1', port, protocol: 'http' }),
      },
    );
    try {
      await second.listen(0, '127.0.0.1');
      const at = `http://127.0.0.1:${(second.getHttpServer().address() as AddressInfo).port}`;
      const order = await newOrder();

      const answer = await pay(order.number, order.token, { at });
      const message = await fetch(`${at}/payments/webhook`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'stripe-signature': 't=1,v1=abc' },
        body: '{"email":"sender@example.com"}',
      });

      expect(answer.body).toEqual({
        statusCode: 503,
        code: 'PAYMENT_UNAVAILABLE',
        message: 'Payment is not available just now',
      });
      expect(message.status).toBe(400);
      const all = inspect([logged, errors.mock.calls, output.mock.calls], {
        depth: Infinity,
        maxArrayLength: Infinity,
        maxStringLength: Infinity,
      });
      expect(all).toContain('GatewayError code=StripeAuthenticationError');
      for (const secret of [quoted, 'sk_test_standin', 'whsec_', 'sender@example.com']) {
        expect(all).not.toContain(secret);
      }
    } finally {
      errors.mockRestore();
      output.mockRestore();
      await second.close();
      refusing.close();
    }
  });
});
