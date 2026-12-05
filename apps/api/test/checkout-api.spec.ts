import type { INestApplication, LoggerService } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { inspect } from 'node:util';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Cart } from '../src/cart/entities/index.js';
import { GiftWrap, Product } from '../src/catalog/entities/index.js';
import { createApp } from '../src/create-app.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import type { OrderResponse } from '../src/orders/dto/responses.js';
import { Order, OrderItem } from '../src/orders/entities/index.js';
import { CANDLE, type ErrorBody, MUG, type Options, shopClient } from './shop-client.js';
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

const { em, call, add, newBox, makeGift, makeWrap, view, nextVisitor } = shopClient(
  () => database,
  () => origin,
);

const details = {
  senderName: 'Test Sender',
  senderEmail: 'sender@example.com',
  recipientName: 'Test Recipient',
  emirate: 'dubai',
  address: 'Building 1, Test Street',
};

type Answer = OrderResponse & ErrorBody & { totalFils: number; lines?: unknown };

/** Checks out a box, saying the total the box shows unless told otherwise. */
async function checkout(token: string | null, change: object = {}, options: Options = {}) {
  const expectedTotalFils = (await view(token)).totalFils;
  return call<Answer>('POST', '/checkout', {
    token,
    body: { ...details, expectedTotalFils, ...change },
    ...options,
  });
}

const readOrder = (number: string, token?: string | null, lang = 'en') =>
  call<Answer>('GET', `/orders/${number}?lang=${lang}`, { token });

const hashOf = (token: string) => createHash('sha256').update(token).digest('hex');

