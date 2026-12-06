// What the order buttons send back to their forms.
import type { OrderStatus } from '../api/admin-orders';
import type { Dictionary } from '../i18n/dictionaries/en';

export type OrderError = keyof Dictionary['adminOrderErrors'];

export type OrderActionState =
  | null
  | { kind: 'moved'; status: OrderStatus }
  /** `money`: what became of a payment: none came in, it was refunded, or the refund is due. */
  | { kind: 'cancelled'; money: 'none' | 'refunded' | 'refunding' }
  | { kind: 'error'; error: OrderError };
