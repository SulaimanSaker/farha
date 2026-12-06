import type { PluralForms } from '../format';

// A short line under each mood. A mood added later shows its name alone.
const moodHints = {
  'cozy-night': 'Candles, blankets, warm drinks',
  'party-time': 'Games and treats',
  'fresh-start': 'Desk and plant gifts',
};

const giftCount: PluralForms = { one: '{count} gift', other: '{count} gifts' };

// Why a line of the gift box cannot be ordered, by the API's problem codes.
const lineProblems = {
  NOT_SOLD: 'This gift is no longer sold. Please remove it.',
  WRAP_NOT_SOLD: 'This wrap is no longer sold. Please remove this gift and add it again.',
  SOLD_OUT: 'Sold out. Please remove it.',
  NOT_ENOUGH_STOCK: 'We do not have this many. Please lower the quantity.',
};

// Why a change to the gift box was refused, by the API's error codes.
const boxErrors = {
  GIFT_NOT_FOUND: 'This gift is no longer sold.',
  WRAP_NOT_FOUND: 'This wrap is no longer sold. Please choose another.',
  SOLD_OUT: 'This gift is sold out.',
  NOT_ENOUGH_STOCK: 'We do not have that many in stock.',
  QUANTITY_LIMIT: 'You can have at most 10 of the same gift, wrap and message.',
  CART_FULL: 'Your gift box is full. Please remove something first.',
  CART_ITEM_NOT_FOUND: 'That gift is no longer in your box.',
  TOO_MANY_REQUESTS: 'Too many changes. Please wait a minute and try again.',
  MESSAGE_TOO_LONG: 'The card message is too long.',
  UNAVAILABLE: 'We could not confirm that. Please check your gift box before trying again.',
};

const emirates = {
  'abu-dhabi': 'Abu Dhabi',
  dubai: 'Dubai',
  sharjah: 'Sharjah',
  ajman: 'Ajman',
  'umm-al-quwain': 'Umm Al Quwain',
  'ras-al-khaimah': 'Ras Al Khaimah',
  fujairah: 'Fujairah',
};

// Shown next to a field of the checkout form that was refused.
const fieldErrors = {
  senderName: 'Enter your name.',
  senderEmail: 'Enter a valid email address.',
  recipientName: "Enter the recipient's name.",
  emirate: 'Choose an emirate.',
  address: 'Enter the delivery address.',
};

