/**
 * `open`: the shopper can still pay. `closed`: ended unpaid. `mismatch`: paid, but not the
 * order's amount, for a person to look at. `refund_due`: paid for a cancelled order, and
 * the money not yet sent back.
 */
export const PAYMENT_STATES = [
  'open',
  'paid',
  'closed',
  'mismatch',
  'refund_due',
  'refunded',
] as const;
export type PaymentState = (typeof PAYMENT_STATES)[number];
