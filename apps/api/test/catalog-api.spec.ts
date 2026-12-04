import type { INestApplication } from '@nestjs/common';
import { MikroORM } from '@mikro-orm/postgresql';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type {
  ProductListResponse,
  ProductResponse,
  TagsResponse,
} from '../src/catalog/dto/responses.js';
import { Product, ProductImage, ProductVariant } from '../src/catalog/entities/index.js';
import { createApp } from '../src/create-app.js';
import { type SampleProduct, sampleProducts } from '../src/database/seed/catalog-data.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import { createTemporaryDatabase } from './temporary-database.js';

let database: Awaited<ReturnType<typeof createTemporaryDatabase>>;
let app: INestApplication;
let origin: string;

async function startApp(databaseUrl: string) {
  const started = await createApp({ databaseUrl, host: '127.0.0.1', port: 0 }, { logger: false });
  await started.listen(0, '127.0.0.1');
  const { port } = started.getHttpServer().address() as AddressInfo;
  return { app: started, origin: `http://127.0.0.1:${port}` };
}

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

async function get<Body>(path: string) {
  const response = await fetch(`${origin}${path}`);
  return { status: response.status, body: (await response.json()) as Body };
}

async function list(query: Record<string, string | string[]> = {}) {
  const params = new URLSearchParams({ pageSize: '48' });
  for (const [name, value] of Object.entries(query)) {
    params.delete(name);
    for (const one of [value].flat()) params.append(name, one);
  }
  const { status, body } = await get<ProductListResponse>(`/products?${params}`);
  expect(status, JSON.stringify(body)).toBe(200);
  return body;
}

const slugs = async (query: Record<string, string | string[]>) =>
  (await list(query)).items.map((item) => item.slug).sort();

const sampleSlugs = (matches: (sample: SampleProduct) => boolean) =>
  sampleProducts
    .filter(matches)
    .map((sample) => sample.slug)
    .sort();

