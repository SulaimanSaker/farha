// Asking Farfoor for gift ideas. The API answers with a stand-in for OpenAI
// (apps/api/test/e2e-chat-model.mjs): it suggests the first two gifts it finds, and says
// how many turns it was sent.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { getDictionary } from '../src/i18n/dictionaries';
import { asNewVisitor, field, fieldError, heading, main, overflow, ready, said } from './ordering';

test.beforeEach(async ({ context }) => asNewVisitor(context));

const LANGUAGES = ['en', 'ar'] as const;
type Lang = (typeof LANGUAGES)[number];

const REPLY = {
  en: (turns: number) => `Here are two ideas (${turns}).`,
  ar: (turns: number) => `إليك فكرتان (${turns}).`,
};
// The second web app, whose API answers nothing it can use (playwright.config.ts).
const BROKEN_WEB = 'http://127.0.0.1:3102';

const conversation = (page: Page) => main(page).locator('section[aria-labelledby=conversation]');
const turns = (page: Page) => conversation(page).locator('ol > li');
const giftLists = (page: Page, lang: Lang) =>
  conversation(page).getByRole('list', { name: getDictionary(lang).farfoorGifts });
const button = (page: Page, name: string) => main(page).getByRole('button', { name });

async function ask(page: Page, lang: Lang, message: string) {
  await field(page, 'message').fill(message);
  await button(page, getDictionary(lang).farfoorSend).click();
}

for (const lang of LANGUAGES) {
  test(`suggests gifts from the header in /${lang}`, { tag: '@phone' }, async ({ page }) => {
    const text = getDictionary(lang);
    await page.goto(`/${lang}`);
    await page.getByRole('banner').getByRole('link', { name: text.navFarfoor }).click();
    await expect(page).toHaveURL(new RegExp(`/${lang}/farfoor$`));
    await expect(heading(page)).toHaveText(text.farfoorTitle);
    await ready(page);
    await field(page, 'recipient').selectOption({ index: 1 });
    const recipient =
      (await field(page, 'recipient').locator('option:checked').textContent()) ?? '';
    await field(page, 'budget').selectOption('100');

    await ask(page, lang, 'coffee');

    await expect(turns(page).last()).toContainText(REPLY[lang](1));
    const asked = turns(page).first();
    await expect(asked).toContainText(text.farfoorQuestionFor.replace('{value}', recipient));
    await expect(asked).toContainText('coffee');
    const gifts = giftLists(page, lang).getByRole('listitem');
    await expect(gifts).toHaveCount(2);
    // The shop's own pictures, read back from the API's answer.
    await expect(gifts.first().getByRole('img')).toHaveAttribute('src', /^\/images\/products\//);
    await expect(main(page).getByRole('status')).toContainText(REPLY[lang](1));
    await expect(field(page, 'message')).toHaveValue('');
    await expect(field(page, 'message')).toBeFocused();
    expect(await overflow(page)).toBe(0);

    const gift = gifts.first().getByRole('link');
    const name = (await gift.textContent()) ?? '';
    await gift.click();
    await expect(page).toHaveURL(new RegExp(`/${lang}/products/[a-z0-9-]+$`));
    await expect(heading(page)).toHaveText(name);
  });
}

test('is reached from the home page', async ({ page }) => {
  await page.goto('/en');

  await main(page).getByRole('link', { name: 'Chat with Farfoor' }).click();

  await expect(page).toHaveURL(/\/en\/farfoor$/);
});

test('keeps the conversation going, then starts over', async ({ page }) => {
  await page.goto('/en/farfoor');
  await ready(page);

  await ask(page, 'en', 'A gift for my sister');
  await expect(turns(page)).toHaveCount(2);
  // The quick choices are for the first message only.
  await expect(field(page, 'recipient')).toHaveCount(0);
  await ask(page, 'en', 'Something cheaper');

  // The stand-in was sent the whole conversation, and every answer stays in view.
  await expect(turns(page).last()).toContainText(REPLY.en(3));
  await expect(turns(page)).toHaveCount(4);
  await expect(giftLists(page, 'en')).toHaveCount(2);

  await button(page, 'Start over').click();
  await expect(turns(page)).toHaveCount(0);
  await expect(field(page, 'recipient')).toBeVisible();
  // The button pressed is gone, so the keyboard is taken to the message.
  await expect(field(page, 'message')).toBeFocused();
});

test('offers only "Start over" once the chat is full', async ({ page }) => {
  await page.goto('/en/farfoor');
  await ready(page);

  // Ten messages: as many as a visitor may send in a minute, and as a chat holds.
  for (let sent = 1; sent <= 10; sent += 1) {
    await ask(page, 'en', `Message ${sent}`);
    await expect(turns(page)).toHaveCount(sent * 2);
  }

  await expect(main(page)).toContainText('This chat is full. Start over to keep looking.');
  await expect(field(page, 'message')).toHaveCount(0);
  await expect(button(page, 'Send')).toHaveCount(0);
  await expect(button(page, 'Start over')).toBeFocused();
});

test('asks for a choice or a message before sending', async ({ page }) => {
  await page.goto('/en/farfoor');
  await ready(page);

  await button(page, 'Send').click();

  await expect(fieldError(page, 'message')).toHaveText('Make a choice, or write a message.');
  await expect(field(page, 'message')).toHaveAttribute('aria-invalid', 'true');
  await expect(field(page, 'message')).toBeFocused();
  await expect(turns(page)).toHaveCount(0);
});

test('says when Farfoor cannot answer, keeping the message', async ({ page }) => {
  await page.goto(`${BROKEN_WEB}/en/farfoor`);
  await ready(page);

  await ask(page, 'en', 'A gift for my sister');

  await expect(said(page)).toHaveText(getDictionary('en').farfoorErrors.UNAVAILABLE);
  await expect(field(page, 'message')).toHaveValue('A gift for my sister');
  await expect(turns(page)).toHaveCount(0);
});

test.describe('without JavaScript', () => {
  let context: BrowserContext;

  test.beforeEach(async ({ browser, baseURL }) => {
    context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    await asNewVisitor(context);
  });

  test.afterEach(async () => context.close());

  test('answers, keeps the conversation and starts over', async () => {
    const page = await context.newPage();
    await page.goto('/ar/farfoor');
    await field(page, 'budget').selectOption('50');

    await ask(page, 'ar', 'هدية لأخي');
    await expect(turns(page).last()).toContainText(REPLY.ar(1));
    await expect(giftLists(page, 'ar').getByRole('listitem')).toHaveCount(2);
    await ask(page, 'ar', 'شيء أرخص');

    await expect(turns(page).last()).toContainText(REPLY.ar(3));
    await expect(page).toHaveURL(/\/ar\/farfoor$/);
    await button(page, getDictionary('ar').farfoorStartOver).click();
    await expect(turns(page)).toHaveCount(0);
  });
});
