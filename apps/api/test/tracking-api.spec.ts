// Finding an order again: by its number and email, and by the box that made it.
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Cart } from '../src/cart/entities/index.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import type { TrackedOrderResponse } from '../src/orders/dto/responses.js';
import { Order } from '../src/orders/entities/index.js';
import { erasePersonalData } from '../src/orders/erase-personal-data.js';
import { Payment } from '../src/payments/entities/index.js';
import type { PaymentState } from '../src/payments/payment-states.js';
import { CANDLE, type ErrorBody, shopClient } from './shop-client.js';
import { startApp } from './start-app.js';
import { StripeStandIn } from './stripe-stand-in.js';
import { createTemporaryDatabase } from './temporary-database.js';

let database: Awaited<ReturnType<typeof createTemporaryDatabase>>;
let app: INestApplication;
let origin: string;

beforeAll(async () => {
  database = await createTemporaryDatabase();
  await database.orm.migrator.up();
  await seedCatalog(database.orm.em.fork());
  ({ app, origin } = await startApp(database.url));
});

afterAll(async () => {
  await app.close();
  await database.drop();
});

const { em, call, newBox, makeGift, nextVisitor } = shopClient(
  () => database,
  () => origin,
);

const details = {
  senderName: 'Private Sender',
  senderEmail: 'Sender.Name@Example.com',
  recipientName: 'Private Recipient',
  emirate: 'dubai',
  address: 'Private address 7',
};
const MESSAGE = 'Private card message';

type Answer = TrackedOrderResponse & ErrorBody;

/** An order of 2 of a gift of its own, wrapped, with a card message. */
async function newOrder() {
  const gift = await makeGift({ stock: 10 });
  const { token } = await newBox({
    sku: gift.sku,
    quantity: 2,
    wrap: 'ribbon-box',
    message: MESSAGE,
  });
  const { status, body } = await call<{ number: string }>('POST', '/checkout', {
    token,
    body: { ...details, expectedTotalFils: 250_00 },
  });
  expect(status, JSON.stringify(body)).toBe(201);
  return { token, number: body.number };
}

const track = (body: object, lang = 'en', visitor?: string) =>
  call<Answer>('POST', `/orders/track?lang=${lang}`, { body, ...(visitor && { visitor }) });

const latest = (token: string | null) =>
  call<{ number: string } & ErrorBody>('GET', '/orders/latest', { token });

const orderOf = (number: string) => em().findOneOrFail(Order, { number });

async function givePayment(number: string, state: PaymentState) {
  const fork = em();
  fork.create(Payment, {
    order: await fork.findOneOrFail(Order, { number }),
    sessionId: `cs_test_${number}`,
    amountFils: 250_00,
    state,
  });
  await fork.flush();
}