describe('GET /products', () => {
  it('lists the first 12 products in English by default', async () => {
    const { status, body } = await get<ProductListResponse>('/products');

    expect(status).toBe(200);
    expect([body.total, body.page, body.pageSize, body.items.length]).toEqual([30, 1, 12, 12]);
  });

  it('describes each product with only what a card needs', async () => {
    const [item] = (await list({ q: 'hand-poured candles' })).items;

    expect(item).toEqual({
      slug: 'cozy-candle-set',
      name: 'Cozy candle set',
      priceFils: 10500,
      image: {
        path: '/images/products/cozy-candle-set-ber.svg',
        alt: 'Illustration of Cozy candle set, Berry',
      },
      inStock: true,
    });
  });

  it('answers in Arabic when asked', async () => {
    const [item] = (await list({ lang: 'ar', q: 'hand-poured candles' })).items;

    expect(item?.name).toBe('طقم شموع دافئ');
    expect(item?.image?.alt).toBe('رسم توضيحي: طقم شموع دافئ، توتي');
  });

  it.each(['recipient', 'occasion', 'mood'] as const)('filters by %s', async (type) => {
    const field = ({ recipient: 'recipients', occasion: 'occasions', mood: 'moods' } as const)[
      type
    ];
    const slug = sampleProducts[0]?.[field][0] ?? '';

    expect(await slugs({ [type]: slug })).toEqual(
      sampleSlugs((sample) => sample[field].includes(slug)),
    );
  });

  it('matches any of several values of one type', async () => {
    expect(await slugs({ recipient: ['mom', 'kid'] })).toEqual(
      sampleSlugs(({ recipients }) => recipients.includes('mom') || recipients.includes('kid')),
    );
  });

  it('requires every type of filter to match', async () => {
    const expected = sampleSlugs(
      ({ recipients, occasions, moods }) =>
        recipients.includes('mom') &&
        occasions.includes('birthday') &&
        moods.includes('cozy-night'),
    );

    expect(expected.length).toBeGreaterThan(0);
    expect(await slugs({ recipient: 'mom', occasion: 'birthday', mood: 'cozy-night' })).toEqual(
      expected,
    );
  });

  it('finds nothing for a tag that does not exist', async () => {
    expect(await list({ recipient: 'nobody' })).toMatchObject({ total: 0, items: [] });
  });

  it('filters by price, including both ends', async () => {
    expect(await slugs({ minPrice: '6500', maxPrice: '10500' })).toEqual(
      sampleSlugs(({ priceFils }) => priceFils >= 6500 && priceFils <= 10500),
    );
  });

  it('keeps a tag filter to its own type', async () => {
    expect(await list({ recipient: 'birthday' })).toMatchObject({ total: 0, items: [] });
  });

  it('finds nothing when the lowest price is above the highest', async () => {
    expect(await list({ minPrice: '2000', maxPrice: '1000' })).toMatchObject({ total: 0 });
  });

  it('combines a price with a tag and a search word', async () => {
    const expected = sampleSlugs(
      (sample) =>
        sample.recipients.includes('mom') &&
        sample.priceFils <= 10500 &&
        /candle/i.test(`${sample.nameEn} ${sample.descriptionEn}`),
    );
    const body = await list({ recipient: 'mom', q: 'candle', maxPrice: '10500' });

    expect(expected).toContain('cozy-candle-set');
    expect(body.items.map((item) => item.slug).sort()).toEqual(expected);
    expect(body.total).toBe(expected.length);
  });

  it('counts every match, not only the ones on the page', async () => {
    const expected = sampleSlugs(({ recipients }) => recipients.includes('mom'));
    const body = await list({ recipient: 'mom', pageSize: '2' });

    expect(expected.length).toBeGreaterThan(2);
    expect([body.total, body.items.length]).toEqual([expected.length, 2]);
  });

  it.each([
    ['price_asc', (a: number, b: number) => a - b],
    ['price_desc', (a: number, b: number) => b - a],
  ])('sorts by %s', async (sort, compare) => {
    const prices = (await list({ sort })).items.map((item) => item.priceFils);

    expect(prices).toEqual([...prices].sort(compare));
  });

  it.each(['newest', 'price_asc', 'price_desc'])(
    'shows every product exactly once across the pages, sorted by %s',
    async (sort) => {
      const seen: string[] = [];
      for (const page of ['1', '2', '3', '4', '5']) {
        const body = await list({ sort, page, pageSize: '7' });
        expect(body.total).toBe(30);
        seen.push(...body.items.map((item) => item.slug));
      }

      expect(seen).toHaveLength(30);
      expect(new Set(seen).size).toBe(30);
    },
  );

  it('gives an empty page past the end', async () => {
    expect(await list({ page: '4' })).toMatchObject({ total: 30, items: [] });
  });

  it('asks the database the same number of questions for 1 product as for 30', async () => {
    const connection = app.get(MikroORM).em.getConnection();
    const log = vi.spyOn(connection as unknown as { logQuery: () => void }, 'logQuery');
    const count = async (pageSize: string) => {
      log.mockClear();
      await list({ pageSize });
      return log.mock.calls.length;
    };

    const [one, all] = [await count('1'), await count('48')];
    log.mockRestore();

    expect(one).toBeGreaterThan(0);
    expect(all).toBe(one);
  });
});

const sampleText = (sample: SampleProduct) =>
  [sample.nameEn, sample.nameAr, sample.descriptionEn, sample.descriptionAr]
    .join(' ')
    .toLowerCase();

