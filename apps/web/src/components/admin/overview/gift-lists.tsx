import Link from 'next/link';
import type { Stats } from '../../../api/admin-stats';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { formatCount, formatNumber } from '../../../i18n/format';
import { LinkPending } from '../../link-pending';

const SECTION = 'flex flex-col gap-3 rounded-2xl bg-white p-5';
const HEADING = 'font-display text-2xl font-extrabold';
const LINK = 'text-grape inline-flex min-h-11 items-center font-bold wrap-anywhere underline';

/** The products that sold the most pieces in the 7 days. */
export function TopGifts({ locale, gifts }: { locale: Locale; gifts: Stats['topGifts'] }) {
  const text = getDictionary(locale);

  return (
    <section aria-labelledby="top-gifts" className={SECTION}>
      <h2 id="top-gifts" className={HEADING}>
        {text.topGiftsTitle}
      </h2>
      {gifts.length === 0 ? (
        <p>{text.topGiftsEmpty}</p>
      ) : (
        <ol className="flex flex-col">
          {gifts.map((gift) => (
            <li
              key={gift.slug}
              className="border-plum/20 flex flex-wrap items-center justify-between gap-x-4 border-b last:border-b-0"
            >
              <Link
                href={`/${locale}/admin/products/${gift.slug}`}
                prefetch={false}
                className={LINK}
              >
                <LinkPending>
                  <bdi>{gift.name}</bdi>
                </LinkPending>
              </Link>
              <span>{formatCount(text.piecesSold, gift.quantity, locale)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Variants of shown products with few left, fewest first. */
export function RunningLow({ locale, low }: { locale: Locale; low: Stats['runningLow'] }) {
  const text = getDictionary(locale);
  const hidden = low.total - low.items.length;

  return (
    <section aria-labelledby="running-low" className={SECTION}>
      <h2 id="running-low" className={HEADING}>
        {text.runningLowTitle}
      </h2>
      {low.items.length === 0 ? (
        <p>{text.runningLowEmpty}</p>
      ) : (
        <ul className="flex flex-col">
          {low.items.map((item) => (
            <li
              key={item.sku}
              className="border-plum/20 flex flex-wrap items-center justify-between gap-x-4 border-b last:border-b-0"
            >
              <Link
                href={`/${locale}/admin/products/${item.slug}`}
                prefetch={false}
                className={LINK}
              >
                <LinkPending>
                  <bdi>{item.name}</bdi>
                  {' · '}
                  <bdi>{item.variantName}</bdi>
                </LinkPending>
              </Link>
              <span className={item.stock === 0 ? 'font-bold' : undefined}>
                {item.stock === 0
                  ? text.stockMarks.sold_out
                  : text.runningLowLeft.replace('{stock}', formatNumber(item.stock, locale))}
              </span>
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <p className="text-muted">{formatCount(text.runningLowMore, hidden, locale)}</p>
      )}
    </section>
  );
}
