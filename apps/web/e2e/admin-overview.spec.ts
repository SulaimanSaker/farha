// The overview in the dashboard: its figures, bars and table, its lists, and that a paid
// order shows in it. The tests share a database, so a figure is compared with what it was
// before, and "at least" is what can be said of it.
import { expect, type Page, test } from '@playwright/test';
import { getDictionary } from '../src/i18n/dictionaries';
import {
  addGift,
  asNewVisitor,
  heading,
  main,
  openCheckout,
  overflow,
  placeOrder,
  ready,
} from './ordering';
import { logInAsAdmin, lookAround } from './staff';

test.beforeEach(async ({ context }) => asNewVisitor(context));

const LANGUAGES = ['en', 'ar'] as const;
type Lang = (typeof LANGUAGES)[number];
const dictionary = (lang: Lang) => getDictionary(lang);

const STRIPE_PAGE = /^http:\/\/localhost:3104\/pay\/cs_test_/;
const PRODUCT_PAGE = (lang: Lang) => new RegExp(`/${lang}/admin/products/[a-z0-9-]+$`);

/** Orders one gift and pays on the stand-in for Stripe's page. It costs AED 45. */
async function buyOne(page: Page, lang: Lang) {
  await addGift(page, 'party-game-cards', lang);
  await openCheckout(page, lang);
  await placeOrder(page);
  await ready(page);
  await main(page)
    .getByRole('button', { name: /Pay now|ادفع الآن/ })
    .click();
  await expect(page).toHaveURL(STRIPE_PAGE);
  await page.getByRole('button', { name: 'Pay' }).click();
  await expect(main(page)).toContainText(dictionary(lang).paid);
}

/** The fils in a price written as "AED 1,250.50". */
function fils(price: string): number {
  const [whole = '', decimals = ''] = price.replace(/[^\d.]/g, '').split('.');
  return Number(whole) * 100 + Number(decimals.padEnd(2, '0'));
}

const count = (text: string) => Number(text.replace(/\D/g, ''));

/** The three figures of the page, as numbers. */
async function figures(page: Page, lang: Lang) {
  const text = dictionary(lang);
  const value = async (label: string) =>
    (
      await main(page).locator('dl > div').filter({ hasText: label }).locator('dd').innerText()
    ).trim();
  return {
    sales: fils(await value(text.figureSales)),
    orders: count(await value(text.figureOrders)),
  };
}

const rows = (page: Page) => main(page).locator('table tbody tr');

async function openOverview(page: Page, lang: Lang) {
  await page.goto(`/${lang}/admin`);
  await expect(heading(page)).toHaveText(dictionary(lang).adminOverview);
}

