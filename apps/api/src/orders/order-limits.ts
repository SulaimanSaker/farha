/** How long stock is held for an unpaid order. Longer than a Stripe page stays open. */
export const HOLD_MINUTES = 35;
/** After this many days, an order loses what identifies people. */
export const PERSONAL_DATA_DAYS = 30;

export const MAX_NAME_CHARACTERS = 100;
export const MAX_EMAIL_CHARACTERS = 254;
export const MAX_ADDRESS_CHARACTERS = 300;

export const EMIRATES = [
  'abu-dhabi',
  'dubai',
  'sharjah',
  'ajman',
  'umm-al-quwain',
  'ras-al-khaimah',
  'fujairah',
] as const;
export type Emirate = (typeof EMIRATES)[number];

export const ORDER_STATUSES = ['placed', 'packed', 'shipped', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

// `refunded`: paid after the order was cancelled, and the money sent back.
export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
