import { expect, type Page, test } from '@playwright/test';

const API = 'http://127.0.0.1:3101';

const cards = (page: Page) => page.getByRole('main').getByRole('listitem');
const titles = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 });
const chip = (page: Page, group: string, name: string) =>
  page.getByRole('group', { name: group }).getByRole('link', { name });

/** What the API itself says, so that the tests do not repeat the sample data. */
async function apiNames(page: Page, query: string): Promise<string[]> {
  const response = await page.request.get(`${API}/products?${query}`);
  const body = (await response.json()) as { items: { name: string }[] };
  expect(body.items.length).toBeGreaterThan(0);
  return body.items.map((item) => item.name);
}

/**
 * Waits until React has taken over the form. Acting earlier would submit it the browser's
 * way, as without JavaScript, now and then on a slow machine. React marks the elements
 * it controls with a "__reactProps" key.
 */
async function ready(page: Page) {
  await page.waitForFunction(() =>
    Object.keys(document.querySelector('form') ?? {}).some((key) => key.startsWith('__reactProps')),
  );
}

async function open(page: Page, path: string) {
  await page.goto(path);
  await ready(page);
}

const filtersButton = (page: Page) => page.getByRole('button', { name: /^(Filters|التصفية)/ });

/** Phones keep price, order and tags behind a button. Wider screens always show them. */
async function showFilters(page: Page) {
  const button = filtersButton(page);
  if (!(await button.isVisible())) return;
  await ready(page);
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
}

test('filters by tags, and takes a filter off again', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/en/shop');
  await showFilters(page);
  await expect(page.getByRole('status')).toHaveText('30 gifts');

  await chip(page, 'For whom', 'Mom').click();
  await expect(page).toHaveURL(/\/en\/shop\?recipient=mom$/);
  await expect(titles(page)).toHaveText(await apiNames(page, 'recipient=mom'));
  await expect(chip(page, 'For whom', 'Mom')).toHaveAttribute('aria-current', 'true');

  await chip(page, 'Occasion', 'Birthday').click();
  await expect(titles(page)).toHaveText(await apiNames(page, 'recipient=mom&occasion=birthday'));

  await chip(page, 'For whom', 'Mom').click();
  await expect(page).toHaveURL(/\/en\/shop\?occasion=birthday$/);
});

test('searches in Arabic without the exact spelling', async ({ page }) => {
  await open(page, '/ar/shop');
  await expect(page.getByRole('status')).toHaveText('30 هدية');

  await page.getByRole('searchbox', { name: 'ابحث عن هدية' }).fill('امسيات');
  await page.getByRole('button', { name: 'اعرض الهدايا' }).click();

  await expect(titles(page)).toHaveText(['طقم شموع دافئ']);
  await expect(page.getByRole('status')).toHaveText('هدية واحدة');
  await expect(page).toHaveURL(/\/ar\/shop\?q=[^&]+$/);
});

test('combines price and order with a chosen tag, in a clean address', async ({ page }) => {
  await open(page, '/en/shop?recipient=mom');
  await showFilters(page);

  await page.getByLabel('Highest price (AED)').fill('200');
  await page.getByLabel('Sort by').selectOption({ label: 'Price: low to high' });
  await page.getByRole('button', { name: 'Show gifts' }).click();

  await expect(page).toHaveURL(/\/en\/shop\?recipient=mom&max=200&sort=price_asc$/);
  await expect(titles(page)).toHaveText(
    await apiNames(page, 'recipient=mom&maxPrice=20000&sort=price_asc'),
  );
});

test('goes back to the previous results, with the fields to match', async ({ page }) => {
  await open(page, '/en/shop');
  await showFilters(page);
  const search = page.getByRole('searchbox', { name: 'Search gifts' });
  const highest = page.getByLabel('Highest price (AED)');
  const sort = page.getByLabel('Sort by');
  await search.fill('candle');
  await highest.fill('200');
  await sort.selectOption('price_asc');
  await search.press('Enter');
  await expect(page).toHaveURL(/q=candle&max=200&sort=price_asc/);

  await page.goBack();

  await expect(page.getByRole('status')).toHaveText('30 gifts');
  await expect(search).toHaveValue('');
  await expect(highest).toHaveValue('');
  await expect(sort).toHaveValue('newest');
});

