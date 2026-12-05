// What the checkout form sends back, and the limits it shows. The API enforces them.
import type { Dictionary } from '../i18n/dictionaries/en';

export const EMIRATES = [
  'abu-dhabi',
  'dubai',
  'sharjah',
  'ajman',
  'umm-al-quwain',
  'ras-al-khaimah',
  'fujairah',
] as const satisfies (keyof Dictionary['emirates'])[];

export const MAX_LENGTHS = { name: 100, email: 254, address: 300 };

/** As long as the API holds stock. */
export const HOLD_MINUTES = 35;

export const CHECKOUT_FIELDS = [
  'senderName',
  'senderEmail',
  'recipientName',
  'emirate',
  'address',
] as const satisfies (keyof Dictionary['fieldErrors'])[];

export type CheckoutField = (typeof CHECKOUT_FIELDS)[number];
export type CheckoutError = keyof Dictionary['checkoutErrors'];

export type CheckoutState = null | {
  /** What was typed, so that a form without JavaScript can show it again. */
  values: Record<CheckoutField, string>;
  /** The fields that were refused. */
  fields: CheckoutField[];
  /** Why no order was made, when it was not about a field. */
  error: CheckoutError | null;
};
