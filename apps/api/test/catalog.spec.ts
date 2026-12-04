import type { EntityName } from '@mikro-orm/core';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  GiftWrap,
  Product,
  ProductImage,
  ProductTag,
  ProductVariant,
  Tag,
  TAG_TYPES,
} from '../src/catalog/entities/index.js';
import { seedCatalog } from '../src/database/seed/seed-catalog.js';
import { createTemporaryDatabase } from './temporary-database.js';

const WEB_PUBLIC = new URL('../../web/public', import.meta.url);
const ARABIC = /\p{Script=Arabic}/u;

let database: Awaited<ReturnType<typeof createTemporaryDatabase>>;

beforeAll(async () => {
  database = await createTemporaryDatabase();
  await database.orm.migrator.up();
  await seedCatalog(database.orm.em.fork());
});

afterAll(async () => {
  await database.drop();
});

const em = () => database.orm.em.fork();

async function rowCounts() {
  const entities: EntityName<object>[] = [
    GiftWrap,
    Product,
    ProductImage,
    ProductTag,
    ProductVariant,
    Tag,
  ];
  const fork = em();
  return Promise.all(entities.map((entity) => fork.count(entity)));
}

const loadProducts = () => em().findAll(Product, { populate: ['variants', 'images', 'tags'] });

describe('sample catalog', () => {
  it('has about 30 products', async () => {
    expect(await em().count(Product)).toBe(30);
  });

  it('gives every product both languages, a variant, an image and one tag of each type', async () => {
    for (const product of await loadProducts()) {
      expect(product.nameAr, product.slug).toMatch(ARABIC);
      expect(product.descriptionAr, product.slug).toMatch(ARABIC);
      expect(product.nameEn.trim(), product.slug).not.toBe('');
      expect(product.descriptionEn.trim(), product.slug).not.toBe('');
      expect(product.variants.length, product.slug).toBeGreaterThan(0);
      expect(product.images.length, product.slug).toBeGreaterThan(0);
      const types = new Set(product.tags.getItems().map((tag) => tag.type));
      expect(types.size, product.slug).toBe(TAG_TYPES.length);
    }
  });

  it('uses prices from AED 25 to AED 350, in fils', async () => {
    const prices = (await loadProducts()).map((product) => product.priceFils);

    expect(Math.min(...prices)).toBe(2500);
    expect(Math.max(...prices)).toBe(35000);
  });

  it('has the two gift wraps at AED 10 and AED 25', async () => {
    const wraps = await em().findAll(GiftWrap, { orderBy: { priceFils: 'asc' } });

    expect(wraps.map((wrap) => [wrap.slug, wrap.priceFils])).toEqual([
      ['confetti-paper', 1000],
      ['ribbon-box', 2500],
    ]);
  });

  it('has the planned tags', async () => {
    const tags = await em().findAll(Tag);

    expect(tags.map((tag) => `${tag.type}:${tag.slug}`).sort()).toEqual([
      'mood:cozy-night',
      'mood:fresh-start',
      'mood:party-time',
      'occasion:birthday',
      'occasion:eid',
      'occasion:graduation',
      'occasion:new-baby',
      'occasion:thank-you',
      'occasion:wedding',
      'recipient:friend',
      'recipient:kid',
      'recipient:mom',
      'recipient:partner',
    ]);
  });

  it('writes every other Arabic field in Arabic', async () => {
    const fork = em();
    const arabic = [
      ...(await fork.findAll(ProductVariant)).map((variant) => variant.nameAr),
      ...(await fork.findAll(Tag)).map((tag) => tag.nameAr),
      ...(await fork.findAll(GiftWrap)).map((wrap) => wrap.nameAr),
      ...(await fork.findAll(ProductImage)).map((image) => image.altAr),
    ];

    for (const text of arabic) expect(text).toMatch(ARABIC);
  });

  it('has an illustration file for every image', async () => {
    for (const image of await em().findAll(ProductImage)) {
      const file = fileURLToPath(`${WEB_PUBLIC.href}${image.path}`);
      expect(existsSync(file), image.path).toBe(true);
    }
  });

  it('gives each variant its own picture, which looks different from the others', async () => {
    for (const product of await loadProducts()) {
      const images = product.images.getItems();
      const variants = product.variants.getItems();
      expect(images.map((image) => image.variant?.id).sort(), product.slug).toEqual(
        variants.map((variant) => variant.id).sort(),
      );
      const drawings = images.map((image) =>
        readFileSync(fileURLToPath(`${WEB_PUBLIC.href}${image.path}`), 'utf8'),
      );
      expect(new Set(drawings).size, product.slug).toBe(variants.length);
    }
  });

  it('can be seeded again without duplicates or needless updates', async () => {
    const updateTimes = async () =>
      (await loadProducts()).map((product) =>
        [product, ...product.variants, ...product.images].map((row) => row.updatedAt.getTime()),
      );
    const countsBefore = await rowCounts();
    const updatedBefore = await updateTimes();

    await seedCatalog(em());

    expect(await rowCounts()).toEqual(countsBefore);
    expect(await updateTimes()).toEqual(updatedBefore);
  });
});

