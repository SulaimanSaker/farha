import { expect, type Page, test } from '@playwright/test';

const candle = '/en/products/cozy-candle-set';

const picture = (page: Page) => page.getByRole('main').getByRole('img').first();
const option = (page: Page, name: string) =>
  page.getByRole('group', { name: /Option|الخيار/ }).getByRole('link', { name });
const related = (page: Page) => page.getByRole('region', { name: /You may also like|قد يعجبك/ });
// The first status on the page; the add form below has its own.
const stock = (page: Page) => page.getByRole('main').getByRole('status').first();

/**
 * Opens a page and waits until React has taken over its links. React marks the elements
 * it controls with a "__reactProps" key.
 */
async function open(page: Page, path: string) {
  await page.goto(path);
  await ready(page, 'main a');
}

async function ready(page: Page, selector: string) {
  await page.waitForFunction(
    (target) =>
      Object.keys(document.querySelector(target) ?? {}).some((key) =>
        key.startsWith('__reactProps'),
      ),
    selector,
  );
}

test(
  'is opened from a shop card, wherever the card is pressed',
  { tag: '@phone' },
  async ({ page }) => {
    await page.goto('/en/shop?q=hand-poured');

    // The picture, not the name: the whole card is the link.
    await page.getByRole('img', { name: 'Illustration of Cozy candle set, Berry' }).click({
      force: true,
    });

    await expect(page).toHaveURL(/\/en\/products\/cozy-candle-set$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cozy candle set');
    await expect(page).toHaveTitle('Cozy candle set · Farha');
    await expect(page.getByRole('main')).toContainText('AED 105');
    await expect(page.getByRole('main')).toContainText('Three hand-poured candles');
    await expect(page.locator('link[hreflang="ar"]')).toHaveAttribute(
      'href',
      /\/ar\/products\/cozy-candle-set$/,
    );
  },
);

test('changes the picture with the variant, keeping the keyboard focus', async ({ page }) => {
  await open(page, candle);
  await expect(picture(page)).toHaveAttribute('src', /cozy-candle-set-ber\.svg$/);
  await expect(option(page, 'Berry')).toHaveAttribute('aria-current', 'true');

  await expect(stock(page)).toHaveText('Berry: In stock');

  await option(page, 'Mint').focus();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/variant=COZY-CANDLE-SET-MNT$/);
  await expect(picture(page)).toHaveAttribute('src', /cozy-candle-set-mnt\.svg$/);
  await expect(picture(page)).toHaveAttribute('alt', 'Illustration of Cozy candle set, Mint');
  await expect(option(page, 'Mint')).toHaveAttribute('aria-current', 'true');
  await expect(option(page, 'Mint')).toBeFocused();
  // The same element, with new words, so that screen readers announce the change.
  await expect(stock(page)).toHaveText('Mint: In stock');
});

test('goes back to the filtered shop, not through the variants', async ({ page }) => {
  await open(page, '/en/shop?q=hand-poured');
  await page.getByRole('link', { name: 'Cozy candle set' }).click();
  await ready(page, '[aria-labelledby="variants"] a');
  await option(page, 'Grape').click();
  await expect(page).toHaveURL(/variant=COZY-CANDLE-SET-GRP/);
  await option(page, 'Mint').click();
  await expect(page).toHaveURL(/variant=COZY-CANDLE-SET-MNT/);

  await page.goBack();

  await expect(page).toHaveURL(/\/en\/shop\?q=hand-poured$/);
});

test('keeps the variant when the language changes', async ({ page }) => {
  await page.goto(`${candle}?variant=COZY-CANDLE-SET-GRP`);

  await page.getByRole('link', { name: 'عربي' }).click();

  await expect(page).toHaveURL(/\/ar\/products\/cozy-candle-set\?variant=COZY-CANDLE-SET-GRP$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('طقم شموع دافئ');
  await expect(option(page, 'عنبي')).toHaveAttribute('aria-current', 'true');
  await expect(picture(page)).toHaveAttribute('src', /-grp\.svg$/);
  await expect(page.getByRole('main')).toContainText('د.إ');
});

test('says how available the gift is', async ({ page }) => {
  await page.goto('/en/products/sweet-treats-box');
  // One variant, so there is no name to say.
  await expect(stock(page)).toHaveText('In stock');

  await page.goto('/en/products/mini-plant-kit');
  await expect(stock(page)).toHaveText('Grape: Only a few left');
});

test('offers no choice when there is only one variant', async ({ page }) => {
  await page.goto('/en/products/sweet-treats-box');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sweet treats box');
  await expect(page.getByRole('group', { name: 'Option' })).toHaveCount(0);
});

test('suggests other gifts, not the one on the page', async ({ page }) => {
  await page.goto(candle);
  const names = await related(page).getByRole('heading', { level: 3 }).allInnerTexts();

  expect(names.length).toBeGreaterThan(0);
  expect(names.length).toBeLessThanOrEqual(4);
  expect(names).not.toContain('Cozy candle set');

  await related(page).getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(names[0] ?? '');
});

test('leads back to the shop', async ({ page }) => {
  await page.goto(candle);

  await page
    .getByRole('navigation', { name: 'Breadcrumb' })
    .getByRole('link', { name: 'All gifts' })
    .click();

  await expect(page).toHaveURL(/\/en\/shop$/);
});

for (const [path, title] of [
  ['/en/products/no-such-gift', 'Page not found'],
  ['/ar/products/no-such-gift', 'الصفحة غير موجودة'],
  // Must not reach another API address.
  ['/en/products/..%2Ftags', 'Page not found'],
] as const) {
  test(`answers ${path} with a translated 404`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  });
}

for (const lang of ['en', 'ar']) {
  test(
    `fits a 320px screen without sideways scrolling in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(`/${lang}/products/cozy-candle-set`);
      await expect(related(page)).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflow).toBeLessThanOrEqual(0);
    },
  );
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the gift and changes its variant', async ({ page }) => {
    await page.goto(candle);
    await expect(page).toHaveTitle('Cozy candle set · Farha');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await option(page, 'Mint').click();

    await expect(page).toHaveURL(/variant=COZY-CANDLE-SET-MNT$/);
    await expect(picture(page)).toHaveAttribute('src', /-mnt\.svg$/);
  });
});
