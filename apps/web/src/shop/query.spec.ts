import { describe, expect, it } from 'vitest';
import {
  countFilters,
  hasFilters,
  hasNoise,
  parseShopQuery,
  shopHref,
  toApiParams,
  toggleTag,
  toSearchParams,
} from './query';

const empty = parseShopQuery({});

describe('reading the address', () => {
  it('starts with no filters, newest first, on page 1', () => {
    expect(empty).toEqual({
      q: '',
      recipient: [],
      occasion: [],
      mood: [],
      sort: 'newest',
      page: 1,
    });
  });

  it('reads every filter', () => {
    const query = parseShopQuery({
      q: ' candle ',
      recipient: ['mom', 'kid', 'mom'],
      occasion: 'eid',
      mood: 'cozy-night',
      min: '0',
      max: '200',
      sort: 'price_asc',
      page: '3',
    });

    expect(query).toEqual({
      q: 'candle',
      recipient: ['mom', 'kid'],
      occasion: ['eid'],
      mood: ['cozy-night'],
      min: 0,
      max: 200,
      sort: 'price_asc',
      page: 3,
    });
  });

  it.each([
    [{ recipient: ['Mom', 'a b', ''] }],
    [{ min: '-1', max: '1.5' }],
    [{ min: 'abc', max: '1000001' }],
    [{ sort: 'popular', page: '0' }],
    [{ page: '10001', unknown: 'x' }],
  ])('ignores what the API would reject: %j', (raw) => {
    expect(parseShopQuery(raw)).toEqual(empty);
  });

  it('cuts a long search and a long tag list to what the API accepts', () => {
    const query = parseShopQuery({
      q: 'a'.repeat(100),
      mood: Array.from({ length: 30 }, (_, index) => `mood-${index}`),
    });

    expect([query.q.length, query.mood.length]).toEqual([80, 20]);
  });
});

describe('writing the address', () => {
  it('leaves defaults out', () => {
    expect(shopHref('en', empty)).toBe('/en/shop');
    expect(shopHref('ar')).toBe('/ar/shop');
  });

  it('can be read back unchanged, Arabic included', () => {
    const query = parseShopQuery({
      q: 'شموع & 100%',
      recipient: ['mom', 'kid'],
      min: '10',
      sort: 'price_desc',
      page: '2',
    });
    const params = toSearchParams(query);
    const raw = Object.fromEntries([...params.keys()].map((key) => [key, params.getAll(key)]));

    expect(parseShopQuery(raw)).toEqual(query);
  });

  it('asks the API in its own words, with prices in fils', () => {
    const query = parseShopQuery({ q: 'mug', mood: 'party-time', min: '25', max: '100' });

    expect(Object.fromEntries(toApiParams(query, 'ar'))).toEqual({
      q: 'mug',
      mood: 'party-time',
      minPrice: '2500',
      maxPrice: '10000',
      lang: 'ar',
    });
  });
});

describe('changing filters', () => {
  it('adds and removes a tag, going back to page 1', () => {
    const start = parseShopQuery({ recipient: 'mom', page: '3' });
    const added = toggleTag(start, 'recipient', 'kid');
    const removed = toggleTag(added, 'recipient', 'mom');

    expect([added.recipient, added.page]).toEqual([['mom', 'kid'], 1]);
    expect(removed.recipient).toEqual(['kid']);
    expect(start.recipient).toEqual(['mom']);
  });

  it('counts the chosen tags and prices, not search or order', () => {
    const query = parseShopQuery({
      recipient: ['mom', 'kid'],
      mood: 'party-time',
      min: '0',
      max: '5',
      q: 'a',
      sort: 'price_asc',
    });

    expect([countFilters(query), countFilters(empty)]).toEqual([5, 0]);
  });

  it('knows whether anything is filtering', () => {
    expect(hasFilters(parseShopQuery({ sort: 'price_asc', page: '2' }))).toBe(false);
    expect(hasFilters(parseShopQuery({ max: '0' }))).toBe(true);
    expect(hasFilters(parseShopQuery({ occasion: 'eid' }))).toBe(true);
  });
});

describe('tidying a submitted form', () => {
  it.each([{ q: '' }, { min: '' }, { sort: 'newest' }, { page: '1' }])('tidies %j', (raw) => {
    expect(hasNoise(raw)).toBe(true);
  });

  it('never tidies its own addresses again', () => {
    const query = parseShopQuery({ q: '  ', min: '', recipient: 'mom', sort: 'newest' });

    expect(hasNoise(Object.fromEntries(toSearchParams(query)))).toBe(false);
  });
});

describe('prices typed with Arabic keyboards', () => {
  it.each(['١٢٠', '۱۲۰'])('reads %s as 120', (typed) => {
    expect(parseShopQuery({ max: typed }).max).toBe(120);
  });
});
