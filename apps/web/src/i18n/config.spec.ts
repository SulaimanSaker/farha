import { describe, expect, it } from 'vitest';
import { direction, hasLocale, localizedPath, preferredLocale } from './config';

describe('languages', () => {
  it('knows which direction each one reads', () => {
    expect([direction('en'), direction('ar')]).toEqual(['ltr', 'rtl']);
  });

  it('accepts only supported languages', () => {
    expect(['en', 'ar', 'fr', ''].map(hasLocale)).toEqual([true, true, false, false]);
  });

  it.each([
    ['ar-AE,ar;q=0.9,en;q=0.8', 'ar'],
    ['en-GB,en;q=0.9', 'en'],
    ['fr-FR,fr;q=0.9,ar;q=0.5,en;q=0.4', 'ar'],
    ['en;q=0.2, ar;q=0.7', 'ar'],
    ['ar;q=0, en;q=0.1', 'en'],
    ['fr', 'en'],
    ['', 'en'],
    [null, 'en'],
  ])('reads the browser preference "%s" as %s', (header, expected) => {
    expect(preferredLocale(header)).toBe(expected);
  });

  it.each([
    ['/en', '/ar'],
    ['/en/products/mug', '/ar/products/mug'],
    ['/', '/ar'],
    ['/products', '/ar/products'],
  ])('shows %s in Arabic at %s', (from, to) => {
    expect(localizedPath(from, 'ar')).toBe(to);
  });
});
