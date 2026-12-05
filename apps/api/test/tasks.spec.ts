// The work the API does every minute: releasing holds, erasing old personal data and
// deleting expired gift boxes. Times are passed in or changed in the database.
import { LockMode } from '@mikro-orm/core';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { deleteExpiredCarts } from '../src/cart/delete-expired-carts.js';
import { Cart, CartItem } from '../src/cart/entities/index.js';
import { ProductVariant } from '../src/catalog/entities/index.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import type { OrderResponse } from '../src/orders/dto/responses.js';
import { Order, OrderItem } from '../src/orders/entities/index.js';
import { erasePersonalData } from '../src/orders/erase-personal-data.js';
import { releaseExpiredHolds } from '../src/orders/release-expired-holds.js';
import { TasksService } from '../src/tasks/tasks.service.js';
import { CANDLE, shopClient } from './shop-client.js';
import { startApp } from './start-app.js';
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

// Each test starts with no orders or boxes, so that counts are its own.
beforeEach(async () => {
  await em().nativeDelete(Cart, {});
  await em().nativeDelete(Order, {});
});

const { em, call, add, newBox, makeGift } = shopClient(
  () => database,
  () => origin,
);

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const after = (milliseconds: number) => new Date(Date.now() + milliseconds);

async function placeOrder(token: string, totalFils: number) {
  const { status, body } = await call<OrderResponse>('POST', '/checkout', {
    token,
    body: {
      senderName: 'Test Sender',
      senderEmail: 'sender@example.com',
      recipientName: 'Test Recipient',
      emirate: 'sharjah',
      address: 'Building 1',
      expectedTotalFils: totalFils,
    },
  });
  expect(status, JSON.stringify(body)).toBe(201);
  return body.number;
}

/** An order of `quantity` of a gift of its own, which had `stock`. */
async function orderOfNewGift({ stock = 10, quantity = 3 } = {}) {
  const gift = await makeGift({ stock });
  const { token } = await newBox({ sku: gift.sku, quantity });
  const number = await placeOrder(token, quantity * 100_00);
  return { gift, token, number };
}

const orderNamed = (number: string) => em().findOneOrFail(Order, { number });

describe('releasing holds', () => {
  const release = (now: Date) => releaseExpiredHolds(database.orm.em.fork(), now);

  it('leaves an order alone until its 35 minutes are over', async () => {
    const { gift, number } = await orderOfNewGift();

    expect(await release(after(34 * MINUTE_MS))).toBe(0);

    expect(await gift.stockNow()).toBe(7);
    expect((await orderNamed(number)).status).toBe('placed');
  });

  it('then cancels it and returns exactly its stock, once', async () => {
    const { gift, number } = await orderOfNewGift();
    const later = after(36 * MINUTE_MS);

    expect(await release(later)).toBe(1);
    expect(await release(later)).toBe(0);

    expect(await gift.stockNow()).toBe(10);
    expect(await orderNamed(number)).toMatchObject({
      status: 'cancelled',
      paymentStatus: 'unpaid',
      stockReleasedAt: later,
    });
  });

  it('returns it once when two tasks run at the same time', async () => {
    const orders = [];
    for (let order = 0; order < 3; order += 1) orders.push(await orderOfNewGift());
    const later = after(36 * MINUTE_MS);

    const counts = await Promise.all([release(later), release(later), release(later)]);

    expect(counts.reduce((sum, count) => sum + count)).toBe(3);
    for (const { gift } of orders) expect(await gift.stockNow()).toBe(10);
  });

  // Something else is changing the same gift while its stock is given back.
  it('waits for the gift, so that a sale made meanwhile is not undone', async () => {
    const { gift } = await orderOfNewGift({ stock: 10, quantity: 3 });
    const other = em();
    await other.begin();
    const variant = await other.findOneOrFail(ProductVariant, gift.variantId, {
      lockMode: LockMode.PESSIMISTIC_WRITE,
    });

    const releasing = release(after(36 * MINUTE_MS));
    await new Promise((resolve) => setTimeout(resolve, 500));
    variant.stock -= 2;
    await other.commit();
    await releasing;

    // 10 - 3 held - 2 sold + 3 returned
    expect(await gift.stockNow()).toBe(8);
  });

  it('adds up two lines of one gift', async () => {
    const gift = await makeGift({ stock: 10 });
    const { token } = await newBox({ sku: gift.sku, quantity: 2 });
    await add({ sku: gift.sku, quantity: 3, message: 'second' }, token);
    await placeOrder(token, 500_00);

    await release(after(36 * MINUTE_MS));

    expect(await gift.stockNow()).toBe(10);
  });

  it.each([
    ['paid', { paymentStatus: 'paid' as const }],
    ['already moved on', { status: 'packed' as const }],
  ])('leaves an order that is %s', async (_case, change) => {
    const { gift, number } = await orderOfNewGift();
    await em().nativeUpdate(Order, { number }, change);

    expect(await release(after(36 * MINUTE_MS))).toBe(0);

    expect(await gift.stockNow()).toBe(7);
  });

  it('still releases an order whose gift was deleted since', async () => {
    const { gift, number } = await orderOfNewGift();
    await em().nativeDelete(ProductVariant, { id: gift.variantId });

    expect(await release(after(36 * MINUTE_MS))).toBe(1);

    expect((await orderNamed(number)).status).toBe('cancelled');
  });
});

