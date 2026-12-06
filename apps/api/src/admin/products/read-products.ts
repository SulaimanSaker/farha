import type { FilterQuery } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import type { Lang } from '../../catalog/dto/lang.query.js';
import { Product } from '../../catalog/entities/index.js';
import { escapeLike, searchWords } from '../../catalog/search-text.js';
import type { ListAdminProductsQuery } from './dto/list-products.query.js';
import type { AdminProductListResponse, AdminProductResponse } from './dto/responses.js';
import { PAGE_SIZE } from './product-limits.js';
import { productNotFound } from './product-errors.js';
import { toAdminProduct, toAdminSummary } from './to-admin-product.js';

// What a product address is made of. Anything else cannot be one.
export const PRODUCT_SLUG = /^[a-z0-9-]{1,255}$/;

function filterOf({ status, search }: ListAdminProductsQuery): FilterQuery<Product> {
  const conditions: FilterQuery<Product>[] = [];
  if (status) conditions.push({ isActive: status === 'shown' });
  for (const word of searchWords(search ?? '')) {
    conditions.push({ searchText: { $like: `%${escapeLike(word)}%` } });
  }
  return { $and: conditions };
}

export async function listProducts(
  em: EntityManager,
  query: ListAdminProductsQuery,
): Promise<AdminProductListResponse> {
  const { lang, page } = query;
  const [products, total] = await em.findAndCount(Product, filterOf(query), {
    // The id settles ties, so that a product cannot be on two pages or on none.
    orderBy: { createdAt: 'desc', id: 'desc' },
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    populate: ['variants', 'images'],
    strategy: 'select-in',
  });
  return {
    items: products.map((product) => toAdminSummary(product, lang)),
    total,
    page,
    pageSize: PAGE_SIZE,
  };
}

/** Hidden products are found here too. */
export async function findProduct(
  em: EntityManager,
  slug: string,
  lang: Lang,
): Promise<AdminProductResponse> {
  const product = PRODUCT_SLUG.test(slug)
    ? await em.findOne(
        Product,
        { slug },
        { populate: ['variants', 'images', 'tags'], strategy: 'select-in' },
      )
    : null;
  if (!product) throw productNotFound();
  return toAdminProduct(product, lang);
}
