// A gift box as the page shows it: text and prices ready in the page's language.
import type { Cart, CartLine, LineProblem } from '../api/cart';
import type { Locale } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import { formatPrice, joinList } from '../i18n/format';
import { productHref } from '../product/variants';

export interface LineView {
  id: number;
  name: string;
  /** What tells this line from every other: gift, option, wrap and message. */
  identity: string;
  /** Null for a gift that is no longer sold, which has no page. */
  href: string | null;
  variantName: string | null;
  image: CartLine['image'];
  price: string;
  wrap: string | null;
  message: string | null;
  quantity: number;
  total: string;
  problem: LineProblem | null;
}

export interface BoxView {
  lines: LineView[];
  total: string;
  /** Sent back at checkout as the total that was shown. */
  totalFils: number;
}

/** A wrap and what it costs for each gift. */
export function wrapText(wrap: { name: string; priceFils: number }, locale: Locale): string {
  const text = getDictionary(locale);
  const each = text.eachPrice.replace('{price}', formatPrice(wrap.priceFils, locale));
  return text.wrapLine.replace('{wrap}', `${wrap.name} (${each})`);
}

export function toBoxView(cart: Cart, locale: Locale): BoxView {
  const text = getDictionary(locale);
  const price = (fils: number) => formatPrice(fils, locale);

  return {
    total: price(cart.totalFils),
    totalFils: cart.totalFils,
    lines: cart.items.map((line) => ({
      id: line.id,
      name: line.name,
      identity: joinList(
        [line.name, line.variantName, line.wrap?.name, line.message].filter(
          (part) => !!part,
        ) as string[],
        locale,
      ),
      href: line.problem === 'NOT_SOLD' ? null : productHref(locale, line.slug, line.sku),
      variantName: line.variantName,
      image: line.image,
      price: text.eachPrice.replace('{price}', price(line.priceFils)),
      wrap: line.wrap && wrapText(line.wrap, locale),
      message: line.message,
      quantity: line.quantity,
      total: price(line.totalFils),
      problem: line.problem,
    })),
  };
}