describe('seeding a catalog that was changed by hand', () => {
  it('restores sample rows and leaves other rows alone', async () => {
    const countsBefore = await rowCounts();
    const edit = em();
    const product = await edit.findOneOrFail(
      Product,
      { slug: 'cozy-candle-set' },
      { populate: ['variants'] },
    );
    const [first, second] = product.variants.getItems();
    if (!first || !second) throw new Error('The sample product should have two variants');
    const removedSku = second.sku;
    product.priceFils = 1;
    product.isActive = false;
    first.stock = 0;
    edit.remove(second);
    edit.create(Product, {
      slug: 'added-by-hand',
      nameEn: 'Added by hand',
      nameAr: 'أضيف يدوياً',
      descriptionEn: 'Not part of the sample.',
      descriptionAr: 'ليس من العينة.',
      priceFils: 500,
      isActive: false,
    });
    await edit.flush();

    await seedCatalog(em());

    const after = await em().findOneOrFail(
      Product,
      { slug: 'cozy-candle-set' },
      { populate: ['variants'] },
    );
    expect([after.priceFils, after.isActive]).toEqual([10500, true]);
    expect(after.variants.getItems().map((variant) => variant.stock)).toEqual([20, 20, 20]);
    expect(after.variants.getItems().map((variant) => variant.sku)).toContain(removedSku);
    const added = await em().findOneOrFail(Product, { slug: 'added-by-hand' });
    expect([added.priceFils, added.isActive]).toEqual([500, false]);

    await em().nativeDelete(Product, { slug: 'added-by-hand' });
    expect(await rowCounts()).toEqual(countsBefore);
  });
});

describe('a database seeded when products had one picture', () => {
  it('gets a picture for each variant', async () => {
    const pictures = async () =>
      (await loadProducts()).map((product) =>
        product.images
          .getItems()
          .sort((a, b) => a.position - b.position)
          .map((image) => [image.path, image.altEn, image.variant?.id]),
      );
    const expected = await pictures();
    const connection = database.orm.em.getConnection();
    await connection.execute('delete from product_image where position > 0');
    await connection.execute(
      "update product_image set variant_id = null, path = '/old.svg', alt_en = 'Old'",
    );

    await seedCatalog(em());

    expect(await pictures()).toEqual(expected);
  });
});

describe('search text', () => {
  const stored = async () => {
    const product = await em().findOneOrFail(Product, { slug: 'cozy-candle-set' });
    return product.searchText;
  };

  // The rows of a database that existed before the column did.
  it('is filled in by seeding when it is empty', async () => {
    await database.orm.em.getConnection().execute("update product set search_text = ''");

    await seedCatalog(em());

    expect(await stored()).toContain('cozy candle set');
  });

  it('is kept when a product is changed without being loaded', async () => {
    const before = await stored();
    const edit = em();
    const { id } = await edit.findOneOrFail(Product, { slug: 'cozy-candle-set' });
    const other = em();
    other.getReference(Product, id).isActive = false;
    await other.flush();

    expect(await stored()).toBe(before);
    await seedCatalog(em());
  });
});

describe('database rules', () => {
  const run = (sql: string) => database.orm.em.getConnection().execute(sql);

  it.each([
    ['negative stock', 'update product_variant set stock = -1', 'product_variant_stock_check'],
    ['a free product', 'update product set price_fils = 0', 'product_price_fils_check'],
    ['a negative wrap price', 'update gift_wrap set price_fils = -1', 'gift_wrap_price_fils_check'],
    ['an unknown tag type', "update tag set type = 'colour'", 'tag_type_check'],
    ['a repeated product slug', "update product set slug = 'same'", 'product_slug_unique'],
    ['a repeated gift wrap slug', "update gift_wrap set slug = 'same'", 'gift_wrap_slug_unique'],
    [
      'two images in one position',
      'insert into product_image (created_at, updated_at, product_id, path, alt_en, alt_ar, position) select now(), now(), product_id, path, alt_en, alt_ar, position from product_image limit 1',
      'product_image_product_id_position_unique',
    ],
    [
      'a negative image position',
      'update product_image set position = -1',
      'product_image_position_check',
    ],
    ['a repeated SKU', "update product_variant set sku = 'SAME'", 'product_variant_sku_unique'],
    ['a repeated tag', "update tag set slug = 'same' where type = 'mood'", 'tag_type_slug_unique'],
  ])('rejects %s', async (_case, sql, constraint) => {
    await expect(run(sql)).rejects.toThrow(constraint);
  });
});
