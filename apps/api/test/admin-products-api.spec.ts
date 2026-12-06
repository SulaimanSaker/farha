// The dashboard's products: reading, adding, changing, showing and hiding, variants and
// stock. Stripe is a stand-in. Orders are made through the real checkout.
import { LockMode } from '@mikro-orm/core';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  AdminProductListResponse,
  AdminProductResponse,
} from '../src/admin/products/dto/responses.js';
import { createAdmin } from '../src/auth/create-admin.js';
import type { CartResponse } from '../src/cart/dto/responses.js';
import { Cart } from '../src/cart/entities/index.js';
import { Product, ProductVariant } from '../src/catalog/entities/index.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import { Order } from '../src/orders/entities/index.js';
import { Payment } from '../src/payments/entities/index.js';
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
let admin: string;
let demo: string;

const { em, call, newBox } = shopClient(
  () => database,
  () => origin,
);

beforeAll(async () => {
  database = await createTemporaryDatabase();
  await database.orm.migrator.up();
  await seedCatalog(database.orm.em.fork());
  await createAdmin(database.orm.em.fork(), ADMIN.email, ADMIN.password);
  ({ app, origin } = await startApp(database.url, { stripe, gateway }));
  admin = (await staff('POST', '/auth/login', { body: ADMIN })).token as string;
  demo = (await staff('POST', '/auth/demo')).token as string;
});

afterAll(async () => {
  await app.close();
  await database.drop();
});

beforeEach(async () => {
  await em().nativeDelete(Payment, {});
  await em().nativeDelete(Cart, {});
  await em().nativeDelete(Order, {});
});

interface Staffing {
  token?: string | null;
  body?: unknown;
}

