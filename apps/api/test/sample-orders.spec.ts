// The invented orders for the demo: what they are, that they are safe to leave in a real
// shop, and that the overview agrees with them.
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getStats } from '../src/admin/stats/get-stats.js';
import { createAdmin } from '../src/auth/create-admin.js';
import { ProductVariant } from '../src/catalog/entities/index.js';
import {
  removeSampleOrders,
  SAMPLE_ORDER_PREFIX,
  seedSampleOrders,
} from '../src/database/seed/sample-orders.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import { Order, OrderItem } from '../src/orders/entities/index.js';
import { newOrderNumber } from '../src/orders/order-number.js';
import { releaseExpiredHolds } from '../src/orders/release-expired-holds.js';
import { Payment } from '../src/payments/entities/index.js';
import { sendDueRefunds } from '../src/payments/send-due-refunds.js';
import { type ErrorBody } from './shop-client.js';
import { startApp } from './start-app.js';
import { createTemporaryDatabase } from './temporary-database.js';

const ADMIN = { email: 'admin@example.com', password: 'a long password for tests' };
// A Sunday afternoon in the UAE.
const NOW = new Date('2026-12-06T10:00:00Z');

let database: Awaited<ReturnType<typeof createTemporaryDatabase>>;
let app: INestApplication;
let origin: string;
let admin: string;

const em = () => database.orm.em.fork();

beforeAll(async () => {
  database = await createTemporaryDatabase();
  await database.orm.migrator.up();
  await seedCatalog(database.orm.em.fork());
  await createAdmin(database.orm.em.fork(), ADMIN.email, ADMIN.password);
  ({ app, origin } = await startApp(database.url));
  admin = (await staff('POST', '/auth/login', { body: ADMIN })).token as string;
});

afterAll(async () => {
  await app.close();
  await database.drop();
});

