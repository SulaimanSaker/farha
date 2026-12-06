// What the dashboard allows in a product. The page shows the same limits, but only these
// are enforced.
export const PAGE_SIZE = 20;

export const MAX_NAME_CHARACTERS = 100;
export const MAX_DESCRIPTION_CHARACTERS = 2000;
export const MAX_SEARCH_CHARACTERS = 80;

export const MAX_VARIANTS = 12;
export const MAX_TAGS = 20;

// AED 1,000,000, well inside the database's integer range.
export const MAX_PRICE_FILS = 100_000_000;
export const MAX_STOCK = 100_000;

export const MIN_SKU_CHARACTERS = 3;
export const MAX_SKU_CHARACTERS = 60;
/** Capitals and digits, with single dashes between. */
export const SKU_PATTERN = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
export const COLOR_PATTERN = /^#[0-9a-f]{6}$/;

/** Addresses of dashboard pages, which a product cannot have: /admin/products/new is the form. */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set(['new']);

export const PRODUCT_FILTERS = ['shown', 'hidden'] as const;
export type ProductFilter = (typeof PRODUCT_FILTERS)[number];
