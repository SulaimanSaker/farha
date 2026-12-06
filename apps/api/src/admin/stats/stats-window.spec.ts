import { describe, expect, it } from 'vitest';
import { averageFils, statsWindow } from './stats-window.js';

describe('statsWindow', () => {
  it('is today and the 6 days before it, oldest first', () => {
    const { days } = statsWindow(new Date('2026-12-06T10:00:00Z'));

    expect(days).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
  });

  it('starts at midnight in the UAE, which is 20:00 the day before in UTC', () => {
    const { from, to } = statsWindow(new Date('2026-12-06T10:00:00Z'));

    expect(from.toISOString()).toBe('2026-11-29T20:00:00.000Z');
    expect(to.toISOString()).toBe('2026-12-06T20:00:00.000Z');
  });

  it('is already the next day in the UAE from 20:00 UTC', () => {
    expect(statsWindow(new Date('2026-12-06T19:59:59Z')).days.at(-1)).toBe('2026-12-06');
    expect(statsWindow(new Date('2026-12-06T20:00:00Z')).days.at(-1)).toBe('2026-12-07');
    expect(statsWindow(new Date('2026-12-06T20:00:00Z')).from.toISOString()).toBe(
      '2026-11-30T20:00:00.000Z',
    );
  });

  it('crosses a month and a year', () => {
    expect(statsWindow(new Date('2027-01-03T08:00:00Z')).days).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(statsWindow(new Date('2028-03-02T08:00:00Z')).days[0]).toBe('2028-02-25');
  });

  it('has 7 days that are each 24 hours long', () => {
    const { from, to } = statsWindow(new Date('2026-06-15T12:00:00Z'));

    expect(to.getTime() - from.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
  });
});

describe('averageFils', () => {
  it.each([
    [0, 0, null],
    [1000, 4, 250],
    [1001, 4, 250],
    [1002, 4, 251],
    [1003, 4, 251],
    [1, 2, 1],
    [3, 2, 2],
    [0, 3, 0],
    [4_500, 1, 4_500],
    [100_000_000_000, 3, 33_333_333_333],
    [Number.MAX_SAFE_INTEGER, 1, Number.MAX_SAFE_INTEGER],
  ])('sales %i over %i orders is %s', (sales, orders, average) => {
    expect(averageFils(sales, orders)).toBe(average);
  });
});
