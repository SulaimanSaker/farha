// Turns database entities into the dashboard's product answers.
import type { Lang } from '../../catalog/dto/lang.query.js';
import type { Product, ProductVariant } from '../../catalog/entities/index.js';
import { LOW_STOCK_AT_MOST, localName, sortedImages, toImage } from '../../catalog/to-response.js';
import type {
  AdminProductResponse,
  AdminProductSummary,
  AdminVariant,
  StockMark,
} from './dto/responses.js';

const byId = (a: { id: number }, b: { id: number }) => a.id - b.id;

/** Sold out when every variant has 0, running low when any variant has few left. */
export function stockMark(variants: Pick<ProductVariant, 'stock'>[]): StockMark {
  if (variants.every((variant) => variant.stock === 0)) return 'sold_out';
  return variants.some((variant) => variant.stock <= LOW_STOCK_AT_MOST) ? 'low' : null;
}

const toVariant = (variant: ProductVariant): AdminVariant => ({
  sku: variant.sku,
  nameEn: variant.nameEn,
  nameAr: variant.nameAr,
  colorHex: variant.colorHex ?? null,
  stock: variant.stock,
});

export function toAdminSummary(product: Product, lang: Lang): AdminProductSummary {
  const variants = product.variants.getItems();
  const [image] = sortedImages(product);
  return {
    slug: product.slug,
    name: localName(lang, product),
    priceFils: product.priceFils,
    visible: product.isActive,
    image: image ? toImage(image, lang) : null,
    variantCount: variants.length,
    stock: stockMark(variants),
  };
}

export function toAdminProduct(product: Product, lang: Lang): AdminProductResponse {
  const variants = product.variants.getItems().sort(byId);
  const [image] = sortedImages(product);
  return {
    slug: product.slug,
    nameEn: product.nameEn,
    nameAr: product.nameAr,
    descriptionEn: product.descriptionEn,
    descriptionAr: product.descriptionAr,
    priceFils: product.priceFils,
    visible: product.isActive,
    updatedAt: product.updatedAt.toISOString(),
    tags: product.tags
      .getItems()
      .sort(byId)
      .map((tag) => `${tag.type}:${tag.slug}`),
    variants: variants.map(toVariant),
    image: image ? toImage(image, lang) : null,
    stock: stockMark(variants),
  };
}