describe('search', () => {
  // The right-hand words are spelled as the sample data has them.
  it.each([
    ['without the tanween', 'يدويا', ['يدوياً']],
    ['without the hamza', 'امسيات', ['أمسيات']],
    ['with vowel marks', 'شُمُوع', ['شموع']],
    ['with elongation', 'شمـــوع', ['شموع']],
    ['with ha for ta marbuta', 'مصبوبه', ['مصبوبة']],
    ['in any case', 'HAND-POURED Candles', ['hand-poured', 'candles']],
    ['in both languages at once', 'candles شموع', ['candles', 'شموع']],
  ])('finds exactly the right products %s', async (_case, q, spelled) => {
    const expected = sampleSlugs((sample) =>
      spelled.every((word) => sampleText(sample).includes(word)),
    );

    expect(expected).toContain('cozy-candle-set');
    expect(await slugs({ q })).toEqual(expected);
  });

  it.each([
    ['with the Arabic article', 'القهوة', 'قهوة'],
    ['with a question mark', 'candles?', 'candles'],
    ['with Arabic punctuation', 'شموع، يدوياً؟', 'شموع يدوياً'],
    ['with Persian keyboard letters', 'یدویا', 'يدويا'],
  ])('finds the same products %s', async (_case, typed, plain) => {
    const expected = await slugs({ q: plain });

    expect(expected.length).toBeGreaterThan(0);
    expect(await slugs({ q: typed })).toEqual(expected);
  });

  it('needs every word', async () => {
    expect(await slugs({ q: 'hand-poured zzzz' })).toEqual([]);
  });

  it('ignores a blank search', async () => {
    expect((await list({ q: '   ' })).total).toBe(30);
  });

  it.each(['%', '_', '\\', "'", '"', '?', "'; drop table product; --", 'a\u0000b'])(
    'treats %j as text',
    async (q) => {
      // No sample product contains these, apart from ordinary punctuation.
      const body = await list({ q });

      expect(body.total).toBeLessThan(30);
    },
  );
});

describe('rows added by hand', () => {
  const added = (slug: string, extra: object = {}) => ({
    slug,
    nameEn: slug,
    nameAr: 'هدية للاختبار',
    descriptionEn: 'Soft 100% cotton_blend \\ made.',
    descriptionAr: 'وصف',
    priceFils: 500,
    ...extra,
  });

  beforeAll(async () => {
    const em = database.orm.em.fork();
    const product = em.create(Product, added('test-visible'));
    const variants = (
      [
        ['NONE', 0],
        ['ONE', 1],
        ['FIVE', 5],
        ['SIX', 6],
      ] as const
    ).map(([code, stock]) =>
      em.create(ProductVariant, {
        product,
        sku: `TEST-${code}`,
        nameEn: code,
        nameAr: 'خيار',
        colorHex: null,
        stock,
      }),
    );
    // Added in the opposite order to their positions.
    for (const [path, position, sku] of [
      ['/second.svg', 1, null],
      ['/first.svg', 0, 'TEST-ONE'],
    ] as const) {
      em.create(ProductImage, {
        product,
        variant: variants.find((variant) => variant.sku === sku) ?? null,
        path,
        altEn: 'Test image',
        altAr: 'صورة',
        position,
      });
    }
    em.create(Product, added('test-hidden', { isActive: false }));
    const soldOut = em.create(Product, added('test-sold-out'));
    em.create(ProductVariant, {
      product: soldOut,
      sku: 'TEST-SOLD-OUT',
      nameEn: 'Standard',
      nameAr: 'قياسي',
      colorHex: null,
      stock: 0,
    });
    await em.flush();
  });

  afterAll(async () => {
    await database.orm.em.fork().nativeDelete(Product, { slug: { $like: 'test-%' } });
  });

  it('can be searched, and the hidden one cannot', async () => {
    expect(await slugs({ q: 'للاختبار' })).toEqual(['test-sold-out', 'test-visible']);
  });

  it.each(['100%', 'cotton_blend', '\\'])('searches for %j literally', async (q) => {
    expect(await slugs({ q })).toEqual(['test-sold-out', 'test-visible']);
  });

  it('updates the search text when a name changes', async () => {
    const em = database.orm.em.fork();
    const product = await em.findOneOrFail(Product, { slug: 'test-visible' });
    product.nameEn = 'Renamed lantern';
    await em.flush();

    expect(await slugs({ q: 'lantern' })).toContain('test-visible');
  });

  it('puts the newest products first', async () => {
    const { items } = await list();

    expect(
      items
        .slice(0, 2)
        .map((item) => item.slug)
        .sort(),
    ).toEqual(['test-sold-out', 'test-visible']);
  });

  it('says when a product is sold out', async () => {
    const { items } = await list();

    expect(items.find((item) => item.slug === 'test-sold-out')?.inStock).toBe(false);
    expect(items.find((item) => item.slug === 'test-visible')?.inStock).toBe(true);
  });

  it('says which variants are sold out or low, without the numbers', async () => {
    const { body } = await get<ProductResponse>('/products/test-visible');

    expect(body.variants.map((v) => [v.sku, v.inStock, v.lowStock])).toEqual([
      ['TEST-NONE', false, false],
      ['TEST-ONE', true, true],
      ['TEST-FIVE', true, true],
      ['TEST-SIX', true, false],
    ]);
    expect(Object.keys(body.variants[0] ?? {}).sort()).toEqual([
      'colorHex',
      'inStock',
      'lowStock',
      'name',
      'sku',
    ]);
  });

  it('orders the images and says which variant each one shows', async () => {
    const { body } = await get<ProductResponse>('/products/test-visible');
    const [card] = (await list({ q: 'lantern' })).items;

    expect(body.images.map((image) => [image.path, image.variantSku])).toEqual([
      ['/first.svg', 'TEST-ONE'],
      ['/second.svg', null],
    ]);
    expect(card?.image?.path).toBe('/first.svg');
  });

  it('answers 404 for the hidden product', async () => {
    expect((await get('/products/test-hidden')).status).toBe(404);
  });
});

