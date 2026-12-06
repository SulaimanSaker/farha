// The dashboard's orders: reading, the next step, cancelling, and what DEMO may see.
// Stripe is a stand-in. Orders are made through the real checkout.
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  AdminOrderListResponse,
  AdminOrderResponse,
} from '../src/admin/orders/dto/responses.js';
import { createAdmin } from '../src/auth/create-admin.js';
import { Cart } from '../src/cart/entities/index.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import { erasePersonalData } from '../src/orders/erase-personal-data.js';
import { Order } from '../src/orders/entities/index.js';
import { newOrderNumber } from '../src/orders/order-number.js';
import { Payment } from '../src/payments/entities/index.js';
import { sendDueRefunds } from '../src/payments/send-due-refunds.js';
import { type ErrorBody, shopClient } from './shop-client.js';
import { startApp } from './start-app.js';
import { StripeStandIn } from './stripe-stand-in.js';
import { createTemporaryDatabase } from './temporary-database.js';

const stripe = {
  secretKey: 'sk_test_standin',
  webhookSecret: 'whsec_test_only',
  webUrl: 'http://shop.test',
};
const gateway = new StripeStandIn();
const ADMIN = { email: 'admin@example.com', password: 'a long password for tests' };

let database: Awaited<ReturnType<typeof createTemporaryDatabase>>;
let app: INestApplication;
let origin: string;
let appWithoutStripe: INestApplication;
let originWithoutStripe: string;
let admin: string;
let demo: string;

const { em, call, newBox, makeGift } = shopClient(
  () => database,
  () => origin,
);

beforeAll(async () => {
  database = await createTemporaryDatabase();
  await database.orm.migrator.up();
  await seedCatalog(database.orm.em.fork());
  await createAdmin(database.orm.em.fork(), ADMIN.email, ADMIN.password);
  ({ app, origin } = await startApp(database.url, { stripe, gateway }));
  ({ app: appWithoutStripe, origin: originWithoutStripe } = await startApp(database.url));
  admin = (await staff('POST', '/auth/login', { body: ADMIN })).token as string;
  demo = (await staff('POST', '/auth/demo')).token as string;
});

afterAll(async () => {
  await appWithoutStripe.close();
  await app.close();
  await database.drop();
});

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

interface Staffing {
  token?: string | null;
  body?: unknown;
  at?: string;
}