test('drops changes that were never submitted when the results change', async ({ page }) => {
  await open(page, '/en/shop?recipient=mom');
  await showFilters(page);
  const search = page.getByRole('searchbox', { name: 'Search gifts' });
  const sort = page.getByLabel('Sort by');
  await search.fill('never sent');
  await sort.selectOption('price_desc');

  await page.getByRole('link', { name: 'Clear all' }).click();

  await expect(page.getByRole('status')).toHaveText('30 gifts');
  await expect(search).toHaveValue('');
  await expect(sort).toHaveValue('newest');
});

test('reads prices typed with Arabic digits', async ({ page }) => {
  await open(page, '/ar/shop');
  await showFilters(page);
  await page.getByLabel('أعلى سعر (درهم)').fill('١٠٠');
  await page.getByRole('button', { name: 'اعرض الهدايا' }).click();

  await expect(page).toHaveURL(/\/ar\/shop\?max=100$/);
  await expect(titles(page)).toHaveText(await apiNames(page, 'lang=ar&maxPrice=10000'));
});

test('keeps the keyboard focus on the results when the pressed link goes away', async ({
  page,
}) => {
  const count = page.getByRole('status');
  await open(page, '/en/shop?sort=price_asc&page=2');
  await page.getByRole('link', { name: 'Next' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/page=3/);
  await expect(count).toBeFocused();

  await open(page, '/en/shop?q=zzzz');
  await page.getByRole('link', { name: 'Clear all' }).focus();
  await page.keyboard.press('Enter');
  await expect(count).toHaveText('30 gifts');
  await expect(count).toBeFocused();
});

test('keeps the filters when the language changes', async ({ page }) => {
  await page.goto('/en/shop?recipient=mom&sort=price_asc');
  const count = await cards(page).count();

  await page.getByRole('link', { name: 'عربي' }).click();

  await expect(page).toHaveURL(/\/ar\/shop\?recipient=mom&sort=price_asc$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(cards(page)).toHaveCount(count);
  await expect(titles(page)).toHaveText(
    await apiNames(page, 'lang=ar&recipient=mom&sort=price_asc'),
  );
});

test('moves between pages', async ({ page }) => {
  await page.goto('/en/shop?sort=price_asc');
  await expect(cards(page)).toHaveCount(12);

  await page.getByRole('link', { name: 'Next' }).click();

  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText('Page 2 of 3')).toBeVisible();
  await expect(titles(page)).toHaveText(await apiNames(page, 'sort=price_asc&page=2'));
  await page.getByRole('link', { name: 'Previous' }).click();
  await expect(page).toHaveURL(/\/en\/shop\?sort=price_asc$/);
});

test('offers a way out when nothing matches', async ({ page }) => {
  await page.goto('/en/shop?q=zzzz');
  await expect(page.getByText('No gifts match. Try fewer filters.')).toBeVisible();

  const search = page.getByRole('searchbox', { name: 'Search gifts' });
  await expect(search).toHaveValue('zzzz');

  await page.getByRole('link', { name: 'Clear all' }).click();

  await expect(page.getByRole('status')).toHaveText('30 gifts');
  await expect(search).toHaveValue('');
});

test('offers the first page when a page is past the end', async ({ page }) => {
  await page.goto('/en/shop?page=9');

  await page.getByRole('link', { name: 'Go to the first page' }).click();

  await expect(cards(page)).toHaveCount(12);
});

test('works with the keyboard, keeping its place', async ({ page }) => {
  await open(page, '/en/shop');
  await showFilters(page);
  const search = page.getByRole('searchbox', { name: 'Search gifts' });
  await search.focus();
  await page.keyboard.type('mug');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/q=mug/);
  await expect(search).toBeFocused();

  const mom = chip(page, 'For whom', 'Mom');
  await mom.focus();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/q=mug&recipient=mom/);
  await expect(mom).toBeFocused();
});

test('is reached from the home page, and has its own title', async ({ page }) => {
  await page.goto('/en');

  await page.getByRole('link', { name: 'Browse the gifts' }).click();

  await expect(page).toHaveURL(/\/en\/shop$/);
  await expect(page).toHaveTitle('All gifts · Farha');
  await expect(page.locator('link[hreflang="ar"]')).toHaveAttribute('href', /\/ar\/shop$/);
});

