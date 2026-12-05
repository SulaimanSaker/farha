// Checking out takes stock, so these order gifts that no other test counts on.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

/** An address of its own, so that tests do not share the checkout limit. */
const asNewVisitor = (context: BrowserContext) => {
  const part = () => 1 + Math.floor(Math.random() * 250);
  return context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${part()}.${part()}.${part()}` });
};

test.beforeEach(async ({ context }) => asNewVisitor(context));

const main = (page: Page) => page.getByRole('main');
const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const field = (page: Page, id: string) => page.locator(`#${id}`);
const fieldError = (page: Page, id: string) => page.locator(`#${id}-error`);
const placeButton = (page: Page) => main(page).locator('form button[type=submit]');
const said = (page: Page) => main(page).getByRole('alert').filter({ hasText: /./ });
const boxLink = (page: Page) =>
  page.getByRole('banner').getByRole('link', { name: /Gift box|صندوق الهدايا/ });

const typed = {
  senderName: 'Test Sender',
  senderEmail: 'sender@example.com',
  recipientName: 'Test Recipient',
  address: 'Building 1, Test Street',
};

/** Waits until React has taken over the form, so that it is not sent the plain way. */
async function ready(page: Page) {
  await page.waitForFunction(() =>
    Object.keys(document.querySelector('main form button') ?? {}).some((key) =>
      key.startsWith('__reactProps'),
    ),
  );
}

/** Adds the product page's gift as it is first shown, with a quantity if given. */
async function addGift(page: Page, slug: string, lang = 'en', quantity?: string) {
  await page.goto(`/${lang}/products/${slug}`);
  if (quantity) await main(page).locator('select[name=quantity]').selectOption(quantity);
  await main(page).locator('form button').click();
  await expect(main(page).locator('form [role=status]')).toContainText(/Added|أُضيفت/);
}

async function openCheckout(page: Page, lang = 'en') {
  await page.goto(`/${lang}/checkout`);
  await ready(page);
}

async function fill(page: Page) {
  for (const [id, value] of Object.entries(typed)) await field(page, id).fill(value);
  await field(page, 'emirate').selectOption('dubai');
}

const ORDER_URL = /\/(en|ar)\/orders\/FR-[0-9A-Z]{10}$/;

/** Fills and sends the form, and gives the number of the order. */
async function placeOrder(page: Page) {
  await fill(page);
  await placeButton(page).click();
  await expect(page).toHaveURL(ORDER_URL);
  return page.url().split('/').at(-1) ?? '';
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('goes from the gift box to a placed order', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/en/products/gratitude-journal');
  await page.getByRole('radio', { name: /Ribbon box/ }).check();
  await page.getByLabel('Your card message').fill('Well done!');
  await main(page).locator('select[name=quantity]').selectOption('2');
  await main(page).locator('form button').click();
  await expect(main(page).locator('form [role=status]')).toContainText('Added');
  await page.goto('/en/gift-box');

  await main(page).getByRole('link', { name: 'Go to checkout' }).click();

  await expect(page).toHaveURL(/\/en\/checkout$/);
  await expect(page).toHaveTitle('Checkout · Farha');
  await expect(main(page)).toContainText('Please do not enter real names');
  await expect(main(page)).toContainText('Gratitude journal');
  await expect(main(page)).toContainText('Card message: Well done!');
  // (55 + 25) × 2
  await expect(main(page)).toContainText(/Total: AED\s160/);
  await ready(page);

  const number = await placeOrder(page);

  await expect(heading(page)).toHaveText('Thank you for your order');
  await expect(main(page)).toContainText(`Order number: ${number}`);
  await expect(main(page)).toContainText(/held until \d{1,2}:\d{2}\s[AP]M, UAE time/);
  await expect(main(page)).toContainText('Payment is not available yet');
  await expect(main(page)).toContainText(/Total: AED\s160/);
  // Nothing typed is shown again.
  for (const value of Object.values(typed)) await expect(main(page)).not.toContainText(value);
  await expect(boxLink(page)).toHaveAccessibleName('Gift box');

  await page.reload();
  await expect(main(page)).toContainText(number);
  await page.getByRole('link', { name: 'عربي' }).click();
  await expect(page).toHaveURL(new RegExp(`/ar/orders/${number}$`));
  await expect(heading(page)).toHaveText('شكراً لطلبك');
  await expect(main(page)).toContainText('دفتر الامتنان');

  await page.goto('/en/gift-box');
  await expect(main(page)).toContainText('Your gift box is empty.');
});

test('places an order in Arabic', async ({ page }) => {
  await addGift(page, 'sticker-fun-pack', 'ar');
  await openCheckout(page, 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(heading(page)).toHaveText('إتمام الطلب');

  await placeButton(page).click();
  await expect(fieldError(page, 'senderName')).toHaveText('أدخل اسمك.');
  await expect(said(page)).toHaveText('يرجى التحقق من الحقول المشار إليها.');

  await placeOrder(page);

  await expect(page).toHaveURL(/\/ar\/orders\//);
  await expect(main(page)).toContainText('هداياك محجوزة حتى الساعة');
  await expect(main(page)).toContainText('بتوقيت الإمارات');
});

test('says what is wrong next to each field, and keeps what was typed', async ({ page }) => {
  await addGift(page, 'sticker-fun-pack');
  await openCheckout(page);
  await field(page, 'senderName').fill(typed.senderName);
  await field(page, 'senderEmail').fill('not an email');
  await field(page, 'address').fill(typed.address);

  await placeButton(page).click();

  await expect(fieldError(page, 'senderEmail')).toHaveText('Enter a valid email address.');
  await expect(fieldError(page, 'recipientName')).toBeVisible();
  await expect(fieldError(page, 'emirate')).toHaveText('Choose an emirate.');
  await expect(fieldError(page, 'senderName')).toHaveCount(0);
  await expect(fieldError(page, 'address')).toHaveCount(0);
  // The first field that was refused.
  await expect(field(page, 'senderEmail')).toBeFocused();
  await expect(field(page, 'senderEmail')).toHaveAttribute('aria-invalid', 'true');
  await expect(field(page, 'senderEmail')).toHaveAccessibleDescription(
    'Enter a valid email address.',
  );
  await expect(field(page, 'senderName')).toHaveValue(typed.senderName);
  await expect(field(page, 'senderEmail')).toHaveValue('not an email');
  await expect(field(page, 'address')).toHaveValue(typed.address);
});

test('can be filled and sent with the keyboard', async ({ page }) => {
  await addGift(page, 'sticker-fun-pack');
  await openCheckout(page);
  await field(page, 'senderName').focus();
  for (const value of [typed.senderName, typed.senderEmail, typed.recipientName]) {
    await page.keyboard.type(value);
    await page.keyboard.press('Tab');
  }
  await expect(field(page, 'emirate')).toBeFocused();
  // Typing a name chooses it in a list.
  await page.keyboard.type('Sharjah');
  await page.keyboard.press('Tab');
  await page.keyboard.type(typed.address);
  await page.keyboard.press('Tab');
  await expect(placeButton(page)).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(ORDER_URL);
});

test('asks again when the total is not the one that was shown', async ({ page }) => {
  await addGift(page, 'sticker-fun-pack');
  await openCheckout(page);
  // As if the price had changed since the page was drawn.
  await page.locator('input[name=expectedTotalFils]').evaluate((input) => {
    (input as HTMLInputElement).value = '1';
  });
  await fill(page);

  await placeButton(page).click();

  await expect(said(page)).toContainText('The total has changed.');
  await expect(said(page)).toContainText(/Total: AED\s25/);
  await expect(page.locator('input[name=expectedTotalFils]')).toHaveValue('2500');
  await expect(field(page, 'address')).toHaveValue(typed.address);
  await placeButton(page).click();
  await expect(page).toHaveURL(ORDER_URL);
});

test('says which gift can no longer be had, when someone else took it', async ({
  page,
  browser,
  baseURL,
}) => {
  // All four of these there are.
  await addGift(page, 'puzzle-night-kit', 'en', '4');
  await openCheckout(page);
  const other = await browser.newContext({ baseURL });
  await asNewVisitor(other);
  const theirs = await other.newPage();
  await addGift(theirs, 'puzzle-night-kit', 'en', '4');
  await openCheckout(theirs);
  await placeOrder(theirs);
  await other.close();
  await fill(page);

  await placeButton(page).click();

  await expect(said(page)).toContainText('can no longer be ordered');
  await expect(said(page).getByRole('link', { name: 'View gift box' })).toBeVisible();
  await expect(main(page).getByRole('listitem')).toContainText('Sold out. Please remove it.');
  await expect(page).toHaveURL(/\/en\/checkout$/);
  await expect(field(page, 'senderName')).toHaveValue(typed.senderName);
});

test('makes one order when the form is sent from two tabs', async ({ page, context }) => {
  await addGift(page, 'sticker-fun-pack');
  await openCheckout(page);
  const second = await context.newPage();
  await openCheckout(second);
  await fill(page);
  await fill(second);

  await placeButton(page).click();
  await expect(page).toHaveURL(ORDER_URL);
  await placeButton(second).click();

  await expect(second).toHaveURL(page.url());
});

test('hides an order from another browser', async ({ page, browser, baseURL }) => {
  await addGift(page, 'sticker-fun-pack');
  await openCheckout(page);
  await placeOrder(page);
  const other = await browser.newContext({ baseURL });
  await asNewVisitor(other);
  const stranger = await other.newPage();
  const expectNotFound = async () => {
    const response = await stranger.goto(page.url());
    expect(response?.status()).toBe(404);
    await expect(heading(stranger)).toHaveText('Page not found');
  };

  // With no gift box, and then with one of their own.
  await expectNotFound();
  await addGift(stranger, 'sticker-fun-pack');
  await expectNotFound();
  await other.close();
});

test('has nothing to check out with an empty box', async ({ page }) => {
  await page.goto('/en/checkout');

  await expect(main(page)).toContainText('Your gift box is empty.');
  await expect(main(page).locator('form')).toHaveCount(0);
});

for (const lang of ['en', 'ar']) {
  test(`fits a 320px screen through checkout in /${lang}`, { tag: '@phone' }, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await addGift(page, 'sticker-fun-pack', lang);
    await openCheckout(page, lang);
    await placeButton(page).click();
    await expect(fieldError(page, 'address')).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await placeOrder(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('keeps the form when the box was ordered meanwhile, and gives that order', async ({
    page,
    context,
  }) => {
    await addGift(page, 'sticker-fun-pack');
    await page.goto('/en/checkout');
    const second = await context.newPage();
    await second.goto('/en/checkout');
    await placeOrder(second);

    // The answer to this loads the page again, now with an empty box.
    await placeButton(page).click();
    await expect(fieldError(page, 'senderName')).toBeVisible();
    await expect(boxLink(page)).toHaveAccessibleName('Gift box');
    await expect(main(page)).not.toContainText('Your gift box is empty.');
    await expect(main(page)).not.toContainText('Total:');

    await placeOrder(page);
    await expect(page).toHaveURL(second.url());
  });

  for (const [lang, next, wrong] of [
    ['en', 'Go to checkout', 'Enter your name.'],
    ['ar', 'متابعة لإتمام الطلب', 'أدخل اسمك.'],
  ] as const) {
    test(`checks out in /${lang}`, async ({ page }) => {
      await addGift(page, 'sticker-fun-pack', lang);
      await page.goto(`/${lang}/gift-box`);
      await main(page).getByRole('link', { name: next }).click();
      await field(page, 'address').fill(typed.address);

      await placeButton(page).click();

      await expect(fieldError(page, 'senderName')).toHaveText(wrong);
      // Seen without scrolling, since the page was loaded again from its top.
      await expect(main(page).locator('noscript p')).toBeInViewport();
      await expect(field(page, 'address')).toHaveValue(typed.address);

      await placeOrder(page);
      await expect(main(page)).toContainText('FR-');
      await expect(boxLink(page)).not.toContainText(/\d/);
    });
  }
});