describe('erasing personal data', () => {
  const erase = (now: Date) => erasePersonalData(database.orm.em.fork(), now);
  const personal = {
    senderName: null,
    senderEmail: null,
    recipientName: null,
    emirate: null,
    address: null,
  };

  async function orderAged(days: number) {
    const { token } = await newBox({ sku: CANDLE, message: 'Dear Sara' });
    const number = await placeOrder(token, 10500);
    await em().nativeUpdate(Order, { number }, { createdAt: after(-days * DAY_MS) });
    return number;
  }

  const stored = async (number: string) =>
    em().findOneOrFail(Order, { number }, { populate: ['items'] });

  it('empties names, email, address and card messages after 30 days', async () => {
    const old = await orderAged(30);
    const before = await stored(old);

    expect(await erase(new Date())).toBe(1);

    const erased = await stored(old);
    expect(erased).toMatchObject(personal);
    expect(erased.items[0]?.cardMessage).toBeNull();
    // The rest of the order stays.
    expect(erased).toMatchObject({ totalFils: 10500, status: 'placed', number: old });
    expect(erased.createdAt).toEqual(before.createdAt);
    expect(erased.items[0]).toMatchObject({ nameEn: 'Cozy candle set', priceFils: 10500 });
    expect(await erase(new Date())).toBe(0);
  });

  it('leaves a younger order whole', async () => {
    const young = await orderAged(29);
    await orderAged(31);

    expect(await erase(new Date())).toBe(1);

    const kept = await stored(young);
    expect(kept).toMatchObject({ senderName: 'Test Sender', senderEmail: 'sender@example.com' });
    expect(kept.items[0]?.cardMessage).toBe('Dear Sara');
  });
});

describe('deleting expired gift boxes', () => {
  const clean = (now: Date) => deleteExpiredCarts(database.orm.em.fork(), now);

  it('deletes expired boxes with their lines, and nothing else', async () => {
    await newBox({ sku: CANDLE, message: 'goes with the box' });
    expect(await clean(after(29 * DAY_MS))).toBe(0);
    const kept = await newBox();
    const keptRow = await em().findOneOrFail(CartItem, kept.id, { populate: ['cart'] });
    await em().nativeUpdate(Cart, { id: keptRow.cart.id }, { expiresAt: after(60 * DAY_MS) });

    expect(await clean(after(31 * DAY_MS))).toBe(1);

    expect(await em().count(Cart)).toBe(1);
    expect(await em().find(CartItem, {})).toMatchObject([{ id: kept.id }]);
  });

  it('keeps the order made from a deleted box', async () => {
    const { number } = await orderOfNewGift();

    expect(await clean(after(31 * DAY_MS))).toBe(1);

    expect(await em().count(Cart)).toBe(0);
    expect((await orderNamed(number)).status).toBe('placed');
    expect(await em().count(OrderItem)).toBe(1);
  });
});

describe('the task runner', () => {
  it('does all three in one run', async () => {
    const { gift, number } = await orderOfNewGift();
    await newBox();

    await app.get(TasksService).run(after(31 * DAY_MS));

    expect(await gift.stockNow()).toBe(10);
    expect(await orderNamed(number)).toMatchObject({ status: 'cancelled', senderName: null });
    expect(await em().count(Cart)).toBe(0);
  });
});
