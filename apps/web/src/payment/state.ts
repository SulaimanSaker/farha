// What the "Pay now" form sends back.
import type { Dictionary } from '../i18n/dictionaries/en';

export type PayError = keyof Dictionary['payErrors'];

/** Null until a press fails; a press that works leaves for Stripe. */
export type PayState = null | { error: PayError };