describe('products that tie', () => {
  // Cheaper and newer than every sample, with the same price and date.
  const created = new Date('2099-01-01T00:00:00Z');
  const tied = ['tie-1', 'tie-2', 'tie-3', 'tie-4', 'tie-5'];

  beforeAll(async () => {
    const em = database.orm.em.fork();
    for (const slug of tied) {
      em.create(Product, {
        slug,
        nameEn: slug,
        nameAr: 'تعادل',
        descriptionEn: 'Tie.',
        descriptionAr: 'تعادل',
        priceFils: 100,
        createdAt: created,
      });
      // One at a time, so that ids follow the names.
      await em.flush();
    }
    // Moves the first row to the end of the table, away from its id order.
    await database.orm.em
      .getConnection()
      .execute("update product set updated_at = now() where slug = 'tie-1'");
  });

  afterAll(async () => {
    await database.orm.em.fork().nativeDelete(Product, { slug: { $like: 'tie-%' } });
  });

  it.each([
    ['price_asc', tied],
    ['newest', [...tied].reverse()],
  ])('are settled by id when sorted by %s', async (sort, expected) => {
    const seen: string[] = [];
    for (const page of ['1', '2', '3']) {
      seen.push(...(await list({ sort, page, pageSize: '2' })).items.map((item) => item.slug));
    }

    expect(seen.slice(0, 5)).toEqual(expected);
  });

  it('are settled by id when sorted by price_desc', async () => {
    const { items } = await list({ sort: 'price_desc' });

    expect(items.slice(-5).map((item) => item.slug)).toEqual(tied);
  });
});

