import { expect, type Page, test } from '@playwright/test';

const API = 'http://127.0.0.1:3101';
const BROKEN_WEB = 'http://127.0.0.1:3102';

const section = (page: Page, name: string) => page.getByRole('region', { name });
const recipients = (page: Page, name = 'For whom') => page.getByRole('list', { name });

test('starts a search from who the gift is for', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/en');

  await recipients(page).getByRole('link', { name: 'Mom' }).click();

  await expect(page).toHaveURL(/\/en\/shop\?recipient=mom$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('All gifts');
});

test('starts a search from an occasion or a mood', async ({ page }) => {
  await page.goto('/en');
  await section(page, 'What are we celebrating?').getByRole('link', { name: 'Eid' }).click();
  await expect(page).toHaveURL(/\/en\/shop\?occasion=eid$/);

  await page.goto('/en');
  await section(page, 'Shop by mood')
    .getByRole('link', { name: /Cozy night/ })
    .click();
  await expect(page).toHaveURL(/\/en\/shop\?mood=cozy-night$/);
});

test('shows the four newest gifts, which open', async ({ page }) => {
  const response = await page.request.get(`${API}/products?pageSize=4`);
  const { items } = (await response.json()) as { items: { name: string }[] };
  await page.goto('/en');

  const newest = section(page, 'Newest gifts');
  await expect(newest.getByRole('heading', { level: 3 })).toHaveText(
    items.map((item) => item.name),
  );

  await newest.getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(items[0]?.name ?? '');
});

test('reads in Arabic, from the right', async ({ page }) => {
  await page.goto('/ar');

  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(recipients(page, 'لمن الهدية').getByRole('link')).toHaveText([
    'أمي',
    'صديق',
    'شريك الحياة',
    'طفل',
  ]);
  await expect(section(page, 'تسوّق حسب الأجواء')).toContainText('شموع وأغطية');
  await expect(page.locator('link[hreflang="en"]')).toHaveAttribute('href', /\/en$/);
});

test('can be reached with the Tab key and used', async ({ page }) => {
  await page.goto('/en');
  const kid = recipients(page).getByRole('link', { name: 'Kid' });
  await expect(kid).toBeVisible();

  for (let presses = 0; presses < 20; presses++) {
    await page.keyboard.press('Tab');
    if (await kid.evaluate((link) => link === document.activeElement)) break;
  }
  await expect(kid).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/recipient=kid$/);
});

for (const lang of ['en', 'ar']) {
  test(
    `fits a 320px screen without sideways scrolling in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(`/${lang}`);
      await expect(page.getByRole('heading', { level: 3 })).toHaveCount(4);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflow).toBeLessThanOrEqual(0);
      // No word is cut off inside its tile.
      const clipped = await page.evaluate(() =>
        [...document.querySelectorAll('main a')]
          .filter((link) => link.scrollWidth > link.clientWidth)
          .map((link) => link.textContent),
      );
      expect(clipped).toEqual([]);
    },
  );
}

for (const [path, title, heading] of [
  ['/en/nothing-here', 'Page not found · Farha', 'Page not found'],
  ['/ar/products/nope', 'الصفحة غير موجودة · فرحة', 'الصفحة غير موجودة'],
] as const) {
  test(`gives the 404 page of ${path} its own tab title`, async ({ page }) => {
    await page.goto(path);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page).toHaveTitle(title);
  });
}

test('changes the title again on leaving the 404 page', async ({ page }) => {
  await page.goto('/en/nothing-here');
  await expect(page).toHaveTitle('Page not found · Farha');

  await page.getByRole('link', { name: 'Shop' }).click();

  await expect(page).toHaveTitle('All gifts · Farha');
});

for (const [path, lang, dir, heading, retry, home] of [
  ['/en/shop', 'en', 'ltr', 'Something went wrong', 'Try again', 'Back to home'],
  ['/ar', 'ar', 'rtl', 'حدث خطأ ما', 'حاول مرة أخرى', 'العودة إلى الرئيسية'],
] as const) {
  test(`shows a translated error page when ${path} fails unexpectedly`, async ({ page }) => {
    const response = await page.goto(`${BROKEN_WEB}${path}`);

    expect(response?.status()).toBe(500);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('html')).toHaveAttribute('dir', dir);
    await expect(page.getByRole('link', { name: home })).toHaveAttribute('href', `/${lang}`);

    // "Try again" asks the server for the page once more.
    const asked = page.waitForRequest((request) => request.url().startsWith(BROKEN_WEB));
    await page.getByRole('button', { name: retry }).click();
    await asked;
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the whole home page, and its links work', async ({ page }) => {
    await page.goto('/en');
    await expect(section(page, 'Newest gifts')).toBeVisible();
    await expect(section(page, 'Shop by mood')).toBeVisible();

    await recipients(page).getByRole('link', { name: 'Mom' }).click();

    await expect(page).toHaveURL(/\/en\/shop\?recipient=mom$/);
  });
});
