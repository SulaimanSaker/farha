// What the catalog API sends. Text is in the requested language, money is in fils, and
// database ids and stock numbers stay inside the API.
import type { TagType } from '../entities/index.js';

export interface ImageResponse {
  path: string;
  alt: string;
}

export interface ProductSummaryResponse {
  slug: string;
  name: string;
  priceFils: number;
  image: ImageResponse | null;
  inStock: boolean;
}

export interface ProductListResponse {
  items: ProductSummaryResponse[];
  total: number;
  page: number;
  pageSize: number;
}

export interface VariantResponse {
  sku: string;
  name: string;
  colorHex: string | null;
  inStock: boolean;
  lowStock: boolean;
}

export interface ProductImageResponse extends ImageResponse {
  /** The variant this image shows, or null when it shows the product in general. */
  variantSku: string | null;
}

export interface TagResponse {
  slug: string;
  name: string;
}

export interface ProductResponse {
  slug: string;
  name: string;
  description: string;
  priceFils: number;
  variants: VariantResponse[];
  images: ProductImageResponse[];
  tags: (TagResponse & { type: TagType })[];
}

export type TagsResponse = Record<TagType, TagResponse[]>;

export interface GiftWrapResponse {
  slug: string;
  name: string;
  priceFils: number;
}
