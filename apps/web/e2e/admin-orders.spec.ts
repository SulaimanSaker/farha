// Orders in the dashboard: moving a paid one to Delivered, cancelling another with its
// refund, and what the demo sees. Payments go to the stand-in for Stripe.
import { expect, type Page, test } from '@playwright/test';
import { getDictionary } from '../src/i18n/dictionaries';
import {
  addGift,
  asNewVisitor,
  field,
  heading,
  main,
  openCheckout,
  overflow,
  placeOrder,
  ready,
  typed,
} from './ordering';
import { logInAsAdmin, lookAround } from './staff';

test.beforeEach(async ({ context }) => asNewVisitor(context));

const LANGUAGES = ['en', 'ar'] as const;
type Lang = (typeof LANGUAGES)[number];
const dictionary = (lang: Lang) => getDictionary(lang);

const STRIPE_PAGE = /^http:\/\/localhost:3104\/pay\/cs_test_/;

/** Orders one gift, and gives the order's number. Not paid for. */
async function placeUnpaidOrder(page: Page, lang: Lang = 'en') {
  await addGift(page, 'party-game-cards', lang);
  await openCheckout(page, lang);
  return placeOrder(page);
}

/** Orders one gift and pays on the stand-in for Stripe's page. */
async function placePaidOrder(page: Page, lang: Lang = 'en') {
  const number = await placeUnpaidOrder(page, lang);
  await ready(page);
  await main(page)
    .getByRole('button', { name: /Pay now|ادفع الآن/ })
    .click();
  await expect(page).toHaveURL(STRIPE_PAGE);
  await page.getByRole('button', { name: 'Pay' }).click();
  await expect(main(page)).toContainText(dictionary(lang).paid);
  return number;
}

const button = (page: Page, name: string) => main(page).getByRole('button', { name, exact: true });
const badge = (page: Page, name: string) =>
  main(page).locator('span', { hasText: new RegExp(`^${name}$`) });
const orderPage = (lang: Lang, number: string) => `/${lang}/admin/orders/${number}`;

async function openOrder(page: Page, lang: Lang, number: string) {
  await page.goto(orderPage(lang, number));
  await expect(heading(page)).toHaveText(number);
  await ready(page);
}

