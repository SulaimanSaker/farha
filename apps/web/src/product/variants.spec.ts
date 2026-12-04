import { describe, expect, it } from 'vitest';
import type { Variant } from '../api/catalog';
import { availability, chosenVariant, pictureOf, productHref } from './variants';

const variant = (sku: string, changes: Partial<Variant> = {}): Variant => ({
  sku,
  name: sku,
  colorHex: null,
  inStock: true,
  lowStock: false,
  ...changes,
});

const gone = variant('GONE', { inStock: false });
const red = variant('RED');
const blue = variant('BLUE');

describe('choosing a variant', () => {
  it('takes the one in the address, even when sold out', () => {
    expect(chosenVariant([red, blue, gone], 'BLUE')).toBe(blue);
    expect(chosenVariant([red, gone], 'GONE')).toBe(gone);
  });

  it.each([undefined, 'NOPE', ['BLUE', 'RED'], ''])(
    'otherwise takes the first that can be bought (%j)',
    (wanted) => {
      expect(chosenVariant([gone, red, blue], wanted)).toBe(red);
    },
  );

  it('takes the first when all are sold out, and none when there is none', () => {
    expect(chosenVariant([gone], undefined)).toBe(gone);
    expect(chosenVariant([], undefined)).toBeUndefined();
  });
});

describe('the picture', () => {
  const images = [
    { path: '/red.svg', alt: 'Red', variantSku: 'RED' },
    { path: '/blue.svg', alt: 'Blue', variantSku: 'BLUE' },
  ];

  it('is the variant’s own, or else the first', () => {
    expect(pictureOf(images, 'BLUE')?.path).toBe('/blue.svg');
    expect(pictureOf(images, 'GONE')?.path).toBe('/red.svg');
    expect(pictureOf([], 'RED')).toBeUndefined();
  });
});

describe('availability', () => {
  it.each([
    [gone, 'soldOut'],
    [variant('A', { lowStock: true }), 'lowStock'],
    [red, 'inStock'],
  ])('of %o is %s', (one, expected) => {
    expect(availability(one)).toBe(expected);
  });
});

describe('addresses', () => {
  it('name the product, and the variant when one is chosen', () => {
    expect(productHref('ar', 'mug')).toBe('/ar/products/mug');
    expect(productHref('en', 'mug', 'MUG-RED')).toBe('/en/products/mug?variant=MUG-RED');
  });
});
