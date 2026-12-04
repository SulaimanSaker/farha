// Which variant a product page shows. The choice lives in the address (?variant=SKU), so
// it can be shared, works without JavaScript and survives a change of language.
import type { ProductDetail, Variant } from '../api/catalog';
import type { Locale } from '../i18n/config';

export function productHref(locale: Locale, slug: string, sku?: string): string {
  const path = `/${locale}/products/${slug}`;
  return sku ? `${path}?variant=${encodeURIComponent(sku)}` : path;
}

/** The variant named in the address; otherwise the first that can be bought. */
export function chosenVariant(
  variants: Variant[],
  wanted: string | string[] | undefined,
): Variant | undefined {
  return (
    variants.find((variant) => variant.sku === wanted) ??
    variants.find((variant) => variant.inStock) ??
    variants[0]
  );
}

/** The variant's own picture, or else the product's first. */
export function pictureOf(images: ProductDetail['images'], sku: string | undefined) {
  return images.find((image) => image.variantSku === sku) ?? images[0];
}

export function availability(variant: Variant): 'soldOut' | 'lowStock' | 'inStock' {
  if (!variant.inStock) return 'soldOut';
  return variant.lowStock ? 'lowStock' : 'inStock';
}
