import { describe, expect, it } from 'vitest';
import { parseProductsQuery, productsHref } from './products-query';

describe('parseProductsQuery', () => {
  it('reads a filter, a search and a page', () => {
    expect(parseProductsQuery({ status: 'hidden', search: ' mug ', page: '3' })).toEqual({
      status: 'hidden',
      search: 'mug',
      page: 3,
    });
  });

  it('ignores what is not valid, as people edit addresses', () => {
    expect(
      parseProductsQuery({ status: 'lost', search: 'x'.repeat(100), page: ['0', '2'] }),
    ).toEqual({ search: 'x'.repeat(80), page: 1 });
    expect(parseProductsQuery({ page: '99999' })).toEqual({ search: '', page: 1 });
    expect(parseProductsQuery({ page: '-2' })).toEqual({ search: '', page: 1 });
    expect(parseProductsQuery({})).toEqual({ search: '', page: 1 });
  });
});

describe('productsHref', () => {
  it('leaves out what is not set, and the first page', () => {
    expect(productsHref('en')).toBe('/en/admin/products');
    expect(productsHref('ar', { status: 'shown', page: 1, search: '' })).toBe(
      '/ar/admin/products?status=shown',
    );
  });

  it('keeps the filter, the search and the page, and writes a search safely', () => {
    expect(productsHref('en', { status: 'hidden', search: 'a&b=c', page: 3 })).toBe(
      '/en/admin/products?status=hidden&search=a%26b%3Dc&page=3',
    );
  });
});