for (const lang of LANGUAGES) {
  const text = dictionary(lang);

  test(
    `shows the figures, the days and the lists in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      await logInAsAdmin(page, lang);

      await openOverview(page, lang);

      for (const label of [text.figureSales, text.figureOrders, text.figureAverage]) {
        await expect(main(page).locator('dl dt', { hasText: label })).toBeVisible();
      }
      await expect(main(page).getByRole('heading', { name: text.salesByDayTitle })).toBeVisible();
      await expect(rows(page)).toHaveCount(7);
      await expect(main(page).getByRole('heading', { name: text.topGiftsTitle })).toBeVisible();
      await expect(main(page).getByRole('heading', { name: text.runningLowTitle })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    },
  );

  test(`shows a paid order in the figures and the days in /${lang}`, async ({ page }) => {
    await logInAsAdmin(page, lang);
    await openOverview(page, lang);
    const before = await figures(page, lang);

    await buyOne(page, lang);
    await openOverview(page, lang);
    const after = await figures(page, lang);

    // Other tests order at the same time, so at least this order's AED 45 and one more order.
    expect(after.sales - before.sales).toBeGreaterThanOrEqual(45_00);
    expect(after.orders - before.orders).toBeGreaterThanOrEqual(1);
    // Today is the last row, and it holds the order.
    const today = rows(page).last();
    expect(count(await today.locator('td').first().innerText())).toBeGreaterThanOrEqual(1);
    // The table adds up to the figures above it.
    const total = main(page).locator('table tfoot tr');
    expect(fils(await total.locator('td').last().innerText())).toBe(after.sales);
    expect(count(await total.locator('td').first().innerText())).toBe(after.orders);
  });

  test(`leads from the lists to the products in /${lang}`, async ({ page }) => {
    await logInAsAdmin(page, lang);
    await buyOne(page, lang);
    await openOverview(page, lang);

    const best = main(page).locator('section[aria-labelledby="top-gifts"] a').first();
    await expect(best).toBeVisible();
    await best.click();

    await expect(page).toHaveURL(PRODUCT_PAGE(lang));
    await expect(heading(page)).not.toHaveText(dictionary(lang).productNotFoundTitle);
  });

  test(`can be used with the keyboard in /${lang}`, async ({ page }) => {
    await logInAsAdmin(page, lang);
    await buyOne(page, lang);
    await openOverview(page, lang);

    await main(page).locator('section[aria-labelledby="top-gifts"] a').first().focus();
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(PRODUCT_PAGE(lang));
  });

  test(`runs the days with the page and keeps the labels apart in /${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await logInAsAdmin(page, lang);
    await buyOne(page, lang);
    await openOverview(page, lang);

    const columns = main(page).locator('[data-day]');
    await expect(columns).toHaveCount(7);
    const boxes = await columns.evaluateAll((nodes) =>
      nodes.map((node) => {
        const label = node.lastElementChild ?? node;
        const { left, right } = label.getBoundingClientRect();
        return { left, right, overflows: label.scrollWidth > label.clientWidth };
      }),
    );
    // The oldest day comes first: on the left in English, on the right in Arabic.
    const oldest = boxes[0]?.left ?? 0;
    const newest = boxes[6]?.left ?? 0;
    expect(lang === 'ar' ? oldest > newest : oldest < newest).toBe(true);
    // Each label stays inside its own column, so that no two run into each other.
    expect(boxes.every((box) => !box.overflows)).toBe(true);
    const byPlace = [...boxes].sort((a, b) => a.left - b.left);
    for (let index = 1; index < byPlace.length; index += 1) {
      expect((byPlace[index]?.left ?? 0) + 0.5).toBeGreaterThanOrEqual(
        byPlace[index - 1]?.right ?? 0,
      );
    }
  });

  test(`shows the demo the same overview, with nothing to press, in /${lang}`, async ({ page }) => {
    await lookAround(page, lang);

    await openOverview(page, lang);

    await expect(rows(page)).toHaveCount(7);
    await expect(main(page).getByRole('heading', { name: text.topGiftsTitle })).toBeVisible();
    // Only logging out.
    await expect(main(page).getByRole('button')).toHaveCount(1);
  });

  test(`fits a 320px screen in /${lang}`, { tag: '@phone' }, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await logInAsAdmin(page, lang);

    await openOverview(page, lang);

    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await expect(rows(page)).toHaveCount(7);
    // The table fits its box, so that no figure has to be scrolled to.
    const hidden = await main(page)
      .locator('table')
      .evaluate((table) => {
        const box = table.parentElement ?? table;
        return box.scrollWidth - box.clientWidth;
      });
    expect(hidden).toBeLessThanOrEqual(0);
  });
}

test('asks someone whose session has ended to log in again', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'farha_staff', value: 'a'.repeat(43), url: baseURL ?? '' }]);

  await page.goto('/en/admin');

  await expect(page).toHaveURL(/\/en\/admin\/login$/);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const lang of LANGUAGES) {
    test(`shows the overview in /${lang}`, async ({ page }) => {
      await logInAsAdmin(page, lang, { scripts: false });

      await openOverview(page, lang);

      await expect(rows(page)).toHaveCount(7);
      await expect(main(page).locator('dl dt')).toHaveCount(3);
    });
  }
});
