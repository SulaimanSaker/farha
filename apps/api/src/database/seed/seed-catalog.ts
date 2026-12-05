import type { EntityManager } from '@mikro-orm/postgresql';
import {
  GiftWrap,
  Product,
  ProductImage,
  ProductVariant,
  Tag,
} from '../../catalog/entities/index.js';
import { buildSearchText } from '../../catalog/search-text.js';
import { Order } from '../../orders/entities/index.js';
import {
  type SampleProduct,
  sampleGiftWraps,
  sampleImagePath,
  sampleProducts,
  sampleTags,
} from './catalog-data.js';

/**
 * Writes the sample catalog. Safe to run again: sample rows are found by their natural
 * keys and put back to the sample values, including stock, tags and being active.
 * Products, variants and wraps that are not part of the sample are left alone. Once there
 * are orders, stock is left as it is, so that stock held for an order is not given twice.
 */
export async function seedCatalog(em: EntityManager): Promise<void> {
  await em.transactional(async (tx) => {
    const tags = await seedTags(tx);
    await seedGiftWraps(tx);
    const keepStock = (await tx.count(Order)) > 0;

    const existing = await tx.findAll(Product, { populate: ['variants', 'images', 'tags'] });
    const bySlug = new Map(existing.map((product) => [product.slug, product]));
    for (const sample of sampleProducts) {
      seedProduct(tx, sample, bySlug.get(sample.slug), tags, keepStock);
    }
  });
}

async function seedTags(em: EntityManager): Promise<Map<string, Tag>> {
  const existing = await em.findAll(Tag);
  const byKey = new Map(existing.map((tag) => [`${tag.type}:${tag.slug}`, tag]));
  for (const sample of sampleTags) {
    const key = `${sample.type}:${sample.slug}`;
    const tag = byKey.get(key);
    if (tag) em.assign(tag, sample);
    else byKey.set(key, em.create(Tag, sample));
  }
  return byKey;
}

async function seedGiftWraps(em: EntityManager): Promise<void> {
  const existing = await em.findAll(GiftWrap);
  const bySlug = new Map(existing.map((wrap) => [wrap.slug, wrap]));
  for (const sample of sampleGiftWraps) {
    const values = { ...sample, isActive: true };
    const wrap = bySlug.get(sample.slug);
    if (wrap) em.assign(wrap, values);
    else em.create(GiftWrap, values);
  }
}

function seedProduct(
  em: EntityManager,
  sample: SampleProduct,
  existing: Product | undefined,
  tags: Map<string, Tag>,
  keepStock: boolean,
): void {
  const values = {
    slug: sample.slug,
    nameEn: sample.nameEn,
    nameAr: sample.nameAr,
    descriptionEn: sample.descriptionEn,
    descriptionAr: sample.descriptionAr,
    priceFils: sample.priceFils,
    isActive: true,
    // Set here too, so that rows written before the column existed are filled in.
    searchText: buildSearchText(sample),
  };
  const product = existing ? em.assign(existing, values) : em.create(Product, values);

  seedVariants(em, sample, product, existing, keepStock);

  product.tags.set(
    [
      ...sample.recipients.map((slug) => `recipient:${slug}`),
      ...sample.occasions.map((slug) => `occasion:${slug}`),
      ...sample.moods.map((slug) => `mood:${slug}`),
    ].map((key) => requireTag(tags, key)),
  );
}

/** Writes each variant with its own picture, in the order of the sample. */
function seedVariants(
  em: EntityManager,
  sample: SampleProduct,
  product: Product,
  existing: Product | undefined,
  keepStock: boolean,
): void {
  const several = sample.variants.length > 1;

  for (const [position, variant] of sample.variants.entries()) {
    const { code, ...names } = variant;
    const sku = `${sample.slug}-${code}`.toUpperCase();
    const current = existing?.variants.getItems().find((item) => item.sku === sku);
    const stock = current && keepStock ? current.stock : sample.stock;
    const variantValues = { ...names, sku, stock, product };
    const saved = current
      ? em.assign(current, variantValues)
      : em.create(ProductVariant, variantValues);

    const imageValues = {
      product,
      variant: saved,
      path: sampleImagePath(sample, variant),
      altEn: `Illustration of ${sample.nameEn}${several ? `, ${variant.nameEn}` : ''}`,
      altAr: `رسم توضيحي: ${sample.nameAr}${several ? `، ${variant.nameAr}` : ''}`,
      position,
    };
    const image = existing?.images.getItems().find((item) => item.position === position);
    if (image) em.assign(image, imageValues);
    else em.create(ProductImage, imageValues);
  }
}

function requireTag(tags: Map<string, Tag>, key: string): Tag {
  const tag = tags.get(key);
  if (!tag) throw new Error(`Sample data uses an unknown tag: ${key}`);
  return tag;
}
