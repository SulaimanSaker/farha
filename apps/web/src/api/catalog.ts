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

export type Tags = Record<TagType, { slug: string; name: string }[]>;

const TIMEOUT_MS = 5000;
// Where "pnpm dev:api" listens. Deployments set API_URL.
const DEFAULT_API_URL = 'http://127.0.0.1:3001';

async function getJson<Body>(path: string): Promise<Body> {
  const url = new URL(path, process.env['API_URL'] || DEFAULT_API_URL);
  // Not cached, because stock changes.
  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`The API answered ${response.status} to ${url.pathname}`);
  return (await response.json()) as Body;
}

export const getProducts = (params: URLSearchParams) => getJson<ProductList>(`/products?${params}`);

export const getTags = (locale: Locale) => getJson<Tags>(`/tags?lang=${locale}`);
