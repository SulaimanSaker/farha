import { describe, expect, it } from 'vitest';
import { getDictionary } from './dictionaries';
import { formatCount, formatPrice } from './format';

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
