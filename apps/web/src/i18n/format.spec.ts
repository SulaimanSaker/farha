import { describe, expect, it } from 'vitest';
import { getDictionary } from './dictionaries';
import {
  formatCount,
  formatDateTime,
  formatPrice,
  formatShopDay,
  formatShopDayNumber,
} from './format';

// Intl puts invisible direction marks and non-breaking spaces into its output.
const visible = (text: string) => text.replace(/\p{Cf}/gu, '').replace(/\s/g, ' ');

describe('prices', () => {
  it.each([
    [10500, 'AED 105'],
    [10550, 'AED 105.50'],
    [105, 'AED 1.05'],
    [100_000_00, 'AED 100,000'],
  ])('shows %i fils in English as %s', (fils, expected) => {
    expect(visible(formatPrice(fils, 'en'))).toBe(expected);
  });

  it('shows Arabic prices in dirhams with Western digits', () => {
    const price = visible(formatPrice(10500, 'ar'));

    expect(price).toContain('105');
    expect(price).toContain('د.إ');
  });
});

describe('counting gifts', () => {
  it.each([
    [0, '0 gifts'],
    [1, '1 gift'],
    [2, '2 gifts'],
    [30, '30 gifts'],
  ])('says %i in English as "%s"', (count, expected) => {
    expect(formatCount(getDictionary('en').giftCount, count, 'en')).toBe(expected);
  });

  it.each([
    [0, 'لا توجد هدايا'],
    [1, 'هدية واحدة'],
    [2, 'هديتان'],
    [5, '5 هدايا'],
    [30, '30 هدية'],
    [100, '100 هدية'],
    [103, '103 هدايا'],
  ])('says %i in Arabic as "%s"', (count, expected) => {
    expect(formatCount(getDictionary('ar').giftCount, count, 'ar')).toBe(expected);
  });
});

describe('dates of orders', () => {
  it('shows the day and the time in the UAE, whatever the visitor clock says', () => {
    // 21:30 UTC is already the next day, 01:30, in the UAE.
    expect(visible(formatDateTime('2026-12-05T21:30:00.000Z', 'en'))).toBe('6 Dec 2026, 1:30 AM');
  });

  it('writes Arabic dates with Western digits', () => {
    const date = visible(formatDateTime('2026-12-05T10:00:00.000Z', 'ar'));

    expect(date).toMatch(/\d/);
    expect(date).not.toMatch(/[٠-٩]/);
  });
});

describe('a day of the shop', () => {
  it('is the weekday and the date, the same wherever the visitor is', () => {
    expect(visible(formatShopDay('2026-12-06', 'en'))).toBe('Sun 6');
    expect(visible(formatShopDay('2026-12-06', 'en', true))).toBe('Sun, 6 Dec');
    expect(visible(formatShopDay('2026-12-31', 'en', true))).toBe('Thu, 31 Dec');
  });

  it('is written in Arabic for the Arabic page, with the same date', () => {
    const day = visible(formatShopDay('2026-12-06', 'ar', true));

    expect(day).toContain('6');
    expect(day).toMatch(/\p{Script=Arabic}/u);
    expect(day).not.toBe(visible(formatShopDay('2026-12-06', 'en', true)));
  });
});

describe('the day of the month of a day of the shop', () => {
  it('is the number alone, in both languages', () => {
    expect(visible(formatShopDayNumber('2026-12-06', 'en'))).toBe('6');
    expect(visible(formatShopDayNumber('2026-12-31', 'ar'))).toBe('31');
  });
});
