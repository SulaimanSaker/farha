// Products in the dashboard: adding one, showing it, buying it, changing its stock, hiding
// it, and what the demo sees. Payments go to the stand-in for Stripe.
import { expect, type Page, test } from '@playwright/test';
import { getDictionary } from '../src/i18n/dictionaries';
import {
  addGift,
  asNewVisitor,
  field,
  heading,
  main,
  openCheckout,
  overflow,
  placeOrder,
  ready,
} from './ordering';
import { logInAsAdmin, lookAround } from './staff';

test.beforeEach(async ({ context }) => asNewVisitor(context));

const LANGUAGES = ['en', 'ar'] as const;
type Lang = (typeof LANGUAGES)[number];
const dictionary = (lang: Lang) => getDictionary(lang);

const STRIPE_PAGE = /^http:\/\/localhost:3104\/pay\/cs_test_/;

let counter = 0;
/** Words of its own for each product, because the database lasts for the whole run. */
function newProduct(lang: Lang, stock = '5') {
  counter += 1;
  const tag = `${Date.now().toString(36)}${counter}${lang}`;
  return {
    tag,
    slug: `browser-gift-${tag}`,
    nameEn: `Browser gift ${tag}`,
    nameAr: `هدية المتصفح ${counter}`,
    sku: `BROWSER-${tag.toUpperCase()}`,
    stock,
  };
}
type Product = ReturnType<typeof newProduct>;

/** Fills the form for a new product. The price is typed as a person would in the language. */
async function fillNewProduct(page: Page, lang: Lang, product: Product, price = '45.50') {
  await field(page, 'new-nameEn').fill(product.nameEn);
  await field(page, 'new-nameAr').fill(product.nameAr);
  await field(page, 'new-descriptionEn').fill('A gift made by the browser tests.');
  await field(page, 'new-descriptionAr').fill('هدية صنعتها اختبارات المتصفح.');
  await field(page, 'new-price').fill(price);
  await main(page)
    .getByLabel(lang === 'ar' ? 'العيد' : 'Eid', { exact: true })
    .check();
  await field(page, 'new-variant-sku').fill(product.sku);
  await field(page, 'new-variant-variantNameEn').fill('Standard');
  await field(page, 'new-variant-variantNameAr').fill('قياسي');
  await field(page, 'new-variant-stock').fill(product.stock);
}

