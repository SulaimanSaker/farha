// Farfoor writing a card message on a gift's page. The API answers with a stand-in for
// OpenAI (apps/api/test/e2e-chat-model.mjs), which names the gift it was asked about and
// numbers each message it writes.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { getDictionary } from '../src/i18n/dictionaries';
import { formatCount } from '../src/i18n/format';
import { addButton, addStatus, asNewVisitor, main, overflow, ready } from './ordering';

test.beforeEach(async ({ context }) => asNewVisitor(context));

const CANDLE = 'cozy-candle-set';
const CARD = { en: 'Enjoy your Cozy candle set!', ar: 'استمتع بهديتك: طقم شموع دافئ' };

const messageBox = (page: Page) => main(page).locator('#card-message');
const suggestion = (page: Page, lang: 'en' | 'ar') =>
  main(page).getByRole('figure', { name: getDictionary(lang).cardSuggestion });
const RIBBON = { en: /Ribbon box/, ar: /علبة بشريط/ };

/** The message Farfoor offers, once it has come. */
async function offered(page: Page, lang: 'en' | 'ar') {
  await expect(suggestion(page, lang)).toContainText(CARD[lang]);
  return (await suggestion(page, lang).locator('p').textContent()) ?? '';
}

for (const lang of ['en', 'ar'] as const) {
  test(`writes a card message for a gift in /${lang}`, { tag: '@phone' }, async ({ page }) => {
    const text = getDictionary(lang);
    await page.goto(`/${lang}/products/${CANDLE}`);
    await ready(page);
    await messageBox(page).fill('My own words');
    await main(page).getByLabel(text.farfoorWho).selectOption('mom');

    await main(page).getByRole('button', { name: text.cardAsk }).click();

    const written = await offered(page, lang);
    // Nothing typed is replaced before "Use it" is pressed.
    await expect(messageBox(page)).toHaveValue('My own words');
    await suggestion(page, lang).getByRole('button', { name: text.cardUse }).click();
    await expect(messageBox(page)).toHaveValue(written);
    await expect(messageBox(page)).toBeFocused();
    await expect(main(page).getByRole('status').filter({ hasText: text.cardUsed })).toBeVisible();
    expect(await overflow(page)).toBe(0);

    await addButton(page).click();
    await expect(addStatus(page)).toContainText(/Added|أُضيفت/);
    await page.goto(`/${lang}/gift-box`);
    await expect(main(page)).toContainText(written);
  });
}

test('asks again for another message', async ({ page }) => {
  await page.goto(`/en/products/${CANDLE}`);
  await ready(page);
  await main(page).getByRole('button', { name: 'Ask Farfoor to write it' }).click();
  const first = await offered(page, 'en');

  await main(page).getByRole('button', { name: 'Write another' }).click();

  await expect(suggestion(page, 'en').locator('p')).not.toHaveText(first);
  await expect(suggestion(page, 'en')).toContainText(CARD.en);
  await expect(messageBox(page)).toHaveValue('');
});

test('adds the gift, not asking Farfoor, when Enter is pressed on a choice', async ({ page }) => {
  await page.goto(`/en/products/${CANDLE}`);
  await ready(page);

  await page.getByRole('radio', { name: RIBBON.en }).press('Enter');

  await expect(addStatus(page)).toContainText('Added to your gift box.');
  await expect(suggestion(page, 'en')).toHaveCount(0);
});

test.describe('without JavaScript', () => {
  let context: BrowserContext;

  test.beforeEach(async ({ browser, baseURL }) => {
    context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    await asNewVisitor(context);
  });

  test.afterEach(async () => context.close());

  for (const lang of ['en', 'ar'] as const) {
    test(`keeps what was chosen and typed, then uses the message, in /${lang}`, async () => {
      const text = getDictionary(lang);
      const quantity = (page: Page) => main(page).getByLabel(new RegExp(`^${text.quantityLabel}`));
      const occasion = (page: Page) => main(page).getByLabel(text.farfoorOccasion);
      const page = await context.newPage();
      await page.goto(`/${lang}/products/${CANDLE}`);
      await page.getByRole('radio', { name: RIBBON[lang] }).check();
      await messageBox(page).fill('My own words');
      await quantity(page).selectOption('2');
      await occasion(page).selectOption('birthday');

      await main(page).getByRole('button', { name: text.cardAsk }).click();

      const written = await offered(page, lang);
      await expect(messageBox(page)).toHaveValue('My own words');
      await expect(page.getByRole('radio', { name: RIBBON[lang] })).toBeChecked();
      await expect(quantity(page)).toHaveValue('2');
      await expect(occasion(page)).toHaveValue('birthday');

      await suggestion(page, lang).getByRole('button', { name: text.cardUse }).click();

      await expect(messageBox(page)).toHaveValue(written);
      await expect(main(page).getByRole('status').filter({ hasText: text.cardUsed })).toBeVisible();
      await expect(page.getByRole('radio', { name: RIBBON[lang] })).toBeChecked();
      await addButton(page).click();
      await expect(addStatus(page)).toContainText(formatCount(text.giftCount, 2, lang));
    });
  }
});
