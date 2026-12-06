// The overview: what counts as a sale, the days in the shop's time, the best gifts and what
// is running out. The figures are asked for with a clock of the test's choosing.
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getStats } from '../src/admin/stats/get-stats.js';
import type { StatsResponse } from '../src/admin/stats/dto/responses.js';
import { createAdmin } from '../src/auth/create-admin.js';
import { Product, ProductVariant } from '../src/catalog/entities/index.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import { Order, OrderItem } from '../src/orders/entities/index.js';
import type { OrderStatus, PaymentStatus } from '../src/orders/order-limits.js';
import { newOrderNumber } from '../src/orders/order-number.js';
import { Payment } from '../src/payments/entities/index.js';
import type { PaymentState } from '../src/payments/payment-states.js';
import { type ErrorBody, shopClient } from './shop-client.js';
import { startApp } from './start-app.js';
import { createTemporaryDatabase } from './temporary-database.js';

const ADMIN = { email: 'admin@example.com', password: 'a long password for tests' };

let database: Awaited<ReturnType<typeof createTemporaryDatabase>>;
let app: INestApplication;
let origin: string;
let admin: string;
let demo: string;

const { em, makeGift } = shopClient(
  () => database,
  () => origin,
);

beforeAll(async () => {
  database = await createTemporaryDatabase();
  await database.orm.migrator.up();
  await seedCatalog(database.orm.em.fork());
  // The sample catalog has gifts that are running low. These tests count their own.
  await database.orm.em.fork().nativeUpdate(ProductVariant, {}, { stock: 100 });
  await createAdmin(database.orm.em.fork(), ADMIN.email, ADMIN.password);
  ({ app, origin } = await startApp(database.url));
  admin = (await staff('POST', '/auth/login', { body: ADMIN })).token as string;
  demo = (await staff('POST', '/auth/demo')).token as string;
});

afterAll(async () => {
  await app.close();
  await database.drop();
});

beforeEach(async () => {
  await em().nativeDelete(Payment, {});
  await em().nativeDelete(Order, {});
  await em().nativeDelete(Product, { slug: { $like: 'test-gift-%' } });
});