describe('GET /products/:slug', () => {
  it('returns one product with its variants, images and tags', async () => {
    const { status, body } = await get<ProductResponse>('/products/cozy-candle-set?lang=ar');

    expect(status).toBe(200);
    expect(Object.keys(body).sort()).toEqual([
      'description',
      'images',
      'name',
      'priceFils',
      'slug',
      'tags',
      'variants',
    ]);
    expect(body.name).toBe('طقم شموع دافئ');
    expect(body.description).toBe(
      sampleProducts.find((sample) => sample.slug === 'cozy-candle-set')?.descriptionAr,
    );
    expect(body.variants.map((v) => [v.sku, v.name])).toEqual([
      ['COZY-CANDLE-SET-BER', 'توتي'],
      ['COZY-CANDLE-SET-GRP', 'عنبي'],
      ['COZY-CANDLE-SET-MNT', 'نعناعي'],
    ]);
    expect(body.images.map((image) => [image.path, image.alt, image.variantSku])).toEqual(
      [
        ['ber', 'توتي', 'BER'],
        ['grp', 'عنبي', 'GRP'],
        ['mnt', 'نعناعي', 'MNT'],
      ].map(([file, name, code]) => [
        `/images/products/cozy-candle-set-${file}.svg`,
        `رسم توضيحي: طقم شموع دافئ، ${name}`,
        `COZY-CANDLE-SET-${code}`,
      ]),
    );
    expect(body.tags).toContainEqual({ type: 'recipient', slug: 'mom', name: 'أمي' });
  });

  it.each(['nothing-here', 'UPPER', 'a%00b', "a'b", 'x'.repeat(300)])(
    'answers 404 with a stable code for %s',
    async (slug) => {
      expect(await get(`/products/${slug}`)).toEqual({
        status: 404,
        body: { statusCode: 404, code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
      });
    },
  );
});

describe('errors from the framework', () => {
  it.each([
    ['a badly encoded address', '/products/%E0%A4%A', 400, 'BAD_REQUEST'],
    ['an address that does not exist', '/nothing', 404, 'NOT_FOUND'],
  ])('give %s a stable code too', async (_case, path, status, code) => {
    const response = await get<{ code: string }>(path);

    expect([response.status, response.body.code]).toEqual([status, code]);
  });
});

describe('GET /tags', () => {
  it('groups the tags by type, in the requested language', async () => {
    const { status, body } = await get<TagsResponse>('/tags?lang=ar');

    expect(status).toBe(200);
    expect(body.recipient.map((tag) => tag.slug)).toEqual(['mom', 'friend', 'partner', 'kid']);
    expect(body.recipient[0]).toEqual({ slug: 'mom', name: 'أمي' });
    expect([body.occasion.length, body.mood.length]).toEqual([6, 3]);
  });
});

describe('invalid requests', () => {
  it.each([
    ['/products?colour=red', 'colour'],
    ['/products?constructor=x', 'constructor'],
    ['/products?__proto__=x', '__proto__'],
    ['/products?prototype=x', 'prototype'],
    ['/products?toString=x', 'toString'],
    ['/products?hasOwnProperty=x', 'hasOwnProperty'],
    ['/products?recipient[a]=x', 'recipient[a]'],
    ['/products?lang=fr', 'lang'],
    ['/products?lang=', 'lang'],
    [`/products?q=${'a'.repeat(81)}`, 'q'],
    ['/products?q=a&q=b', 'q'],
    ['/products?recipient=Mom', 'recipient'],
    [`/products?${'mood=a&'.repeat(21)}`, 'mood'],
    ['/products?minPrice=-1', 'minPrice'],
    ['/products?minPrice=', 'minPrice'],
    ['/products?maxPrice=1e3', 'maxPrice'],
    ['/products?maxPrice=100000001', 'maxPrice'],
    ['/products?sort=popular', 'sort'],
    ['/products?page=0', 'page'],
    ['/products?pageSize=49', 'pageSize'],
    ['/products?pageSize=2.5', 'pageSize'],
    ['/products/cozy-candle-set?page=1', 'page'],
    ['/tags?q=a', 'q'],
  ])('rejects %s', async (path, field) => {
    const { status, body } = await get<{ code: string; errors: { field: string }[] }>(path);

    expect(status).toBe(400);
    expect(body.code).toBe('VALIDATION_FAILED');
    expect(body.errors.map((error) => error.field)).toContain(field);
  });
});

describe('when the database cannot be reached', () => {
  it('answers 500 with a stable code and no details', async () => {
    const broken = await startApp('postgresql://nobody:nothing@127.0.0.1:1/farha');
    try {
      const response = await fetch(`${broken.origin}/products`);

      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({
        statusCode: 500,
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      });
    } finally {
      await broken.app.close();
    }
  });
});