async function addProduct(page: Page, lang: Lang, product: Product, price?: string) {
  await page.goto(`/${lang}/admin/products/new`);
  await ready(page);
  await fillNewProduct(page, lang, product, price);
  await main(page)
    .getByRole('button', { name: dictionary(lang).addProductButton })
    .click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/admin/products/${product.slug}\\?added=1$`));
}

const adminPage = (lang: Lang, product: Product) => `/${lang}/admin/products/${product.slug}`;
const button = (page: Page, name: string) => main(page).getByRole('button', { name, exact: true });
const inStock = (lang: Lang, stock: number) =>
  dictionary(lang).stockNow.replace('{stock}', String(stock));

async function openProduct(page: Page, lang: Lang, product: Product) {
  await page.goto(adminPage(lang, product));
  await ready(page);
}

async function show(page: Page, lang: Lang) {
  await button(page, dictionary(lang).showButton).click();
  await expect(main(page)).toContainText(dictionary(lang).productSaved.shown);
}

/** Orders one of the gift and pays on the stand-in for Stripe's page. */
async function buy(page: Page, lang: Lang, product: Product) {
  await addGift(page, product.slug, lang);
  await openCheckout(page, lang);
  await placeOrder(page);
  await ready(page);
  await main(page)
    .getByRole('button', { name: /Pay now|ادفع الآن/ })
    .click();
  await expect(page).toHaveURL(STRIPE_PAGE);
  await page.getByRole('button', { name: 'Pay' }).click();
  await expect(main(page)).toContainText(dictionary(lang).paid);
}

for (const lang of LANGUAGES) {
  const text = dictionary(lang);

  test(
    `adds a product, shows it, and it can be bought in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      const product = newProduct(lang);
      await logInAsAdmin(page, lang);

      // An Arabic reader types the price with Arabic digits.
      await addProduct(page, lang, product, lang === 'ar' ? '٤٥٫٥٠' : '45.50');
      await ready(page);
      await expect(main(page)).toContainText(text.productAdded);
      await expect(heading(page)).toHaveText(lang === 'ar' ? product.nameAr : product.nameEn);
      await expect(main(page)).toContainText(text.productVisibility.hidden);
      await expect(main(page)).toContainText(inStock(lang, 5));
      await expect(field(page, 'details-price')).toHaveValue('45.50');
      await expect(main(page).getByLabel(lang === 'ar' ? 'العيد' : 'Eid')).toBeChecked();

      // Hidden: the shop does not know it.
      const hidden = await page.goto(`/${lang}/products/${product.slug}`);
      expect(hidden?.status()).toBe(404);
      await page.goto(`/${lang}/shop?q=${product.tag}`);
      await expect(main(page)).not.toContainText(product.nameEn);

      await openProduct(page, lang, product);
      await show(page, lang);
      await expect(main(page)).toContainText(text.productVisibility.shown);

      // Shown: it is found, drawn with a plain square, and bought.
      await page.goto(`/${lang}/shop?q=${product.nameEn.replaceAll(' ', '+')}`);
      const card = main(page).getByRole('listitem').filter({ hasText: /./ }).first();
      await expect(card).toContainText(lang === 'ar' ? product.nameAr : product.nameEn);
      await expect(card.locator('img')).toHaveCount(0);
      await expect(card.locator('[aria-hidden="true"]').filter({ hasText: /^\S$/ })).toBeVisible();
      await expect(card).toContainText(/45\.50/);

      await buy(page, lang, product);

      // The sale took one from the stock the dashboard shows.
      await openProduct(page, lang, product);
      await expect(main(page)).toContainText(inStock(lang, 4));
    },
  );

  test(`adds and removes stock, never below zero, in /${lang}`, async ({ page }) => {
    const product = newProduct(lang, '5');
    await logInAsAdmin(page, lang);
    await addProduct(page, lang, product);
    await ready(page);
    const amount = field(page, `stock-${product.sku}`);

    await amount.fill('10');
    await button(page, text.stockAdd).click();
    await expect(main(page)).toContainText(text.productSaved.stock.replace('{stock}', '15'));
    await expect(main(page)).toContainText(inStock(lang, 15));

    await amount.fill('100');
    await button(page, text.stockRemove).click();
    await expect(main(page)).toContainText(text.adminProductErrors.STOCK_BELOW_ZERO);
    await expect(main(page)).toContainText(inStock(lang, 15));

    await amount.fill('15');
    await button(page, text.stockRemove).click();
    await expect(main(page)).toContainText(inStock(lang, 0));
    await expect(main(page)).toContainText(text.stockMarks.sold_out);

    // A number that is not one is answered before the API is asked.
    await amount.fill('2.5');
    await button(page, text.stockAdd).click();
    await expect(main(page)).toContainText(text.adminProductErrors.AMOUNT_INVALID);
  });

  test(`changes the details and the variant in /${lang}`, async ({ page }) => {
    const product = newProduct(lang);
    await logInAsAdmin(page, lang);
    await addProduct(page, lang, product);
    await ready(page);

    await field(page, 'details-price').fill('19.99');
    await field(page, 'details-nameEn').fill(`${product.nameEn} renamed`);
    await button(page, text.saveDetailsButton).click();
    await expect(main(page)).toContainText(text.productSaved.details);
    await expect(field(page, 'details-price')).toHaveValue('19.99');

    await field(page, `look-${product.sku}-variantNameEn`).fill('Large');
    await main(page).getByLabel(text.variantNoColor).first().uncheck();
    await button(page, text.saveVariantButton).click();
    await expect(main(page)).toContainText(text.productSaved.variantSaved);
    await expect(field(page, `look-${product.sku}-variantNameEn`)).toHaveValue('Large');

    // Found by the new name in the list, at the address it was made with.
    await page.goto(`/${lang}/admin/products?search=renamed+${product.tag}`);
    await expect(main(page).locator(`a[href$="/${product.slug}"]`)).toHaveCount(1);
    await page.goto(`/${lang}/admin/products?search=${product.tag}+nothing`);
    await expect(main(page).locator(`a[href$="/${product.slug}"]`)).toHaveCount(0);
  });

  test(`adds a variant, and refuses an SKU that is taken, in /${lang}`, async ({ page }) => {
    const product = newProduct(lang);
    await logInAsAdmin(page, lang);
    await addProduct(page, lang, product);
    await ready(page);

    await field(page, 'add-variant-sku').fill(`${product.sku}-B`);
    await field(page, 'add-variant-variantNameEn').fill('Second');
    await field(page, 'add-variant-variantNameAr').fill('الثاني');
    await field(page, 'add-variant-stock').fill('3');
    await button(page, text.addVariantButton).click();
    await expect(main(page)).toContainText(text.productSaved.variantAdded);
    await expect(main(page)).toContainText(`${product.sku}-B`);
    await expect(main(page)).toContainText(inStock(lang, 3));

    await field(page, 'add-variant-sku').fill(product.sku);
    await field(page, 'add-variant-variantNameEn').fill('Again');
    await field(page, 'add-variant-variantNameAr').fill('مرة أخرى');
    await field(page, 'add-variant-stock').fill('1');
    await button(page, text.addVariantButton).click();
    await expect(main(page)).toContainText(text.adminProductErrors.SKU_TAKEN);
  });

  test(`says what is wrong with a new product in /${lang}`, async ({ page }) => {
    const product = newProduct(lang);
    await logInAsAdmin(page, lang);
    await addProduct(page, lang, product);

    // The same English name again.
    const again = { ...newProduct(lang), nameEn: product.nameEn };
    await page.goto(`/${lang}/admin/products/new`);
    await ready(page);
    await fillNewProduct(page, lang, again);
    await main(page).getByRole('button', { name: text.addProductButton }).click();
    await expect(main(page)).toContainText(text.adminProductErrors.PRODUCT_NAME_TAKEN);
    // What was typed is still there.
    await expect(field(page, 'new-nameAr')).toHaveValue(again.nameAr);

    // A price that is not one.
    await field(page, 'new-nameEn').fill(again.nameEn);
    await field(page, 'new-price').fill('1,5');
    await main(page).getByRole('button', { name: text.addProductButton }).click();
    await expect(main(page)).toContainText(text.adminProductErrors.PRICE_INVALID);
    await expect(field(page, 'new-price')).toHaveAttribute('aria-invalid', 'true');
    await expect(page).toHaveURL(/\/admin\/products\/new$/);
  });

  test(
    `fits a 320px screen in the product pages in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      const product = newProduct(lang);
      await logInAsAdmin(page, lang);

      await page.goto(`/${lang}/admin/products`);
      await expect(heading(page)).toHaveText(text.adminProducts);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await page.goto(`/${lang}/admin/products/new`);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await addProduct(page, lang, product);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    },
  );

  test(`shows the demo the products without buttons in /${lang}`, async ({ page }) => {
    const product = newProduct(lang);
    await logInAsAdmin(page, lang);
    await addProduct(page, lang, product);
    await page.context().clearCookies();
    await asNewVisitor(page.context());
    await lookAround(page, lang);

    await page.goto(`/${lang}/admin/products?search=${product.tag}`);
    await expect(
      main(page)
        .getByRole('link', { name: /./ })
        .filter({ hasText: /Browser|هدية/ }),
    ).toHaveCount(1);
    // Nothing to press but logging out, and no way to add.
    await expect(main(page).getByRole('link', { name: text.addProductLink })).toHaveCount(0);
    await page.goto(adminPage(lang, product));
    await expect(main(page)).toContainText(text.demoProductsNote);
    await expect(main(page)).toContainText(inStock(lang, 5));
    await expect(main(page).getByRole('button')).toHaveCount(1);
    await page.goto(`/${lang}/admin/products/new`);
    await expect(main(page)).toContainText(text.demoProductsNote);
    await expect(main(page).getByRole('button')).toHaveCount(1);
  });
}

test('hides a product, which a gift box then shows as no longer sold', async ({ page }) => {
  const text = dictionary('en');
  const product = newProduct('en');
  await logInAsAdmin(page);
  await addProduct(page, 'en', product);
  await ready(page);
  await show(page, 'en');
  await addGift(page, product.slug);

  await openProduct(page, 'en', product);
  await button(page, text.hideButton).click();
  await expect(main(page)).toContainText(text.productSaved.hidden);

  expect((await page.goto(`/en/products/${product.slug}`))?.status()).toBe(404);
  await page.goto('/en/gift-box');
  await expect(main(page)).toContainText(text.lineProblems.NOT_SOLD);
});

test('shows a product that changed in another tab instead of overwriting it', async ({
  page,
  context,
}) => {
  const text = dictionary('en');
  const product = newProduct('en');
  await logInAsAdmin(page);
  await addProduct(page, 'en', product);
  const stale = await context.newPage();
  await openProduct(stale, 'en', product);
  await openProduct(page, 'en', product);
  await field(page, 'details-price').fill('11');
  await button(page, text.saveDetailsButton).click();
  await expect(main(page)).toContainText(text.productSaved.details);

  // The other tab still shows the old price.
  await field(stale, 'details-price').fill('99');
  await button(stale, text.saveDetailsButton).click();

  await expect(main(stale)).toContainText(text.adminProductErrors.PRODUCT_CHANGED);
  await expect(field(stale, 'details-price')).toHaveValue('11');
});

test('filters and searches the list, and says when nothing matches', async ({ page }) => {
  const text = dictionary('en');
  const product = newProduct('en');
  await logInAsAdmin(page);
  await addProduct(page, 'en', product);

  await page.goto(`/en/admin/products?search=${product.tag}`);
  await expect(main(page).getByRole('link', { name: product.nameEn })).toHaveCount(1);
  await main(page)
    .getByRole('navigation', { name: text.productsFilterLabel })
    .getByRole('link', { name: text.productsFilterShown })
    .click();
  await expect(page).toHaveURL(/status=shown/);
  await expect(page).toHaveURL(new RegExp(`search=${product.tag}`));
  await expect(main(page)).toContainText(text.productsNoMatch);

  await page.goto('/en/admin/products?search=%25');
  await expect(main(page)).toContainText(text.productsNoMatch);
  await page.goto('/en/admin/products?page=9999');
  await expect(main(page)).toContainText(text.productsPageEmpty);
});

test('can be used with the keyboard', async ({ page }) => {
  const text = dictionary('en');
  const product = newProduct('en');
  await logInAsAdmin(page);
  await addProduct(page, 'en', product);
  await ready(page);

  // Enter in the number box presses the first button, which adds.
  await field(page, `stock-${product.sku}`).fill('7');
  await page.keyboard.press('Enter');
  await expect(main(page)).toContainText(inStock('en', 12));

  await button(page, text.showButton).focus();
  await page.keyboard.press('Enter');
  await expect(main(page)).toContainText(text.productSaved.shown);
});

test('says a product does not exist', async ({ page }) => {
  await logInAsAdmin(page);

  await page.goto('/en/admin/products/no-such-product');
  await expect(heading(page)).toHaveText(dictionary('en').productNotFoundTitle);
  await page.goto('/en/admin/products/Not%20A%20Slug');
  await expect(heading(page)).toHaveText(dictionary('en').productNotFoundTitle);
});

test('asks someone whose session has ended to log in again', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'farha_staff', value: 'a'.repeat(43), url: baseURL ?? '' }]);

  for (const address of ['/en/admin/products', '/en/admin/products/new', '/en/admin/products/x']) {
    await page.goto(address);
    await expect(page).toHaveURL(/\/en\/admin\/login$/);
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const lang of LANGUAGES) {
    test(`adds a product, shows it and adds stock in /${lang}`, async ({ page }) => {
      const text = dictionary(lang);
      const product = newProduct(lang);
      await logInAsAdmin(page, lang, { scripts: false });

      await page.goto(`/${lang}/admin/products/new`);
      await fillNewProduct(page, lang, product);
      await main(page).getByRole('button', { name: text.addProductButton }).click();
      await expect(page).toHaveURL(new RegExp(`/admin/products/${product.slug}\\?added=1$`));
      await expect(main(page)).toContainText(text.productAdded);

      await button(page, text.showButton).click();
      await expect(main(page)).toContainText(text.productVisibility.shown);

      await field(page, `stock-${product.sku}`).fill('4');
      await button(page, text.stockAdd).click();
      await expect(main(page)).toContainText(inStock(lang, 9));
      await field(page, `stock-${product.sku}`).fill('9');
      await button(page, text.stockRemove).click();
      await expect(main(page)).toContainText(inStock(lang, 0));
    });
  }
});