describe('checking out', () => {
  it('makes an order from the box and holds it for 35 minutes', async () => {
    const { token } = await newBox({
      sku: CANDLE,
      quantity: 2,
      wrap: 'ribbon-box',
      message: 'Happy birthday',
    });
    await add({ sku: MUG }, token);

    const { status, body } = await checkout(token);

    expect(status, JSON.stringify(body)).toBe(201);
    expect(body).toEqual({
      number: expect.stringMatching(/^FR-[0-9A-HJKMNP-TV-Z]{10}$/),
      status: 'placed',
      paymentStatus: 'unpaid',
      placedAt: expect.any(String),
      holdExpiresAt: expect.any(String),
      // (105 + 25) × 2 + 65
      totalFils: 32500,
      items: [
        {
          slug: 'cozy-candle-set',
          name: 'Cozy candle set',
          variantName: 'Berry',
          priceFils: 10500,
          wrap: { name: 'Ribbon box', priceFils: 2500 },
          message: 'Happy birthday',
          quantity: 2,
          totalFils: 26000,
        },
        {
          slug: 'hand-painted-mug',
          name: 'Hand-painted mug',
          variantName: 'Mint',
          priceFils: 6500,
          wrap: null,
          message: null,
          quantity: 1,
          totalFils: 6500,
        },
      ],
    });
    const minutes = (Date.parse(body.holdExpiresAt) - Date.parse(body.placedAt)) / 60_000;
    expect(minutes).toBeGreaterThan(34.9);
    expect(minutes).toBeLessThan(35.1);
  });

  it('stores who it is from and for, in the language of the page', async () => {
    const { token } = await newBox();

    const { body } = await checkout(token, {}, { at: origin });
    const arabic = await newBox();
    const second = await call<Answer>('POST', '/checkout?lang=ar', {
      token: arabic.token,
      body: { ...details, expectedTotalFils: 10500 },
    });

    const stored = await em().findOneOrFail(Order, { number: body.number });
    expect(stored).toMatchObject({ ...details, language: 'en', totalFils: 10500 });
    expect(second.body.items[0]?.name).toBe('طقم شموع دافئ');
    expect((await em().findOneOrFail(Order, { number: second.body.number })).language).toBe('ar');
  });

  it('takes the stock, and only then', async () => {
    const gift = await makeGift({ stock: 10 });
    const { token } = await newBox({ sku: gift.sku, quantity: 3 });
    await add({ sku: gift.sku, quantity: 2, message: 'second' }, token);
    expect(await gift.stockNow()).toBe(10);

    expect((await checkout(token)).status).toBe(201);

    expect(await gift.stockNow()).toBe(5);
  });

  it('keeps the names and prices as they were, whatever the shop does later', async () => {
    const gift = await makeGift({ priceFils: 50_00 });
    const wrapId = await makeWrap('copied-wrap', true);
    const { token } = await newBox({ sku: gift.sku, wrap: 'copied-wrap' });
    const { body } = await checkout(token);

    await gift.change({ priceFils: 90_00 });
    await em().nativeUpdate(Product, { id: gift.productId }, { nameEn: 'Renamed' });
    await em().nativeUpdate(GiftWrap, { id: wrapId }, { priceFils: 99_00, nameEn: 'New' });

    const later = await readOrder(body.number, token);
    expect(later.body.items[0]).toMatchObject({
      name: 'Test gift',
      variantName: null,
      priceFils: 5000,
      wrap: { name: 'copied-wrap', priceFils: 500 },
      totalFils: 5500,
    });
    expect(later.body.totalFils).toBe(5500);
  });

  it('closes the box: it shows empty, and a new gift starts another', async () => {
    const { token, id } = await newBox();
    const { body } = await checkout(token);

    expect(await view(token)).toEqual({ items: [], count: 0, totalFils: 0 });
    expect(
      (await call('PATCH', `/cart/items/${id}`, { token, body: { quantity: 2 } })).status,
    ).toBe(404);
    expect((await call('DELETE', `/cart/items/${id}`, { token })).status).toBe(404);

    const next = await add({ sku: MUG }, token);

    expect(next.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(next.token).not.toBe(token);
    expect(next.body.items).toHaveLength(1);
    // The order is still the first box's.
    expect((await readOrder(body.number, token)).status).toBe(200);
  });
});

describe('sending the form twice', () => {
  it('gives the same order, and takes the stock once', async () => {
    const gift = await makeGift({ stock: 5 });
    const { token } = await newBox({ sku: gift.sku, quantity: 2 });
    const before = await em().count(Order);

    const first = await checkout(token);
    // Whatever the second submit says, the order is already made.
    const second = await checkout(token, { expectedTotalFils: 1, senderName: 'Someone else' });

    expect([first.status, second.status]).toEqual([201, 201]);
    expect(second.body).toEqual(first.body);
    expect(await em().count(Order)).toBe(before + 1);
    expect(await gift.stockNow()).toBe(3);
  });

  it('does so when both arrive at once', async () => {
    const gift = await makeGift({ stock: 20 });
    const { token } = await newBox({ sku: gift.sku, quantity: 2 });
    const before = await em().count(Order);

    // Sent without reading the box first, so that they really arrive together.
    const answers = await Promise.all(
      Array.from({ length: 6 }, () =>
        call<Answer>('POST', '/checkout', {
          token,
          body: { ...details, expectedTotalFils: 20000 },
        }),
      ),
    );

    expect(answers.map((answer) => answer.status)).toEqual(Array(6).fill(201));
    expect(new Set(answers.map((answer) => answer.body.number)).size).toBe(1);
    expect(await em().count(Order)).toBe(before + 1);
    expect(await gift.stockNow()).toBe(18);
  });
});

describe('two shoppers and the last gifts', () => {
  it('sells the last one to exactly one of them', async () => {
    const gift = await makeGift({ stock: 1 });
    const boxes = [await newBox({ sku: gift.sku }), await newBox({ sku: gift.sku })];
    const before = await em().count(Order);

    // Sent without reading the boxes first, so that they really overlap.
    const answers = await Promise.all(
      boxes.map((box) =>
        call<Answer>('POST', '/checkout', {
          token: box.token,
          body: { ...details, expectedTotalFils: 10000 },
        }),
      ),
    );

    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409]);
    expect(answers.find((answer) => answer.status === 409)?.body.code).toBe('CART_NOT_AVAILABLE');
    expect(await em().count(Order)).toBe(before + 1);
    expect(await gift.stockNow()).toBe(0);
  });

  it('never sells more than there is, however many ask at once', async () => {
    const gift = await makeGift({ stock: 3 });
    const boxes = [];
    for (let box = 0; box < 8; box += 1) boxes.push(await newBox({ sku: gift.sku }));
    // Asked in advance, so that the checkouts start together.
    const answers = await Promise.all(
      boxes.map((box) =>
        call<Answer>('POST', '/checkout', {
          token: box.token,
          body: { ...details, expectedTotalFils: 10000 },
        }),
      ),
    );

    expect(answers.filter((answer) => answer.status === 201)).toHaveLength(3);
    expect(answers.filter((answer) => answer.status === 409)).toHaveLength(5);
    expect(await gift.stockNow()).toBe(0);
  });

  it('does not deadlock when two boxes hold the same gifts in opposite order', async () => {
    const first = await makeGift({ stock: 100 });
    const second = await makeGift({ stock: 100 });
    const boxes = [];
    for (let pair = 0; pair < 5; pair += 1) {
      for (const [one, other] of [
        [first, second],
        [second, first],
      ]) {
        const box = await newBox({ sku: one?.sku });
        await add({ sku: other?.sku }, box.token);
        boxes.push(box);
      }
    }

    const answers = await Promise.all(
      boxes.map((box) =>
        call<Answer>('POST', '/checkout', {
          token: box.token,
          body: { ...details, expectedTotalFils: 20000 },
        }),
      ),
    );

    expect(answers.map((answer) => answer.status)).toEqual(Array(10).fill(201));
    expect([await first.stockNow(), await second.stockNow()]).toEqual([90, 90]);
  });
});