for (const lang of LANGUAGES) {
  const text = dictionary(lang);

  test(
    `delivers a paid order, one step at a time, in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      const number = await placePaidOrder(page, lang);
      await logInAsAdmin(page, lang);

      // Found by its number, from the list.
      await page.goto(`/${lang}/admin/orders`);
      await field(page, 'search').fill(number.toLowerCase());
      await main(page).getByRole('button', { name: text.ordersSearchButton }).click();
      await expect(page).toHaveURL(new RegExp(`search=${number.toLowerCase()}`, 'i'));
      await expect(main(page).getByRole('link', { name: number })).toHaveCount(1);
      await expect(main(page)).toContainText(text.adminPaymentStates.paid);
      await main(page).getByRole('link', { name: number }).click();
      await expect(heading(page)).toHaveText(number);
      await ready(page);
      await expect(badge(page, text.orderStatuses.placed)).toBeVisible();

      await button(page, text.advanceButtons.packed).click();
      await expect(badge(page, text.orderStatuses.packed)).toBeVisible();
      await expect(main(page)).toContainText(
        text.orderMoved.replace('{status}', text.orderStatuses.packed),
      );
      await button(page, text.advanceButtons.shipped).click();
      await expect(badge(page, text.orderStatuses.shipped)).toBeVisible();
      await button(page, text.advanceButtons.delivered).click();
      await expect(badge(page, text.orderStatuses.delivered)).toBeVisible();

      // Nothing more to do with a delivered order.
      await expect(main(page).getByText(text.cancelOrderSummary, { exact: true })).toHaveCount(0);
      await expect(main(page).getByRole('button', { name: /Mark|تحديد/ })).toHaveCount(0);
      // And the shopper's own page shows it.
      await page.goto(`/${lang}/orders/${number}`);
      await expect(main(page)).toContainText(text.orderProgress.delivered);
      await expect(main(page)).toContainText(text.paid);
    },
  );

  test(`cancels a paid order and refunds it in /${lang}`, async ({ page }) => {
    const number = await placePaidOrder(page, lang);
    await logInAsAdmin(page, lang);
    await openOrder(page, lang, number);

    // Asked first: the button is inside a block that has to be opened.
    await expect(button(page, text.cancelConfirm)).toBeHidden();
    await main(page).getByText(text.cancelOrderSummary, { exact: true }).click();
    await expect(main(page)).toContainText(/AED\s45|د\.إ/);
    await button(page, text.cancelConfirm).click();

    await expect(main(page)).toContainText(text.orderCancelledResult.refunded);
    await expect(badge(page, text.orderStatuses.cancelled)).toBeVisible();
    await expect(badge(page, text.adminPaymentStates.refunded)).toBeVisible();
    await expect(main(page).getByText(text.cancelOrderSummary, { exact: true })).toHaveCount(0);
    // The shopper is told it was cancelled and refunded, not that the payment came late.
    await page.goto(`/${lang}/orders/${number}`);
    await expect(main(page)).toContainText(text.refunded);
  });
}

test('does not pack an unpaid order, but cancels it', async ({ page }) => {
  const text = dictionary('en');
  const number = await placeUnpaidOrder(page);
  await logInAsAdmin(page);
  await openOrder(page, 'en', number);

  await expect(main(page)).toContainText(text.waitingForPayment);
  await expect(main(page).getByRole('button', { name: /^Mark as/ })).toHaveCount(0);
  await main(page).getByText(text.cancelOrderSummary, { exact: true }).click();
  await button(page, text.cancelConfirm).click();

  await expect(main(page)).toContainText(text.orderCancelledResult.none);
  await expect(badge(page, text.orderStatuses.cancelled)).toBeVisible();
  await page.goto(`/en/orders/${number}`);
  await expect(main(page)).toContainText(text.orderCancelled);
});

test('shows an order that changed in another tab instead of moving it twice', async ({
  page,
  context,
}) => {
  const text = dictionary('en');
  const number = await placePaidOrder(page);
  await logInAsAdmin(page);
  const stale = await context.newPage();
  await openOrder(stale, 'en', number);
  await openOrder(page, 'en', number);
  await button(page, text.advanceButtons.packed).click();
  await expect(badge(page, text.orderStatuses.packed)).toBeVisible();

  // The other tab still shows the order as placed.
  await button(stale, text.advanceButtons.packed).click();

  await expect(main(stale)).toContainText(text.adminOrderErrors.ORDER_CHANGED);
  await expect(badge(stale, text.orderStatuses.packed)).toBeVisible();
  await expect(badge(stale, text.orderStatuses.shipped)).toHaveCount(0);
});

test('can be used with the keyboard', async ({ page }) => {
  const text = dictionary('en');
  const number = await placePaidOrder(page);
  await logInAsAdmin(page);
  await openOrder(page, 'en', number);

  await button(page, text.advanceButtons.packed).focus();
  await page.keyboard.press('Enter');
  await expect(badge(page, text.orderStatuses.packed)).toBeVisible();

  // The cancel block opens with a key, and its button can then be reached.
  await main(page).getByText(text.cancelOrderSummary, { exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(button(page, text.cancelConfirm)).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(button(page, text.cancelConfirm)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(badge(page, text.orderStatuses.cancelled)).toBeVisible();
});

test('filters the list, and says when nothing matches', async ({ page }) => {
  const text = dictionary('en');
  const number = await placePaidOrder(page);
  await logInAsAdmin(page);

  await page.goto(`/en/admin/orders?search=${number}`);
  await expect(main(page).getByRole('link', { name: number })).toHaveCount(1);
  await main(page)
    .getByRole('navigation', { name: text.ordersFilterLabel })
    .getByRole('link', { name: text.orderStatuses.packed })
    .click();
  await expect(page).toHaveURL(/status=packed/);
  await expect(page).toHaveURL(new RegExp(`search=${number}`));
  await expect(main(page)).toContainText(text.ordersNoMatch);
  await expect(main(page).getByRole('link', { name: number })).toHaveCount(0);

  await page.goto('/en/admin/orders?search=%25');
  await expect(main(page)).toContainText(text.ordersNoMatch);
  await page.goto('/en/admin/orders?status=attention&page=9999');
  await expect(main(page)).toContainText(text.ordersNoMatch);
});

test('asks someone whose session has ended to log in again', async ({ page, context, baseURL }) => {
  const number = await placeUnpaidOrder(page);
  await context.addCookies([{ name: 'farha_staff', value: 'a'.repeat(43), url: baseURL ?? '' }]);

  await page.goto('/en/admin/orders');
  await expect(page).toHaveURL(/\/en\/admin\/login$/);
  await page.goto(orderPage('en', number));
  await expect(page).toHaveURL(/\/en\/admin\/login$/);
});

test('says an order does not exist', async ({ page }) => {
  await logInAsAdmin(page);

  await page.goto('/en/admin/orders/FR-0000000000');

  await expect(heading(page)).toHaveText(dictionary('en').orderNotFoundTitle);
  await page.goto('/en/admin/orders/not-a-number');
  await expect(heading(page)).toHaveText(dictionary('en').orderNotFoundTitle);
});

for (const lang of LANGUAGES) {
  const text = dictionary(lang);

  test(`shows the demo masked orders without buttons in /${lang}`, async ({ page }) => {
    const number = await placeUnpaidOrder(page, lang);
    await lookAround(page, lang);

    await page.goto(`/${lang}/admin/orders?search=${number}`);
    await expect(main(page).getByRole('link', { name: number })).toHaveCount(1);
    await expect(main(page)).toContainText('T•••');
    await expect(main(page)).not.toContainText(typed.senderName);
    await main(page).getByRole('link', { name: number }).click();
    await expect(heading(page)).toHaveText(number);

    await expect(main(page)).toContainText(text.demoMasking);
    await expect(main(page)).toContainText(text.hiddenInDemo);
    for (const real of [
      typed.senderName,
      typed.senderEmail,
      typed.recipientName,
      typed.address,
      'Test',
    ]) {
      await expect(page.locator('body')).not.toContainText(real);
    }
    await expect(main(page)).toContainText('s•••');
    // Nothing to press but logging out.
    await expect(main(page).getByRole('button')).toHaveCount(1);
    await expect(main(page).getByText(text.cancelOrderSummary, { exact: true })).toHaveCount(0);
    await expect(main(page)).toContainText(text.demoActionsNote);
  });

  test(
    `fits a 320px screen in the order pages in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      const number = await placePaidOrder(page, lang);
      await logInAsAdmin(page, lang);

      await page.goto(`/${lang}/admin/orders`);
      await expect(heading(page)).toHaveText(text.adminOrders);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await openOrder(page, lang, number);
      await main(page).getByText(text.cancelOrderSummary, { exact: true }).click();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    },
  );
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const lang of LANGUAGES) {
    test(`moves an order on, and cancels another, in /${lang}`, async ({ page }) => {
      const text = dictionary(lang);
      // Ordering and paying need scripts; the dashboard is then used without them.
      const moving = await placeOrderWithScripts(page, lang);
      const cancelling = await placeOrderWithScripts(page, lang);
      await logInAsAdmin(page, lang, { scripts: false });

      await page.goto(orderPage(lang, moving));
      await button(page, text.advanceButtons.packed).click();
      await expect(badge(page, text.orderStatuses.packed)).toBeVisible();
      await expect(main(page)).toContainText(
        text.orderMoved.replace('{status}', text.orderStatuses.packed),
      );

      await page.goto(orderPage(lang, cancelling));
      await main(page).getByText(text.cancelOrderSummary, { exact: true }).click();
      await button(page, text.cancelConfirm).click();
      await expect(badge(page, text.orderStatuses.cancelled)).toBeVisible();
      await expect(main(page)).toContainText(text.orderCancelledResult.refunded);
    });
  }
});

/** Orders and pays with scripts on, in the page that is about to turn them off. */
async function placeOrderWithScripts(page: Page, lang: Lang) {
  const scripted = await page.context().browser()?.newContext({ javaScriptEnabled: true });
  if (!scripted) throw new Error('No browser to order with');
  try {
    await asNewVisitor(scripted);
    const shopper = await scripted.newPage();
    return await placePaidOrder(shopper, lang);
  } finally {
    await scripted.close();
  }
}
