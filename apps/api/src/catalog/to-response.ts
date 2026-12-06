// Turns database entities into API responses.
import type { Lang } from './dto/lang.query.js';
import type {
  GiftWrapResponse,
  ProductResponse,
  ProductSummaryResponse,
  TagResponse,
} from './dto/responses.js';
import type { GiftWrap, Product, ProductImage, ProductVariant, Tag } from './entities/index.js';

export const LOW_STOCK_AT_MOST = 5;

const byId = (a: { id: number }, b: { id: number }) => a.id - b.id;

const pick = (lang: Lang, en: string, ar: string) => (lang === 'ar' ? ar : en);

export const localName = (lang: Lang, item: { nameEn: string; nameAr: string }) =>
  pick(lang, item.nameEn, item.nameAr);

export const sortedImages = (product: Product): ProductImage[] =>
  product.images.getItems().sort((a, b) => a.position - b.position);

export const toImage = (image: ProductImage, lang: Lang) => ({
  path: image.path,
  alt: pick(lang, image.altEn, image.altAr),
});

export const toGiftWrap = (wrap: GiftWrap, lang: Lang): GiftWrapResponse => ({
  slug: wrap.slug,
  name: localName(lang, wrap),
  priceFils: wrap.priceFils,
});

export const toTag = (tag: Tag, lang: Lang): TagResponse => ({
  slug: tag.slug,
  name: localName(lang, tag),
});

export function toProductSummary(product: Product, lang: Lang): ProductSummaryResponse {
  const [image] = sortedImages(product);
  return {
    slug: product.slug,
    name: localName(lang, product),
    priceFils: product.priceFils,
    image: image ? toImage(image, lang) : null,
    inStock: product.variants.getItems().some((variant) => variant.stock > 0),
  };
}

function toVariant(variant: ProductVariant, lang: Lang) {
  return {
    sku: variant.sku,
    name: localName(lang, variant),
    colorHex: variant.colorHex ?? null,
    inStock: variant.stock > 0,
    lowStock: variant.stock > 0 && variant.stock <= LOW_STOCK_AT_MOST,
  };
}

export function toProduct(product: Product, lang: Lang): ProductResponse {
  const variants = product.variants.getItems().sort(byId);
  const skuById = new Map(variants.map((variant) => [variant.id, variant.sku]));
  return {
    slug: product.slug,
    name: localName(lang, product),
    description: pick(lang, product.descriptionEn, product.descriptionAr),
    priceFils: product.priceFils,
    variants: variants.map((variant) => toVariant(variant, lang)),
    images: sortedImages(product).map((image) => ({
      ...toImage(image, lang),
      variantSku: (image.variant && skuById.get(image.variant.id)) ?? null,
    })),
    tags: product.tags
      .getItems()
      .sort(byId)
      .map((tag) => ({ type: tag.type, ...toTag(tag, lang) })),
  };
}
