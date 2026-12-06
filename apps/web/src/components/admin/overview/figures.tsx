import type { Stats } from '../../../api/admin-stats';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { formatNumber, formatPrice } from '../../../i18n/format';

const CARD = 'flex flex-col gap-1 rounded-2xl bg-white p-5';

/** What the last 7 days came to: sales, paid orders, and the average order. */
export function Figures({ locale, totals }: { locale: Locale; totals: Stats['totals'] }) {
  const text = getDictionary(locale);
  const figures = [
    [text.figureSales, formatPrice(totals.salesFils, locale)],
    [text.figureOrders, formatNumber(totals.orders, locale)],
    [
      text.figureAverage,
      totals.averageFils === null ? text.figureNone : formatPrice(totals.averageFils, locale),
    ],
  ] as const;

  return (
    <dl className="grid gap-4 sm:grid-cols-3">
      {figures.map(([label, value]) => (
        <div key={label} className={CARD}>
          <dt className="text-muted">{label}</dt>
          <dd className="font-display text-3xl font-extrabold">
            <bdi>{value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );
}
