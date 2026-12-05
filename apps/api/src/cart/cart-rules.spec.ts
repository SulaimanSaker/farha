import { describe, expect, it } from 'vitest';
import { type LineFacts, lineProblem, lineTotalFils } from './cart-rules.js';

describe('lineTotalFils', () => {
  it('charges the wrap for each gift', () => {
    expect(lineTotalFils(105_00, 25_00, 3)).toBe(390_00);
  });

  it('is the price times the quantity without a wrap', () => {
    expect(lineTotalFils(65_00, 0, 2)).toBe(130_00);
  });
});

describe('lineProblem', () => {
  const fine: LineFacts = { productIsActive: true, wrapIsActive: null, stock: 5, wanted: 5 };

  it.each<[string, Partial<LineFacts>, ReturnType<typeof lineProblem>]>([
    ['all of the stock', {}, null],
    ['a wrap that is sold', { wrapIsActive: true }, null],
    ['one more than the stock', { wanted: 6 }, 'NOT_ENOUGH_STOCK'],
    ['no stock', { stock: 0 }, 'SOLD_OUT'],
    ['a hidden product', { productIsActive: false, stock: 0 }, 'NOT_SOLD'],
    ['a wrap no longer sold', { wrapIsActive: false, stock: 0 }, 'WRAP_NOT_SOLD'],
  ])('judges %s', (_case, change, problem) => {
    expect(lineProblem({ ...fine, ...change })).toBe(problem);
  });
});
