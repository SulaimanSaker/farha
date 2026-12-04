// The catalog API, called from the server only. The browser never talks to it.
import type { Locale } from '../i18n/config';
import type { TagType } from '../shop/query';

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

const TIMEOUT_MS = 5000;
// Where "pnpm dev:api" listens. Deployments set API_URL.
const DEFAULT_API_URL = 'http://127.0.0.1:3001';

// The same as the API's, so that nothing else, such as "../tags", is ever asked for.
const PRODUCT_SLUG = /^[a-z0-9-]{1,255}$/;

async function request(path: string): Promise<Response> {
  const url = new URL(path, process.env['API_URL'] || DEFAULT_API_URL);
  // Not cached, because stock changes.
  return fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
}

async function read<Body>(response: Response): Promise<Body> {
  if (!response.ok) {
    throw new Error(`The API answered ${response.status} to ${new URL(response.url).pathname}`);
  }
  return (await response.json()) as Body;
}

const getJson = async <Body>(path: string) => read<Body>(await request(path));

/** Null when there is no such product. */
export async function getProduct(slug: string, locale: Locale): Promise<ProductDetail | null> {
  if (!PRODUCT_SLUG.test(slug)) return null;
  const response = await request(`/products/${slug}?lang=${locale}`);
  return response.status === 404 ? null : read<ProductDetail>(response);
}

export const getProducts = (params: URLSearchParams) => getJson<ProductList>(`/products?${params}`);

export const getTags = (locale: Locale) => getJson<Tags>(`/tags?lang=${locale}`);