for (const [lang, width] of [
  ['en', undefined],
  ['ar', undefined],
  ['en', 320],
  ['ar', 320],
] as const) {
  const screen = width ? `a ${width}px screen` : 'the screen';
  test(
    `fits ${screen} without sideways scrolling in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      if (width) await page.setViewportSize({ width, height: 640 });
      await page.goto(`/${lang}/shop`);
      await expect(cards(page)).toHaveCount(12);
      // Measured with the filters open, when the page is at its fullest.
      await showFilters(page);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflow).toBeLessThanOrEqual(0);
    },
  );
}

test.describe('on a phone', { tag: '@phone' }, () => {
  test.use({ viewport: { width: 390, height: 700 } });

  test('shows gifts on the first screen, with the filters closed', async ({ page }) => {
    await page.goto('/en/shop');

    await expect(page.getByRole('searchbox', { name: 'Search gifts' })).toBeVisible();
    await expect(filtersButton(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByLabel('Highest price (AED)')).toBeHidden();
    await expect(page.getByLabel('Sort by')).toBeHidden();
    await expect(chip(page, 'For whom', 'Mom')).toBeHidden();
    await expect(cards(page).first()).toBeInViewport();
  });

  test('opens the filters, keeps them open while choosing, and closes them', async ({ page }) => {
    await open(page, '/en/shop');
    const button = filtersButton(page);

    await button.click();
    await expect(page.getByLabel('Highest price (AED)')).toBeVisible();
    await chip(page, 'For whom', 'Mom').click();

    await expect(page).toHaveURL(/\/en\/shop\?recipient=mom$/);
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(button).toHaveText('Filters (1)');
    await button.click();
    await expect(chip(page, 'For whom', 'Mom')).toBeHidden();
  });

  test('says how many filters a shared address has', async ({ page }) => {
    await page.goto('/ar/shop?recipient=mom&occasion=eid&max=200&sort=price_asc&q=a');

    // Two tags and a price. Search is in view, and order does not filter anything.
    await expect(filtersButton(page)).toHaveText('التصفية (3)');
  });

  test('opens the filters to show a price that cannot be sent', async ({ page }) => {
    await open(page, '/en/shop');
    await filtersButton(page).click();
    await page.getByLabel('Highest price (AED)').fill('abc');
    await filtersButton(page).click();

    await page.getByRole('button', { name: 'Show gifts' }).click();

    await expect(page.getByLabel('Highest price (AED)')).toBeVisible();
    await expect(page).toHaveURL(/\/en\/shop$/);
  });
});

test.describe('on a wide screen', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('shows every filter, with no button', async ({ page }) => {
    await page.goto('/en/shop');

    await expect(chip(page, 'For whom', 'Mom')).toBeVisible();
    await expect(page.getByLabel('Highest price (AED)')).toBeVisible();
    await expect(filtersButton(page)).toBeHidden();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('still filters and searches', async ({ page }) => {
    await page.goto('/en/shop');
    await chip(page, 'For whom', 'Mom').click();
    await expect(titles(page)).toHaveText(await apiNames(page, 'recipient=mom'));

    await page.getByRole('searchbox', { name: 'Search gifts' }).fill('candle');
    await page.getByRole('button', { name: 'Show gifts' }).click();

    // The form's empty fields are tidied away by the server.
    await expect(page).toHaveURL(/\/en\/shop\?q=candle&recipient=mom$/);
    await expect(titles(page)).toHaveText(await apiNames(page, 'q=candle&recipient=mom'));
  });

  test(
    'shows every filter on a phone, with no button to open them',
    { tag: '@phone' },
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 700 });
      await page.goto('/en/shop');

      await expect(chip(page, 'For whom', 'Mom')).toBeVisible();
      await expect(page.getByLabel('Highest price (AED)')).toBeVisible();
      await expect(filtersButton(page)).toBeHidden();
    },
  );

  test('shows the results in Arabic too', async ({ page }) => {
    await page.goto('/ar/shop?q=امسيات');

    await expect(titles(page)).toBeVisible();
    await expect(titles(page)).toHaveText('طقم شموع دافئ');
  });
});
