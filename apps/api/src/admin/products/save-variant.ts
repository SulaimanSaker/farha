import { LockMode } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import { Product, ProductVariant } from '../../catalog/entities/index.js';
import type { ChangeVariantBody, NewVariantBody } from './dto/variant.body.js';
import {
  productNotFound,
  skuTaken,
  stockBelowZero,
  stockTooHigh,
  tooManyVariants,
  variantNotFound,
} from './product-errors.js';
import { MAX_STOCK, MAX_VARIANTS } from './product-limits.js';
import { PRODUCT_SLUG } from './read-products.js';
import { lockProduct, refusedAsTaken } from './save-product.js';

const SKU = /^[A-Z0-9-]{1,60}$/;

export async function addVariant(
  em: EntityManager,
  slug: string,
  body: NewVariantBody,
): Promise<void> {
  try {
    await em.transactional(async (tx) => {
      // The lock on the product makes two adds at once count one after the other.
      const product = await lockProduct(tx, slug);
      if ((await tx.count(ProductVariant, { product })) >= MAX_VARIANTS) throw tooManyVariants();
      if (await tx.findOne(ProductVariant, { sku: body.sku })) throw skuTaken();
      tx.create(ProductVariant, { ...body, product });
    });
  } catch (error) {
    throw refusedAsTaken(error) ?? error;
  }
}

/** The product's id from its address, without a lock. */
async function productId(tx: EntityManager, slug: string): Promise<number> {
  const product = PRODUCT_SLUG.test(slug)
    ? await tx.findOne(Product, { slug }, { fields: ['id'] })
    : null;
  if (!product) throw productNotFound();
  return product.id;
}

/** Names and color only: stock is never written here, so a sale made meanwhile stays. */
export function changeVariant(
  em: EntityManager,
  slug: string,
  sku: string,
  { nameEn, nameAr, colorHex }: ChangeVariantBody,
): Promise<void> {
  return em.transactional(async (tx) => {
    const product = await productId(tx, slug);
    const variant = SKU.test(sku) ? await tx.findOne(ProductVariant, { product, sku }) : null;
    if (!variant) throw variantNotFound();
    tx.assign(variant, { nameEn, nameAr, colorHex });
  });
}

/**
 * Adds a number to the stock there is now. The variant is locked, as checkout and
 * cancelling lock it, so that a sale made at the same moment is not overwritten.
 */
export function changeStock(
  em: EntityManager,
  slug: string,
  sku: string,
  change: number,
): Promise<void> {
  return em.transactional(async (tx) => {
    const product = await productId(tx, slug);
    const variant = SKU.test(sku)
      ? await tx.findOne(ProductVariant, { product, sku }, { lockMode: LockMode.PESSIMISTIC_WRITE })
      : null;
    if (!variant) throw variantNotFound();

    const stock = variant.stock + change;
    if (stock < 0) throw stockBelowZero(variant.stock);
    if (stock > MAX_STOCK) throw stockTooHigh(variant.stock);
    variant.stock = stock;
  });
}