describe('what stops a checkout', () => {
  const unchanged = async (token: string, ordersBefore: number) => {
    expect(await em().count(Order)).toBe(ordersBefore);
    expect((await view(token)).items.length).toBeGreaterThan(0);
  };

  it('names every line that cannot be ordered, and changes nothing', async () => {
    const [fine, soldOut, short, hidden, wrapped] = await Promise.all(
      [1, 2, 3, 4, 5].map(() => makeGift({ stock: 10 })),
    );
    const wrapId = await makeWrap('leaving-wrap', true);
    const { token } = await newBox({ sku: fine?.sku });
    await add({ sku: soldOut?.sku }, token);
    await add({ sku: short?.sku, quantity: 2 }, token);
    await add({ sku: short?.sku, quantity: 2, message: 'two lines' }, token);
    await add({ sku: hidden?.sku }, token);
    await add({ sku: wrapped?.sku, wrap: 'leaving-wrap' }, token);
    await soldOut?.change({ stock: 0 });
    await short?.change({ stock: 3 });
    await hidden?.change({ isActive: false });
    await em().nativeUpdate(GiftWrap, { id: wrapId }, { isActive: false });
    const ids = (await view(token)).items.map((line) => line.id);
    const before = await em().count(Order);

    const { status, body } = await checkout(token);

    expect([status, body.code]).toEqual([409, 'CART_NOT_AVAILABLE']);
    expect(body.lines).toEqual([
      { id: ids[1], problem: 'SOLD_OUT' },
      { id: ids[2], problem: 'NOT_ENOUGH_STOCK' },
      { id: ids[3], problem: 'NOT_ENOUGH_STOCK' },
      { id: ids[4], problem: 'NOT_SOLD' },
      { id: ids[5], problem: 'WRAP_NOT_SOLD' },
    ]);
    expect(await fine?.stockNow()).toBe(10);
    await unchanged(token, before);
  });

  it('asks again when the total is no longer the one shown', async () => {
    const gift = await makeGift({ priceFils: 40_00, stock: 4 });
    const { token } = await newBox({ sku: gift.sku });
    await gift.change({ priceFils: 45_00 });
    const before = await em().count(Order);

    const { status, body } = await checkout(token, { expectedTotalFils: 4000 });

    expect([status, body.code, body.totalFils]).toEqual([409, 'TOTAL_CHANGED', 4500]);
    expect(await gift.stockNow()).toBe(4);
    await unchanged(token, before);
    expect((await checkout(token, { expectedTotalFils: 4500 })).body.totalFils).toBe(4500);
  });

  it.each([
    ['lower', 1],
    ['higher', 999_999],
  ])('never takes a %s total from the shopper as the price', async (_case, expected) => {
    const { token } = await newBox();

    const { status, body } = await checkout(token, { expectedTotalFils: expected });

    expect([status, body.code]).toEqual([409, 'TOTAL_CHANGED']);
  });

  it.each([
    ['no token', null],
    ['a token nobody has', 'a'.repeat(43)],
  ])('has nothing to order with %s', async (_case, token) => {
    const { status, body } = await checkout(token);

    expect([status, body.code]).toEqual([409, 'CART_EMPTY']);
  });

  it('has nothing to order from an emptied box', async () => {
    const { token, id } = await newBox();
    await call('DELETE', `/cart/items/${id}`, { token });

    expect((await checkout(token)).body.code).toBe('CART_EMPTY');
  });
});

