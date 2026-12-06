// What the dashboard's product endpoints send. Money is in fils. Unlike the shop's
// answers, these hold both languages and the stock numbers: only staff see them.
import type { ImageResponse } from '../../../catalog/dto/responses.js';

/** `sold_out`: every variant has 0. `low`: some variant has few left. */
export type StockMark = 'sold_out' | 'low' | null;

export interface AdminProductSummary {
  slug: string;
  name: string;
  priceFils: number;
  visible: boolean;
  image: ImageResponse | null;
  variantCount: number;
  stock: StockMark;
}

export interface AdminProductListResponse {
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
  /** What can be bought now: stock held for unpaid orders is already taken out. */
  stock: number;
}

export interface AdminProductResponse {
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  priceFils: number;
  visible: boolean;
  /** Sent back as `basedOn` with a change, so that an older page cannot overwrite a newer one. */
  updatedAt: string;
  /** Each as `type:slug`. */
  tags: string[];
  variants: AdminVariant[];
  image: ImageResponse | null;
  stock: StockMark;
}
