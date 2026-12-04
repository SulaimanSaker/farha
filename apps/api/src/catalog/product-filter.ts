import type { FilterQuery } from '@mikro-orm/core';
import type { ListProductsQuery } from './dto/list-products.query.js';
import { type Product, TAG_TYPES } from './entities/index.js';
import { escapeLike, searchWords } from './search-text.js';

/**
 * Only active products. Every kind of filter must match; several values of one tag type
 * match any of them; every search word must be found.
 */
export function productFilter(query: ListProductsQuery): FilterQuery<Product> {
  const conditions: FilterQuery<Product>[] = [{ isActive: true }];

  for (const type of TAG_TYPES) {
    const slugs = query[type];
    if (slugs?.length) conditions.push({ tags: { $some: { type, slug: { $in: slugs } } } });
  }
  for (const word of searchWords(query.q ?? '')) {
    conditions.push({ searchText: { $like: `%${escapeLike(word)}%` } });
  }
  if (query.minPrice !== undefined) conditions.push({ priceFils: { $gte: query.minPrice } });
  if (query.maxPrice !== undefined) conditions.push({ priceFils: { $lte: query.maxPrice } });

  return { $and: conditions };
}