let visitors = 0;
/** A request as staff, each from its own visitor so that no limit is reached. */
async function staff<Body = unknown>(method: string, path: string, options: Staffing = {}) {
  visitors += 1;
  const { token, body, at = origin } = options;
  const response = await fetch(`${at}${path}`, {
    method,
    headers: {
      'x-forwarded-for': `10.3.${Math.floor(visitors / 250)}.${(visitors % 250) + 1}`,
      ...(token && { 'x-staff-token': token }),
      ...(body !== undefined && { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    token: response.headers.get('x-staff-token'),
    body: (await response.json()) as Body & ErrorBody,
  };
}

type Answer = AdminOrderResponse;
const view = (number: string, token: string | null = admin, lang = 'en') =>
  staff<Answer>('GET', `/admin/orders/${number}?lang=${lang}`, { token });
const advance = (number: string, from: string, token: string | null = admin) =>
  staff<Answer>('POST', `/admin/orders/${number}/advance`, { token, body: { from } });
const cancel = (number: string, token: string | null = admin, at?: string) =>
  staff<Answer>('POST', `/admin/orders/${number}/cancel`, { token, ...(at && { at }) });
const list = (query = '', token: string | null = admin) =>
  staff<AdminOrderListResponse>('GET', `/admin/orders${query}`, { token });

const REAL = {
  senderName: 'Zainab Almansoori',
  senderEmail: 'zainab.almansoori@example.com',
  recipientName: 'Khalid Alshamsi',
  emirate: 'sharjah',
  address: 'Villa 9, Hidden Street',
  message: 'Happy birthday, secret words',
};

/** An order of 3 of a gift of its own, which had 10. Not paid for. */
async function newOrder() {
  const gift = await makeGift({ stock: 10 });
  const { token } = await newBox({ sku: gift.sku, quantity: 3, message: REAL.message });
  const { status, body } = await call<{ number: string } & ErrorBody>('POST', '/checkout', {
    token,
    body: {
      senderName: REAL.senderName,
      senderEmail: REAL.senderEmail,
      recipientName: REAL.recipientName,
      emirate: REAL.emirate,
      address: REAL.address,
      expectedTotalFils: 300_00,
    },
  });
  expect(status, JSON.stringify(body)).toBe(201);
  return { gift, token, number: body.number };
}

const pay = (number: string, token: string) =>
  call<{ url: string } & ErrorBody>('POST', `/orders/${number}/pay`, { token });
const settle = (number: string, token: string) =>
  call('POST', `/orders/${number}/payment-check`, { token });

/** An order whose payment page is open. */
async function orderWithPage() {
  const order = await newOrder();
  const { status, body } = await pay(order.number, order.token);
  expect(status).toBe(200);
  return { ...order, session: body.url.split('/').at(-1) as string };
}

/** An order that has been paid for, as Stripe tells it. */
async function paidOrder() {
  const order = await orderWithPage();
  gateway.pay(order.session);
  await settle(order.number, order.token);
  return order;
}

const stored = (number: string) => em().findOneOrFail(Order, { number });
const paymentOf = (number: string) => em().findOne(Payment, { order: { number } });

async function outcome({ number, gift }: Awaited<ReturnType<typeof newOrder>>) {
  const order = await stored(number);
  return {
    status: order.status,
    paymentStatus: order.paymentStatus,
    payment: (await paymentOf(number))?.state ?? null,
    stock: await gift.stockNow(),
  };
}

describe('listing orders', () => {
  /** Makes `count` orders without items, the newest last, to fill pages. */
  async function fill(count: number) {
    const fork = em();
    for (let index = 0; index < count; index += 1) {
      fork.create(Order, {
        number: newOrderNumber(),
        language: 'en',
        senderName: `Sender ${index}`,
        senderEmail: 'someone@example.com',
        recipientName: 'Someone',
        emirate: 'dubai',
        address: 'Somewhere',
        totalFils: 100_00,
        status: 'placed',
        paymentStatus: 'paid',
        holdExpiresAt: new Date(),
        createdAt: new Date(Date.now() - (count - index) * 60_000),
      });
    }
    await fork.flush();
  }

  it('gives 20 to a page, newest first, with the total', async () => {
    await fill(25);

    const first = await list();
    const second = await list('?page=2');

    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ total: 25, page: 1, pageSize: 20, masked: false });
    expect(first.body.items).toHaveLength(20);
    expect(first.body.items[0]?.customer).toBe('Sender 24');
    expect(second.body.items).toHaveLength(5);
    expect(second.body.items.at(-1)?.customer).toBe('Sender 0');
    expect((await list('?page=3')).body.items).toEqual([]);
  });

  it('filters by status, and by the orders that need a person', async () => {
    const unpaid = await orderWithPage();
    const packed = await paidOrder();
    await advance(packed.number, 'placed');
    const mismatch = await orderWithPage();
    gateway.pay(mismatch.session, { amountTotal: 1 });
    await settle(mismatch.number, mismatch.token);
    const refunded = await paidOrder();
    await cancel(refunded.number);
    const failing = await paidOrder();
    gateway.refusingRefunds = true;
    await cancel(failing.number);

    const numbers = async (query: string) =>
      (await list(query)).body.items.map((item) => item.number).sort();

    expect(await numbers('?status=placed')).toEqual([unpaid.number, mismatch.number].sort());
    expect(await numbers('?status=packed')).toEqual([packed.number]);
    expect(await numbers('?status=cancelled')).toEqual([refunded.number, failing.number].sort());
    expect(await numbers('?status=attention')).toEqual([mismatch.number, failing.number].sort());
    const marked = (await list('?status=attention')).body.items;
    expect(marked.map((item) => item.payment).sort()).toEqual(['refunding', 'review']);
    const all = (await list()).body.items;
    expect(all.filter((item) => item.needsPerson)).toHaveLength(2);
    expect(all).toHaveLength(5);
  });

  it('searches by a part of the order number, in any case', async () => {
    await fill(3);
    const [target] = (await list()).body.items;
    const part = (target?.number ?? '').slice(3, 12);

    const found = await list(`?search=${part.toLowerCase()}`);

    expect(found.body.items.map((item) => item.number)).toEqual([target?.number]);
  });

  it('takes % and _ as plain characters, so they match nothing', async () => {
    await fill(3);

    expect((await list('?search=%25')).body.total).toBe(0);
    expect((await list('?search=_')).body.total).toBe(0);
    expect((await list('?search=%5C')).body.total).toBe(0);
  });

  // The names are real in what an admin sees, and still cannot be searched, so that a
  // search cannot be used to find out what DEMO does not see.
  it('does not search names, emails or addresses', async () => {
    await newOrder();

    for (const word of ['Zainab', 'almansoori', 'Hidden', 'example.com']) {
      expect((await list(`?search=${word}`)).body.total).toBe(0);
      expect((await list(`?search=${word}`, demo)).body.total).toBe(0);
    }
  });

  it.each([
    ['page=0'],
    ['page=-1'],
    ['page=1e3'],
    ['page=10001'],
    ['status=shipping'],
    ['sort=number'],
    ['lang=fr'],
  ])('refuses ?%s', async (query) => {
    const { status, body } = await list(`?${query}`);

    expect(status).toBe(400);
    expect(body.code).toBe('VALIDATION_FAILED');
  });

  it('says what an order lost, once its personal data is erased', async () => {
    const order = await newOrder();
    await em().nativeUpdate(Order, { number: order.number }, { createdAt: new Date(0) });
    await erasePersonalData(em(), new Date());

    const { body } = await view(order.number);
    const listed = (await list()).body.items[0];

    expect(body.erased).toBe(true);
    expect(body.customer).toEqual({
      senderName: null,
      senderEmail: null,
      recipientName: null,
      emirate: null,
      address: null,
    });
    expect(body.items[0]?.message).toBeNull();
    expect(listed?.customer).toBeNull();
  });
});

describe('reading one order', () => {
  it('shows an admin everything, in the language asked for', async () => {
    const order = await newOrder();

    const english = await view(order.number);
    const arabic = await view(order.number, admin, 'ar');

    expect(english.status).toBe(200);
    expect(english.body).toMatchObject({
      number: order.number,
      status: 'placed',
      payment: 'unpaid',
      needsPerson: false,
      totalFils: 300_00,
      masked: false,
      erased: false,
      customer: {
        senderName: REAL.senderName,
        senderEmail: REAL.senderEmail,
        recipientName: REAL.recipientName,
        emirate: 'sharjah',
        address: REAL.address,
      },
      next: null,
      canCancel: true,
    });
    expect(english.body.items).toMatchObject([
      { name: 'Test gift', quantity: 3, message: REAL.message },
    ]);
    expect(arabic.body.items[0]?.name).toBe('هدية للاختبار');
  });

  it('says what the next step is once the order is paid', async () => {
    const paid = await paidOrder();

    expect((await view(paid.number)).body).toMatchObject({ next: 'packed', payment: 'paid' });
  });

  it('finds an order whatever the case or spaces, and answers alike for any other', async () => {
    const order = await newOrder();

    expect((await view(`%20${order.number.toLowerCase()}%20`)).status).toBe(200);
    for (const number of ['FR-0000000000', 'nonsense', '1', 'FR-%00']) {
      const { status, body } = await view(number);
      expect([number, status, body.code]).toEqual([number, 404, 'ORDER_NOT_FOUND']);
    }
  });
});

describe('what DEMO sees', () => {
  const real = [
    REAL.senderName,
    REAL.senderEmail,
    REAL.recipientName,
    REAL.address,
    REAL.message,
    // Parts of them, which a cut in the wrong place would leave.
    'ainab',
    'almansoori',
    'lshamsi',
    'Hidden',
    'secret words',
    'example.com',
  ];

  it.each(['en', 'ar'])('has no real personal value in any answer, in %s', async (lang) => {
    const order = await newOrder();

    const one = await view(order.number, demo, lang);
    const many = await staff('GET', `/admin/orders?lang=${lang}`, { token: demo });
    const text = JSON.stringify([one.body, many.body]);

    expect(one.status).toBe(200);
    for (const value of real) expect(text).not.toContain(value);
    expect(one.body).toMatchObject({
      masked: true,
      customer: {
        senderName: 'Z•••',
        senderEmail: 'z•••',
        recipientName: 'K•••',
        emirate: 'sharjah',
        address: null,
      },
    });
    expect(one.body.items[0]?.message).toBeNull();
    expect(many.body).toMatchObject({ masked: true, items: [{ customer: 'Z•••' }] });
  });

  it('shows the rest as it is: number, emirate, gifts, total and statuses', async () => {
    const order = await paidOrder();

    const { body } = await view(order.number, demo);

    expect(body).toMatchObject({
      number: order.number,
      status: 'placed',
      payment: 'paid',
      totalFils: 300_00,
      next: 'packed',
      items: [{ name: 'Test gift', quantity: 3, totalFils: 300_00 }],
    });
  });

  it('shows the real values to an admin', async () => {
    const order = await newOrder();

    const { body } = await view(order.number, admin);

    expect(JSON.stringify(body)).toContain(REAL.address);
  });

  it('is refused every change, and nothing changes', async () => {
    const order = await paidOrder();
    const before = await outcome(order);

    const answers = [
      await advance(order.number, 'placed', demo),
      await cancel(order.number, demo),
      await staff('POST', `/admin/orders/${order.number}/cancel`, { token: demo, body: {} }),
    ];

    for (const { status, body } of answers) {
      expect([status, body.code]).toEqual([403, 'READ_ONLY']);
    }
    expect(await outcome(order)).toEqual(before);
    expect(gateway.refunds).toEqual([]);
  });

  it('cannot read, or change anything, without a session', async () => {
    const order = await newOrder();

    for (const token of [null, 'nonsense']) {
      const answers = [
        await list('', token),
        await view(order.number, token),
        await advance(order.number, 'placed', token),
        await cancel(order.number, token),
      ];
      expect(answers.map((answer) => [answer.status, answer.body.code])).toEqual(
        answers.map(() => [401, 'NOT_LOGGED_IN']),
      );
    }
  });
});

describe('the next step', () => {
  it('moves a paid order from placed to delivered, one step at a time', async () => {
    const order = await paidOrder();
    const statuses: string[] = [];

    for (const from of ['placed', 'packed', 'shipped']) {
      const { status, body } = await advance(order.number, from);
      expect(status, JSON.stringify(body)).toBe(200);
      statuses.push(body.status);
    }

    expect(statuses).toEqual(['packed', 'shipped', 'delivered']);
    expect((await view(order.number)).body).toMatchObject({
      status: 'delivered',
      next: null,
      canCancel: false,
    });
    expect((await outcome(order)).stock).toBe(7);
  });

  it('does not pack an unpaid order', async () => {
    const order = await newOrder();

    const { status, body } = await advance(order.number, 'placed');

    expect([status, body.code]).toEqual([409, 'ORDER_NOT_PAID']);
    expect((await stored(order.number)).status).toBe('placed');
  });

  it('does not pack an order whose payment does not match', async () => {
    const order = await orderWithPage();
    gateway.pay(order.session, { amountTotal: 5 });
    await settle(order.number, order.token);

    const { body } = await advance(order.number, 'placed');

    expect(body.code).toBe('ORDER_NOT_PAID');
  });

  it('moves one step when the button is pressed three times', async () => {
    const order = await paidOrder();

    const answers = await Promise.all([
      advance(order.number, 'placed'),
      advance(order.number, 'placed'),
      advance(order.number, 'placed'),
    ]);

    expect(answers.map((answer) => [answer.status, answer.body.code ?? null]).sort()).toEqual([
      [200, null],
      [409, 'ORDER_CHANGED'],
      [409, 'ORDER_CHANGED'],
    ]);
    expect((await stored(order.number)).status).toBe('packed');
  });

  it('refuses a status other than the one the order is in', async () => {
    const order = await paidOrder();

    for (const from of ['packed', 'shipped', 'delivered', 'cancelled']) {
      const { status, body } = await advance(order.number, from);
      expect([from, status, body.code]).toEqual([from, 409, 'ORDER_CHANGED']);
    }
    expect((await stored(order.number)).status).toBe('placed');
  });

  it('has no step after delivered, or for a cancelled order', async () => {
    const delivered = await paidOrder();
    for (const from of ['placed', 'packed', 'shipped']) await advance(delivered.number, from);
    const cancelled = await newOrder();
    await cancel(cancelled.number);

    const afterDelivered = await advance(delivered.number, 'delivered');
    const afterCancelled = await advance(cancelled.number, 'cancelled');

    expect(afterDelivered.body.code).toBe('ORDER_CANNOT_ADVANCE');
    expect(afterCancelled.body.code).toBe('ORDER_CANNOT_ADVANCE');
    expect((await stored(cancelled.number)).status).toBe('cancelled');
  });

  it.each([
    ['nothing', {}],
    ['a status that does not exist', { from: 'lost' }],
    ['a field of its own', { from: 'placed', to: 'delivered' }],
    ['a status as a list', { from: ['placed'] }],
  ])('refuses %s', async (_case, body) => {
    const order = await paidOrder();

    const answer = await staff<Answer>('POST', `/admin/orders/${order.number}/advance`, {
      token: admin,
      body,
    });

    expect([answer.status, answer.body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect((await stored(order.number)).status).toBe('placed');
  });

  it('answers an unknown order alike', async () => {
    const { status, body } = await advance('FR-0000000000', 'placed');

    expect([status, body.code]).toEqual([404, 'ORDER_NOT_FOUND']);
  });
});

describe('cancelling', () => {
  it('cancels an unpaid order and gives its stock back, once', async () => {
    const order = await newOrder();
    expect((await outcome(order)).stock).toBe(7);

    const first = await cancel(order.number);
    const second = await cancel(order.number);

    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ status: 'cancelled', next: null, canCancel: false });
    expect([second.status, second.body.code]).toEqual([409, 'ORDER_CHANGED']);
    expect(await outcome(order)).toEqual({
      status: 'cancelled',
      paymentStatus: 'unpaid',
      payment: null,
      stock: 10,
    });
  });

  it('gives the stock back once when two cancels arrive together', async () => {
    const order = await paidOrder();

    const answers = await Promise.all([cancel(order.number), cancel(order.number)]);

    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409]);
    expect((await outcome(order)).stock).toBe(10);
    expect(gateway.refunds).toHaveLength(1);
  });

  it('closes an open payment page first, so that nobody can pay it afterwards', async () => {
    const order = await orderWithPage();
    let statusWhenClosed: string | null = null;
    gateway.beforeClose = async () => {
      statusWhenClosed = (await stored(order.number)).status;
    };

    const { status, body } = await cancel(order.number);

    expect(status).toBe(200);
    expect(body).toMatchObject({ status: 'cancelled', payment: 'unpaid' });
    // The order was still placed when Stripe was asked to close the page.
    expect(statusWhenClosed).toBe('placed');
    expect((await gateway.findSession(order.session)).status).toBe('expired');
    expect(await outcome(order)).toEqual({
      status: 'cancelled',
      paymentStatus: 'unpaid',
      payment: 'closed',
      stock: 10,
    });
    expect(gateway.refunds).toEqual([]);
  });

  it('changes nothing when Stripe cannot be reached to close the page', async () => {
    const order = await orderWithPage();
    gateway.unreachable = true;

    const { status, body } = await cancel(order.number);

    expect([status, body.code]).toEqual([503, 'PAYMENT_UNAVAILABLE']);
    expect(await outcome(order)).toEqual({
      status: 'placed',
      paymentStatus: 'unpaid',
      payment: 'open',
      stock: 7,
    });
  });

  it('changes nothing when Stripe answers but will not close the page', async () => {
    const order = await orderWithPage();
    gateway.refusingToClose = true;

    const { status, body } = await cancel(order.number);

    expect([status, body.code]).toEqual([503, 'PAYMENT_UNAVAILABLE']);
    expect(await outcome(order)).toMatchObject({ status: 'placed', payment: 'open', stock: 7 });
    expect((await gateway.findSession(order.session)).status).toBe('open');
  });

  it('refunds a payment that was made while the page was being closed', async () => {
    const order = await orderWithPage();
    gateway.beforeClose = async () => gateway.pay(order.session);

    const { status, body } = await cancel(order.number);

    expect(status).toBe(200);
    expect(body).toMatchObject({ status: 'cancelled', payment: 'refunded' });
    expect(await outcome(order)).toEqual({
      status: 'cancelled',
      paymentStatus: 'refunded',
      payment: 'refunded',
      stock: 10,
    });
    expect(gateway.refunds).toEqual([`pi_${order.session}`]);
  });

  it('refunds a paid order in full, once, and returns its stock', async () => {
    const order = await paidOrder();

    const { status, body } = await cancel(order.number);
    await cancel(order.number);

    expect(status).toBe(200);
    expect(body).toMatchObject({ status: 'cancelled', payment: 'refunded' });
    expect(await outcome(order)).toEqual({
      status: 'cancelled',
      paymentStatus: 'refunded',
      payment: 'refunded',
      stock: 10,
    });
    expect(gateway.refunds).toEqual([`pi_${order.session}`]);
  });

  it('cancels a packed order too', async () => {
    const order = await paidOrder();
    await advance(order.number, 'placed');

    const { status, body } = await cancel(order.number);

    expect([status, body.status, body.payment]).toEqual([200, 'cancelled', 'refunded']);
    expect((await outcome(order)).stock).toBe(10);
  });

  it.each([
    ['shipped', ['placed', 'packed']],
    ['delivered', ['placed', 'packed', 'shipped']],
  ])('refuses a %s order, and changes nothing', async (target, steps) => {
    const order = await paidOrder();
    for (const from of steps) await advance(order.number, from);

    const { status, body } = await cancel(order.number);

    expect([status, body.code]).toEqual([409, 'ORDER_CANNOT_CANCEL']);
    expect(await outcome(order)).toMatchObject({ status: target, payment: 'paid', stock: 7 });
    expect(gateway.refunds).toEqual([]);
  });

  // The order is read before Stripe is asked, and locked after: it can move in between.
  it('does not cancel an order that was shipped while Stripe was being asked', async () => {
    const order = await orderWithPage();
    gateway.beforeClose = async () => {
      gateway.pay(order.session);
      await settle(order.number, order.token);
      await advance(order.number, 'placed');
      await advance(order.number, 'packed');
    };

    const { status, body } = await cancel(order.number);

    expect([status, body.code]).toEqual([409, 'ORDER_CANNOT_CANCEL']);
    expect(await outcome(order)).toMatchObject({ status: 'shipped', payment: 'paid', stock: 7 });
    expect(gateway.refunds).toEqual([]);
  });

  it('does not return stock that was already returned', async () => {
    const order = await newOrder();
    await em().nativeUpdate(Order, { number: order.number }, { stockReleasedAt: new Date() });

    const { status, body } = await cancel(order.number);

    expect([status, body.code]).toEqual([409, 'ORDER_CHANGED']);
    expect(await outcome(order)).toMatchObject({ status: 'placed', stock: 7 });
  });

  it('settles a payment that does not match by refunding all of it', async () => {
    const order = await orderWithPage();
    gateway.pay(order.session, { amountTotal: 123_00 });
    await settle(order.number, order.token);
    expect((await view(order.number)).body).toMatchObject({ payment: 'review', needsPerson: true });

    const { body } = await cancel(order.number);

    expect(body).toMatchObject({ status: 'cancelled', payment: 'refunded', needsPerson: false });
    expect(gateway.refunds).toEqual([`pi_${order.session}`]);
    expect((await outcome(order)).stock).toBe(10);
  });

  it('stays cancelled with the refund due when the refund fails, and the task sends it', async () => {
    const order = await paidOrder();
    gateway.refusingRefunds = true;

    const { status, body } = await cancel(order.number);

    expect(status).toBe(200);
    expect(body).toMatchObject({ status: 'cancelled', payment: 'refunding', needsPerson: true });
    expect(await outcome(order)).toMatchObject({ status: 'cancelled', payment: 'refund_due' });
    expect(gateway.refunds).toEqual([]);

    gateway.refusingRefunds = false;
    expect(await sendDueRefunds(em(), gateway)).toBe(1);

    expect(await outcome(order)).toMatchObject({ paymentStatus: 'refunded', payment: 'refunded' });
    expect(gateway.refunds).toEqual([`pi_${order.session}`]);
  });

  it('does not ask for the refund again when a cancelled order is cancelled again', async () => {
    const order = await paidOrder();
    gateway.refusingRefunds = true;
    await cancel(order.number);
    gateway.refusingRefunds = false;

    const again = await cancel(order.number);

    expect([again.status, again.body.code]).toEqual([409, 'ORDER_CHANGED']);
    expect(gateway.refunds).toEqual([]);
  });

  it('ends in one of two clean states when a page is made as the order is cancelled', async () => {
    const order = await newOrder();

    const [paying, cancelled] = await Promise.all([
      pay(order.number, order.token),
      cancel(order.number),
    ]);

    const after = await outcome(order);
    if (cancelled.status === 200) {
      // The page, if one was made, was closed with the order.
      expect(after).toMatchObject({ status: 'cancelled', stock: 10 });
      expect([null, 'closed']).toContain(after.payment);
      expect([200, 409]).toContain(paying.status);
    } else {
      // The shopper's page came first and could not be closed in time: nothing changed.
      expect([409, 503]).toContain(cancelled.status);
      expect(after).toMatchObject({ status: 'placed', payment: 'open', stock: 7 });
    }
  });

  it('refuses an order that has a payment when there are no Stripe keys, and changes nothing', async () => {
    const order = await paidOrder();
    const before = await outcome(order);

    const { status, body } = await cancel(order.number, admin, originWithoutStripe);

    expect([status, body.code]).toEqual([503, 'PAYMENT_UNAVAILABLE']);
    expect(await outcome(order)).toEqual(before);
  });

  it('cancels an order that has no payment, also without Stripe keys', async () => {
    const order = await newOrder();

    const { status, body } = await cancel(order.number, admin, originWithoutStripe);

    expect([status, body.status]).toEqual([200, 'cancelled']);
    expect((await outcome(order)).stock).toBe(10);
  });

  it('takes nothing from the browser', async () => {
    const order = await paidOrder();

    const { status, body } = await staff<Answer>('POST', `/admin/orders/${order.number}/cancel`, {
      token: admin,
      body: { refund: false },
    });

    expect([status, body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect((await outcome(order)).status).toBe('placed');
  });
});
