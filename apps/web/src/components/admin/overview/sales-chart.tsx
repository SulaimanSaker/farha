import type { StatsDay } from '../../../api/admin-stats';
import { barPercent } from '../../../admin/bar-height';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import {
  formatNumber,
  formatPrice,
  formatShopDay,
  formatShopDayNumber,
} from '../../../i18n/format';

/**
 * Daily sales as bars, and as a table of the same figures. The bars are for the eyes only:
 * the table is what a screen reader reads, and it has the exact numbers. The days run in the
 * direction of the page.
 */
export function SalesChart({ locale, days }: { locale: Locale; days: StatsDay[] }) {
  const text = getDictionary(locale);
  const best = Math.max(0, ...days.map((day) => day.salesFils));
  const orders = days.reduce((sum, day) => sum + day.orders, 0);
  const sales = days.reduce((sum, day) => sum + day.salesFils, 0);

  return (
    <section
      aria-labelledby="sales-by-day"
      className="flex flex-col gap-4 rounded-2xl bg-white p-5"
    >
      <h2 id="sales-by-day" className="font-display text-2xl font-extrabold">
        {text.salesByDayTitle}
      </h2>
      <p className="text-muted">{text.salesByDayNote}</p>

      {best === 0 ? (
        <p>{text.noSalesYet}</p>
      ) : (
        <div aria-hidden="true" className="flex h-44 items-end gap-2">
          {days.map((day) => (
            <div
              key={day.date}
              data-day={day.date}
              className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1"
            >
              <div
                className="bg-grape rounded-t-lg"
                style={{ height: `${barPercent(day.salesFils, best)}%` }}
              />
              <div className="border-plum border-t-2 pt-1 text-center text-xs">
                {/* The number only on a narrow screen, where seven names would run into each other. */}
                <bdi className="sm:hidden">{formatShopDayNumber(day.date, locale)}</bdi>
                <bdi className="hidden sm:inline">{formatShopDay(day.date, locale)}</bdi>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-start text-sm sm:text-base">
          <caption className="sr-only">{text.salesByDayTitle}</caption>
          <thead>
            <tr className="border-plum border-b-2">
              <th scope="col" className="py-2 text-start">
                {text.salesColumns.day}
              </th>
              <th scope="col" className="py-2 text-end">
                {text.salesColumns.orders}
              </th>
              <th scope="col" className="py-2 text-end">
                {text.salesColumns.sales}
              </th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.date} className="border-plum/20 border-b">
                <th scope="row" className="py-2 text-start font-normal">
                  <bdi>{formatShopDay(day.date, locale, true)}</bdi>
                </th>
                <td className="py-2 text-end">{formatNumber(day.orders, locale)}</td>
                <td className="py-2 text-end">
                  <bdi>{formatPrice(day.salesFils, locale)}</bdi>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <th scope="row" className="py-2 text-start">
                {text.salesTotal}
              </th>
              <td className="py-2 text-end">{formatNumber(orders, locale)}</td>
              <td className="py-2 text-end">
                <bdi>{formatPrice(sales, locale)}</bdi>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