describe('tracking an order', () => {
  it('shows it for its number and email, with no personal details', async () => {
    const { number } = await newOrder();

    const { status, body } = await track({ number, email: details.senderEmail }, 'ar');

    expect(status).toBe(200);
    expect(body).toEqual({
      number,
      status: 'placed',
      payment: 'unpaid',
      // No Stripe keys here, so it cannot be paid anywhere.
      payable: false,
      totalFils: 250_00,
      items: [
        {
          name: 'هدية للاختبار',
          variantName: null,
          wrap: { name: 'علبة بشريط', priceFils: 25_00 },
          quantity: 2,
          totalFils: 250_00,
        },
      ],
    });
    const sent = JSON.stringify(body);
    for (const value of [...Object.values(details), MESSAGE]) expect(sent).not.toContain(value);
  });

  it('forgives capitals and spaces around what was typed', async () => {
    const { number } = await newOrder();

    const { status, body } = await track({
      number: ` ${number.toLowerCase()} `,
      email: '  sender.name@example.COM ',
    });

    expect([status, body.number]).toEqual([200, number]);
  });

  it.each([
    [
      'spaces inside',
      (number: string) => `${number.slice(0, 3)} ${number.slice(3, 8)} ${number.slice(8)}`,
    ],
    // As copied out of right-to-left text: direction marks and a space that does not break.
    [
      'invisible marks',
      (number: string) => `\u200f\u2066${number.slice(0, 3)}\u00a0${number.slice(3)}\u2069`,
    ],
  ])('forgives a number pasted with %s', async (_case, written) => {
    const { number } = await newOrder();

    const { status, body } = await track({
      number: written(number),
      email: `\u200f${details.senderEmail}`,
    });

    expect([status, body.number]).toEqual([200, number]);
  });

  it('answers a wrong number and a wrong email exactly alike', async () => {
    const { number } = await newOrder();
    const other = await newOrder();

    const answers = await Promise.all([
      track({ number: 'FR-0000000000', email: details.senderEmail }),
      track({ number, email: 'someone@example.com' }),
      track({ number: 'not a number', email: details.senderEmail }),
      track({ number: other.number, email: 'sender.name@example.co' }),
      // Not a pattern that could match any email.
      track({ number, email: '%' }),
    ]);

    for (const answer of answers) {
      expect([answer.status, answer.body]).toEqual([
        404,
        { statusCode: 404, code: 'ORDER_NOT_FOUND', message: 'Order not found' },
      ]);
    }
  });

  it('stops working once the email is erased', async () => {
    const { number } = await newOrder();
    await erasePersonalData(em(), new Date(Date.now() + 31 * 24 * 60 * 60 * 1000));

    const answer = await track({ number, email: details.senderEmail });

    expect([answer.status, answer.body.code]).toEqual([404, 'ORDER_NOT_FOUND']);
  });

  it.each([
    ['paid', 'paid', { paymentStatus: 'paid' }],
    ['refunded', 'refunded', { status: 'cancelled', paymentStatus: 'refunded' }],
    ['refunding', 'refund_due', { status: 'cancelled' }],
    ['review', 'mismatch', {}],
    ['unpaid', 'closed', { status: 'cancelled' }],
  ] as const)('says the payment is %s', async (payment, state, change) => {
    const { number } = await newOrder();
    await givePayment(number, state);
    await em().nativeUpdate(Order, { number }, { ...change });

    const { body } = await track({ number, email: details.senderEmail });

    expect(body.payment).toBe(payment);
    expect(body.status).toBe((await orderOf(number)).status);
  });

  it.each([
    ['nothing', {}, ['number', 'email']],
    ['blank texts', { number: ' ', email: '' }, ['number', 'email']],
    ['a number that is not text', { number: 5, email: 'a@example.com' }, ['number']],
    ['a very long email', { number: 'FR-0000000000', email: 'a'.repeat(255) }, ['email']],
    ['another field', { number: 'FR-0000000000', email: 'a@b.co', status: 'paid' }, ['status']],
  ])('refuses %s', async (_case, body, fields) => {
    const answer = await track(body);

    expect([answer.status, answer.body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect(answer.body.errors?.map((error) => error.field).sort()).toEqual(fields.sort());
    expect(JSON.stringify(answer.body)).not.toContain('a'.repeat(255));
  });

  it('may be tried 10 times a minute by one visitor', async () => {
    const visitor = nextVisitor();
    const attempt = () => track({ number: 'FR-0000000000', email: 'a@example.com' }, 'en', visitor);

    const first = await Promise.all(Array.from({ length: 10 }, attempt));
    const next = await attempt();

    expect(new Set(first.map((answer) => answer.status))).toEqual(new Set([404]));
    expect([next.status, next.body.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
  });
});

describe('whether a tracked order can still be paid', () => {
  let shop: Awaited<ReturnType<typeof startApp>>;

  beforeAll(async () => {
    const stripe = {
      secretKey: 'sk_test_standin',
      webhookSecret: 'whsec_test_only',
      webUrl: 'http://shop.test',
    };
    shop = await startApp(database.url, { stripe, gateway: new StripeStandIn() });
  });

  afterAll(async () => {
    await shop.app.close();
  });

  const payable = async (number: string) => {
    const { body } = await call<Answer>('POST', '/orders/track', {
      at: shop.origin,
      body: { number, email: details.senderEmail },
    });
    return body.payable;
  };

  it('can, while it is held', async () => {
    const { number } = await newOrder();

    expect(await payable(number)).toBe(true);
  });

  it.each([
    ['its hold has ended', { holdExpiresAt: new Date(Date.now() - 1000) }],
    ['it is paid', { paymentStatus: 'paid' }],
    ['it is cancelled', { status: 'cancelled' }],
  ] as const)('cannot once %s', async (_case, change) => {
    const { number } = await newOrder();
    await em().nativeUpdate(Order, { number }, { ...change });

    expect(await payable(number)).toBe(false);
  });
});

describe('the last order of a box', () => {
  it('gives its number to the box that made it, and nothing more', async () => {
    const { token, number } = await newOrder();

    const { status, body } = await latest(token);

    expect([status, body]).toEqual([200, { number }]);
  });

  it.each([
    ['no token', async () => null],
    ['an unknown token', async () => 'a'.repeat(43)],
    ['a box that is not ordered', async () => (await newBox({ sku: CANDLE })).token],
    [
      'an expired box',
      async () => {
        const { token, number } = await newOrder();
        const order = await orderOf(number);
        await em().nativeUpdate(Cart, { order }, { expiresAt: new Date(Date.now() - 1000) });
        return token;
      },
    ],
  ])('says there is none for %s', async (_case, tokenOf) => {
    await newOrder();

    const answer = await latest(await tokenOf());

    expect([answer.status, answer.body.code]).toEqual([404, 'ORDER_NOT_FOUND']);
  });
});
