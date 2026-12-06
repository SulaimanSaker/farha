import { describe, expect, it } from 'vitest';
import { barPercent } from './bar-height';

describe('barPercent', () => {
  it.each([
    [0, 100, 0],
    [0, 0, 0],
    [100, 100, 100],
    [50, 100, 50],
    [1, 3, 33],
    [2, 3, 67],
    // Too thin to see, so it is lifted to a bar that can be.
    [1, 10_000, 4],
    [-5, 100, 0],
    [100, 0, 0],
  ])('draws %i of a best of %i as %i percent', (sales, best, percent) => {
    expect(barPercent(sales, best)).toBe(percent);
  });
});
