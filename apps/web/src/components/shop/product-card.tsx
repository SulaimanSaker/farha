import Image from 'next/image';
import Link from 'next/link';
import type { ProductSummary } from '../../api/catalog';
import type { Locale } from '../../i18n/config';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { formatPrice } from '../../i18n/format';
import { productHref } from '../../product/variants';
import { LinkPending } from '../link-pending';
import { PicturePlaceholder } from './picture-placeholder';

/** The whole card leads to the product; the link's name is the product's name. */
export function ProductCard({
  product,
  locale,
  text,
  heading: Heading = 'h2',
}: {
  product: ProductSummary;
  locale: Locale;
  text: Dictionary;
  /** One level below the heading of the list the card is in. */
  heading?: 'h2' | 'h3';
}) {
  return (
    <li className="has-focus-visible:outline-grape relative flex flex-col gap-2 rounded-3xl bg-white p-3 has-focus-visible:outline-3">
      {product.image ? (
        <Image
          src={product.image.path}
          alt={product.image.alt}
          width={400}
          height={400}
          // Our illustrations are small SVG files, which need no resizing.
          unoptimized
          className="aspect-square w-full rounded-2xl"
        />
      ) : (
        <PicturePlaceholder name={product.name} className="aspect-square w-full rounded-2xl" />
      )}
      <Heading className="font-display text-xl leading-snug font-bold">
        <Link
          href={productHref(locale, product.slug)}
          prefetch={false}
          // Stretches the link over the card.
          className="after:absolute after:inset-0 after:rounded-3xl"
        >
          <LinkPending>{product.name}</LinkPending>
        </Link>
      </Heading>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-bold">{formatPrice(product.priceFils, locale)}</p>
        {!product.inStock && (
          <p className="bg-coral rounded-full px-3 py-1 text-sm font-bold">{text.soldOut}</p>
        )}
      </div>
    </li>
  );
}
