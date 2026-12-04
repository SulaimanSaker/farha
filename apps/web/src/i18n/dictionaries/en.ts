import type { PluralForms } from '../format';

// A short line under each mood. A mood added later shows its name alone.
const moodHints = {
  'cozy-night': 'Candles, blankets, warm drinks',
  'party-time': 'Games and treats',
  'fresh-start': 'Desk and plant gifts',
};

const giftCount: PluralForms = { one: '{count} gift', other: '{count} gifts' };

/** English text. It defines which entries every other language must provide. */
export const en = {
  siteTitle: 'Farha: gifts that bring joy',
  siteDescription: 'A gift store demo in Arabic and English.',
  brand: 'Farha',
  brandInOtherScript: 'فرحة',
  languageSwitch: 'عربي',
  navShop: 'Shop',
  heroTitle: 'Who are you',
  heroTitleAccent: 'gifting?',
  heroText: "Pick a person, and we'll find something that makes them smile.",
  occasionsTitle: 'What are we celebrating?',
  newestTitle: 'Newest gifts',
  moodsTitle: 'Shop by mood',
  moodHints,
  noGifts: 'Our shelves are empty for now. Please come back soon.',
  errorTitle: 'Something went wrong',
  errorText: 'This page could not be shown. Please try again.',
  browseGifts: 'Browse the gifts',
  farfoorGreeting: "Hi, I'm Farfoor!",
  footer: 'A portfolio demo store.',
  notFoundTitle: 'Page not found',
  backHome: 'Back to home',

  shopTitle: 'All gifts',
  shopDescription: 'Find a gift by person, occasion, mood and price.',
  filtersLabel: 'Filters',
  searchLabel: 'Search gifts',
  searchPlaceholder: 'Candle, coffee…',
  recipientLabel: 'For whom',
  occasionLabel: 'Occasion',
  moodLabel: 'Mood',
  minPriceLabel: 'Lowest price (AED)',
  maxPriceLabel: 'Highest price (AED)',
  sortLabel: 'Sort by',
  sortNewest: 'Newest',
  sortPriceAsc: 'Price: low to high',
  sortPriceDesc: 'Price: high to low',
  showGifts: 'Show gifts',
  searching: 'Searching…',
  clearFilters: 'Clear all',
  removeFilter: ', remove filter',
  soldOutHint: ', sold out',
  giftCount,
  soldOut: 'Sold out',
  noResults: 'No gifts match. Try fewer filters.',
  pageEmpty: 'There are no gifts on this page.',
  firstPage: 'Go to the first page',
  loadError: "We couldn't load the gifts.",
  retry: 'Try again',
  breadcrumbLabel: 'Breadcrumb',
  variantLabel: 'Option',
  inStock: 'In stock',
  lowStock: 'Only a few left',
  relatedTitle: 'You may also like',
  productLoadError: "We couldn't load this gift.",
  paginationLabel: 'Pages',
  previousPage: 'Previous',
  nextPage: 'Next',
  pageOf: 'Page {page} of {pages}',
};

export type Dictionary = typeof en;