let visitors = 0;
async function staff<Body = unknown>(
  method: string,
  path: string,
  { token, body }: { token?: string | null; body?: unknown } = {},
) {
  visitors += 1;
  const response = await fetch(`${origin}${path}`, {
    method,
    headers: {
      'x-forwarded-for': `10.5.${Math.floor(visitors / 250)}.${(visitors % 250) + 1}`,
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

// A Sunday, at 14:00 in the UAE. In UTC the shop's day runs from 20:00 to 20:00.
const NOW = new Date('2026-12-06T10:00:00Z');
const stats = (now = NOW, lang: 'en' | 'ar' = 'en') => getStats(em(), now, lang);
const sales = async (now = NOW) =>
  Object.fromEntries((await stats(now)).days.map((day) => [day.date, day.salesFils]));

interface Made {
  at?: string;
  status?: OrderStatus;
  payment?: PaymentStatus;
  totalFils?: number;
  /** What the payment row says, when the order has one. */
  state?: PaymentState;
  items?: { slug: string; nameEn?: string; nameAr?: string; quantity: number }[];
}

let made = 0;
/** An order with the facts that decide whether it is a sale. */
async function order({
  at = '2026-12-06T08:00:00Z',
  status = 'placed',
  payment = 'paid',
  totalFils = 100_00,
  state,
  items = [],
}: Made = {}) {
  made += 1;
  const fork = em();
  const stored = fork.create(Order, {
    number: newOrderNumber(),
    language: 'en',
    totalFils,
    status,
    paymentStatus: payment,
    holdExpiresAt: new Date(at),
    createdAt: new Date(at),
  });
  for (const item of items) {
    fork.create(OrderItem, {
      order: stored,
      productSlug: item.slug,
      sku: `${item.slug}-A`.toUpperCase(),
      nameEn: item.nameEn ?? item.slug,
      nameAr: item.nameAr ?? `عربي ${item.slug}`,
      priceFils: 10_00,
      wrapPriceFils: 0,
      quantity: item.quantity,
      createdAt: new Date(at),
    });
  }
  if (state) {
    fork.create(Payment, {
      order: stored,
      sessionId: `cs_test_stats_${made}`,
      amountFils: totalFils,
      state,
    });
  }
  await fork.flush();
  return stored.number;
}

describe('the answer', () => {
  it('is for both roles, and not for a visitor with no session', async () => {
    expect((await staff('GET', '/admin/stats', { token: null })).status).toBe(401);
    expect((await staff('GET', '/admin/stats', { token: admin })).status).toBe(200);
    expect((await staff('GET', '/admin/stats', { token: demo })).status).toBe(200);
  });

  it('has 7 days and the shape the page needs', async () => {
    const { body } = await staff<StatsResponse>('GET', '/admin/stats', { token: admin });

    expect(body.days).toHaveLength(7);
    expect(body.totals).toEqual({ orders: 0, salesFils: 0, averageFils: null });
    expect(body.topGifts).toEqual([]);
    expect(body.runningLow).toMatchObject({ total: 0, items: [] });
    expect(body.needsPerson).toBe(0);
  });

  it('checks the query', async () => {
    for (const query of ['?lang=fr', '?extra=1', '?days=30']) {
      expect((await staff('GET', `/admin/stats${query}`, { token: admin })).status, query).toBe(
        400,
      );
    }
  });

  it('holds nothing about a customer', async () => {
    const number = await order({ items: [{ slug: 'a-gift', quantity: 1 }] });
    await em().nativeUpdate(
      Order,
      { number },
      { senderName: 'Zainab Almansoori', senderEmail: 'zainab@example.com', address: 'Villa 9' },
    );

    const { body } = await staff<StatsResponse>('GET', '/admin/stats', { token: demo });

    const text = JSON.stringify(body);
    for (const real of ['Zainab', 'zainab@example.com', 'Villa 9', number]) {
      expect(text).not.toContain(real);
    }
  });
});

describe('the days', () => {
  it('ends with today and goes back 6 days, oldest first', async () => {
    const { days } = await stats();

    expect(days.map((day) => day.date)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(days.every((day) => day.orders === 0 && day.salesFils === 0)).toBe(true);
  });

  it('puts an order on the day it was placed in the UAE, not in UTC', async () => {
    // 23:59 in the UAE on the 5th is 19:59 UTC on the 5th. 00:00 on the 6th is 20:00 UTC.
    await order({ at: '2026-12-05T19:59:59Z', totalFils: 11_00 });
    await order({ at: '2026-12-05T20:00:00Z', totalFils: 22_00 });
    // 02:00 in the UAE on the 6th is 22:00 UTC on the 5th: the 6th, though UTC says the 5th.
    await order({ at: '2026-12-05T22:00:00Z', totalFils: 33_00 });

    expect(await sales()).toMatchObject({ '2026-12-05': 11_00, '2026-12-06': 55_00 });
  });

  it('includes the first moment of the first day, and leaves out the moment before it', async () => {
    await order({ at: '2026-11-29T19:59:59Z', totalFils: 1_00 });
    await order({ at: '2026-11-29T20:00:00Z', totalFils: 2_00 });

    const days = await sales();

    expect(days['2026-11-30']).toBe(2_00);
    expect(Object.values(days).reduce((sum, value) => sum + value, 0)).toBe(2_00);
  });

  it('leaves out an order of a day that has not started, and takes it in when it has', async () => {
    await order({
      at: '2026-12-06T20:00:00Z',
      totalFils: 7_00,
      items: [{ slug: 'tomorrow', quantity: 3 }],
    });

    const now = await stats();
    expect(now.totals.salesFils).toBe(0);
    expect(now.topGifts).toEqual([]);
    const later = new Date('2026-12-06T20:05:00Z');
    expect((await sales(later))['2026-12-07']).toBe(7_00);
    // The window moved a day: the first day is now the 1st.
    expect(Object.keys(await sales(later))[0]).toBe('2026-12-01');
  });

  it('adds up the orders and the money of one day', async () => {
    await order({ at: '2026-12-03T06:00:00Z', totalFils: 10_00 });
    await order({ at: '2026-12-03T09:00:00Z', totalFils: 25_50 });
    await order({ at: '2026-12-04T09:00:00Z', totalFils: 1_00 });

    const { days, totals } = await stats();

    expect(days.find((day) => day.date === '2026-12-03')).toEqual({
      date: '2026-12-03',
      orders: 2,
      salesFils: 35_50,
    });
    expect(totals).toMatchObject({ orders: 3, salesFils: 36_50 });
  });
});

describe('what counts as a sale', () => {
  it.each(['placed', 'packed', 'shipped', 'delivered'] as const)(
    'counts a paid order that is %s',
    async (status) => {
      await order({ status, payment: 'paid', totalFils: 40_00, state: 'paid' });

      expect((await stats()).totals).toMatchObject({ orders: 1, salesFils: 40_00 });
    },
  );

  it('counts a paid order that has no payment row, as the sample orders are', async () => {
    await order({ payment: 'paid', totalFils: 40_00 });

    expect((await stats()).totals.orders).toBe(1);
  });

  it.each([
    ['an unpaid order', { payment: 'unpaid', status: 'placed' }],
    ['an unpaid order with an open payment page', { payment: 'unpaid', state: 'open' }],
    ['an order cancelled before it was paid', { payment: 'unpaid', status: 'cancelled' }],
    [
      'a cancelled order whose refund is still due',
      { payment: 'paid', status: 'cancelled', state: 'refund_due' },
    ],
    [
      'a cancelled order that was refunded',
      { payment: 'refunded', status: 'cancelled', state: 'refunded' },
    ],
    ['an order whose payment does not match', { payment: 'unpaid', state: 'mismatch' }],
  ] as const)('does not count %s', async (_what, made) => {
    await order({ ...made, totalFils: 40_00 });

    expect((await stats()).totals).toEqual({ orders: 0, salesFils: 0, averageFils: null });
  });

  it('counts only the paid ones among several', async () => {
    await order({ totalFils: 10_00 });
    await order({ payment: 'unpaid', totalFils: 99_00 });
    await order({ payment: 'refunded', status: 'cancelled', totalFils: 88_00 });
    await order({ status: 'delivered', totalFils: 20_00 });

    expect((await stats()).totals).toMatchObject({ orders: 2, salesFils: 30_00 });
  });
});

describe('the average order', () => {
  it.each([
    [[1000, 1000, 1000, 1000], 1000],
    [[1000, 1000, 1000, 1002], 1001],
    [[1, 0, 0, 0], 0],
    [[1, 1, 0, 0], 1],
    [[4550], 4550],
    [[1, 2], 2],
  ])('of %j is %j fils, halves up, in whole fils', async (totals, average) => {
    for (const totalFils of totals) await order({ totalFils });

    const { totals: result } = await stats();

    expect(result.averageFils).toBe(average);
    expect(Number.isInteger(result.averageFils)).toBe(true);
  });

  it('is nothing with no orders', async () => {
    expect((await stats()).totals.averageFils).toBeNull();
  });
});

describe('the best gifts', () => {
  const lines = (...pieces: [string, number][]) =>
    pieces.map(([slug, quantity]) => ({ slug, quantity }));

  it('puts the most pieces first, over all the orders of the 7 days', async () => {
    await order({ items: lines(['mug', 2], ['candle', 5]) });
    await order({ at: '2026-12-02T08:00:00Z', items: lines(['mug', 4], ['plant', 1]) });

    const { topGifts } = await stats();

    expect(topGifts).toEqual([
      { slug: 'mug', name: 'mug', quantity: 6 },
      { slug: 'candle', name: 'candle', quantity: 5 },
      { slug: 'plant', name: 'plant', quantity: 1 },
    ]);
  });

  it('gives a tie to the lower name, then the lower address', async () => {
    await order({
      items: [
        { slug: 'b-slug', nameEn: 'Same name', quantity: 3 },
        { slug: 'a-slug', nameEn: 'Same name', quantity: 3 },
        { slug: 'z-slug', nameEn: 'Alpha', quantity: 3 },
      ],
    });

    expect((await stats()).topGifts.map((gift) => gift.slug)).toEqual([
      'z-slug',
      'a-slug',
      'b-slug',
    ]);
  });

  it('shows 5 at most', async () => {
    await order({
      items: Array.from({ length: 7 }, (_, index) => ({ slug: `g${index}`, quantity: index + 1 })),
    });

    const { topGifts } = await stats();

    expect(topGifts.map((gift) => gift.slug)).toEqual(['g6', 'g5', 'g4', 'g3', 'g2']);
  });

  it('is named as the order named it, in the language asked for', async () => {
    await order({
      items: [{ slug: 'mug', nameEn: 'Old mug name', nameAr: 'اسم قديم', quantity: 1 }],
    });
    await order({
      at: '2026-12-06T09:00:00Z',
      items: [{ slug: 'mug', nameEn: 'New mug name', nameAr: 'اسم جديد', quantity: 1 }],
    });

    expect((await stats(NOW, 'en')).topGifts[0]).toMatchObject({ name: 'New mug name' });
    expect((await stats(NOW, 'ar')).topGifts[0]).toMatchObject({ name: 'اسم جديد', quantity: 2 });
  });

  it('leaves out orders that are not sales and orders outside the 7 days', async () => {
    await order({ payment: 'unpaid', items: lines(['unpaid', 9]) });
    await order({ payment: 'refunded', status: 'cancelled', items: lines(['refunded', 9]) });
    await order({
      payment: 'paid',
      status: 'cancelled',
      state: 'refund_due',
      items: lines(['due', 9]),
    });
    await order({ at: '2026-11-20T08:00:00Z', items: lines(['old', 9]) });
    await order({ items: lines(['counted', 1]) });

    expect((await stats()).topGifts.map((gift) => gift.slug)).toEqual(['counted']);
  });
});

describe('what is running low', () => {
  it('lists variants of shown products with 5 or fewer left, fewest first', async () => {
    const five = await makeGift({ stock: 5 });
    const zero = await makeGift({ stock: 0 });
    await makeGift({ stock: 6 });
    const two = await makeGift({ stock: 2 });

    const { runningLow } = await stats();

    expect(runningLow.items.map((item) => [item.sku, item.stock])).toEqual([
      [zero.sku, 0],
      [two.sku, 2],
      [five.sku, 5],
    ]);
    expect(runningLow.total).toBe(3);
    expect(runningLow.items[0]).toMatchObject({
      name: 'Test gift',
      variantName: 'Standard',
      slug: expect.stringMatching(/^test-gift-/),
    });
  });

  it('leaves out hidden products', async () => {
    const hidden = await makeGift({ stock: 1 });
    await hidden.change({ isActive: false });
    const shown = await makeGift({ stock: 1 });

    const { runningLow } = await stats();

    expect(runningLow.items.map((item) => item.sku)).toEqual([shown.sku]);
    expect(runningLow.total).toBe(1);
  });

  it('shows 10 at most, and says how many there are in all', async () => {
    for (let index = 0; index < 12; index += 1) await makeGift({ stock: index % 6 });

    const { runningLow } = await stats();

    expect(runningLow.items).toHaveLength(10);
    expect(runningLow.total).toBe(12);
    const stocks = runningLow.items.map((item) => item.stock);
    expect(stocks).toEqual([...stocks].sort((a, b) => a - b));
  });

  it('names the product and the variant in the language asked for', async () => {
    await makeGift({ stock: 1 });

    const { runningLow } = await stats(NOW, 'ar');

    expect(runningLow.items[0]).toMatchObject({ name: 'هدية للاختبار', variantName: 'قياسي' });
  });
});

describe('orders that need a person', () => {
  it('counts the same orders as the orders list does', async () => {
    await order({ payment: 'unpaid', state: 'mismatch' });
    await order({ payment: 'paid', status: 'cancelled', state: 'refund_due' });
    await order({ payment: 'paid', state: 'paid' });
    await order({ payment: 'refunded', status: 'cancelled', state: 'refunded' });

    const { needsPerson } = await stats();
    const listed = await staff<{ total: number }>('GET', '/admin/orders?status=attention', {
      token: admin,
    });

    expect(needsPerson).toBe(2);
    expect(listed.body.total).toBe(needsPerson);
  });
});
