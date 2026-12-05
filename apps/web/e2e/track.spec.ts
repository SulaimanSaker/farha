// Finding an order again: by number and email, and the browser's own last order.
import { expect, type Page, test } from '@playwright/test';
import {
  addGift,
  asNewVisitor,
  field,
  fieldError,
  heading,
  main,
  openCheckout,
  overflow,
  placeButton,
  fill,
  placeOrder,
  ready,
  said,
  typed,
} from './ordering';

test.beforeEach(async ({ context }) => asNewVisitor(context));

const text = {
  en: {
    footer: 'Track your order',
    placed: 'Status:Placed',
    unpaid: 'Payment:Not paid',
    notFound: 'We could not find an order',
    last: 'View your last order',
  },
  ar: {
    footer: 'تتبّع طلبك',
    placed: 'حالة الطلب:تم تقديمه',
    unpaid: 'الدفع:غير مدفوع',
    notFound: 'لم نعثر على طلب',
    last: 'اعرض طلبك الأخير',
  },
};
const LANGUAGES = ['en', 'ar'] as const;

const findButton = (page: Page) => main(page).locator('form button[type=submit]');
const found = (page: Page) => main(page).locator('section[aria-labelledby=found]');

/** Orders one gift, and gives the order's number. */
async function orderGift(page: Page, lang = 'en') {
  await addGift(page, 'sticker-fun-pack', lang);
  await openCheckout(page, lang);
  return placeOrder(page);
}

async function search(page: Page, number: string, email = typed.senderEmail) {
  await field(page, 'number').fill(number);
  await field(page, 'email').fill(email);
  await findButton(page).click();
}

for (const lang of LANGUAGES) {
  test(`finds an order from the footer in /${lang}`, { tag: '@phone' }, async ({ page }) => {
    const number = await orderGift(page, lang);
    await page.goto(`/${lang}`);
    await page.getByRole('contentinfo').getByRole('link', { name: text[lang].footer }).click();
    await expect(page).toHaveURL(new RegExp(`/${lang}/track$`));
    await ready(page);

    await search(page, number.toLowerCase());

    await expect(found(page)).toContainText(number);
    await expect(found(page).locator('dl')).toContainText(text[lang].placed);
    await expect(found(page).locator('dl')).toContainText(text[lang].unpaid);
    await expect(found(page).getByRole('listitem')).toHaveCount(1);
    // Neither value is in the address, and there is nothing to pay with.
    await expect(page).toHaveURL(new RegExp(`/${lang}/track$`));
    await expect(found(page).getByRole('button')).toHaveCount(0);
    for (const value of [typed.recipientName, typed.address]) {
      await expect(main(page)).not.toContainText(value);
    }
  });
}

test('finds an order from another browser, and shows that it was paid', async ({
  page,
  browser,
  baseURL,
}) => {
  const number = await orderGift(page);
  await ready(page);
  await main(page).getByRole('button', { name: 'Pay now' }).click();
  await page.getByRole('button', { name: 'Pay' }).click();
  await expect(main(page)).toContainText('We received your payment.');
  const other = await browser.newContext({ baseURL });
  await asNewVisitor(other);
  const stranger = await other.newPage();
  await stranger.goto('/en/track');
  await ready(stranger);

  await search(stranger, number);

  await expect(found(stranger).locator('dl')).toContainText('Payment:Paid');
  await expect(found(stranger).getByRole('heading')).toBeFocused();
  await other.close();
});

test('answers a wrong email and a wrong number alike', async ({ page }) => {
  const number = await orderGift(page);
  await page.goto('/en/track');
  await ready(page);

  await search(page, number, 'someone@example.com');
  await expect(said(page)).toContainText(text.en.notFound);
  const first = await said(page).textContent();
  await search(page, 'FR-0000000000');

  await expect(said(page)).toHaveText(first ?? '');
  await expect(found(page)).toHaveCount(0);
  await expect(field(page, 'number')).toHaveValue('FR-0000000000');
});

test('says which field is empty, and takes the keyboard there', async ({ page }) => {
  await page.goto('/en/track');
  await ready(page);
  await field(page, 'number').fill('FR-0000000000');

  await findButton(page).click();

  await expect(fieldError(page, 'email')).toHaveText('Enter the email you ordered with.');
  await expect(fieldError(page, 'number')).toHaveCount(0);
  await expect(field(page, 'email')).toBeFocused();
});

test('can be used with the keyboard', async ({ page }) => {
  const number = await orderGift(page);
  await page.goto('/en/track');
  await ready(page);
  await field(page, 'number').focus();
  await page.keyboard.type(number);
  await page.keyboard.press('Tab');
  await page.keyboard.type(typed.senderEmail);
  await page.keyboard.press('Tab');
  await expect(findButton(page)).toBeFocused();

  await page.keyboard.press('Enter');

  await expect(found(page)).toContainText(number);
});

for (const lang of LANGUAGES) {
  test(`fits a 320px screen through tracking in /${lang}`, { tag: '@phone' }, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const number = await orderGift(page, lang);
    await page.goto(`/${lang}/track`);
    await ready(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await search(page, number);

    await expect(found(page)).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test('offers the last order after a checkout that got no answer', async ({ page }) => {
  await addGift(page, 'sticker-fun-pack');
  await openCheckout(page);
  await fill(page);
  // The order reaches the shop; its answer is lost on the way back.
  let lost = 0;
  await page.route('**/en/checkout', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch({ maxRedirects: 0 });
    lost += 1;
    return route.abort();
  });
  await placeButton(page).click();
  await expect.poll(() => lost).toBe(1);

  await page.goto('/en/gift-box');
  await expect(main(page)).toContainText('Your gift box is empty.');
  await main(page).getByRole('link', { name: text.en.last }).click();

  await expect(heading(page)).toHaveText('Thank you for your order');
  await expect(main(page)).toContainText('Sticker fun pack');
});

for (const lang of LANGUAGES) {
  test(`offers the last order only to its browser in /${lang}`, async ({
    page,
    browser,
    baseURL,
  }) => {
    const number = await orderGift(page, lang);
    for (const path of ['gift-box', 'checkout']) {
      await page.goto(`/${lang}/${path}`);
      await expect(main(page).getByRole('link', { name: text[lang].last })).toHaveAttribute(
        'href',
        `/${lang}/orders/${number}`,
      );
    }
    const other = await browser.newContext({ baseURL });
    await asNewVisitor(other);
    const stranger = await other.newPage();
    await stranger.goto(`/${lang}/gift-box`);
    await expect(main(stranger).getByRole('link', { name: text[lang].last })).toHaveCount(0);
    await other.close();
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const lang of LANGUAGES) {
    test(`finds an order in /${lang}`, async ({ page }) => {
      await addGift(page, 'sticker-fun-pack', lang);
      await page.goto(`/${lang}/checkout`);
      const number = await placeOrder(page);
      await page.goto(`/${lang}/track`);

      await search(page, number, 'someone@example.com');
      await expect(main(page)).toContainText(text[lang].notFound);
      await expect(field(page, 'number')).toHaveValue(number);
      await search(page, number);

      await expect(found(page)).toContainText(number);
      await expect(found(page)).toBeInViewport();
      await expect(page).toHaveURL(new RegExp(`/${lang}/track$`));
    });
  }
});
