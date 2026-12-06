// Reading products for the dashboard, from the server only.
import type { Locale } from '../i18n/config';
import { type Read, readAsStaff } from './admin-read';

// These copy the API's response shapes (apps/api/src/admin/products/dto/responses.ts).
export type StockMark = 'sold_out' | 'low' | null;
export type ProductFilter = 'shown' | 'hidden';

export interface AdminProductSummary {
  slug: string;
  name: string;
  priceFils: number;
  visible: boolean;
  image: { path: string; alt: string } | null;
  variantCount: number;
  stock: StockMark;
}

export interface AdminProductList {
  items: AdminProductSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminVariant {
  sku: string;
  nameEn: string;
  nameAr: string;
  colorHex: string | null;
  stock: number;
}

export interface AdminProduct {
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  priceFils: number;
  visible: boolean;
  updatedAt: string;
  /** Each as `type:slug`. */
  tags: string[];
  variants: AdminVariant[];
  image: { path: string; alt: string } | null;
  stock: StockMark;
}

export interface ProductsQuery {
  status?: ProductFilter;
  search: string;
  page: number;
}

// The same as the API's, so that nothing else, such as "../orders", is ever asked for.
export const PRODUCT_SLUG = /^[a-z0-9-]{1,255}$/;

export function getAdminProducts(
  token: string,
  { status, search, page }: ProductsQuery,
  locale: Locale,
): Promise<Read<AdminProductList>> {
  const params = new URLSearchParams({ lang: locale, page: String(page) });
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  return readAsStaff(`/admin/products?${params}`, token);
}

export function getAdminProduct(
  token: string,
  slug: string,
  locale: Locale,
): Promise<Read<AdminProduct>> {
  return PRODUCT_SLUG.test(slug)
    ? readAsStaff(`/admin/products/${slug}?lang=${locale}`, token)
    : Promise.resolve({ kind: 'not-found' });
}
