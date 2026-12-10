// Steps shared by the tests that place orders.
import { type BrowserContext, expect, type Page } from '@playwright/test';

/** An address of its own, so that tests do not share the checkout limit. */
export const asNewVisitor = (context: BrowserContext) => {
  const part = () => 1 + Math.floor(Math.random() * 250);
  return context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${part()}.${part()}.${part()}` });
};

export const main = (page: Page) => page.getByRole('main');
export const heading = (page: Page) => page.getByRole('heading', { level: 1 });
export const field = (page: Page, id: string) => page.locator(`#${id}`);
export const fieldError = (page: Page, id: string) => page.locator(`#${id}-error`);
export const placeButton = (page: Page) => main(page).locator('form button[type=submit]');
export const said = (page: Page) => main(page).getByRole('alert').filter({ hasText: /./ });
/**
 * A gift's own button, by its words: Farfoor's buttons are in the same form. Its status
 * line comes after Farfoor's.
 */
export const addButton = (page: Page) =>
  main(page).getByRole('button', {
    name: /^(Add to gift box|Adding…|Sold out|أضف إلى صندوق الهدايا|جارٍ الإضافة…|نفدت الكمية)$/,
  });
export const addStatus = (page: Page) => main(page).locator('form [role=status]').last();
export const addAlert = (page: Page) => main(page).locator('form [role=alert]').last();
export const boxLink = (page: Page) =>
  page.getByRole('banner').getByRole('link', { name: /Gift box|صندوق الهدايا/ });

export const typed = {
  senderName: 'Test Sender',
  senderEmail: 'sender@example.com',
  recipientName: 'Test Recipient',
  address: 'Building 1, Test Street',
};

/** Waits until React has taken over the form, so that it is not sent the plain way. */
export async function ready(page: Page) {
  await page.waitForFunction(() =>
    Object.keys(document.querySelector('main form button') ?? {}).some((key) =>
      key.startsWith('__reactProps'),
    ),
  );
}

/** Adds the product page's gift as it is first shown, with a quantity if given. */
export async function addGift(page: Page, slug: string, lang = 'en', quantity?: string) {
  await page.goto(`/${lang}/products/${slug}`);
  if (quantity) await main(page).locator('select[name=quantity]').selectOption(quantity);
  await addButton(page).click();
  await expect(addStatus(page)).toContainText(/Added|أُضيفت/);
}

export async function openCheckout(page: Page, lang = 'en') {
  await page.goto(`/${lang}/checkout`);
  await ready(page);
}

export async function fill(page: Page) {
  for (const [id, value] of Object.entries(typed)) await field(page, id).fill(value);
  await field(page, 'emirate').selectOption('dubai');
}

export const ORDER_URL = /\/(en|ar)\/orders\/FR-[0-9A-Z]{10}$/;

/** Fills and sends the form, and gives the number of the order. */
export async function placeOrder(page: Page) {
  await fill(page);
  await placeButton(page).click();
  await expect(page).toHaveURL(ORDER_URL);
  return page.url().split('/').at(-1) ?? '';
}

export const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
