// The one thing Farfoor can do in the shop: look for gifts. It reads and changes nothing.
import type { EntityManager } from '@mikro-orm/postgresql';
import type { Lang } from '../catalog/dto/lang.query.js';
import { ListProductsQuery } from '../catalog/dto/list-products.query.js';
import { Product, Tag, TAG_TYPES, type TagType } from '../catalog/entities/index.js';
import { productFilter } from '../catalog/product-filter.js';
import { localName } from '../catalog/to-response.js';
import { DESCRIPTION_CHARACTERS, MAX_SEARCH_RESULTS } from './farfoor-limits.js';

// AED 1,000,000, as the catalog's own price filter.
const MAX_PRICE_AED = 1_000_000;

export type TagSlugs = Record<TagType, string[]>;

export type GiftSearch = Partial<Record<TagType, string>> & { maxPriceFils?: number };

export async function tagSlugs(em: EntityManager): Promise<TagSlugs> {
  const slugs: TagSlugs = { recipient: [], occasion: [], mood: [] };
  for (const tag of await em.findAll(Tag, { orderBy: { id: 'asc' } })) {
    slugs[tag.type].push(tag.slug);
  }
  return slugs;
}

/** Every field is required and may be null, as strict mode wants. */
export function searchParameters(tags: TagSlugs): Record<string, unknown> {
  const properties = Object.fromEntries(
    TAG_TYPES.map((type) => [type, { type: ['string', 'null'], enum: [...tags[type], null] }]),
  );
  return {
    type: 'object',
    properties: {
      ...properties,
      maxPriceAed: {
        type: ['integer', 'null'],
        description: 'The most the shopper wants to spend, in whole UAE dirhams.',
      },
    },
    required: [...TAG_TYPES, 'maxPriceAed'],
    additionalProperties: false,
  };
}

/**
 * What the model asked for, checked like any other input. Null when it cannot be
 * followed, so that a budget is never silently dropped.
 */
export function parseSearch(json: string, tags: TagSlugs): GiftSearch | null {
  let asked: unknown;
  try {
    asked = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof asked !== 'object' || asked === null) return null;
  const fields = asked as Record<string, unknown>;

  const search: GiftSearch = {};
  for (const type of TAG_TYPES) {
    const slug = fields[type];
    if (slug === null || slug === undefined) continue;
    if (typeof slug !== 'string' || !tags[type].includes(slug)) return null;
    search[type] = slug;
  }
  const aed = fields['maxPriceAed'];
  if (aed === null || aed === undefined) return search;
  if (typeof aed !== 'number' || !Number.isInteger(aed) || aed < 0 || aed > MAX_PRICE_AED) {
    return null;
  }
  return { ...search, maxPriceFils: aed * 100 };
}

/** Shown gifts with something in stock, newest first. */
export function searchGifts(em: EntityManager, search: GiftSearch): Promise<Product[]> {
  const query = Object.assign(new ListProductsQuery(), {
    ...Object.fromEntries(TAG_TYPES.map((type) => [type, search[type] && [search[type]]])),
    maxPrice: search.maxPriceFils,
  });
  return em.find(
    Product,
    { $and: [productFilter(query), { variants: { $some: { stock: { $gt: 0 } } } }] },
    {
      orderBy: { createdAt: 'desc', id: 'desc' },
      limit: MAX_SEARCH_RESULTS,
      populate: ['variants', 'images', 'tags'],
      strategy: 'select-in',
    },
  );
}

// Integers only: the remainder is taken off before dividing.
const toAed = (fils: number): string =>
  `${(fils - (fils % 100)) / 100}.${String(fils % 100).padStart(2, '0')}`;

/** What the model is told about a gift it found. */
export function describeGift(product: Product, lang: Lang) {
  const description = lang === 'ar' ? product.descriptionAr : product.descriptionEn;
  return {
    slug: product.slug,
    name: localName(lang, product),
    description: [...description].slice(0, DESCRIPTION_CHARACTERS).join(''),
    priceAed: toAed(product.priceFils),
    tags: product.tags.getItems().map((tag) => tag.slug),
  };
}
