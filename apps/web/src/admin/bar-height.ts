// How tall a day's bar is, for drawing only: the exact figures are in the table beside it.

const FLOOR_PERCENT = 4;

/**
 * The percent of the chart's height for a day, from 0 to 100. The best day is 100. A day
 * with some sales is never too thin to see, and a day with none has no bar.
 */
export function barPercent(salesFils: number, bestFils: number): number {
  if (salesFils <= 0 || bestFils <= 0) return 0;
  return Math.max(FLOOR_PERCENT, Math.round((salesFils * 100) / bestFils));
}
