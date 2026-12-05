// Paying, with a stand-in for Stripe's page that exists only in test code
// (apps/api/test/e2e-stripe.mjs). No test reaches the real one.
import { expect, type Page, test } from '@playwright/test';
import { addGift, asNewVisitor, main, openCheckout, overflow, placeOrder, ready } from './ordering';

test.beforeEach(async ({ context }) => asNewVisitor(context));

const STRIPE_PAGE = /^http:\/\/localhost:3104\/pay\/cs_test_/;

const text = {
  en: {
    pay: 'Pay now',
    paid: 'We received your payment.',
    notPaid: 'You have not paid yet.',
  },
  ar: {
    pay: 'ادفع الآن',
    paid: 'استلمنا دفعتك.',
    notPaid: 'لم يتم الدفع بعد.',
  },
};
const LANGUAGES = ['en', 'ar'] as const;

const payButton = (page: Page) =>
  main(page).getByRole('button', { name: new RegExp(`${text.en.pay}|${text.ar.pay}`) });

/** Orders one gift and leaves the browser on the order's page. */
async function orderGift(page: Page, lang: 'en' | 'ar' = 'en') {
  await addGift(page, 'sticker-fun-pack', lang);
  await openCheckout(page, lang);
  return placeOrder(page);
}

async function goToStripe(page: Page) {
  await ready(page);
  await payButton(page).click();
  await expect(page).toHaveURL(STRIPE_PAGE);
}

const payOnStripe = (page: Page) => page.getByRole('button', { name: 'Pay' }).click();

const backFrom = (lang: string, number: string, how: 'return' | 'cancelled') =>
  new RegExp(`/${lang}/orders/${number}\\?payment=${how}$`);

for (const lang of LANGUAGES) {
  test(`pays an order in /${lang}`, { tag: '@phone' }, async ({ page }) => {
    const number = await orderGift(page, lang);
    await expect(main(page)).toContainText('4242 4242 4242 4242');
    await goToStripe(page);
    // The order's own price, not one from the browser.
    await expect(page.locator('body')).toContainText('2500 aed');

    await payOnStripe(page);

    await expect(page).toHaveURL(backFrom(lang, number, 'return'));
    await expect(main(page)).toContainText(text[lang].paid);
    await expect(payButton(page)).toHaveCount(0);
    await expect(main(page)).not.toContainText('4242');
    await page.goto(`/${lang}/orders/${number}`);
    await expect(main(page)).toContainText(text[lang].paid);
  });
}

test('keeps what happened when the language is changed on the way back', async ({ page }) => {
  const number = await orderGift(page);
  await goToStripe(page);
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(main(page)).toContainText(text.en.notPaid);

  await page.getByRole('link', { name: 'عربي' }).click();

  await expect(page).toHaveURL(backFrom('ar', number, 'cancelled'));
  await expect(main(page)).toContainText(text.ar.notPaid);
});

test('can give up, and then pay on the same page', async ({ page }) => {
  const number = await orderGift(page);
  await goToStripe(page);
  const first = page.url();

  await page.getByRole('link', { name: 'Back' }).click();

  await expect(page).toHaveURL(backFrom('en', number, 'cancelled'));
  await expect(main(page)).toContainText(text.en.notPaid);
  await goToStripe(page);
  expect(page.url()).toBe(first);
  await payOnStripe(page);
  await expect(main(page)).toContainText(text.en.paid);
});

// Chrome loads the page afresh here, as it is never kept in the back/forward cache.
test('can press again after going back with the browser', async ({ page }) => {
  await orderGift(page);
  await goToStripe(page);

  await page.goBack();

  await expect(payButton(page)).toHaveText(text.en.pay);
  await goToStripe(page);
});

test('shows an order paid in another tab instead of paying it twice', async ({ page, context }) => {
  await orderGift(page);
  const stale = await context.newPage();
  await stale.goto(page.url());
  await ready(stale);
  await goToStripe(page);
  await payOnStripe(page);
  await expect(main(page)).toContainText(text.en.paid);

  await payButton(stale).click();

  await expect(main(stale)).toContainText(text.en.paid);
  await expect(payButton(stale)).toHaveCount(0);
});

test('can be paid with the keyboard', async ({ page }) => {
  await orderGift(page);
  await ready(page);
  for (let presses = 0; presses < 20; presses += 1) {
    await page.keyboard.press('Tab');
    if (await payButton(page).evaluate((button) => button === document.activeElement)) break;
  }
  await expect(payButton(page)).toBeFocused();

  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(STRIPE_PAGE);
});

for (const lang of LANGUAGES) {
  test(`fits a 320px screen through paying in /${lang}`, { tag: '@phone' }, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await orderGift(page, lang);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await goToStripe(page);

    await payOnStripe(page);

    await expect(main(page)).toContainText(text[lang].paid);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const lang of LANGUAGES) {
    test(`pays in /${lang}`, async ({ page }) => {
      await addGift(page, 'sticker-fun-pack', lang);
      await page.goto(`/${lang}/checkout`);
      const number = await placeOrder(page);

      await payButton(page).click();
      await expect(page).toHaveURL(STRIPE_PAGE);
      await payOnStripe(page);

      await expect(page).toHaveURL(backFrom(lang, number, 'return'));
      await expect(main(page)).toContainText(text[lang].paid);
    });
  }
});
