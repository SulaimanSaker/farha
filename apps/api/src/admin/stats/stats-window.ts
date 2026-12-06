// The days the overview covers, in the time of the shop.

/** The shop's time zone. It has no summer time, so a day is always 24 hours. */
export const SHOP_TIME_ZONE = 'Asia/Dubai';
const SHOP_OFFSET_MS = 4 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const STATS_DAYS = 7;

export interface StatsWindow {
  /** `YYYY-MM-DD`, oldest first, the last one today. */
  days: string[];
  /** The moment the first day starts. */
  from: Date;
  /** The moment after the last day ends. */
  to: Date;
}

/** Today and the 6 days before it, from midnight in the UAE. */
export function statsWindow(now: Date): StatsWindow {
  const local = new Date(now.getTime() + SHOP_OFFSET_MS);
  // Midnight of the shop's day, written as if it were UTC.
  const today = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const first = today - (STATS_DAYS - 1) * DAY_MS;
  return {
    days: Array.from({ length: STATS_DAYS }, (_, index) =>
      new Date(first + index * DAY_MS).toISOString().slice(0, 10),
    ),
    from: new Date(first - SHOP_OFFSET_MS),
    to: new Date(today + DAY_MS - SHOP_OFFSET_MS),
  };
}

/**
 * Sales divided by orders, in whole fils, halves rounding up. Integers only: money is never
 * a floating-point number. Null when there are no orders.
 */
export function averageFils(salesFils: number, orders: number): number | null {
  if (orders === 0) return null;
  const sales = BigInt(salesFils);
  const count = BigInt(orders);
  return Number((2n * sales + count) / (2n * count));
}
