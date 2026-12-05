// Turns a gift box into the API's response.
import type { Lang } from '../catalog/dto/lang.query.js';
import { localName, sortedImages, toGiftWrap, toImage } from '../catalog/to-response.js';
import { lineProblem, lineTotalFils } from './cart-rules.js';
import type { CartLineResponse, CartResponse } from './dto/responses.js';
import type { CartItem } from './entities/index.js';

/** All of one variant in the box. */
export const quantityOfVariant = (items: CartItem[], variantId: number): number =>
  items
    .filter((item) => item.variant.id === variantId)
    .reduce((sum, item) => sum + item.quantity, 0);

function toLine(item: CartItem, wanted: number, lang: Lang): CartLineResponse {
  const { variant, wrap, quantity } = item;
  const { product } = variant;
  const images = sortedImages(product);
  const image = images.find((one) => one.variant?.id === variant.id) ?? images[0];
  return {
    id: item.id,
    slug: product.slug,
    sku: variant.sku,
    name: localName(lang, product),
    // A single variant is no choice, so there is no name to say.
    variantName: product.variants.length > 1 ? localName(lang, variant) : null,
    image: image ? toImage(image, lang) : null,
    priceFils: product.priceFils,
    wrap: wrap ? toGiftWrap(wrap, lang) : null,
    message: item.cardMessage ?? null,
    quantity,
    totalFils: lineTotalFils(product.priceFils, wrap?.priceFils ?? 0, quantity),
    problem: lineProblem({
      productIsActive: product.isActive,
      wrapIsActive: wrap?.isActive ?? null,
      stock: variant.stock,
      wanted,
    }),
  };
}

export function toCart(items: CartItem[], lang: Lang): CartResponse {
  const lines = items.map((item) => toLine(item, quantityOfVariant(items, item.variant.id), lang));
  return {
    items: lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    totalFils: lines.reduce((sum, line) => sum + line.totalFils, 0),
  };
}
