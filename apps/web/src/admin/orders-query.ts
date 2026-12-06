// The order list's filter, search and page live in the address, so that Back, reload and
// the language switch keep them.
import type { OrderFilter, OrdersQuery } from '../api/admin-orders';
import type { Locale } from '../i18n/config';

export const ORDER_FILTERS = [
  'placed',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
  'attention',
] as const satisfies readonly OrderFilter[];

// The same limits as the API's.
const MAX_SEARCH_LENGTH = 32;
const MAX_PAGE = 10_000;

type Raw = Record<string, string | string[] | undefined>;
const first = (value: Raw[string]): string => [value ?? []].flat()[0] ?? '';

/** Reads an address. Anything invalid is ignored, because people edit addresses. */
export function parseOrdersQuery(raw: Raw): OrdersQuery {
  const status = ORDER_FILTERS.find((filter) => filter === first(raw['status']));
  const page = /^\d{1,5}$/.test(first(raw['page'])) ? Number(first(raw['page'])) : 1;
  return {
    ...(status && { status }),
    search: first(raw['search']).trim().slice(0, MAX_SEARCH_LENGTH),
    page: page >= 1 && page <= MAX_PAGE ? page : 1,
  };
}

export function ordersHref(locale: Locale, query: Partial<OrdersQuery> = {}): string {
  const params = new URLSearchParams();
  if (query.status) params.set('status', query.status);
  if (query.search) params.set('search', query.search);
  if (query.page && query.page > 1) params.set('page', String(query.page));
  const text = params.toString();
  return `/${locale}/admin/orders${text ? `?${text}` : ''}`;
}
