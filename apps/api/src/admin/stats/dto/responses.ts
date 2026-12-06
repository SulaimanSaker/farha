// What the overview endpoint sends. Money is in fils, names in the requested language. It
// holds nothing about a customer, so both roles get the same answer.

export interface StatsDay {
  /** `YYYY-MM-DD`, in the shop's time. */
  date: string;
  orders: number;
  salesFils: number;
}

export interface StatsGift {
  slug: string;
  name: string;
  /** Pieces sold in the 7 days. */
  quantity: number;
}

export interface RunningLowItem {
  slug: string;
  name: string;
  sku: string;
  variantName: string;
  stock: number;
}

export interface StatsResponse {
  /** 7 days, oldest first, a day with no sales as 0. */
  days: StatsDay[];
  totals: {
    orders: number;
    salesFils: number;
    /** Null with no orders. */
    averageFils: number | null;
  };
  /** At most 5. */
  topGifts: StatsGift[];
  runningLow: {
    /** How many variants are low, also those not in `items`. */
    total: number;
    /** At most 10, fewest first. */
    items: RunningLowItem[];
  };
  /** The orders that the orders list marks as needing a person. */
  needsPerson: number;
}