let visitors = 0;
/** A request as staff, each from its own visitor so that no limit is reached. */
async function staff<Body = unknown>(method: string, path: string, options: Staffing = {}) {
  visitors += 1;
  const { token, body } = options;
  const response = await fetch(`${origin}${path}`, {
    method,
    headers: {
      'x-forwarded-for': `10.4.${Math.floor(visitors / 250)}.${(visitors % 250) + 1}`,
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

type Answer = AdminProductResponse;
const read = (slug: string, token: string | null = admin, lang = 'en') =>
  staff<Answer>('GET', `/admin/products/${slug}?lang=${lang}`, { token });
const list = (query = '', token: string | null = admin) =>
  staff<AdminProductListResponse>('GET', `/admin/products${query}`, { token });
const create = (body: unknown, token: string | null = admin) =>
  staff<Answer>('POST', '/admin/products', { token, body });
const change = (slug: string, body: unknown, token: string | null = admin) =>
  staff<Answer>('PATCH', `/admin/products/${slug}`, { token, body });
const show = (slug: string, token: string | null = admin) =>
  staff<Answer>('POST', `/admin/products/${slug}/show`, { token });
const hide = (slug: string, token: string | null = admin) =>
  staff<Answer>('POST', `/admin/products/${slug}/hide`, { token });
const addVariant = (slug: string, body: unknown, token: string | null = admin) =>
  staff<Answer>('POST', `/admin/products/${slug}/variants`, { token, body });
const changeVariant = (slug: string, sku: string, body: unknown, token: string | null = admin) =>
  staff<Answer>('PATCH', `/admin/products/${slug}/variants/${sku}`, { token, body });
const stockBy = (slug: string, sku: string, amount: unknown, token: string | null = admin) =>
  staff<Answer>('POST', `/admin/products/${slug}/variants/${sku}/stock`, {
    token,
    body: { change: amount },
  });

let made = 0;
/** What the add form sends, with a name and an SKU of its own. */
function newProduct(stock = 10, overrides: Record<string, unknown> = {}) {
  made += 1;
  return {
    nameEn: `Zephyr gift ${made}`,
    nameAr: `هدية زفير ${made}`,
    descriptionEn: 'A gift made for the tests.',
    descriptionAr: 'هدية صنعت للاختبار.',
    priceFils: 45_00,
    tags: ['occasion:eid'],
    variant: {
      sku: `ZEPHYR-${made}-A`,
      nameEn: 'Standard',
      nameAr: 'قياسي',
      colorHex: '#ff5a5f',
      stock,
    },
    ...overrides,
  };
}
const variantBody = (sku: string, stock = 4) => ({
  sku,
  nameEn: 'Extra',
  nameAr: 'إضافي',
  colorHex: null,
  stock,
});

/** Adds a product and gives what the API answered. */
async function make(stock = 10, overrides: Record<string, unknown> = {}) {
  const { status, body } = await create(newProduct(stock, overrides));
  expect(status, JSON.stringify(body)).toBe(201);
  return body;
}
const firstSku = (product: Answer) => product.variants[0]?.sku as string;
const stockOf = async (sku: string) => (await em().findOneOrFail(ProductVariant, { sku })).stock;
/** The stock a refusal says there is: it is named like the mark on a product. */
const refusedStock = (body: unknown) => (body as { stock?: number }).stock;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('reading products', () => {
  it('lists 20 to a page, newest first, and says how many there are', async () => {
    for (let index = 1; index <= 25; index += 1) {
      await make(10, {
        nameEn: `Pager ${String(index).padStart(2, '0')}`,
        nameAr: `ترقيم ${index}`,
      });
    }

    const first = await list('?search=pager');
    const second = await list('?search=pager&page=2');

    expect(first.body).toMatchObject({ total: 25, page: 1, pageSize: 20 });
    expect(first.body.items).toHaveLength(20);
    expect(first.body.items[0]?.name).toBe('Pager 25');
    expect(second.body.items.map((item) => item.name)).toEqual([
      'Pager 05',
      'Pager 04',
      'Pager 03',
      'Pager 02',
      'Pager 01',
    ]);
  });

  it('filters shown and hidden products', async () => {
    const shown = await make(10, { nameEn: 'Filter shown', nameAr: 'مرشح ظاهر' });
    await make(10, { nameEn: 'Filter hidden', nameAr: 'مرشح مخفي' });
    await show(shown.slug);

    const onlyShown = await list('?search=filter&status=shown');
    const onlyHidden = await list('?search=filter&status=hidden');

    expect(onlyShown.body.items.map((item) => item.slug)).toEqual([shown.slug]);
    expect(onlyHidden.body.items.map((item) => item.name)).toEqual(['Filter hidden']);
    expect(onlyHidden.body.items[0]?.visible).toBe(false);
  });

  it('searches names and descriptions in both languages, as the shop does', async () => {
    await make(10, {
      nameEn: 'Quartz lamp',
      nameAr: 'مصباح كوارتز',
      descriptionEn: 'Glows softly.',
      descriptionAr: 'يضيء بهدوء.',
    });

    for (const search of ['quartz', 'QUARTZ lamp', 'كوارتز', 'مصباح', 'glows', 'بهدوء']) {
      const { body } = await list(`?search=${encodeURIComponent(search)}`);
      expect(
        body.items.map((item) => item.name),
        search,
      ).toContain('Quartz lamp');
    }
    expect((await list('?search=nothing-like-this')).body.items).toEqual([]);
    // A percent sign is searched for, not taken as "anything".
    expect((await list('?search=%25')).body.total).toBe(0);
  });

  it('names the language of the page, and marks what is sold out or running low', async () => {
    const soldOut = await make(0, { nameEn: 'Marks zero', nameAr: 'علامة صفر' });
    const low = await make(3, { nameEn: 'Marks low', nameAr: 'علامة قليل' });
    const fine = await make(6, { nameEn: 'Marks fine', nameAr: 'علامة جيد' });
    const mixed = await make(6, { nameEn: 'Marks mixed', nameAr: 'علامة مختلط' });
    await addVariant(mixed.slug, variantBody('MARKS-MIXED-B', 0));
    await addVariant(soldOut.slug, variantBody('MARKS-ZERO-B', 0));

    const english = await list('?search=marks');
    const arabic = await list('?search=marks&lang=ar');
    const marks = Object.fromEntries(english.body.items.map((item) => [item.slug, item.stock]));

    expect(marks).toEqual({
      [soldOut.slug]: 'sold_out',
      [low.slug]: 'low',
      [fine.slug]: null,
      [mixed.slug]: 'low',
    });
    expect(english.body.items.find((item) => item.slug === mixed.slug)?.variantCount).toBe(2);
    expect(arabic.body.items.map((item) => item.name)).toContain('علامة صفر');
  });

  it('shows one product with both languages, tags, variants and stock, hidden or not', async () => {
    const product = await make(7);

    const { status, body } = await read(product.slug);

    expect(status).toBe(200);
    expect(body).toMatchObject({
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      priceFils: 45_00,
      visible: false,
      tags: ['occasion:eid'],
      stock: null,
      variants: [{ nameEn: 'Standard', nameAr: 'قياسي', colorHex: '#ff5a5f', stock: 7 }],
    });
    expect(body.updatedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
  });

  it('answers a missing product, or an address that cannot be one, as not found', async () => {
    for (const slug of ['no-such-product', 'Bad%20Slug', 'a'.repeat(300)]) {
      const { status, body } = await read(slug);
      expect([status, body.code], slug).toEqual([404, 'PRODUCT_NOT_FOUND']);
    }
  });

  it('refuses a visitor with no session, and lets DEMO read', async () => {
    const product = await make();

    expect((await list('', null)).status).toBe(401);
    expect((await read(product.slug, null)).status).toBe(401);
    expect((await list('?search=zephyr', demo)).status).toBe(200);
    expect((await read(product.slug, demo)).body.nameEn).toBe(product.nameEn);
  });

  it('checks the query', async () => {
    for (const query of ['?status=all', '?page=0', '?page=x', '?lang=fr', '?extra=1']) {
      expect((await list(query)).status, query).toBe(400);
    }
  });
});

describe('DEMO', () => {
  it('cannot add, change, show, hide or touch a variant or stock, and nothing changes', async () => {
    const product = await make(10);
    const sku = firstSku(product);
    const before = await em().count(Product);

    const answers = await Promise.all([
      create(newProduct(), demo),
      change(product.slug, { ...newProduct(), basedOn: product.updatedAt }, demo),
      show(product.slug, demo),
      hide(product.slug, demo),
      addVariant(product.slug, variantBody('DEMO-B'), demo),
      changeVariant(product.slug, sku, { nameEn: 'X', nameAr: 'س', colorHex: null }, demo),
      stockBy(product.slug, sku, 5, demo),
    ]);

    expect(answers.map(({ status, body }) => [status, body.code])).toEqual(
      answers.map(() => [403, 'READ_ONLY']),
    );
    expect(await em().count(Product)).toBe(before);
    expect((await read(product.slug)).body).toEqual(product);
  });

  it('is refused before the body is looked at, and no session is refused too', async () => {
    const product = await make();

    expect((await create({}, null)).status).toBe(401);
    expect((await stockBy(product.slug, firstSku(product), 1, null)).status).toBe(401);
    expect((await create({ nonsense: true }, demo)).status).toBe(403);
  });
});

describe('adding a product', () => {
  it('makes it hidden, with its variant and tags, an address from the English name', async () => {
    const { status, body } = await create(
      newProduct(10, { nameEn: 'Café Crème Set', tags: ['occasion:eid', 'mood:cozy-night'] }),
    );

    expect(status).toBe(201);
    expect(body).toMatchObject({
      slug: 'cafe-creme-set',
      visible: false,
      tags: expect.arrayContaining(['occasion:eid', 'mood:cozy-night']),
    });
    expect(body.variants).toHaveLength(1);
    // Not in the shop yet.
    expect((await call('GET', '/products/cafe-creme-set')).status).toBe(404);
    expect(
      ((await call('GET', '/products?q=cafe+creme')).body as unknown as { total: number }).total,
    ).toBe(0);
  });

  it('keeps the search text up to date, so that the new name is found', async () => {
    const product = await make(10, { nameEn: 'Obsidian bookend', nameAr: 'حامل كتب سبج' });

    expect((await list('?search=obsidian')).body.items[0]?.slug).toBe(product.slug);
    expect((await list('?search=سبج')).body.items[0]?.slug).toBe(product.slug);
  });

  it('refuses an English name that is already used, even written differently', async () => {
    await make(10, { nameEn: 'Twin mug' });
    const before = await em().count(Product);

    for (const nameEn of ['Twin mug', 'twin  MUG!', '  Twin-mug ']) {
      const { status, body } = await create(newProduct(10, { nameEn }));
      expect([status, body.code], nameEn).toEqual([409, 'PRODUCT_NAME_TAKEN']);
    }
    expect(await em().count(Product)).toBe(before);
  });

  it('refuses an English name whose address is a page of the dashboard', async () => {
    const before = await em().count(Product);

    for (const nameEn of ['New', 'new!', '  NEW ']) {
      const { status, body } = await create(newProduct(10, { nameEn }));
      expect([status, body.code], nameEn).toEqual([409, 'PRODUCT_NAME_TAKEN']);
    }
    expect(await em().count(Product)).toBe(before);
    expect((await create(newProduct(10, { nameEn: 'New gift' }))).status).toBe(201);
  });

  it('refuses an SKU that is taken, in any case, and keeps an SKU in capitals', async () => {
    const first = await make();
    const taken = firstSku(first);
    const before = await em().count(Product);

    const same = await create(newProduct(10, { variant: variantBody(taken) }));
    const lower = await create(newProduct(10, { variant: variantBody(taken.toLowerCase()) }));
    const typed = await create(newProduct(10, { variant: variantBody(' new-sku-one ') }));

    expect([same.status, same.body.code]).toEqual([409, 'SKU_TAKEN']);
    expect([lower.status, lower.body.code]).toEqual([409, 'SKU_TAKEN']);
    expect(typed.body.variants[0]?.sku).toBe('NEW-SKU-ONE');
    expect(await em().count(Product)).toBe(before + 1);
  });

  it('refuses an English name with no letter or digit, because the address comes from it', async () => {
    const before = await em().count(Product);

    const { status, body } = await create(newProduct(10, { nameEn: 'كوب !!!' }));

    expect([status, body.code]).toEqual([400, 'NAME_HAS_NO_LETTERS']);
    expect(await em().count(Product)).toBe(before);
  });

  it('refuses a tag that does not exist, and makes nothing', async () => {
    const before = await em().count(Product);

    const { status, body } = await create(newProduct(10, { tags: ['occasion:no-such-day'] }));

    expect([status, body.code]).toEqual([400, 'TAG_NOT_FOUND']);
    expect(await em().count(Product)).toBe(before);
  });

  const tooLong = (length: number) => 'x'.repeat(length);
  it.each([
    ['a price of 0', { priceFils: 0 }],
    ['a negative price', { priceFils: -5 }],
    ['a price with a fraction', { priceFils: 45.5 }],
    ['a price as text', { priceFils: '4500' }],
    ['a price over AED 1,000,000', { priceFils: 100_000_001 }],
    ['an empty English name', { nameEn: '  ' }],
    ['an empty Arabic name', { nameAr: '' }],
    ['a name of 101 characters', { nameEn: tooLong(101) }],
    ['an empty description', { descriptionEn: '' }],
    ['a description of 2001 characters', { descriptionAr: tooLong(2001) }],
    ['21 tags', { tags: Array.from({ length: 21 }, () => 'occasion:eid') }],
    ['a tag twice', { tags: ['occasion:eid', 'occasion:eid'] }],
    ['a tag with no type', { tags: ['eid'] }],
    ['no variant', { variant: undefined }],
    ['a variant with a stock below 0', { variant: variantBody('LIMIT-A', -1) }],
    ['a variant with a stock above 100,000', { variant: variantBody('LIMIT-B', 100_001) }],
    ['a variant with a half stock', { variant: variantBody('LIMIT-C', 1.5) }],
    ['an SKU with a space', { variant: variantBody('AB CD') }],
    ['an SKU of 2 characters', { variant: variantBody('AB') }],
    ['an SKU of 61 characters', { variant: variantBody(tooLong(61).toUpperCase()) }],
    ['an SKU with two dashes in a row', { variant: variantBody('AB--CD') }],
    ['a color with a name', { variant: { ...variantBody('LIMIT-D'), colorHex: 'red' } }],
    ['a color of 5 digits', { variant: { ...variantBody('LIMIT-E'), colorHex: '#12345' } }],
    ['no color field', { variant: { ...variantBody('LIMIT-F'), colorHex: undefined } }],
    ['an id', { id: 1 }],
    ['a chosen address', { slug: 'my-own-address' }],
    ['a chosen visibility', { isActive: true }],
    [
      'a field on the variant that is not allowed',
      { variant: { ...variantBody('LIMIT-G'), x: 1 } },
    ],
  ])('refuses %s, and makes nothing', async (_what, overrides) => {
    const before = await em().count(Product);

    const { status, body } = await create(newProduct(10, overrides));

    expect([status, body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect(await em().count(Product)).toBe(before);
  });

  it('accepts the limits themselves', async () => {
    const { status, body } = await create(
      newProduct(100_000, {
        nameEn: 'N'.repeat(100),
        descriptionEn: 'D'.repeat(2000),
        priceFils: 100_000_000,
        tags: [],
      }),
    );

    expect(status, JSON.stringify(body)).toBe(201);
    expect(body.priceFils).toBe(100_000_000);
  });

  it('lets only one of two requests with the same name make the product', async () => {
    const body = (sku: string) =>
      newProduct(10, { nameEn: 'Same moment', variant: variantBody(sku) });

    const answers = await Promise.all([
      create(body('SAME-1')),
      create(body('SAME-2')),
      create(body('SAME-3')),
    ]);

    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    expect(await em().count(Product, { slug: 'same-moment' })).toBe(1);
    expect(answers.filter(({ status }) => status === 409).map(({ body }) => body.code)).toEqual([
      'PRODUCT_NAME_TAKEN',
      'PRODUCT_NAME_TAKEN',
    ]);
  });

  it('lets only one of two requests with the same SKU make the product', async () => {
    const answers = await Promise.all([
      create(newProduct(10, { variant: variantBody('RACE-SKU') })),
      create(newProduct(10, { variant: variantBody('RACE-SKU') })),
    ]);

    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await em().count(ProductVariant, { sku: 'RACE-SKU' })).toBe(1);
    expect(answers.find(({ status }) => status === 409)?.body.code).toBe('SKU_TAKEN');
  });

  it('shows text as text, never as markup', async () => {
    const { body } = await create(newProduct(10, { nameEn: 'Mug <b>big</b>' }));

    expect(body.nameEn).toBe('Mug <b>big</b>');
    expect(body.slug).toBe('mug-b-big-b');
  });
});

describe('changing a product', () => {
  const edit = (product: Answer, overrides: Record<string, unknown> = {}) => {
    // The change form has the details, and no variant.
    const details = Object.entries(newProduct(10)).filter(([name]) => name !== 'variant');
    return { ...Object.fromEntries(details), basedOn: product.updatedAt, ...overrides };
  };

  it('saves the new details and tags, and keeps the address', async () => {
    const product = await make(10, { nameEn: 'Before name', nameAr: 'اسم قديم' });

    const { status, body } = await change(
      product.slug,
      edit(product, {
        nameEn: 'After name',
        nameAr: 'اسم جديد',
        descriptionEn: 'New words.',
        priceFils: 12_34,
        tags: ['mood:cozy-night', 'recipient:mom'],
      }),
    );

    expect(status, JSON.stringify(body)).toBe(200);
    expect(body).toMatchObject({
      slug: product.slug,
      nameEn: 'After name',
      nameAr: 'اسم جديد',
      descriptionEn: 'New words.',
      priceFils: 12_34,
      tags: expect.arrayContaining(['mood:cozy-night', 'recipient:mom']),
    });
    expect(body.tags).toHaveLength(2);
    expect(body.variants).toEqual(product.variants);
  });

  it('finds the product by its new name, and no longer by the old one', async () => {
    const product = await make(10, { nameEn: 'Oldname lantern', nameAr: 'فانوس قديم' });
    await change(product.slug, edit(product, { nameEn: 'Newname lantern', nameAr: 'قنديل أزرق' }));

    expect((await list('?search=newname')).body.items.map((item) => item.slug)).toEqual([
      product.slug,
    ]);
    expect((await list('?search=oldname')).body.items).toEqual([]);
    expect((await list('?search=قنديل')).body.items.map((item) => item.slug)).toEqual([
      product.slug,
    ]);
  });

  it('refuses a form older than the last change, and nothing changes', async () => {
    const product = await make();
    const first = await change(product.slug, edit(product, { priceFils: 11_00 }));
    expect(first.status).toBe(200);

    const stale = await change(product.slug, edit(product, { priceFils: 99_00 }));

    expect([stale.status, stale.body.code]).toEqual([409, 'PRODUCT_CHANGED']);
    expect((await read(product.slug)).body.priceFils).toBe(11_00);
    // The page the person is shown again carries the new time.
    const fresh = await change(product.slug, edit(first.body, { priceFils: 22_00 }));
    expect(fresh.body.priceFils).toBe(22_00);
  });

  it('lets only one of two saves made from the same page through', async () => {
    const product = await make();

    const answers = await Promise.all([
      change(product.slug, edit(product, { priceFils: 11_00 })),
      change(product.slug, edit(product, { priceFils: 22_00 })),
    ]);

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    const saved = answers.find(({ status }) => status === 200)?.body.priceFils;
    expect((await read(product.slug)).body.priceFils).toBe(saved);
  });

  it('counts a change of the tags alone as a change', async () => {
    const product = await make();
    // Everything else is as it was saved, so that only the tags change.
    const same = {
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      descriptionEn: product.descriptionEn,
      descriptionAr: product.descriptionAr,
      priceFils: product.priceFils,
    };
    const tagged = await change(
      product.slug,
      edit(product, { ...same, tags: ['mood:cozy-night'] }),
    );

    expect(tagged.body.tags).toEqual(['mood:cozy-night']);
    expect(tagged.body.updatedAt).not.toBe(product.updatedAt);
    const stale = await change(product.slug, edit(product, { ...same, tags: [] }));
    expect([stale.status, stale.body.code]).toEqual([409, 'PRODUCT_CHANGED']);
  });

  it('is not made stale by a sale or a stock change, which are not edits of the details', async () => {
    const product = await make(10);
    await stockBy(product.slug, firstSku(product), 5);

    const { status } = await change(product.slug, edit(product, { priceFils: 33_00 }));

    expect(status).toBe(200);
  });

  it('refuses a time that is not a time, and a missing one', async () => {
    const product = await make();

    for (const basedOn of ['yesterday', '', 12, undefined]) {
      const { status, body } = await change(product.slug, edit(product, { basedOn }));
      expect([status, body.code], String(basedOn)).toEqual([400, 'VALIDATION_FAILED']);
    }
  });

  it('refuses a tag that does not exist, and keeps the old ones', async () => {
    const product = await make();

    const { status, body } = await change(
      product.slug,
      edit(product, { tags: ['occasion:no-such-day'] }),
    );

    expect([status, body.code]).toEqual([400, 'TAG_NOT_FOUND']);
    expect((await read(product.slug)).body.tags).toEqual(['occasion:eid']);
  });

  it.each([
    ['a price of 0', { priceFils: 0 }],
    ['an empty name', { nameEn: '' }],
    ['a chosen address', { slug: 'elsewhere' }],
    ['a chosen visibility', { isActive: true }],
    ['a stock', { stock: 500 }],
  ])('refuses %s, and nothing changes', async (_what, overrides) => {
    const product = await make();

    const { status, body } = await change(product.slug, edit(product, overrides));

    expect([status, body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect((await read(product.slug)).body).toEqual(product);
  });

  it('answers an unknown product as not found', async () => {
    const product = await make();

    const { status, body } = await change('no-such-product', edit(product));

    expect([status, body.code]).toEqual([404, 'PRODUCT_NOT_FOUND']);
  });
});

describe('showing and hiding', () => {
  it('puts the product in the shop, and takes it out again', async () => {
    const product = await make(10, { nameEn: 'Peekaboo lamp', nameAr: 'مصباح خفي' });
    const inShop = async () =>
      (await call<{ total: number }>('GET', '/products?q=peekaboo')).body.total;
    const pageStatus = async () => (await call('GET', `/products/${product.slug}`)).status;
    expect([await inShop(), await pageStatus()]).toEqual([0, 404]);

    const shown = await show(product.slug);
    expect(shown.body.visible).toBe(true);
    expect([await inShop(), await pageStatus()]).toEqual([1, 200]);

    const hidden = await hide(product.slug);
    expect(hidden.body.visible).toBe(false);
    expect([await inShop(), await pageStatus()]).toEqual([0, 404]);
  });

  it('can be repeated safely', async () => {
    const product = await make();

    const twice = [await show(product.slug), await show(product.slug)];
    const again = [await hide(product.slug), await hide(product.slug)];

    expect(twice.map(({ status, body }) => [status, body.visible])).toEqual([
      [200, true],
      [200, true],
    ]);
    expect(again.map(({ status, body }) => [status, body.visible])).toEqual([
      [200, false],
      [200, false],
    ]);
  });

  it('takes nothing from the page, and answers an unknown product as not found', async () => {
    const product = await make();

    const withBody = await staff('POST', `/admin/products/${product.slug}/show`, {
      token: admin,
      body: { isActive: false },
    });
    const unknown = await show('no-such-product');

    expect(withBody.status).toBe(400);
    expect([unknown.status, unknown.body.code]).toEqual([404, 'PRODUCT_NOT_FOUND']);
  });

  it('leaves a gift box that holds it with a line that is no longer sold, and checkout refuses it', async () => {
    const product = await make(10);
    await show(product.slug);
    const { token, id } = await newBox({ sku: firstSku(product), quantity: 2 });

    await hide(product.slug);

    const box = (await call<CartResponse>('GET', '/cart', { token })).body;
    expect(box.items.find((item) => item.id === id)?.problem).toBe('NOT_SOLD');
    const checkout = await call<ErrorBody & { lines?: unknown }>('POST', '/checkout', {
      token,
      body: { ...CHECKOUT, expectedTotalFils: 90_00 },
    });
    expect([checkout.status, checkout.body.code]).toEqual([409, 'CART_NOT_AVAILABLE']);
    expect(await stockOf(firstSku(product))).toBe(10);
  });

  it('leaves an order already made alone: it keeps its stock and can still be paid', async () => {
    const product = await make(10);
    await show(product.slug);
    const { number, token } = await orderOf(product, 3);
    expect(await stockOf(firstSku(product))).toBe(7);

    await hide(product.slug);

    const paying = await call<{ url: string } & ErrorBody>('POST', `/orders/${number}/pay`, {
      token,
    });
    expect(paying.status, JSON.stringify(paying.body)).toBe(200);
    expect(await stockOf(firstSku(product))).toBe(7);
  });
});

describe('variants', () => {
  it('adds one with its own stock', async () => {
    const product = await make(10);

    const { status, body } = await addVariant(product.slug, variantBody('MORE-A', 4));

    expect(status, JSON.stringify(body)).toBe(201);
    expect(body.variants.map((variant) => [variant.sku, variant.stock])).toEqual([
      [firstSku(product), 10],
      ['MORE-A', 4],
    ]);
  });

  it('refuses an SKU that is taken, in this product or another', async () => {
    const product = await make();
    const other = await make();

    const same = await addVariant(product.slug, variantBody(firstSku(product)));
    const elsewhere = await addVariant(product.slug, variantBody(firstSku(other)));

    expect([same.status, same.body.code]).toEqual([409, 'SKU_TAKEN']);
    expect([elsewhere.status, elsewhere.body.code]).toEqual([409, 'SKU_TAKEN']);
    expect((await read(product.slug)).body.variants).toHaveLength(1);
  });

  it('allows 12 variants and refuses the 13th, also when two come at once', async () => {
    const product = await make();
    for (let index = 2; index <= 11; index += 1) {
      expect((await addVariant(product.slug, variantBody(`FULL-${index}`))).status).toBe(201);
    }

    const answers = await Promise.all([
      addVariant(product.slug, variantBody('FULL-12')),
      addVariant(product.slug, variantBody('FULL-13')),
    ]);

    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(answers.find(({ status }) => status === 409)?.body.code).toBe('TOO_MANY_VARIANTS');
    expect((await read(product.slug)).body.variants).toHaveLength(12);
  });

  it('changes names and color, and takes the color away', async () => {
    const product = await make(10);
    const sku = firstSku(product);

    const renamed = await changeVariant(product.slug, sku, {
      nameEn: 'Large',
      nameAr: 'كبير',
      colorHex: '#00AA55',
    });
    const plain = await changeVariant(product.slug, sku, {
      nameEn: 'Large',
      nameAr: 'كبير',
      colorHex: null,
    });

    expect(renamed.body.variants[0]).toEqual({
      sku,
      nameEn: 'Large',
      nameAr: 'كبير',
      colorHex: '#00aa55',
      stock: 10,
    });
    expect(plain.body.variants[0]?.colorHex).toBeNull();
  });

  it('leaves the stock at what a sale made it', async () => {
    const product = await make(10);
    const sku = firstSku(product);
    await em().nativeUpdate(ProductVariant, { sku }, { stock: 6 });

    const { body } = await changeVariant(product.slug, sku, {
      nameEn: 'Renamed',
      nameAr: 'اسم',
      colorHex: null,
    });

    expect(body.variants[0]?.stock).toBe(6);
    expect(await stockOf(sku)).toBe(6);
  });

  it.each([
    ['a stock', { stock: 99 }],
    ['an SKU', { sku: 'CHANGED' }],
    ['a color that is not one', { colorHex: 'green' }],
    ['no color field', { colorHex: undefined }],
    ['an empty name', { nameEn: '' }],
  ])('refuses %s when changing a variant', async (_what, overrides) => {
    const product = await make(10);
    const sku = firstSku(product);

    const { status, body } = await changeVariant(product.slug, sku, {
      nameEn: 'Same',
      nameAr: 'نفس',
      colorHex: null,
      ...overrides,
    });

    expect([status, body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect((await read(product.slug)).body).toEqual(product);
  });

  it('answers a variant that is not in this product as not found', async () => {
    const product = await make();
    const other = await make();
    const look = { nameEn: 'X', nameAr: 'س', colorHex: null };

    for (const sku of ['NO-SUCH-SKU', firstSku(other), 'bad sku']) {
      const answers = [
        await changeVariant(product.slug, sku, look),
        await stockBy(product.slug, sku, 1),
      ];
      for (const { status, body } of answers) {
        expect([status, body.code], sku).toEqual([404, 'VARIANT_NOT_FOUND']);
      }
    }
    expect(await changeVariant('no-such-product', 'X-1', look).then((r) => r.body.code)).toBe(
      'PRODUCT_NOT_FOUND',
    );
  });
});

describe('stock', () => {
  it('adds and removes a number', async () => {
    const product = await make(10);
    const sku = firstSku(product);

    const added = await stockBy(product.slug, sku, 5);
    const removed = await stockBy(product.slug, sku, -3);

    expect(added.body.variants[0]?.stock).toBe(15);
    expect(removed.body.variants[0]?.stock).toBe(12);
    expect(await stockOf(sku)).toBe(12);
  });

  it('never goes below zero, and says how much there is', async () => {
    const product = await make(5);
    const sku = firstSku(product);

    const tooMuch = await stockBy(product.slug, sku, -6);
    const exactly = await stockBy(product.slug, sku, -5);

    expect([tooMuch.status, tooMuch.body.code, refusedStock(tooMuch.body)]).toEqual([
      409,
      'STOCK_BELOW_ZERO',
      5,
    ]);
    expect(exactly.body.variants[0]?.stock).toBe(0);
    expect((await stockBy(product.slug, sku, -1)).body.code).toBe('STOCK_BELOW_ZERO');
    expect(await stockOf(sku)).toBe(0);
  });

  it('stops at 100,000', async () => {
    const product = await make(99_999);
    const sku = firstSku(product);

    const over = await stockBy(product.slug, sku, 2);
    const top = await stockBy(product.slug, sku, 1);

    expect([over.status, over.body.code, refusedStock(over.body)]).toEqual([
      409,
      'STOCK_TOO_HIGH',
      99_999,
    ]);
    expect(top.body.variants[0]?.stock).toBe(100_000);
  });

  it.each([
    ['0', 0],
    ['a half', 1.5],
    ['text', '5'],
    ['nothing', undefined],
    ['more than 100,000', 100_001],
    ['less than -100,000', -100_001],
  ])('refuses a change of %s', async (_what, amount) => {
    const product = await make(10);

    const { status, body } = await stockBy(product.slug, firstSku(product), amount);

    expect([status, body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect(await stockOf(firstSku(product))).toBe(10);
  });

  it('refuses a new total in place of a change', async () => {
    const product = await make(10);
    const sku = firstSku(product);

    const { status } = await staff(
      'POST',
      `/admin/products/${product.slug}/variants/${sku}/stock`,
      {
        token: admin,
        body: { change: 1, stock: 500 },
      },
    );

    expect(status).toBe(400);
    expect(await stockOf(sku)).toBe(10);
  });

  it('lets only one of two removals that together are too much succeed', async () => {
    const product = await make(5);
    const sku = firstSku(product);

    const answers = await Promise.all([
      stockBy(product.slug, sku, -3),
      stockBy(product.slug, sku, -3),
    ]);

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await stockOf(sku)).toBe(2);
  });

  it('waits for a sale that is being made, and then adds to what it left', async () => {
    const product = await make(10);
    const sku = firstSku(product);
    const variant = await em().findOneOrFail(ProductVariant, { sku });

    // What checkout does: lock the variant, then write the stock it left.
    const sale = em();
    await sale.begin();
    await sale.findOneOrFail(ProductVariant, variant.id, { lockMode: LockMode.PESSIMISTIC_WRITE });
    const pending = stockBy(product.slug, sku, 5);
    await sleep(400);
    await sale.nativeUpdate(ProductVariant, { id: variant.id }, { stock: 7 });
    await sale.commit();

    const { status, body } = await pending;

    expect(status).toBe(200);
    expect(body.variants[0]?.stock).toBe(12);
    expect(await stockOf(sku)).toBe(12);
  });

  it('is waited for by a sale too, so that neither loses', async () => {
    const product = await make(10);
    await show(product.slug);
    const sku = firstSku(product);
    const removals = Array.from({ length: 6 }, () => stockBy(product.slug, sku, -1));
    const sales = await Promise.all(
      Array.from({ length: 3 }, async () => {
        const { token } = await newBox({ sku, quantity: 1 });
        return call('POST', '/checkout', {
          token,
          body: { ...CHECKOUT, expectedTotalFils: 45_00 },
        });
      }),
    );

    const answers = await Promise.all(removals);

    const sold = sales.filter(({ status }) => status === 201).length;
    const removed = answers.filter(({ status }) => status === 200).length;
    expect(sold + removed).toBe(9);
    expect(await stockOf(sku)).toBe(10 - sold - removed);
  });
});

describe('a product added here', () => {
  it('can be bought once it is shown, and its stock goes down', async () => {
    const product = await make(10, { nameEn: 'Bought lantern', nameAr: 'فانوس مشترى' });
    await show(product.slug);

    const { number, token } = await orderOf(product, 3);
    const paying = await call<{ url: string } & ErrorBody>('POST', `/orders/${number}/pay`, {
      token,
    });
    expect(paying.status, JSON.stringify(paying.body)).toBe(200);
    gateway.pay(paying.body.url.split('/').at(-1) as string);
    await call('POST', `/orders/${number}/payment-check`, { token });

    const order = await em().findOneOrFail(Order, { number });
    expect([order.status, order.paymentStatus, order.totalFils]).toEqual([
      'placed',
      'paid',
      135_00,
    ]);
    expect((await read(product.slug)).body.variants[0]?.stock).toBe(7);
  });

  it('cannot be bought while it is hidden', async () => {
    const product = await make(10);

    const { status, body } = await call<ErrorBody>('POST', '/cart/items', {
      body: { sku: firstSku(product), quantity: 1 },
    });

    expect([status, body.code]).toEqual([404, 'GIFT_NOT_FOUND']);
  });

  it('is not bought past its stock, and a stock added lets more be bought', async () => {
    const product = await make(1);
    await show(product.slug);
    const sku = firstSku(product);

    const tooMany = await call<ErrorBody>('POST', '/cart/items', { body: { sku, quantity: 2 } });
    await stockBy(product.slug, sku, 4);
    const enough = await call<ErrorBody>('POST', '/cart/items', { body: { sku, quantity: 5 } });

    expect([tooMany.status, tooMany.body.code]).toEqual([409, 'NOT_ENOUGH_STOCK']);
    expect(enough.status).toBe(201);
  });
});

const CHECKOUT = {
  senderName: 'Test Sender',
  senderEmail: 'sender@example.com',
  recipientName: 'Test Recipient',
  emirate: 'sharjah',
  address: 'Building 1, Test Street',
};

/** Puts `quantity` of the product's first variant in a box and checks out. */
async function orderOf(product: Answer, quantity: number) {
  const { token } = await newBox({ sku: firstSku(product), quantity });
  const { status, body } = await call<{ number: string } & ErrorBody>('POST', '/checkout', {
    token,
    body: { ...CHECKOUT, expectedTotalFils: product.priceFils * quantity },
  });
  expect(status, JSON.stringify(body)).toBe(201);
  return { number: body.number, token };
}