beforeEach(async () => {
  await em().nativeDelete(Order, {});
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
      'x-forwarded-for': `10.6.${Math.floor(visitors / 250)}.${(visitors % 250) + 1}`,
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

const samples = () =>
  em().find(
    Order,
    { number: { $like: `${SAMPLE_ORDER_PREFIX}%` } },
    { orderBy: { number: 'asc' } },
  );
const stockNow = async () =>
  (await em().find(ProductVariant, {}, { orderBy: { id: 'asc' } })).map((variant) => variant.stock);

describe('writing the sample orders', () => {
  it('writes 40, with numbers that are order numbers and can be found again', async () => {
    expect(await seedSampleOrders(em(), NOW)).toBe(40);

    const orders = await samples();
    expect(orders).toHaveLength(40);
    for (const order of orders) {
      expect(order.number).toMatch(/^FR-[0-9A-HJKMNP-TV-Z]{10}$/);
      expect(order.number).toHaveLength(13);
    }
    expect(await em().count(Order)).toBe(40);
  });

  it('makes everything up: names, emails and addresses are not a real person', async () => {
    await seedSampleOrders(em(), NOW);

    for (const order of await samples()) {
      expect(order.senderEmail).toMatch(/^sample\.sender\.\d+@example\.invalid$/);
      expect(order.recipientName).toMatch(/Sample|نموذج/);
      expect(order.address).toMatch(/^Sample Villa \d+, Sample Street \d+$/);
      expect(order.senderName).toBeTruthy();
    }
  });

  it('is in both languages, with a card message on some of the lines', async () => {
    await seedSampleOrders(em(), NOW);

    const orders = await samples();
    expect(new Set(orders.map((order) => order.language))).toEqual(new Set(['en', 'ar']));
    const items = await em().find(OrderItem, {});
    expect(items.length).toBeGreaterThan(40);
    expect(items.some((item) => item.cardMessage)).toBe(true);
    expect(items.some((item) => item.wrapNameEn)).toBe(true);
  });

  it('spreads over 14 days, none in the future, with the statuses a shop has', async () => {
    await seedSampleOrders(em(), NOW);

    const orders = await samples();
    const days = new Set(
      orders.map((order) => Math.floor((NOW.getTime() - order.createdAt.getTime()) / 86_400_000)),
    );
    expect(Math.max(...orders.map((order) => order.createdAt.getTime()))).toBeLessThan(
      NOW.getTime(),
    );
    expect(Math.min(...days)).toBe(0);
    expect(Math.max(...days)).toBeGreaterThanOrEqual(13);
    expect(new Set(orders.map((order) => order.status))).toEqual(
      new Set(['placed', 'packed', 'shipped', 'delivered', 'cancelled']),
    );
  });

  it('has a sale on every one of the last 7 days', async () => {
    await seedSampleOrders(em(), NOW);

    const { days } = await getStats(em(), NOW, 'en');

    expect(days.map((day) => day.orders > 0)).toEqual(Array(7).fill(true));
  });

  it('adds up each order from its lines', async () => {
    await seedSampleOrders(em(), NOW);

    for (const order of await samples()) {
      const items = await em().find(OrderItem, { order });
      const total = items.reduce(
        (sum, item) => sum + item.quantity * (item.priceFils + item.wrapPriceFils),
        0,
      );
      expect(order.totalFils, order.number).toBe(total);
      expect(total).toBeGreaterThan(0);
    }
  });

  it('gives the same shape each time it is written for the same day', async () => {
    await seedSampleOrders(em(), NOW);
    const shape = async () =>
      (await samples()).map((order) => [order.number, order.status, order.totalFils]);
    const first = await shape();
    await seedSampleOrders(em(), NOW);

    expect(await shape()).toEqual(first);
  });

  // As long as a hook that makes a database gets: under the whole suite that took over the
  // usual 5 seconds.
  it('says there is no catalog when there is none', { timeout: 30_000 }, async () => {
    const empty = await createTemporaryDatabase();
    try {
      await empty.orm.migrator.up();

      await expect(seedSampleOrders(empty.orm.em.fork(), NOW)).rejects.toThrow(/Run db:seed first/);
      expect(await empty.orm.em.fork().count(Order)).toBe(0);
    } finally {
      await empty.drop();
    }
  });
});

describe('writing them again, and taking them away', () => {
  it('replaces the earlier ones instead of adding to them', async () => {
    await seedSampleOrders(em(), NOW);
    const later = new Date(NOW.getTime() + 2 * 86_400_000);

    await seedSampleOrders(em(), later);

    expect(await em().count(Order)).toBe(40);
    expect(await em().count(OrderItem)).toBeGreaterThan(40);
    const newest = Math.max(...(await samples()).map((order) => order.createdAt.getTime()));
    expect(newest).toBeGreaterThan(NOW.getTime());
    // The lines of the first run went with their orders: every line is of an order that is there.
    const lines = await em().find(OrderItem, {}, { populate: ['order'] });
    expect(lines.every((line) => line.order.number.startsWith(SAMPLE_ORDER_PREFIX))).toBe(true);
  });

  it('removes the sample orders and their lines, and no other order', async () => {
    const real = newOrderNumber();
    const fork = em();
    fork.create(Order, {
      number: real,
      language: 'en',
      totalFils: 50_00,
      status: 'placed',
      paymentStatus: 'paid',
      holdExpiresAt: NOW,
      createdAt: NOW,
    });
    await fork.flush();
    await seedSampleOrders(em(), NOW);

    expect(await removeSampleOrders(em())).toBe(40);

    expect((await em().find(Order, {})).map((order) => order.number)).toEqual([real]);
    expect(await em().count(OrderItem)).toBe(0);
  });

  it('leaves a real order alone even when its number starts like a sample number', async () => {
    const fork = em();
    fork.create(Order, {
      number: `${SAMPLE_ORDER_PREFIX}ZZZZ`,
      language: 'en',
      senderEmail: 'a.real.shopper@example.com',
      totalFils: 50_00,
      status: 'placed',
      paymentStatus: 'paid',
      holdExpiresAt: NOW,
      createdAt: NOW,
    });
    await fork.flush();
    await seedSampleOrders(em(), NOW);

    expect(await removeSampleOrders(em())).toBe(40);
    expect(await seedSampleOrders(em(), NOW)).toBe(40);

    const numbers = (await em().find(Order, {})).map((order) => order.number);
    expect(numbers).toContain(`${SAMPLE_ORDER_PREFIX}ZZZZ`);
    expect(numbers).toHaveLength(41);
  });

  it('removes nothing when there is nothing to remove', async () => {
    expect(await removeSampleOrders(em())).toBe(0);
  });
});

describe('leaving them in a real shop', () => {
  it('writes no payment, takes no stock and links no variant', async () => {
    const before = await stockNow();

    await seedSampleOrders(em(), NOW);

    expect(await em().count(Payment)).toBe(0);
    expect(await stockNow()).toEqual(before);
    const items = await em().find(OrderItem, {}, { populate: ['variant'] });
    expect(items.every((item) => item.variant === null)).toBe(true);
  });

  it('has no order that is both placed and unpaid, and a cancelled order has given its stock back', async () => {
    await seedSampleOrders(em(), NOW);

    for (const order of await samples()) {
      expect(order.status === 'placed' && order.paymentStatus === 'unpaid', order.number).toBe(
        false,
      );
      expect(order.stockReleasedAt !== null, order.number).toBe(order.status === 'cancelled');
    }
  });

  it('is left alone by the task that releases holds, whenever it runs', async () => {
    await seedSampleOrders(em(), NOW);
    const before = (await samples()).map((order) => [order.number, order.status]);

    const released = await releaseExpiredHolds(em(), new Date(NOW.getTime() + 10 * 86_400_000));

    expect(released).toBe(0);
    expect((await samples()).map((order) => [order.number, order.status])).toEqual(before);
  });

  it('has no refund for the task that sends refunds', async () => {
    await seedSampleOrders(em(), NOW);

    const gateway = {
      refund: () => {
        throw new Error('Stripe must not be asked about a sample order');
      },
    };

    expect(await sendDueRefunds(em(), gateway as never)).toBe(0);
  });

  it('can be cancelled in the dashboard without asking Stripe or changing stock', async () => {
    await seedSampleOrders(em(), NOW);
    const before = await stockNow();
    const open = (await samples()).find(
      (order) => order.status === 'placed' || order.status === 'packed',
    );
    expect(open, 'a sample order that can be cancelled').toBeDefined();

    // The application here has no Stripe keys: an order with a payment would be refused.
    const { status, body } = await staff<{ status: string }>(
      'POST',
      `/admin/orders/${open?.number}/cancel`,
      { token: admin },
    );

    expect([status, body.status]).toEqual([200, 'cancelled']);
    expect(await stockNow()).toEqual(before);
  });

  it('is shown by the dashboard with the names of its made-up people', async () => {
    await seedSampleOrders(em(), NOW);

    const { body } = await staff<{ total: number; items: { customer: string | null }[] }>(
      'GET',
      '/admin/orders',
      { token: admin },
    );

    expect(body.total).toBe(40);
    expect(body.items.every((item) => item.customer)).toBe(true);
  });
});

describe('the overview and the orders', () => {
  /** The shop's day of a moment, written by the platform and not by the code being tested. */
  const dayOf = (iso: string) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dubai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));

  /** Every order, read through the orders endpoint, a page at a time. */
  async function everyOrder() {
    const all: { placedAt: string; status: string; payment: string; totalFils: number }[] = [];
    for (let page = 1; ; page += 1) {
      const { body } = await staff<{ items: (typeof all)[number][]; total: number }>(
        'GET',
        `/admin/orders?page=${page}`,
        { token: admin },
      );
      all.push(...body.items);
      if (all.length >= body.total || body.items.length === 0) return all;
    }
  }

  it('agree on each day, from the orders as the orders list shows them', async () => {
    await seedSampleOrders(em(), NOW);

    const { days, totals } = await getStats(em(), NOW, 'en');

    const sold = (await everyOrder()).filter(
      (order) => order.payment === 'paid' && order.status !== 'cancelled',
    );
    for (const day of days) {
      const that = sold.filter((order) => dayOf(order.placedAt) === day.date);
      expect(day.orders, day.date).toBe(that.length);
      expect(day.salesFils, day.date).toBe(that.reduce((sum, order) => sum + order.totalFils, 0));
    }
    expect(totals.orders).toBe(days.reduce((sum, day) => sum + day.orders, 0));
    expect(totals.orders).toBeGreaterThan(0);
  });

  it('agree on the pieces of the best gift, from the lines of the orders', async () => {
    await seedSampleOrders(em(), NOW);

    const { topGifts } = await getStats(em(), NOW, 'en');

    const week = Date.parse('2026-11-29T20:00:00Z');
    const items = await em().find(OrderItem, {}, { populate: ['order'] });
    const pieces = new Map<string, number>();
    for (const item of items) {
      const { order } = item;
      const counts =
        order.paymentStatus === 'paid' &&
        order.status !== 'cancelled' &&
        order.createdAt.getTime() >= week;
      if (counts) pieces.set(item.productSlug, (pieces.get(item.productSlug) ?? 0) + item.quantity);
    }
    const best = Math.max(...pieces.values());
    expect(topGifts[0]?.quantity).toBe(best);
    expect(pieces.get(topGifts[0]?.slug ?? '')).toBe(best);
    expect(topGifts.length).toBeLessThanOrEqual(5);
  });
});
