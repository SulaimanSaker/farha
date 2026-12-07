import Link from 'next/link';
import type { AdminOrderList, OrdersQuery } from '../../../api/admin-orders';
import { ORDER_FILTERS, ordersHref } from '../../../admin/orders-query';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { formatCount, formatDateTime, formatNumber, formatPrice } from '../../../i18n/format';
import { MAIN_BUTTON } from '../../cart/styles';
import { TextInput } from '../../checkout/field';
import { LinkPending } from '../../link-pending';
import { NeedsPersonMark, PaymentBadge, StatusBadge } from './badges';

const CHIP = 'inline-flex min-h-11 items-center rounded-full border-2 px-4 font-medium';
const BUTTON =
  'border-plum hover:bg-sunny inline-flex min-h-11 items-center rounded-full border-2 px-5 font-bold';

/** The orders of one page, with the filter and the search that chose them. */
export function OrderList({
  locale,
  list,
  query,
}: {
  locale: Locale;
  list: AdminOrderList;
  query: OrdersQuery;
}) {
  const text = getDictionary(locale);
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));
  const filters = [undefined, ...ORDER_FILTERS];

  return (
    <>
      <nav aria-label={text.ordersFilterLabel} className="flex flex-wrap gap-2">
        {filters.map((filter) => {
          const current = filter === query.status;
          return (
            <Link
              key={filter ?? 'all'}
              href={ordersHref(locale, { status: filter, search: query.search })}
              prefetch={false}
              aria-current={current ? 'page' : undefined}
              className={`${CHIP} ${current ? 'border-plum bg-plum text-cream' : 'border-plum bg-white'}`}
            >
              <LinkPending>
                {filter === undefined
                  ? text.ordersFilterAll
                  : filter === 'attention'
                    ? text.ordersFilterAttention
                    : text.orderStatuses[filter]}
              </LinkPending>
            </Link>
          );
        })}
      </nav>

      {/* A form that reads, so it works without JavaScript, and the address keeps the search. */}
      <form
        action={`/${locale}/admin/orders`}
        method="get"
        role="search"
        className="flex flex-wrap items-end gap-3"
      >
        {query.status && <input type="hidden" name="status" value={query.status} />}
        <div className="flex flex-col gap-1">
          <label htmlFor="search" className="font-bold">
            {text.ordersSearchLabel}
          </label>
          <TextInput
            id="search"
            name="search"
            type="search"
            dir="ltr"
            required={false}
            maxLength={32}
            defaultValue={query.search}
            placeholder="FR-"
          />
        </div>
        <button type="submit" className={MAIN_BUTTON}>
          {text.ordersSearchButton}
        </button>
      </form>

      <p role="status">{formatCount(text.ordersCount, list.total, locale)}</p>

      {list.items.length === 0 ? (
        <p className="rounded-2xl bg-white p-6">
          {list.total > 0
            ? text.ordersPageEmpty
            : query.status || query.search
              ? text.ordersNoMatch
              : text.ordersEmpty}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.items.map((order) => (
            <li key={order.number} className="flex flex-col gap-3 rounded-2xl bg-white p-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link
                  href={`/${locale}/admin/orders/${order.number}`}
                  prefetch={false}
                  className="text-grape inline-flex min-h-11 items-center text-lg font-bold underline"
                >
                  <LinkPending>
                    <bdi dir="ltr">{order.number}</bdi>
                  </LinkPending>
                </Link>
                <StatusBadge status={order.status} text={text} />
                <PaymentBadge payment={order.payment} text={text} />
                {order.needsPerson && <NeedsPersonMark text={text} />}
              </div>
              <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-3">
                <div>
                  <dt className="text-muted text-sm">{text.ordersColumns.customer}</dt>
                  <dd className="wrap-anywhere">
                    {order.customer === null ? (
                      <span className="text-muted">{text.erasedDetails}</span>
                    ) : (
                      <bdi>{order.customer}</bdi>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted text-sm">{text.ordersColumns.date}</dt>
                  <dd>{formatDateTime(order.placedAt, locale)}</dd>
                </div>
                <div>
                  <dt className="text-muted text-sm">{text.ordersColumns.total}</dt>
                  <dd className="font-bold">
                    <bdi>{formatPrice(order.totalFils, locale)}</bdi>
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label={text.paginationLabel} className="grid grid-cols-3 items-center gap-2">
          <div className="justify-self-start">
            {query.page > 1 && (
              <Link
                href={ordersHref(locale, { ...query, page: query.page - 1 })}
                prefetch={false}
                className={BUTTON}
              >
                <LinkPending>{text.previousPage}</LinkPending>
              </Link>
            )}
          </div>
          <p className="text-center">
            {text.pageOf
              .replace('{page}', formatNumber(list.page, locale))
              .replace('{pages}', formatNumber(pages, locale))}
          </p>
          <div className="justify-self-end">
            {query.page < pages && (
              <Link
                href={ordersHref(locale, { ...query, page: query.page + 1 })}
                prefetch={false}
                className={BUTTON}
              >
                <LinkPending>{text.nextPage}</LinkPending>
              </Link>
            )}
          </div>
        </nav>
      )}
    </>
  );
}
