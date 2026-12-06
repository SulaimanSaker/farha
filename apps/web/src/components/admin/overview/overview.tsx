import Link from 'next/link';
import type { Stats } from '../../../api/admin-stats';
import { ordersHref } from '../../../admin/orders-query';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { formatCount } from '../../../i18n/format';
import { LinkPending } from '../../link-pending';
import { Figures } from './figures';
import { RunningLow, TopGifts } from './gift-lists';
import { SalesChart } from './sales-chart';

/** The dashboard's first page: how the shop did in the last 7 days. */
export function Overview({ locale, stats }: { locale: Locale; stats: Stats }) {
  const text = getDictionary(locale);

  return (
    <>
      <p className="text-muted">{text.overviewPeriod}</p>
      <Figures locale={locale} totals={stats.totals} />
      {stats.needsPerson > 0 && (
        <p
          role="status"
          className="bg-coral flex flex-wrap items-center gap-x-4 rounded-2xl px-4 py-2 font-medium"
        >
          {formatCount(text.needsPersonLine, stats.needsPerson, locale)}
          <Link
            href={ordersHref(locale, { status: 'attention' })}
            prefetch={false}
            className="inline-flex min-h-11 items-center font-bold underline"
          >
            <LinkPending>{text.needsPersonLink}</LinkPending>
          </Link>
        </p>
      )}
      <SalesChart locale={locale} days={stats.days} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <TopGifts locale={locale} gifts={stats.topGifts} />
        <RunningLow locale={locale} low={stats.runningLow} />
      </div>
    </>
  );
}
