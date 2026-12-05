// What a line of a gift box costs, and whether the shop can still provide it.

export type LineProblem = 'NOT_SOLD' | 'WRAP_NOT_SOLD' | 'SOLD_OUT' | 'NOT_ENOUGH_STOCK';

/** Wrap is charged for each gift, not once for the line. */
export function lineTotalFils(priceFils: number, wrapPriceFils: number, quantity: number): number {
  return (priceFils + wrapPriceFils) * quantity;
}

export interface LineFacts {
  productIsActive: boolean;
  /** Null when the line has no wrap. */
  wrapIsActive: boolean | null;
  stock: number;
  /** All of this variant in the box: several lines can share it. */
  wanted: number;
}

export function lineProblem(facts: LineFacts): LineProblem | null {
  if (!facts.productIsActive) return 'NOT_SOLD';
  if (facts.wrapIsActive === false) return 'WRAP_NOT_SOLD';
  if (facts.stock === 0) return 'SOLD_OUT';
  return facts.wanted > facts.stock ? 'NOT_ENOUGH_STOCK' : null;
}
