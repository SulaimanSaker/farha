import { describe, expect, it } from 'vitest';
import { ordersHref, parseOrdersQuery } from './orders-query';

describe('parseOrdersQuery', () => {
  it('reads a filter, a search and a page', () => {
    expect(parseOrdersQuery({ status: 'packed', search: ' fr-12 ', page: '3' })).toEqual({
      status: 'packed',
      search: 'fr-12',
      page: 3,
    });
  });

  it('ignores what is not valid, as people edit addresses', () => {
    expect(parseOrdersQuery({ status: 'lost', search: 'x'.repeat(50), page: ['0', '2'] })).toEqual({
      search: 'x'.repeat(32),
      page: 1,
    });
    expect(parseOrdersQuery({ page: '99999' })).toEqual({ search: '', page: 1 });
    expect(parseOrdersQuery({ page: '-2' })).toEqual({ search: '', page: 1 });
    expect(parseOrdersQuery({})).toEqual({ search: '', page: 1 });
  });

  it('knows the orders that need a person', () => {
    expect(parseOrdersQuery({ status: 'attention' }).status).toBe('attention');
  });
});

describe('ordersHref', () => {
  it('leaves out what is not set, and the first page', () => {
    expect(ordersHref('en')).toBe('/en/admin/orders');
    expect(ordersHref('ar', { search: '', page: 1 })).toBe('/ar/admin/orders');
  });

  it('writes the filter, the search and the page', () => {
    expect(ordersHref('ar', { status: 'cancelled', search: 'A B', page: 2 })).toBe(
      '/ar/admin/orders?status=cancelled&search=A+B&page=2',
    );
  });
});
