import Image from 'next/image';
import type { ProductSummary } from '../../api/catalog';
import type { Locale } from '../../i18n/config';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { formatPrice } from '../../i18n/format';

// Not a link yet: product pages arrive in step 2C.
export function ProductCard({
  product,
  locale,
  text,
}: {
  product: ProductSummary;
  locale: Locale;
  text: Dictionary;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-3xl bg-white p-3">
      {product.image && (
        <Image
          src={product.image.path}
          alt={product.image.alt}
          width={400}
          height={400}
          // Our illustrations are small SVG files, which need no resizing.
          unoptimized
          className="aspect-square w-full rounded-2xl"
        />
      )}
      <h2 className="font-display text-xl leading-snug font-bold">{product.name}</h2>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-bold">{formatPrice(product.priceFils, locale)}</p>
        {!product.inStock && (
          <p className="bg-coral rounded-full px-3 py-1 text-sm font-bold">{text.soldOut}</p>
        )}
      </div>
    </li>
  );
}
