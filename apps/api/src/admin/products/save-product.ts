import { LockMode, UniqueConstraintViolationException } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import { Product, ProductVariant, Tag } from '../../catalog/entities/index.js';
import type { ChangeProductBody, CreateProductBody } from './dto/product-details.body.js';
import {
  nameHasNoLetters,
  productChanged,
  productNameTaken,
  productNotFound,
  skuTaken,
  tagNotFound,
} from './product-errors.js';
import { RESERVED_SLUGS } from './product-limits.js';
import { PRODUCT_SLUG } from './read-products.js';
import { slugify } from './slugify.js';

/**
 * A second request that made the same address or SKU at the same moment reaches the
 * database's own unique check. It gets the same answer as one that came a moment later.
 */
export function refusedAsTaken(error: unknown): Error | null {
  if (!(error instanceof UniqueConstraintViolationException)) return null;
  const constraint = String((error as { constraint?: string }).constraint ?? '');
  if (constraint.includes('sku')) return skuTaken();
  if (constraint.includes('slug')) return productNameTaken();
  return null;
}

/** Locks the product, so that two changes of it wait for each other. */
export async function lockProduct(tx: EntityManager, slug: string): Promise<Product> {
  const product = PRODUCT_SLUG.test(slug)
    ? await tx.findOne(Product, { slug }, { lockMode: LockMode.PESSIMISTIC_WRITE })
    : null;
  if (!product) throw productNotFound();
  return product;
}

/** The tags, from the `type:slug` the form sent. One that does not exist is refused. */
async function tagsFor(tx: EntityManager, keys: string[]): Promise<Tag[]> {
  const all = await tx.findAll(Tag);
  const byKey = new Map(all.map((tag) => [`${tag.type}:${tag.slug}`, tag]));
  return keys.map((key) => {
    const tag = byKey.get(key);
    if (!tag) throw tagNotFound();
    return tag;
  });
}

/** Made hidden, with its first variant. Gives its address. */
export async function createProduct(em: EntityManager, body: CreateProductBody): Promise<string> {
  const slug = slugify(body.nameEn);
  if (!slug) throw nameHasNoLetters();
  if (RESERVED_SLUGS.has(slug)) throw productNameTaken();
  const { variant, tags, ...details } = body;
  try {
    await em.transactional(async (tx) => {
      if (await tx.findOne(Product, { slug })) throw productNameTaken();
      if (await tx.findOne(ProductVariant, { sku: variant.sku })) throw skuTaken();

      // Hidden until a person has looked at it in the dashboard and shows it.
      const product = tx.create(Product, { ...details, slug, isActive: false });
      product.tags.set(await tagsFor(tx, tags));
      tx.create(ProductVariant, { ...variant, product });
    });
  } catch (error) {
    throw refusedAsTaken(error) ?? error;
  }
  return slug;
}

/**
 * Changes what a person wrote. The slug stays. A form older than the last change is
 * refused, so that it cannot overwrite it.
 */
export function changeProduct(
  em: EntityManager,
  slug: string,
  { basedOn, tags, ...details }: ChangeProductBody,
): Promise<void> {
  return em.transactional(async (tx) => {
    const product = await lockProduct(tx, slug);
    if (Date.parse(basedOn) !== product.updatedAt.getTime()) throw productChanged();

    tx.assign(product, details);
    await tx.populate(product, ['tags']);
    product.tags.set(await tagsFor(tx, tags));
    // A change of the tags alone would not move it, and `basedOn` relies on it.
    product.updatedAt = new Date();
  });
}

/** Safe to repeat. Orders already made are not touched. */
export function setVisible(em: EntityManager, slug: string, visible: boolean): Promise<void> {
  return em.transactional(async (tx) => {
    const product = await lockProduct(tx, slug);
    product.isActive = visible;
  });
}
