// Each test has its own browser, and so its own gift box. Boxes hold no stock, so the
// tests cannot take it from each other.
import { expect, type Page, test } from '@playwright/test';
import { addAlert, addButton, addStatus } from './ordering';

const candle = '/en/products/cozy-candle-set';

const form = (page: Page) => page.getByRole('main').locator('form');

const message = (page: Page) => page.getByLabel(/Your card message|رسالة البطاقة/);
const quantity = (page: Page) => page.getByRole('main').getByLabel(/^(Quantity|الكمية)/);
const lines = (page: Page) => page.getByRole('main').getByRole('listitem');
const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const boxLink = (page: Page) =>
  page.getByRole('banner').getByRole('link', { name: /Gift box|صندوق الهدايا/ });
const said = (page: Page) => page.getByRole('main').getByRole('status').last();
const button = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}`) });

/** Waits until React has taken over the form, so that it is not sent the plain way. */
async function ready(page: Page) {
  await page.waitForFunction(() =>
    Object.keys(document.querySelector('main form button') ?? {}).some((key) =>
      key.startsWith('__reactProps'),
    ),
  );
}

async function open(page: Page, path: string) {
  await page.goto(path);
  await ready(page);
}

async function addCandle(page: Page) {
  await open(page, candle);
  await addButton(page).click();
  await expect(addStatus(page)).toContainText('Added to your gift box.');
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('takes a gift with wrap and a message', { tag: '@phone' }, async ({ page, context }) => {
  await open(page, candle);
  await expect(boxLink(page)).toHaveAccessibleName('Gift box');

  await page.getByRole('radio', { name: /Ribbon box/ }).check();
  await message(page).fill('Happy birthday, Mum!');
  await expect(page.getByRole('figure', { name: 'Card preview' })).toHaveText(
    'Happy birthday, Mum!',
  );
  await quantity(page).selectOption('2');
  await addButton(page).click();

  await expect(addStatus(page)).toContainText('In your box: 2 gifts.');
  await expect(boxLink(page)).toHaveAccessibleName(/^Gift box\s*\(?\s*2\s*\)?$/);
  // What was chosen stays, to add it again.
  await expect(message(page)).toHaveValue('Happy birthday, Mum!');
  await expect(quantity(page)).toHaveValue('2');
  const [cookie] = await context.cookies();
  expect(cookie).toMatchObject({ name: 'farha_box', httpOnly: true, sameSite: 'Lax' });

  await form(page).getByRole('link', { name: 'View gift box' }).click();

  await expect(page).toHaveURL(/\/en\/gift-box$/);
  await expect(page).toHaveTitle('Gift box · Farha');
  await expect(lines(page)).toHaveCount(1);
  await expect(lines(page)).toContainText('Cozy candle set');
  await expect(lines(page)).toContainText('Option: Berry');
  await expect(lines(page)).toContainText('Wrap: Ribbon box');
  await expect(lines(page)).toContainText('Happy birthday, Mum!');
  // (105 + 25) × 2
  await expect(page.getByRole('main')).toContainText(/Total: AED\s260/);
});

test('changes a quantity, then removes the gift', async ({ page }) => {
  await addCandle(page);
  await page.goto('/en/gift-box');
  await ready(page);

  await quantity(page).selectOption('3');
  await button(page, 'Update').click();

  await expect(said(page)).toContainText('Quantity updated. In your box: 3 gifts.');
  await expect(page.getByRole('main')).toContainText(/Total: AED\s315/);
  await expect(quantity(page)).toHaveValue('3');
  await expect(boxLink(page)).toHaveAccessibleName(/3/);

  await button(page, 'Remove').click();

  await expect(page.getByRole('main')).toContainText('Your gift box is empty.');
  await expect(said(page)).toContainText('Removed from your gift box.');
  // The pressed button is gone, so the focus is put somewhere sensible.
  await expect(heading(page)).toBeFocused();
  await expect(boxLink(page)).toHaveAccessibleName('Gift box');
});

test('works with the keyboard, keeping its place', async ({ page }) => {
  await open(page, candle);
  await message(page).focus();
  await page.keyboard.type('For you');
  // Past Farfoor's choices and button, which come after the message.
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Who is it for?')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Ask Farfoor to write it' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(quantity(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');

  await expect(addStatus(page)).toContainText('Added to your gift box.');
  await expect(addButton(page)).toBeFocused();

  await page.goto('/en/gift-box');
  await ready(page);
  await button(page, 'Remove').focus();
  await page.keyboard.press('Enter');

  await expect(heading(page)).toBeFocused();
  await expect(page.getByRole('main')).toContainText('Your gift box is empty.');
});

test('keeps the box in the other language', async ({ page }) => {
  await open(page, '/ar/products/cozy-candle-set');
  await page.getByRole('radio', { name: /علبة بشريط/ }).check();
  await addButton(page).click();
  await expect(addStatus(page)).toContainText('أُضيفت الهدية');

  await boxLink(page).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(heading(page)).toHaveText('صندوق الهدايا');
  await expect(lines(page)).toContainText('طقم شموع دافئ');
  await expect(lines(page)).toContainText('علبة بشريط');

  await page.getByRole('link', { name: 'English' }).click();

  await expect(page).toHaveURL(/\/en\/gift-box$/);
  await expect(lines(page)).toContainText('Cozy candle set');
  await expect(lines(page)).toContainText('Ribbon box');
});

test('says why a gift was not added, and keeps what was typed', async ({ page }) => {
  await open(page, candle);
  await page.getByRole('radio', { name: /Confetti paper/ }).check();
  await message(page).fill('Ten of these');
  await quantity(page).selectOption('10');
  await addButton(page).click();
  await expect(addStatus(page)).toContainText('10 gifts');

  await addButton(page).click();

  await expect(addAlert(page)).toContainText('at most 10');
  await expect(message(page)).toHaveValue('Ten of these');
  await expect(quantity(page)).toHaveValue('10');
  await expect(page.getByRole('radio', { name: /Confetti paper/ })).toBeChecked();
});

test('refuses more than there are, on the page and in the box', async ({ page }) => {
  // Only a few of these are in stock.
  await open(page, '/en/products/mini-plant-kit');
  await quantity(page).selectOption('10');
  await addButton(page).click();
  await expect(addAlert(page)).toContainText('not have that many');

  await quantity(page).selectOption('1');
  await addButton(page).click();
  await expect(addStatus(page)).toContainText('Added');

  await page.goto('/en/gift-box');
  await ready(page);
  await quantity(page).selectOption('10');
  await button(page, 'Update').click();

  await expect(lines(page).getByRole('alert')).toContainText('not have that many');
  await expect(quantity(page)).toHaveValue('10');
  await expect(page.getByRole('main')).not.toContainText('Quantity updated.');
});

test('keeps a typed message while the variant changes', async ({ page }) => {
  await open(page, candle);
  await message(page).fill('Still here');

  await page.getByRole('link', { name: 'Mint' }).click();
  await expect(page).toHaveURL(/variant=COZY-CANDLE-SET-MNT/);

  await expect(message(page)).toHaveValue('Still here');
  await addButton(page).click();
  await expect(addStatus(page)).toContainText('Added');
  await page.goto('/en/gift-box');
  await expect(lines(page)).toContainText('Option: Mint');
});

test('moves the focus when the line was already removed elsewhere', async ({ page, context }) => {
  await addCandle(page);
  await page.goto('/en/gift-box');
  await ready(page);
  const other = await context.newPage();
  await other.goto('/en/gift-box');
  await ready(other);
  await button(other, 'Remove').click();
  await expect(other.getByRole('main')).toContainText('Your gift box is empty.');

  await button(page, 'Remove').click();

  const alert = page.getByRole('main').getByRole('alert').filter({ hasText: /./ });
  await expect(alert).toHaveText('That gift is no longer in your box.');
  await expect(page.getByRole('main')).toContainText('Your gift box is empty.');
  await expect(heading(page)).toBeFocused();
});

test('changes, refuses and removes in Arabic, with the keyboard', async ({ page }) => {
  await open(page, '/ar/products/cozy-candle-set');
  await message(page).focus();
  await page.keyboard.type('لكِ');
  // Past Farfoor's two choices and button, then the quantity, to the gift's button.
  for (let presses = 0; presses < 5; presses += 1) await page.keyboard.press('Tab');
  await expect(addButton(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(addStatus(page)).toContainText('أُضيفت الهدية');

  await page.goto('/ar/gift-box');
  await ready(page);
  await quantity(page).selectOption('10');
  await button(page, 'تحديث').focus();
  await page.keyboard.press('Enter');
  await expect(said(page)).toContainText('تم تحديث الكمية.');
  await expect(page.getByRole('main')).toContainText(/1,050/);

  await open(page, '/ar/products/cozy-candle-set');
  await message(page).fill('لكِ');
  await addButton(page).click();
  await expect(addAlert(page)).toContainText('الحد الأقصى 10');
  await expect(message(page)).toHaveValue('لكِ');

  await page.goto('/ar/gift-box');
  await ready(page);
  await button(page, 'إزالة').focus();
  await page.keyboard.press('Enter');
  await expect(said(page)).toContainText('أُزيلت الهدية');
  await expect(heading(page)).toBeFocused();
  await expect(page.getByRole('main')).toContainText('صندوق هداياك فارغ.');
});

for (const lang of ['en', 'ar']) {
  test(
    `fits a 320px screen with gifts in the box in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await open(page, `/${lang}/products/cozy-candle-set`);
      await message(page).fill('a'.repeat(120));
      await quantity(page).selectOption('10');
      await addButton(page).click();
      await expect(addStatus(page)).toContainText('10');
      expect(await overflow(page)).toBeLessThanOrEqual(0);

      await page.goto(`/${lang}/gift-box`);
      await expect(lines(page)).toHaveCount(1);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    },
  );
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('adds a gift, changes it and removes it', async ({ page }) => {
    await page.goto(`${candle}?variant=COZY-CANDLE-SET-GRP`);
    await page.getByRole('radio', { name: /Ribbon box/ }).check();
    await message(page).fill('No scripts here');
    await addButton(page).click();

    await expect(addStatus(page)).toContainText('In your box: 1 gift.');
    await expect(message(page)).toHaveValue('No scripts here');
    await expect(boxLink(page)).toHaveAccessibleName(/1/);

    await form(page).getByRole('link', { name: 'View gift box' }).click();
    await expect(lines(page)).toContainText('Option: Grape');
    await expect(lines(page)).toContainText('No scripts here');

    await quantity(page).selectOption('2');
    await button(page, 'Update').click();
    await expect(said(page)).toContainText('Quantity updated.');
    await expect(page.getByRole('main')).toContainText(/Total: AED\s260/);

    await button(page, 'Remove').click();
    await expect(page.getByRole('main')).toContainText('Your gift box is empty.');
    await expect(said(page)).toContainText('Removed from your gift box.');
  });

  test('adds, changes and removes in Arabic too', async ({ page }) => {
    await page.goto('/ar/products/cozy-candle-set');
    await addButton(page).click();
    await expect(addStatus(page)).toContainText('أُضيفت الهدية');

    await page.goto('/ar/gift-box');
    await quantity(page).selectOption('2');
    await button(page, 'تحديث').click();
    await expect(said(page)).toContainText('تم تحديث الكمية.');

    await button(page, 'إزالة').click();
    await expect(said(page)).toContainText('أُزيلت الهدية');
    await expect(page.getByRole('main')).toContainText('صندوق هداياك فارغ.');
  });

  test('says why a gift was not added, and keeps what was typed', async ({ page }) => {
    await page.goto('/en/products/mini-plant-kit');
    await message(page).fill('Keep me');
    await quantity(page).selectOption('10');
    await addButton(page).click();

    await expect(addAlert(page)).toContainText('not have that many');
    await expect(message(page)).toHaveValue('Keep me');
    await expect(quantity(page)).toHaveValue('10');
  });
});
