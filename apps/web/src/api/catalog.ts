// The catalog API, called from the server only. The browser never talks to it.
import type { Locale } from '../i18n/config';
import type { TagType } from '../shop/query';
import { apiRequest, readJson } from './request';

// These copy the API's response shapes (apps/api/src/catalog/dto/responses.ts). The
// browser tests run the two together, which catches a difference.
export interface ProductSummary {
  slug: string;
  name: string;
  priceFils: number;
  image: { path: string; alt: string } | null;
  inStock: boolean;
}

export interface ProductList {
  items: ProductSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Variant {
  sku: string;
  name: string;
  colorHex: string | null;
  inStock: boolean;
  lowStock: boolean;
}

export interface ProductDetail {
  slug: string;
  name: string;
  description: string;
  priceFils: number;
  variants: Variant[];
  images: { path: string; alt: string; variantSku: string | null }[];
  tags: { type: TagType; slug: string; name: string }[];
}

export type Tags = Record<TagType, { slug: string; name: string }[]>;

// The same as the API's, so that nothing else, such as "../tags", is ever asked for.
const PRODUCT_SLUG = /^[a-z0-9-]{1,255}$/;

const getJson = async <Body>(path: string) => readJson<Body>(await apiRequest(path));

/** Null when there is no such product. */
export async function getProduct(slug: string, locale: Locale): Promise<ProductDetail | null> {
  if (!PRODUCT_SLUG.test(slug)) return null;
  const response = await apiRequest(`/products/${slug}?lang=${locale}`);
  return response.status === 404 ? null : readJson<ProductDetail>(response);
}

export interface GiftWrap {
  slug: string;
  name: string;
  priceFils: number;
}

export const getGiftWraps = (locale: Locale) => getJson<GiftWrap[]>(`/gift-wraps?lang=${locale}`);

export const getProducts = (params: URLSearchParams) => getJson<ProductList>(`/products?${params}`);

export const getTags = (locale: Locale) => getJson<Tags>(`/tags?lang=${locale}`);