const orderStatuses = {
  placed: 'Placed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

// What became of the money, as tracking shows it.
const paymentStates = {
  unpaid: 'Not paid',
  paid: 'Paid',
  refunding: 'A refund is on its way.',
  refunded: 'Refunded',
  review: 'The payment does not match the order. Please do not pay again.',
};

// Shown next to a field of the tracking form that was refused.
const trackFieldErrors = {
  number: 'Enter the order number.',
  email: 'Enter the email you ordered with.',
};

// Why no order was shown, by the API's error codes.
const trackErrors = {
  ORDER_NOT_FOUND: 'We could not find an order with this number and email. Please check both.',
  TOO_MANY_REQUESTS: 'Too many tries. Please wait a minute and try again.',
  UNAVAILABLE: 'We could not look for your order just now. Please try again.',
};

// Why the payment page could not be opened, by the API's error codes.
const payErrors = {
  ORDER_NOT_PAYABLE: 'This order can no longer be paid.',
  TOO_MANY_REQUESTS: 'Too many tries. Please wait a minute and try again.',
  UNAVAILABLE: 'The payment page could not be opened. Please try again in a minute.',
  ORDER_NOT_FOUND: 'This order can no longer be paid from this browser.',
};

// Why an order was not placed, by the API's error codes.
const checkoutErrors = {
  CART_EMPTY: 'Your gift box is empty.',
  CART_NOT_AVAILABLE: 'Some gifts can no longer be ordered as they are.',
  TOTAL_CHANGED: 'The total has changed. Please check it and place the order again.',
  TOO_MANY_REQUESTS: 'Too many tries. Please wait a minute and try again.',
  UNAVAILABLE:
    'We could not confirm your order. Sending the form again will not make a second one, or change the first.',
};

// Why the dashboard was not opened, by the API's error codes.
const loginErrors = {
  LOGIN_FAILED: 'Wrong email or password.',
  VALIDATION_FAILED: 'Enter your email and password.',
  TOO_MANY_REQUESTS: 'Too many tries. Please wait a minute and try again.',
  UNAVAILABLE: 'We could not log you in just now. Please try again.',
};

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

  giftBox: 'Gift box',
  wrapLabel: 'Gift wrap',
  noWrap: 'No wrap',
  wrapsLoadError: 'Wrapping choices could not load. You can still add the gift.',
  messageLabel: 'Your card message',
  messagePlaceholder: 'Write something sweet',
  messageHint: 'Up to {max} characters.',
  previewLabel: 'Card preview',
  quantityLabel: 'Quantity',
  addToBox: 'Add to gift box',
  adding: 'Adding…',
  added: 'Added to your gift box.',
  inBox: 'In your box: {gifts}.',
  viewBox: 'View gift box',
  emptyBox: 'Your gift box is empty.',
  boxLoadError: "We couldn't load your gift box.",
  eachPrice: '{price} each',
  wrapLine: 'Wrap: {wrap}',
  cardLabel: 'Card message',
  update: 'Update',
  updated: 'Quantity updated.',
  remove: 'Remove',
  removed: 'Removed from your gift box.',
  working: 'Saving…',
  lineTotalLabel: 'Line total',
  boxTotalLabel: 'Total',
  goToCheckout: 'Go to checkout',
  fixBeforeCheckout: 'Please change the marked gifts before checkout.',
  lineProblems,
  boxErrors,

  checkoutTitle: 'Checkout',
  demoNotice: 'This is a demo store. Please do not enter real names, emails or addresses.',
  summaryTitle: 'Your order',
  quantityShown: 'Quantity: {count}',
  senderLegend: 'From you',
  recipientLegend: 'For',
  senderNameLabel: 'Your name',
  senderEmailLabel: 'Your email',
  recipientNameLabel: "Recipient's name",
  emirateLabel: 'Emirate',
  emirateChoose: 'Choose an emirate',
  addressLabel: 'Delivery address',
  emirates,
  fieldErrors,
  checkFields: 'Please check the marked fields.',
  checkoutErrors,
  holdNote: 'Your gifts are held for {minutes} minutes after you place the order.',
  placeOrder: 'Place order',
  placingOrder: 'Placing your order…',
  orderTitle: 'Thank you for your order',
  orderNumberLabel: 'Order number',
  heldUntil: 'Your gifts are held until {time}, UAE time.',
  holdEnded: 'The hold on these gifts has ended.',
  orderCancelled: 'This order was cancelled.',
  testCard:
    'This is a demo: no real money moves. Pay with the test card {card}, any future date and any 3 digits.',
  payNow: 'Pay now',
  openingPayment: 'Opening the payment page…',
  payErrors,
  paid: 'We received your payment.',
  notPaidYet: 'You have not paid yet.',
  paymentNotSeen:
    'We have not received your payment yet. If you did pay, reload this page in a minute.',
  paymentUnchecked: 'We could not check your payment just now. Reload this page in a minute.',
  paymentOff: 'Payment is not available just now, so this order cannot be paid.',
  paymentReview: 'We received a payment that does not match this order. Please do not pay again.',
  refunding: 'This order was cancelled. Your payment will be refunded in full.',
  refunded:
    'This order was cancelled. Your payment has been refunded in full, which can take a few days to show.',
  orderKeep:
    'This page opens only in this browser, until you add a new gift. Anyone with the order number and your email can see its status and gifts for {days} days on “Track your order”.',
  orderLoadError: "We couldn't load your order.",
  lastOrder: 'View your last order',
  trackTitle: 'Track your order',
  trackIntro:
    'Enter the order number and the email you ordered with. Tracking works for {days} days after the order. Then the email is erased.',
  trackEmailLabel: 'Email you ordered with',
  trackButton: 'Find my order',
  trackSearching: 'Looking for your order…',
  trackFieldErrors,
  trackErrors,
  statusLabel: 'Status',
  paymentLabel: 'Payment',
  orderStatuses,
  paymentStates,
  trackPayHere:
    'To pay, open your gift box in the browser you ordered with and choose “View your last order”. This works until you add a new gift.',
  adminTitle: 'Admin dashboard',
  adminBrand: 'Farha {accent}',
  adminBrandAccent: 'admin',
  staffLoginTitle: 'Staff login',
  staffEmailLabel: 'Email',
  passwordLabel: 'Password',
  logInButton: 'Log in',
  loggingIn: 'Logging in…',
  loginErrors,
  lookAroundTitle: 'Just visiting?',
  lookAroundText: 'See the dashboard without an account. Nothing can be changed.',
  lookAround: 'Look around',
  openingDashboard: 'Opening the dashboard…',
  adminMenuLabel: 'Dashboard menu',
  adminOverview: 'Overview',
  adminViewStore: 'View store',
  loggedInAs: 'Logged in as {email}',
  demoRole: 'You are looking around. Nothing can be changed.',
  logOut: 'Log out',
  loggingOut: 'Logging out…',
  logOutFailed: 'We could not log you out. Please try again.',
  adminEmpty: 'There is nothing here yet.',
  adminLoadError: "We couldn't load the dashboard.",

  orderProgress: {
    packed: 'Your order has been packed.',
    shipped: 'Your order has been shipped.',
    delivered: 'Your order has been delivered.',
  },
  adminOrders: 'Orders',
  ordersFilterLabel: 'Filter by status',
  ordersFilterAll: 'All',
  ordersFilterAttention: 'Needs a person',
  ordersSearchLabel: 'Order number',
  ordersSearchButton: 'Search',
  ordersColumns: {
    number: 'Order',
    date: 'Placed',
    customer: 'Customer',
    total: 'Total',
    status: 'Status',
    payment: 'Payment',
  },
  ordersCount: { one: '{count} order', other: '{count} orders' } as PluralForms,
  ordersEmpty: 'There are no orders yet.',
  ordersNoMatch: 'No orders match.',
  adminPaymentStates: {
    unpaid: 'Not paid',
    paid: 'Paid',
    refunded: 'Refunded',
    refunding: 'Refund due',
    review: 'Does not match',
  },
  needsPersonMark: 'Needs a person',
  attentionNotes: {
    refunding: 'The refund has not been sent yet. It is tried again every minute.',
    review:
      'The payment does not match the order. Check it in Stripe, then cancel the order to refund it.',
  },
  erasedDetails: 'Details erased',
  hiddenInDemo: 'Hidden in the demo',
  demoMasking:
    'In the demo, names and emails are cut short, and addresses and card messages are hidden.',
  backToOrders: 'All orders',
  orderNotFoundTitle: 'Order not found',
  orderNotFoundText: 'There is no order with this number.',
  customerTitle: 'Customer',
  adminSender: 'Sender',
  adminEmail: 'Email',
  adminRecipient: 'Recipient',
  adminEmirate: 'Emirate',
  adminAddress: 'Address',
  adminPlaced: 'Placed',
  adminGifts: 'Gifts',
  actionsTitle: 'Actions',
  advanceButtons: {
    packed: 'Mark as packed',
    shipped: 'Mark as shipped',
    delivered: 'Mark as delivered',
  },
  waitingForPayment: 'This order can be packed once it is paid.',
  savingOrder: 'Saving…',
  cancelOrderSummary: 'Cancel this order',
  cancelWarningUnpaid: 'The gifts go back into stock. If a payment page is open, it is closed.',
  cancelWarningPaid: 'The gifts go back into stock and the whole payment of {amount} is refunded.',
  cancelWarningReview: 'The gifts go back into stock and the whole payment is refunded.',
  cancelConfirm: 'Yes, cancel this order',
  cancellingOrder: 'Cancelling…',
  demoActionsNote: 'Changing orders is turned off in the demo.',
  orderMoved: 'Status changed to {status}.',
  orderCancelledResult: {
    none: 'The order was cancelled and its gifts are back in stock.',
    refunded:
      'The order was cancelled and the payment was refunded. It can take a few days to show on the card.',
    refunding:
      'The order was cancelled, but the refund has not gone through yet. It is tried again every minute.',
  },
  adminOrderErrors: {
    ORDER_CHANGED: 'This order changed in the meantime. Please look at it and try again.',
    ORDER_NOT_PAID: 'An order that is not paid cannot be packed.',
    ORDER_CANNOT_ADVANCE: 'This order has no next step.',
    ORDER_CANNOT_CANCEL: 'A shipped or delivered order cannot be cancelled.',
    ORDER_NOT_FOUND: 'This order does not exist.',
    READ_ONLY: 'The demo cannot change anything.',
    // Also what a refused connection to Stripe shows: the API's 503 reaches the page as this.
    UNAVAILABLE: 'We could not finish that. Please look at the order and try again.',
  },
};

export type Dictionary = typeof en;
