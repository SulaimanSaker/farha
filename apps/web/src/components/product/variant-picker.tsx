import Link from 'next/link';
import type { Variant } from '../../api/catalog';
import type { Locale } from '../../i18n/config';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { productHref } from '../../product/variants';
import { LinkPending } from '../link-pending';

/** Each variant is a link, so choosing one needs no JavaScript. */
export function VariantPicker({
  locale,
  slug,
  variants,
  chosen,
  text,
}: {
  locale: Locale;
  slug: string;
  variants: Variant[];
  chosen: Variant;
  text: Dictionary;
}) {
  return (
    <div role="group" aria-labelledby="variants" className="flex flex-col gap-2">
      <span id="variants" className="font-bold">
        {text.variantLabel}
      </span>
      <div className="flex flex-wrap gap-3">
        {variants.map((variant) => {
          const selected = variant.sku === chosen.sku;
          return (
            <Link
              key={variant.sku}
              href={productHref(locale, slug, variant.sku)}
              // The back button leaves the product instead of stepping through colors.
              replace
              scroll={false}
              prefetch={false}
              aria-current={selected ? 'true' : undefined}
              className={`inline-flex min-h-12 items-center gap-2 rounded-full border-2 bg-white pe-5 font-medium ${
                variant.colorHex ? 'ps-2' : 'ps-5'
              } ${selected ? 'border-grape ring-grape ring-2' : 'border-plum hover:bg-sunny'}`}
            >
              {variant.colorHex && (
                <span
                  aria-hidden="true"
                  // The color is the product's data, not part of our design tokens.
                  style={{ backgroundColor: variant.colorHex }}
                  className="border-plum size-8 rounded-full border"
                />
              )}
              <LinkPending>
                {/* A mark that stays when the system removes our colors. */}
                {selected && <span aria-hidden="true">✓ </span>}
                <span className={variant.inStock ? undefined : 'line-through'}>{variant.name}</span>
              </LinkPending>
              {!variant.inStock && <span className="sr-only">{text.soldOutHint}</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
