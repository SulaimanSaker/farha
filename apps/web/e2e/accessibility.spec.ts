// Automated accessibility checks and the tab title of every page, in both languages. The
// checks find only part of what can go wrong: keyboard use, focus and right to left have
// tests of their own.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { getDictionary } from '../src/i18n/dictionaries';
import {
  addGift,
  asNewVisitor,
  field,
  fieldError,
  heading,
  main,
  openCheckout,
  placeButton,
  placeOrder,
  ready,
  said,
  typed,
} from './ordering';
import { logInAsAdmin, lookAround } from './staff';

test.beforeEach(async ({ context }) => asNewVisitor(context));

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

// Bought by no other test, so that these never sell out another's gift.
const BOUGHT = 'date-selection-box';
// Written out, so that a "not found" page cannot pass for the gift's own.
const MUG = { en: 'Hand-painted mug', ar: 'كوب مرسوم يدوياً' };

/** Soft, so that one run shows every page that fails. */
async function check(page: Page, title: string) {
  await expect.soft(page, page.url()).toHaveTitle(title);
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
  const found = violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`,
  );
  expect.soft(found, page.url()).toEqual([]);
}

// The automated checks do not look at focus rings, and the usual grape one is faint on plum.
test('the focus ring shows on the dark footer', async ({ page }) => {
  await page.goto('/en');
  const links = page.getByRole('contentinfo').getByRole('link');
  await expect(links).toHaveCount(2);

  for (const link of await links.all()) {
    await link.focus();
    await expect(link).toHaveCSS('outline-style', 'solid');
    await expect(link).toHaveCSS('outline-color', 'rgb(255, 201, 60)');
  }
});

for (const lang of ['en', 'ar'] as const) {
  const text = getDictionary(lang);
  const titled = (name: string) => `${name} · ${text.brand}`;
  const open = async (page: Page, path: string, title: string) => {
    await page.goto(`/${lang}${path}`);
    await expect(heading(page)).toBeVisible();
    await check(page, title);
  };
  const openMug = async (page: Page, path: string) => {
    await page.goto(`/${lang}${path}/hand-painted-mug`);
    await expect(heading(page)).toHaveText(MUG[lang]);
    await check(page, titled(MUG[lang]));
  };
  const order = async (page: Page) => {
    await addGift(page, BOUGHT, lang);
    await openCheckout(page, lang);
    return placeOrder(page);
  };

  test(`the shop's pages pass the checks in /${lang}`, { tag: '@phone' }, async ({ page }) => {
    test.slow();

    await open(page, '', text.siteTitle);
    await open(page, '/shop', titled(text.shopTitle));
    await open(page, '/shop?q=nothing-is-called-this', titled(text.shopTitle));
    await openMug(page, '/products');
    await open(page, '/track', titled(text.trackTitle));
    await open(page, '/no-such-page', titled(text.notFoundTitle));
    await open(page, '/gift-box', titled(text.giftBox));

    await addGift(page, BOUGHT, lang);
    await open(page, '/gift-box', titled(text.giftBox));

    await openCheckout(page, lang);
    await check(page, titled(text.checkoutTitle));
    // With every field refused, so that the messages are checked too.
    await placeButton(page).click();
    await expect(fieldError(page, 'senderName')).toBeVisible();
    await check(page, titled(text.checkoutTitle));

    const number = await placeOrder(page);
    await expect(heading(page)).toBeVisible();
    await check(page, titled(text.orderTitle));

    await page.goto(`/${lang}/track`);
    await ready(page);
    await field(page, 'number').fill('FR-0000000000');
    await field(page, 'email').fill(typed.senderEmail);
    await main(page).locator('form button[type=submit]').click();
    await expect(said(page)).toBeVisible();
    await check(page, titled(text.trackTitle));
    await field(page, 'number').fill(number);
    await main(page).locator('form button[type=submit]').click();
    await expect(main(page).locator('section[aria-labelledby=found]')).toBeVisible();
    await check(page, titled(text.trackTitle));
  });

  test(`Farfoor's page passes the checks in /${lang}`, { tag: '@phone' }, async ({ page }) => {
    await open(page, '/farfoor', titled(text.farfoorTitle));
    await ready(page);
    // With the message refused, then with an answer and its gifts.
    await main(page).getByRole('button', { name: text.farfoorSend }).click();
    await expect(fieldError(page, 'message')).toBeVisible();
    await check(page, titled(text.farfoorTitle));
    await field(page, 'message').fill('A gift');
    await main(page).getByRole('button', { name: text.farfoorSend }).click();
    await expect(main(page).getByRole('list', { name: text.farfoorGifts })).toBeVisible();
    await check(page, titled(text.farfoorTitle));

    // A gift's page with Farfoor's card message.
    await page.goto(`/${lang}/products/hand-painted-mug`);
    await ready(page);
    await main(page).getByRole('button', { name: text.cardAsk }).click();
    await expect(main(page).getByRole('figure', { name: text.cardSuggestion })).toBeVisible();
    await check(page, titled(MUG[lang]));
  });

  // The demo's pages are not the admin's: text in place of forms, and details hidden.
  for (const [who, enter] of [
    ['an admin', logInAsAdmin],
    ['the demo', lookAround],
  ] as const) {
    test(
      `the dashboard's pages pass the checks for ${who} in /${lang}`,
      { tag: '@phone' },
      async ({ page }) => {
        test.slow();
        const number = await order(page);
        // Paid, so that the overview has sales and best sellers to check.
        await ready(page);
        await main(page)
          .getByRole('button', { name: /Pay now|ادفع الآن/ })
          .click();
        await page.getByRole('button', { name: 'Pay' }).click();
        await expect(main(page)).toContainText(text.paid);

        await open(page, '/admin/login', titled(text.staffLoginTitle));
        await enter(page, lang);
        await expect(main(page)).toContainText(text.topGiftsTitle);
        await check(page, titled(text.adminOverview));
        await open(page, '/admin/orders', titled(text.adminOrders));
        await open(page, '/admin/orders?page=999', titled(text.adminOrders));
        await expect(main(page)).toContainText(text.ordersPageEmpty);
        await open(page, `/admin/orders/${number}`, titled(number));
        await open(page, '/admin/orders/FR-0000000000', titled(text.orderNotFoundTitle));
        await open(page, '/admin/products', titled(text.adminProducts));
        await openMug(page, '/admin/products');
        await open(page, '/admin/products/no-such-product', titled(text.productNotFoundTitle));
        await open(page, '/admin/products/new', titled(text.addProductTitle));
      },
    );
  }
}
