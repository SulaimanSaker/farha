import { describe, expect, it } from 'vitest';
import { MAX_PRICE_FILS, parsePriceFils, parseWholeNumber, priceInputValue } from './price';

describe('parsePriceFils', () => {
  it.each([
    ['45', 4500],
    ['45.5', 4550],
    ['45.50', 4550],
    ['19.99', 1999],
    // A float gives 28.999999999999996 for 0.29 * 100.
    ['0.29', 29],
    ['0.1', 10],
    ['0.01', 1],
    ['1.15', 115],
    ['4.35', 435],
    ['  45  ', 4500],
    ['1000000', MAX_PRICE_FILS],
    ['٤٥', 4500],
    ['٤٥٫٥', 4550],
    ['۱۹٫۹۹', 1999],
    ['007', 700],
  ])('reads %j as %j fils', (text, fils) => {
    expect(parsePriceFils(text)).toBe(fils);
  });

  it.each([
    '',
    ' ',
    '0',
    '0.00',
    '45.',
    '.5',
    '45.555',
    '1,000',
    '45,5',
    '-5',
    '+5',
    '1e3',
    '4 5',
    'AED 45',
    '45 AED',
    '1000000.01',
    '1000001',
    '99999999',
    'NaN',
    'Infinity',
    '0x10',
    '４５',
  ])('refuses %j', (text) => {
    expect(parsePriceFils(text)).toBeNull();
  });
});

describe('priceInputValue', () => {
  it.each([
    [4500, '45'],
    [4550, '45.50'],
    [1999, '19.99'],
    [29, '0.29'],
    [1, '0.01'],
    [MAX_PRICE_FILS, '1000000'],
  ])('writes %j fils as %j, and reading it again gives the same fils', (fils, text) => {
    expect(priceInputValue(fils)).toBe(text);
    expect(parsePriceFils(text)).toBe(fils);
  });
});

describe('parseWholeNumber', () => {
  it.each([
    ['0', 0],
    ['12', 12],
    ['١٢', 12],
    [' 100000 ', 100_000],
  ])('reads %j as %j', (text, value) => {
    expect(parseWholeNumber(text, 100_000)).toBe(value);
  });

  it.each(['', '-1', '1.5', '1e2', '100001', 'ten', '1 000'])('refuses %j', (text) => {
    expect(parseWholeNumber(text, 100_000)).toBeNull();
  });
});
