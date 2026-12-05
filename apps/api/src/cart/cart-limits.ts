export const MAX_QUANTITY_PER_LINE = 10;
export const MAX_LINES = 20;
export const MAX_MESSAGE_CHARACTERS = 120;
/** How long a gift box is kept, from when it is made or becomes an order. */
export const CART_DAYS = 30;

export const cartExpiry = (): Date => new Date(Date.now() + CART_DAYS * 24 * 60 * 60 * 1000);
