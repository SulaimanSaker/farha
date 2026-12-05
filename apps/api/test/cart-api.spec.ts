import type { INestApplication } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CartResponse } from '../src/cart/dto/responses.js';
import { Cart, CartItem } from '../src/cart/entities/index.js';
import type { GiftWrapResponse } from '../src/catalog/dto/responses.js';
import { GiftWrap, Product, ProductImage, ProductVariant } from '../src/catalog/entities/index.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import { startApp } from './start-app.js';
import { createTemporaryDatabase } from './temporary-database.js';

const CANDLE = 'COZY-CANDLE-SET-BER';
const MUG = 'HAND-PAINTED-MUG-MNT';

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

const em = () => database.orm.em.fork();

interface ErrorBody {
  code: string;
  errors?: { field: string }[];
}

interface Options {
  token?: string | null;
  body?: unknown;
  /** The visitor the web server says the request is from. */
  visitor?: string;
  at?: string;
}

// Each request comes from its own visitor, so that only the limit tests reach a limit.
let visitors = 0;
const nextVisitor = () => {
  visitors += 1;
  return `10.1.${Math.floor(visitors / 250)}.${(visitors % 250) + 1}`;
};

async function call<Body = CartResponse>(method: string, path: string, options: Options = {}) {
  const { token, body, visitor = nextVisitor(), at = origin } = options;
  const response = await fetch(`${at}${path}`, {
    method,
    headers: {
      'x-forwarded-for': visitor,
      ...(token && { 'x-cart-token': token }),
      ...(body !== undefined && { 'content-type': 'application/json' }),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return {
    status: response.status,
    token: response.headers.get('x-cart-token'),
    retryAfter: response.headers.get('retry-after'),
    body: (await response.json()) as Body,
  };
}

const add = (item: object, token?: string | null) =>
  call('POST', '/cart/items', { token, body: item });

const refused = async (method: string, path: string, options: Options) => {
  const { status, body } = await call<ErrorBody>(method, path, options);
  return [status, body.code];
};

const view = async (token?: string | null, lang = 'en') =>
  (await call('GET', `/cart?lang=${lang}`, { token })).body;

/** Makes a box holding one line, and gives its token and that line's id. */
async function newBox(item: object = { sku: CANDLE }) {
  const { status, token, body } = await add(item);
  expect(status, JSON.stringify(body)).toBe(201);
  return { token: token as string, id: body.items[0]?.id as number };
}

let gifts = 0;
/** A gift of its own, so that a test can change it. */
async function makeGift({ stock = 50, priceFils = 100_00 } = {}) {
  gifts += 1;
  const fork = em();
  const product = fork.create(Product, {
    slug: `test-gift-${gifts}`,
    nameEn: 'Test gift',
    nameAr: 'هدية للاختبار',
    descriptionEn: 'Test.',
    descriptionAr: 'اختبار',
    priceFils,
  });
  const variant = fork.create(ProductVariant, {
    product,
    sku: `TEST-GIFT-${gifts}`,
    nameEn: 'Standard',
    nameAr: 'قياسي',
    colorHex: null,
    stock,
  });
  await fork.flush();
  const change = async (values: { stock?: number; priceFils?: number; isActive?: boolean }) => {
    const { stock: newStock, ...productValues } = values;
    if (newStock !== undefined) {
      await em().nativeUpdate(ProductVariant, { id: variant.id }, { stock: newStock });
    }
    if (Object.keys(productValues).length > 0) {
      await em().nativeUpdate(Product, { id: product.id }, productValues);
    }
  };
  return { sku: variant.sku, variantId: variant.id, productId: product.id, change };
}

async function makeWrap(slug: string, isActive: boolean) {
  const fork = em();
  const wrap = fork.create(GiftWrap, {
    slug,
    nameEn: slug,
    nameAr: 'تغليف',
    priceFils: 5_00,
    isActive,
  });
  await fork.flush();
  return wrap.id;
}

describe('GET /gift-wraps', () => {
  it('lists the wraps that are sold, cheapest first, in the requested language', async () => {
    await makeWrap('retired-wrap', false);

    const { body } = await call<GiftWrapResponse[]>('GET', '/gift-wraps?lang=ar');

    expect(body).toEqual([
      { slug: 'confetti-paper', name: 'ورق تغليف مبهج', priceFils: 1000 },
      { slug: 'ribbon-box', name: 'علبة بشريط', priceFils: 2500 },
    ]);
  });

  it('rejects an unknown parameter', async () => {
    expect(await refused('GET', '/gift-wraps?all=1', {})).toEqual([400, 'VALIDATION_FAILED']);
  });
});

describe('a new gift box', () => {
  const empty = { items: [], count: 0, totalFils: 0 };

  it.each([
    ['no token', undefined],
    ['a token that is not one', 'nonsense'],
    ['a token nobody has', 'a'.repeat(43)],
  ])('is empty with %s', async (_case, token) => {
    const response = await call('GET', '/cart', { token });

    expect([response.status, response.body]).toEqual([200, empty]);
  });

  it('is made by the first gift, with a random token', async () => {
    const first = await add({ sku: CANDLE });
    const second = await add({ sku: CANDLE });

    expect(first.status).toBe(201);
    expect(first.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(second.token).not.toBe(first.token);
  });

  it('is kept for 30 days, with only a hash of its token', async () => {
    const { token } = await newBox();
    const tokenHash = createHash('sha256').update(token).digest('hex');

    const cart = await em().findOneOrFail(Cart, { tokenHash });

    const days = (cart.expiresAt.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);
    expect(await em().count(Cart, { tokenHash: token })).toBe(0);
  });

  it('keeps its token when more is added', async () => {
    const { token } = await newBox();

    const response = await add({ sku: MUG }, token);

    expect(response.token).toBeNull();
    expect(response.body.items).toHaveLength(2);
    expect(await view(token)).toEqual(response.body);
  });

  it('never takes a token the client made up', async () => {
    const madeUp = 'b'.repeat(43);

    const response = await add({ sku: CANDLE }, madeUp);

    expect(response.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(response.token).not.toBe(madeUp);
    expect(await view(madeUp)).toEqual(empty);
  });

  it('is gone once expired', async () => {
    const { token, id } = await newBox();
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await em().nativeUpdate(Cart, { tokenHash }, { expiresAt: new Date(Date.now() - 1000) });

    expect(await view(token)).toEqual(empty);
    expect(await refused('DELETE', `/cart/items/${id}`, { token })).toEqual([
      404,
      'CART_ITEM_NOT_FOUND',
    ]);
    expect((await add({ sku: CANDLE }, token)).token).not.toBeNull();
  });

  it('is not made when the first gift is refused', async () => {
    const before = await em().count(Cart);

    const response = await add({ sku: 'NOTHING' });

    expect([response.status, response.token]).toEqual([404, null]);
    expect(await em().count(Cart)).toBe(before);
  });
});

describe('what a gift box shows', () => {
  it('describes each line with prices and totals from the database', async () => {
    const { token } = await newBox({
      sku: CANDLE,
      quantity: 2,
      wrap: 'ribbon-box',
      message: 'Happy birthday',
    });
    await add({ sku: MUG }, token);

    const cart = await view(token);

    expect(cart.items[0]).toEqual({
      id: expect.any(Number),
      slug: 'cozy-candle-set',
      sku: CANDLE,
      name: 'Cozy candle set',
      variantName: 'Berry',
      image: {
        path: '/images/products/cozy-candle-set-ber.svg',
        alt: 'Illustration of Cozy candle set, Berry',
      },
      priceFils: 10500,
      wrap: { slug: 'ribbon-box', name: 'Ribbon box', priceFils: 2500 },
      message: 'Happy birthday',
      quantity: 2,
      totalFils: 26000,
      problem: null,
    });
    expect(cart.items[1]).toMatchObject({
      sku: MUG,
      wrap: null,
      message: null,
      quantity: 1,
      totalFils: 6500,
      image: { path: '/images/products/hand-painted-mug-mnt.svg' },
    });
    expect([cart.count, cart.totalFils]).toEqual([3, 32500]);
  });

  it('names no variant for a gift that has only one', async () => {
    const gift = await makeGift();

    const { body } = await add({ sku: gift.sku });

    expect(body.items[0]?.variantName).toBeNull();
  });

  it('answers in Arabic when asked', async () => {
    const { token } = await newBox({ sku: CANDLE, wrap: 'ribbon-box' });

    const [line] = (await view(token, 'ar')).items;

    expect([line?.name, line?.variantName, line?.wrap?.name]).toEqual([
      'طقم شموع دافئ',
      'توتي',
      'علبة بشريط',
    ]);
  });

  it('shows the price as it is now, not as it was', async () => {
    const gift = await makeGift({ priceFils: 50_00 });
    const { token } = await newBox({ sku: gift.sku, quantity: 2 });

    await gift.change({ priceFils: 70_00 });

    expect((await view(token)).totalFils).toBe(140_00);
  });

  it("shows the product's first picture for a variant without one", async () => {
    const gift = await makeGift();
    const fork = em();
    fork.create(ProductImage, {
      product: fork.getReference(Product, gift.productId),
      variant: null,
      path: '/general.svg',
      altEn: 'General',
      altAr: 'عام',
      position: 0,
    });
    await fork.flush();

    const { token } = await newBox({ sku: gift.sku });

    expect((await view(token)).items[0]?.image?.path).toBe('/general.svg');
  });

  it('holds no stock', async () => {
    const gift = await makeGift({ stock: 3 });

    await newBox({ sku: gift.sku, quantity: 3 });

    expect((await em().findOneOrFail(ProductVariant, { sku: gift.sku })).stock).toBe(3);
    expect((await add({ sku: gift.sku, quantity: 3 })).status).toBe(201);
  });
});

describe('lines of a gift box', () => {
  it('raises the quantity of the same gift, wrap and message', async () => {
    const item = { sku: CANDLE, wrap: 'ribbon-box', message: 'For you' };
    const { token } = await newBox(item);

    const { body } = await add({ ...item, quantity: 2, message: '  For you ' }, token);

    expect(body.items.map((line) => line.quantity)).toEqual([3]);
  });

  it('keeps a line apart when the gift, wrap or message differs', async () => {
    const { token } = await newBox({ sku: CANDLE });

    await add({ sku: CANDLE, wrap: 'ribbon-box' }, token);
    await add({ sku: CANDLE, wrap: 'confetti-paper' }, token);
    await add({ sku: CANDLE, message: 'For you' }, token);
    const { body } = await add({ sku: MUG }, token);

    expect(body.items.map((line) => line.quantity)).toEqual([1, 1, 1, 1, 1]);
  });

  it('treats a missing, empty and null wrap or message alike', async () => {
    const { token } = await newBox({ sku: CANDLE });

    const { body } = await add({ sku: CANDLE, wrap: null, message: '   ' }, token);

    expect(body.items.map((line) => [line.quantity, line.message])).toEqual([[2, null]]);
  });

  it('holds at most 10 of one line', async () => {
    const { token } = await newBox({ sku: CANDLE, quantity: 10 });

    expect(await refused('POST', '/cart/items', { token, body: { sku: CANDLE } })).toEqual([
      409,
      'QUANTITY_LIMIT',
    ]);
    expect((await view(token)).count).toBe(10);
  });

  it('holds at most 20 lines', async () => {
    const { sku } = await makeGift({ stock: 50 });
    const { token } = await newBox({ sku, message: 'line 1' });
    for (let line = 2; line <= 20; line += 1) {
      expect((await add({ sku, message: `line ${line}` }, token)).status).toBe(201);
    }

    const extra = { token, body: { sku, message: 'line 21' } };
    expect(await refused('POST', '/cart/items', extra)).toEqual([409, 'CART_FULL']);
    expect((await add({ sku, message: 'line 20' }, token)).status).toBe(201);
    expect((await view(token)).items).toHaveLength(20);
  });
});

describe('what cannot be added', () => {
  it('refuses a gift that is sold out', async () => {
    const gift = await makeGift({ stock: 0 });

    expect(await refused('POST', '/cart/items', { body: { sku: gift.sku } })).toEqual([
      409,
      'SOLD_OUT',
    ]);
  });

  it('refuses more than there are, counting every line of that gift', async () => {
    const gift = await makeGift({ stock: 3 });
    const { token } = await newBox({ sku: gift.sku, quantity: 2 });

    const body = { sku: gift.sku, quantity: 2, message: 'another line' };

    expect(await refused('POST', '/cart/items', { token, body })).toEqual([
      409,
      'NOT_ENOUGH_STOCK',
    ]);
    expect((await add({ ...body, quantity: 1 }, token)).status).toBe(201);
  });

  it('answers the same for a hidden product as for a missing one', async () => {
    const gift = await makeGift();
    await gift.change({ isActive: false });

    for (const sku of [gift.sku, 'NOTHING']) {
      for (const wrap of [null, 'no-such-wrap']) {
        expect(await refused('POST', '/cart/items', { body: { sku, wrap } })).toEqual([
          404,
          'GIFT_NOT_FOUND',
        ]);
      }
    }
  });

  it('answers the same for a retired wrap as for a missing one', async () => {
    await makeWrap('old-wrap', false);

    for (const wrap of ['old-wrap', 'no-such-wrap']) {
      expect(await refused('POST', '/cart/items', { body: { sku: CANDLE, wrap } })).toEqual([
        404,
        'WRAP_NOT_FOUND',
      ]);
    }
  });
});

describe('card messages', () => {
  const addMessage = (message: unknown) => add({ sku: CANDLE, message });

  it('are stored as one line of text, as typed', async () => {
    const { body } = await addMessage('  <script>alert(1)</script>\r\nكل عام\u0000 وأنتِ بخير ');

    expect(body.items[0]?.message).toBe('<script>alert(1)</script> كل عام وأنتِ بخير');
  });

  it.each(['​', ' ​‏ '])('are nothing when there is nothing to see', async (typed) => {
    expect((await addMessage(typed)).body.items[0]?.message).toBeNull();
  });

  it.each([
    ['letters', 'a'.repeat(120)],
    ['emoji', '🎁'.repeat(120)],
    // The heart is two characters to the database, though it looks like one.
    ['emoji with a presentation mark', '❤️'.repeat(60)],
  ])('may be 120 characters of %s', async (_case, message) => {
    const response = await addMessage(message);

    expect([response.status, response.body.items[0]?.message]).toEqual([201, message]);
  });

  it.each([
    ['121 letters', 'a'.repeat(121)],
    ['122 characters that look like 61', '❤️'.repeat(61)],
    ['a number', 5],
    ['a list', ['hello']],
  ])('may not be %s', async (_case, message) => {
    const { status, body } = await call<ErrorBody>('POST', '/cart/items', {
      body: { sku: CANDLE, message },
    });

    expect([status, body.errors?.map((error) => error.field)]).toEqual([400, ['message']]);
  });
});

describe('invalid requests', () => {
  it.each([
    ['a price', { sku: CANDLE, priceFils: 1 }, 'priceFils'],
    ['a total', { sku: CANDLE, totalFils: 1 }, 'totalFils'],
    ['a field named like an object internal', { sku: CANDLE, constructor: 'x' }, 'constructor'],
    ['no gift', { quantity: 1 }, 'sku'],
    ['a gift that is not text', { sku: { $ne: null } }, 'sku'],
    ['a null character in the gift', { sku: 'a\u0000b' }, 'sku'],
    ['a wrap that is not a slug', { sku: CANDLE, wrap: '' }, 'wrap'],
    ['no quantity at all', { sku: CANDLE, quantity: 0 }, 'quantity'],
    ['a negative quantity', { sku: CANDLE, quantity: -1 }, 'quantity'],
    ['a fraction', { sku: CANDLE, quantity: 1.5 }, 'quantity'],
    ['a quantity as text', { sku: CANDLE, quantity: '2' }, 'quantity'],
    ['a null quantity', { sku: CANDLE, quantity: null }, 'quantity'],
    ['11 at once', { sku: CANDLE, quantity: 11 }, 'quantity'],
  ])('reject %s', async (_case, item, field) => {
    const { status, body } = await call<ErrorBody>('POST', '/cart/items', { body: item });

    expect([status, body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect(body.errors?.map((error) => error.field)).toContain(field);
  });

  it.each([
    ['nothing', undefined],
    ['a list', []],
    ['a list holding a gift', [{ sku: CANDLE }]],
    ['broken JSON', '{"sku":'],
    ['a bare number', '5'],
  ])('reject a body that is %s', async (_case, body) => {
    const before = await em().count(CartItem);

    const response = await call<ErrorBody>('POST', '/cart/items', { body });

    expect(response.status).toBe(400);
    expect(response.body.code).toEqual(expect.any(String));
    expect(await em().count(CartItem)).toBe(before);
  });

  it.each([
    ['0', { quantity: 0 }],
    ['11', { quantity: 11 }],
    ['missing', {}],
    ['sent with a price', { quantity: 1, priceFils: 1 }],
    ['sent with a message', { quantity: 1, message: 'x' }],
  ])('reject a change of quantity that is %s', async (_case, body) => {
    const { token, id } = await newBox();

    expect(await refused('PATCH', `/cart/items/${id}`, { token, body })).toEqual([
      400,
      'VALIDATION_FAILED',
    ]);
    expect((await view(token)).count).toBe(1);
  });

  it('give a body that is too large a stable code', async () => {
    const body = { sku: CANDLE, message: 'a'.repeat(200_000) };

    expect(await refused('POST', '/cart/items', { body })).toEqual([413, 'PAYLOAD_TOO_LARGE']);
  });

  it('reject an unknown language', async () => {
    expect(await refused('GET', '/cart?lang=fr', {})).toEqual([400, 'VALIDATION_FAILED']);
  });
});

describe('changing a gift box', () => {
  const change = (token: string, id: number, quantity: number) =>
    call('PATCH', `/cart/items/${id}`, { token, body: { quantity } });

  it('changes a quantity and the total with it', async () => {
    const { token, id } = await newBox({ sku: CANDLE, wrap: 'confetti-paper' });

    const { status, body } = await change(token, id, 4);

    expect([status, body.count, body.totalFils]).toEqual([200, 4, 46000]);
    expect(await view(token)).toEqual(body);
  });

  it('removes a line', async () => {
    const { token, id } = await newBox();
    await add({ sku: MUG }, token);

    const { status, body } = await call('DELETE', `/cart/items/${id}`, { token });

    expect([status, body.items.map((line) => line.sku), body.totalFils]).toEqual([
      200,
      [MUG],
      6500,
    ]);
    expect(await view(token)).toEqual(body);
  });

  it('refuses to raise a line past the stock, but lets it be lowered', async () => {
    const gift = await makeGift({ stock: 5 });
    const { token, id } = await newBox({ sku: gift.sku, quantity: 4 });
    await gift.change({ stock: 2 });
    const raise = { token, body: { quantity: 5 } };

    expect(await refused('PATCH', `/cart/items/${id}`, raise)).toEqual([409, 'NOT_ENOUGH_STOCK']);
    expect((await change(token, id, 3)).status).toBe(200);
    expect((await view(token)).items[0]?.quantity).toBe(3);
  });

  it('counts the other lines of the gift when raising one', async () => {
    const gift = await makeGift({ stock: 3 });
    const { token, id } = await newBox({ sku: gift.sku });
    await add({ sku: gift.sku, message: 'second' }, token);
    const raise = { token, body: { quantity: 3 } };

    expect(await refused('PATCH', `/cart/items/${id}`, raise)).toEqual([409, 'NOT_ENOUGH_STOCK']);
    expect((await change(token, id, 2)).status).toBe(200);
  });

  it.each([
    ['sold out', 409, 'SOLD_OUT'],
    ['hidden', 404, 'GIFT_NOT_FOUND'],
    ['in a retired wrap', 404, 'WRAP_NOT_FOUND'],
  ])('refuses to raise a line %s, but lets it be lowered', async (state, status, code) => {
    const gift = await makeGift();
    const slug = `wrap-of-${gift.sku.toLowerCase()}`;
    const wrapId = await makeWrap(slug, true);
    const { token, id } = await newBox({ sku: gift.sku, wrap: slug, quantity: 3 });
    if (state === 'sold out') await gift.change({ stock: 0 });
    if (state === 'hidden') await gift.change({ isActive: false });
    if (state === 'in a retired wrap') {
      await em().nativeUpdate(GiftWrap, { id: wrapId }, { isActive: false });
    }
    const raise = { token, body: { quantity: 4 } };

    expect(await refused('PATCH', `/cart/items/${id}`, raise)).toEqual([status, code]);
    expect((await change(token, id, 3)).status).toBe(200);
    expect((await change(token, id, 2)).body.count).toBe(2);
  });

  it('says why a line can no longer be ordered', async () => {
    const [soldOut, short, hidden, unwrapped] = await Promise.all(
      [1, 2, 3, 4].map(() => makeGift()),
    );
    const wrapId = await makeWrap('going-wrap', true);
    const { token, id } = await newBox({ sku: soldOut?.sku });
    await add({ sku: short?.sku, quantity: 3 }, token);
    await add({ sku: hidden?.sku }, token);
    await add({ sku: unwrapped?.sku, wrap: 'going-wrap' }, token);

    await soldOut?.change({ stock: 0 });
    await short?.change({ stock: 2 });
    await hidden?.change({ isActive: false });
    await em().nativeUpdate(GiftWrap, { id: wrapId }, { isActive: false });

    expect((await view(token)).items.map((line) => line.problem)).toEqual([
      'SOLD_OUT',
      'NOT_ENOUGH_STOCK',
      'NOT_SOLD',
      'WRAP_NOT_SOLD',
    ]);
    expect((await call('DELETE', `/cart/items/${id}`, { token })).status).toBe(200);
  });

  it.each(['PATCH', 'DELETE'])("does not let another box's token %s a line", async (method) => {
    const mine = await newBox();
    const theirs = await newBox();
    const body = method === 'PATCH' ? { quantity: 9 } : undefined;

    for (const token of [theirs.token, undefined, 'c'.repeat(43)]) {
      expect(await refused(method, `/cart/items/${mine.id}`, { token, body })).toEqual([
        404,
        'CART_ITEM_NOT_FOUND',
      ]);
    }
    expect((await view(mine.token)).count).toBe(1);
  });

  it.each(['999999999', '0', 'abc', '1.5', '99999999999999999999'])(
    'answers 404 for the line %s',
    async (id) => {
      const { token } = await newBox();

      expect(await refused('DELETE', `/cart/items/${id}`, { token })).toEqual([
        404,
        'CART_ITEM_NOT_FOUND',
      ]);
    },
  );
});

describe('changes at the same time', () => {
  const statuses = (responses: { status: number }[]) =>
    responses.map((response) => response.status).sort();

  it('make one line, and never more than the limit', async () => {
    const { token } = await newBox({ sku: MUG });

    const responses = await Promise.all(
      Array.from({ length: 14 }, () => add({ sku: CANDLE }, token)),
    );

    expect(statuses(responses)).toEqual([...Array(10).fill(201), ...Array(4).fill(409)]);
    expect((await view(token)).items.map((line) => line.quantity)).toEqual([1, 10]);
  });

  it('never pass the stock between them', async () => {
    const gift = await makeGift({ stock: 4 });
    const { token } = await newBox({ sku: MUG });

    await Promise.all(
      Array.from({ length: 8 }, (_unused, number) =>
        add({ sku: gift.sku, message: `line ${number}` }, token),
      ),
    );

    expect((await view(token)).count).toBe(5);
  });

  it('never pass the stock when lines are raised together', async () => {
    const gift = await makeGift({ stock: 6 });
    const { token } = await newBox({ sku: gift.sku, message: 'line 1' });
    for (let line = 2; line <= 5; line += 1) {
      await add({ sku: gift.sku, message: `line ${line}` }, token);
    }
    const { items } = await view(token);

    // Only one of the five lines can have the one gift left.
    const responses = await Promise.all(
      items.map((item) =>
        call('PATCH', `/cart/items/${item.id}`, { token, body: { quantity: 2 } }),
      ),
    );

    expect(statuses(responses)).toEqual([200, 409, 409, 409, 409]);
    expect((await view(token)).count).toBe(6);
  });
});

describe('rate limits', () => {
  const LIMIT = 60;

  /** Uses a route up to its limit. The requests are refused, but they still count. */
  async function useUp(method: string, path: string, visitor: string, at = origin) {
    const responses = await Promise.all(
      Array.from({ length: LIMIT }, () => call<ErrorBody>(method, path, { visitor, at, body: {} })),
    );
    expect(responses.map((response) => response.status)).not.toContain(429);
  }

  it.each([
    ['POST', '/cart/items'],
    ['PATCH', '/cart/items/1'],
    ['DELETE', '/cart/items/1'],
  ])('stop one visitor after 60 calls of %s %s a minute', async (method, path) => {
    const visitor = nextVisitor();
    await useUp(method, path, visitor);

    const stopped = await call<ErrorBody>(method, path, { visitor, body: {} });
    const other = await call<ErrorBody>(method, path, { body: {} });

    expect(stopped.status).toBe(429);
    expect(stopped.body).toEqual({
      statusCode: 429,
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests',
    });
    expect(Number(stopped.retryAfter)).toBeGreaterThan(0);
    expect(other.status).not.toBe(429);
  });

  it('do not limit reading', async () => {
    const visitor = nextVisitor();

    const responses = await Promise.all(
      Array.from({ length: LIMIT + 1 }, () => call('GET', '/cart', { visitor })),
    );

    expect(new Set(responses.map((response) => response.status))).toEqual(new Set([200]));
  });

  it('go by the last address before the trusted web server, not one the visitor wrote', async () => {
    const real = nextVisitor();
    await useUp('POST', '/cart/items', real);

    const spoofed = { visitor: `203.0.113.9, ${real}`, body: {} };

    expect((await call('POST', '/cart/items', spoofed)).status).toBe(429);
  });

  it('ignore the address passed on by a server that is not trusted', async () => {
    const direct = await startApp(database.url, { trustedProxies: ['10.9.9.9'] });
    try {
      await useUp('POST', '/cart/items', nextVisitor(), direct.origin);

      const next = await call('POST', '/cart/items', { at: direct.origin, body: {} });

      expect(next.status).toBe(429);
    } finally {
      await direct.app.close();
    }
  });
});
