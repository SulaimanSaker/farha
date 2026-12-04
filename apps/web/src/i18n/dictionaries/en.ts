import type { PluralForms } from '../format';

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
  heroText: "Soon you'll pick a person, and we'll find something that makes them smile.",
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
  removeFilter: 'remove filter',
  giftCount,
  soldOut: 'Sold out',
  noResults: 'No gifts match. Try fewer filters.',
  pageEmpty: 'There are no gifts on this page.',
  firstPage: 'Go to the first page',
  loadError: "We couldn't load the gifts.",
  retry: 'Try again',
  paginationLabel: 'Pages',
  previousPage: 'Previous',
  nextPage: 'Next',
  pageOf: 'Page {page} of {pages}',
};

export type Dictionary = typeof en;