describe('the checkout form', () => {
  const send = async (change: object) => {
    const { token } = await newBox();
    return call<Answer>('POST', '/checkout', {
      token,
      body: { ...details, expectedTotalFils: 10500, ...change },
    });
  };

  it.each([
    ['senderName', undefined],
    ['senderName', '   '],
    ['senderName', 'a'.repeat(101)],
    ['senderName', 5],
    ['senderEmail', undefined],
    ['senderEmail', 'not an email'],
    ['senderEmail', `${'a'.repeat(250)}@example.com`],
    ['recipientName', ''],
    ['recipientName', 'a'.repeat(101)],
    ['emirate', undefined],
    ['emirate', 'london'],
    ['address', '\n\n'],
    ['address', 'a'.repeat(301)],
    ['expectedTotalFils', undefined],
    ['expectedTotalFils', -1],
    ['expectedTotalFils', 105.5],
    ['expectedTotalFils', '10500'],
    ['expectedTotalFils', 3_000_000_000],
    ['totalFils', 1],
    ['priceFils', 1],
    ['status', 'delivered'],
    ['paymentStatus', 'paid'],
  ])('rejects %s = %j', async (field, value) => {
    const { status, body } = await send({ [field]: value });

    expect([status, body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect(body.errors?.map((error) => error.field)).toContain(field);
  });

  it('stores text as one printable line, and HTML as text', async () => {
    const { body } = await send({
      senderName: '  <b>سارة</b>  ',
      address: 'Villa 2\r\nStreet\u0000 9',
      senderEmail: ' sender@example.com ',
    });

    expect(await em().findOneOrFail(Order, { number: body.number })).toMatchObject({
      senderName: '<b>سارة</b>',
      address: 'Villa 2 Street 9',
      senderEmail: 'sender@example.com',
    });
  });

  it('may be sent 20 times a minute by one visitor', async () => {
    const visitor = nextVisitor();
    const attempt = () => call<Answer>('POST', '/checkout', { visitor, body: {} });

    const first = await Promise.all(Array.from({ length: 20 }, attempt));
    const next = await attempt();

    expect(new Set(first.map((answer) => answer.status))).toEqual(new Set([400]));
    expect([next.status, next.body.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
  });
});

describe('reading an order', () => {
  it('answers the box that made it, in either language, without personal details', async () => {
    const { token } = await newBox({ sku: CANDLE, wrap: 'ribbon-box' });
    const { body } = await checkout(token);

    const english = await readOrder(body.number, token);
    const arabic = await readOrder(body.number, token, 'ar');

    // Reading it also says what can be done about paying: here there are no Stripe keys.
    expect(english.body).toEqual({ ...body, payment: 'unavailable' });
    expect(arabic.body.items[0]).toMatchObject({
      name: 'طقم شموع دافئ',
      variantName: 'توتي',
      wrap: { name: 'علبة بشريط', priceFils: 2500 },
    });
    const sent = JSON.stringify([english.body, arabic.body]);
    for (const value of Object.values(details)) expect(sent).not.toContain(value);
  });

  it('answers anyone else as if there were no such order', async () => {
    const mine = await newBox();
    const theirs = await newBox();
    const { body } = await checkout(mine.token);
    const theirOrder = await checkout(theirs.token);
    const missing = { statusCode: 404, code: 'ORDER_NOT_FOUND', message: 'Order not found' };

    for (const token of [theirs.token, undefined, 'b'.repeat(43), 'nonsense']) {
      const answer = await readOrder(body.number, token);
      expect([answer.status, answer.body]).toEqual([404, missing]);
    }
    for (const number of [theirOrder.body.number, 'FR-0000000000', 'nonsense', '1']) {
      const answer = await readOrder(number, mine.token);
      expect([answer.status, answer.body]).toEqual([404, missing]);
    }
  });

  it('keeps an order readable for 30 days, however old the box was', async () => {
    const { token } = await newBox();
    await em().nativeUpdate(
      Cart,
      { tokenHash: hashOf(token) },
      { expiresAt: new Date(Date.now() + 60_000) },
    );

    await checkout(token);

    const cart = await em().findOneOrFail(Cart, { tokenHash: hashOf(token) });
    const days = (cart.expiresAt.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);
  });

  it('stops once the box has expired', async () => {
    const { token } = await newBox();
    const { body } = await checkout(token);

    await em().nativeUpdate(Cart, { tokenHash: hashOf(token) }, { expiresAt: new Date() });

    expect((await readOrder(body.number, token)).status).toBe(404);
  });
});

describe('seeding again', () => {
  it('leaves stock alone once there are orders, and still resets the rest', async () => {
    const { token } = await newBox({ sku: MUG, quantity: 2 });
    await checkout(token);
    const stock = async () =>
      (await em().findOneOrFail(OrderItem, { sku: MUG }, { populate: ['variant'] })).variant?.stock;
    const held = await stock();
    await em().nativeUpdate(Product, { slug: 'hand-painted-mug' }, { priceFils: 1 });

    await seedCatalog(em());

    expect(await stock()).toBe(held);
    expect((await em().findOneOrFail(Product, { slug: 'hand-painted-mug' })).priceFils).toBe(6500);
  });
});

describe('what is logged', () => {
  const secrets = [
    details.senderName,
    details.senderEmail,
    details.recipientName,
    details.address,
    'secret card words',
  ];

  /** Runs a second application on this database and collects everything it writes. */
  async function logsOf(act: (at: string) => Promise<void>): Promise<string> {
    const logged: unknown[] = [];
    const record = (...parts: unknown[]) => void logged.push(...parts);
    const logger: LoggerService = { log: record, error: record, warn: record };
    const errors = vi.spyOn(process.stderr, 'write');
    const output = vi.spyOn(process.stdout, 'write');
    const second = await createApp(
      { databaseUrl: database.url, host: '127.0.0.1', port: 0, trustedProxies: ['loopback'] },
      { logger },
    );
    try {
      await second.listen(0, '127.0.0.1');
      const { port } = second.getHttpServer().address() as { port: number };
      await act(`http://127.0.0.1:${port}`);
      return inspect([logged, errors.mock.calls, output.mock.calls], {
        depth: Infinity,
        maxArrayLength: Infinity,
        maxStringLength: Infinity,
      });
    } finally {
      errors.mockRestore();
      output.mockRestore();
      await second.close();
    }
  }

  // The database is made to fail with an error that quotes what was being saved, as real
  // database errors do.
  it.each([
    ['"order"', 'new.sender_email, new.sender_name, new.recipient_name || new.address'],
    ['order_item', "new.card_message, '', ''"],
  ])('holds nothing typed when saving %s fails', async (table, values) => {
    const connection = database.orm.em.getConnection();
    await connection.execute(`
      create function refuse_row() returns trigger language plpgsql as $$
      begin raise exception 'refused % % %', ${values}; end $$`);
    await connection.execute(
      `create trigger refuse_row before insert on ${table} for each row execute function refuse_row()`,
    );
    try {
      const { token } = await newBox({ sku: CANDLE, message: 'secret card words' });

      const all = await logsOf(async (at) => {
        const { status, body } = await checkout(token, {}, { at });
        expect([status, body.code]).toEqual([500, 'INTERNAL_ERROR']);
      });

      expect(all).toContain('P0001');
      for (const secret of secrets) expect(all).not.toContain(secret);
      // Nothing was half done.
      expect((await view(token)).items).toHaveLength(1);
    } finally {
      await connection.execute(`drop trigger refuse_row on ${table}`);
      await connection.execute('drop function refuse_row');
    }
  });

  it.each([
    [
      'a form with too many fields',
      'application/x-www-form-urlencoded',
      `senderEmail=${details.senderEmail}&${'a=1&'.repeat(1100)}`,
    ],
    ['broken JSON', 'application/json', `{"senderEmail":"${details.senderEmail}`],
    [
      'an unknown character set',
      'application/json; charset=nonsense',
      `{"senderEmail":"${details.senderEmail}"}`,
    ],
  ])('holds nothing of a body that is %s', async (_case, type, body) => {
    let answer: { status: number; code: string } | undefined;

    const all = await logsOf(async (at) => {
      const response = await fetch(`${at}/checkout`, {
        method: 'POST',
        headers: { 'content-type': type },
        body,
      });
      const { code } = (await response.json()) as { code: string };
      answer = { status: response.status, code };
    });

    expect(answer?.status).toBeGreaterThanOrEqual(400);
    expect(answer?.status).toBeLessThan(500);
    expect(answer?.code).toEqual(expect.any(String));
    expect(all).not.toContain(details.senderEmail);
  });
});
