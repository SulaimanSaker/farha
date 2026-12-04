// The shop's filters live in the address, so that results can be shared, and the back
// button and the language switch keep them.
import type { Locale } from '../i18n/config';

export const TAG_TYPES = ['recipient', 'occasion', 'mood'] as const;
export type TagType = (typeof TAG_TYPES)[number];

export const SORTS = ['newest', 'price_asc', 'price_desc'] as const;
export type Sort = (typeof SORTS)[number];

export interface ShopQuery {
  q: string;
  recipient: string[];
  occasion: string[];
  mood: string[];
  /** Whole dirhams, as a shopper types them. */
  min?: number;
  max?: number;
  sort: Sort;
  page: number;
}

export type RawParams = Record<string, string | string[] | undefined>;

// The same limits as the API, so that the shop never sends a request it would reject.
export const MAX_SEARCH_LENGTH = 80;
export const MAX_PRICE = 1_000_000;
const MAX_PAGE = 10_000;
const MAX_TAGS = 20;
const TAG_SLUG = /^[a-z0-9-]{1,50}$/;

const all = (value: RawParams[string]): string[] => [value ?? []].flat();
const first = (value: RawParams[string]): string => all(value)[0] ?? '';

// Arabic (٠-٩) and Persian (۰-۹) digits become 0-9. Each set is in order in Unicode.
const westernDigits = (value: string) =>
  value.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) % 16));

function wholeNumber(value: string, min: number, max: number): number | undefined {
  const digits = westernDigits(value);
  if (!/^\d+$/.test(digits)) return undefined;
  const number = Number(digits);
  return number >= min && number <= max ? number : undefined;
}

const tags = (value: RawParams[string]) =>
  [...new Set(all(value).filter((slug) => TAG_SLUG.test(slug)))].slice(0, MAX_TAGS);

/** Reads an address. Anything invalid is ignored, because people edit addresses. */
export function parseShopQuery(raw: RawParams): ShopQuery {
  const min = wholeNumber(first(raw['min']), 0, MAX_PRICE);
  const max = wholeNumber(first(raw['max']), 0, MAX_PRICE);
  return {
    q: first(raw['q']).trim().slice(0, MAX_SEARCH_LENGTH),
    recipient: tags(raw['recipient']),
    occasion: tags(raw['occasion']),
    mood: tags(raw['mood']),
    ...(min !== undefined && { min }),
    ...(max !== undefined && { max }),
    sort: SORTS.find((sort) => sort === first(raw['sort'])) ?? 'newest',
    page: wholeNumber(first(raw['page']), 1, MAX_PAGE) ?? 1,
  };
}

/** The shortest address for a query: defaults are left out. */
export function toSearchParams(query: ShopQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  for (const type of TAG_TYPES) {
    for (const slug of query[type]) params.append(type, slug);
  }
  if (query.min !== undefined) params.set('min', String(query.min));
  if (query.max !== undefined) params.set('max', String(query.max));
  if (query.sort !== 'newest') params.set('sort', query.sort);
  if (query.page > 1) params.set('page', String(query.page));
  return params;
}

export function shopHref(locale: Locale, query?: ShopQuery): string {
  const search = query ? toSearchParams(query).toString() : '';
  return `/${locale}/shop${search && `?${search}`}`;
}

/** What the API calls the same filters. Prices there are in fils. */
export function toApiParams(query: ShopQuery, locale: Locale): URLSearchParams {
  const params = toSearchParams(query);
  params.delete('min');
  params.delete('max');
  params.set('lang', locale);
  if (query.min !== undefined) params.set('minPrice', String(query.min * 100));
  if (query.max !== undefined) params.set('maxPrice', String(query.max * 100));
  return params;
}

/** The query with one tag added or removed, back on the first page. */
export function toggleTag(query: ShopQuery, type: TagType, slug: string): ShopQuery {
  const chosen = query[type];
  const next = chosen.includes(slug) ? chosen.filter((one) => one !== slug) : [...chosen, slug];
  return { ...query, [type]: next, page: 1 };
}

/** Chosen tags and prices. Search is not counted, because it stays in view. */
export function countFilters(query: ShopQuery): number {
  const tagged = TAG_TYPES.reduce((count, type) => count + query[type].length, 0);
  const priced = [query.min, query.max].filter((price) => price !== undefined).length;
  return tagged + priced;
}

export function hasFilters(query: ShopQuery): boolean {
  return query.q !== '' || countFilters(query) > 0;
}

/**
 * True for the empty and default values a submitted form puts in the address. The page
 * then redirects to the shortest address, which never contains them.
 */
export function hasNoise(raw: RawParams): boolean {
  const empty = Object.values(raw).some((value) => all(value).includes(''));
  return empty || raw['sort'] === 'newest' || raw['page'] === '1';
}
