import Link from 'next/link';
import type { Locale } from '../../i18n/config';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { formatNumber } from '../../i18n/format';
import { type ShopQuery, shopHref } from '../../shop/query';
import { LinkPending } from '../link-pending';

const BUTTON =
  'border-plum hover:bg-sunny inline-flex min-h-11 items-center rounded-full border-2 px-5 font-bold';

export function Pagination({
  locale,
  query,
  pages,
  text,
}: {
  locale: Locale;
  query: ShopQuery;
  pages: number;
  text: Dictionary;
}) {
  const link = (page: number, label: string) => (
    <Link href={shopHref(locale, { ...query, page })} prefetch={false} className={BUTTON}>
      <LinkPending>{label}</LinkPending>
    </Link>
  );

  return (
    <nav aria-label={text.paginationLabel} className="grid grid-cols-3 items-center gap-2">
      <div className="justify-self-start">
        {query.page > 1 && link(query.page - 1, text.previousPage)}
      </div>
      <p className="text-center">
        {text.pageOf
          .replace('{page}', formatNumber(query.page, locale))
          .replace('{pages}', formatNumber(pages, locale))}
      </p>
      <div className="justify-self-end">
        {query.page < pages && link(query.page + 1, text.nextPage)}
      </div>
    </nav>
  );
}
