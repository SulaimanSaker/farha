export const CURRENCY = 'aed';
// Stripe keeps a page open for at least 30 minutes. The extra minute is for the time the
// request takes to arrive.
export const SESSION_MINUTES = 31;
/** The stock is held this long after the page closes, for Stripe's message to arrive. */
export const HOLD_AFTER_SESSION_MINUTES = 5;
