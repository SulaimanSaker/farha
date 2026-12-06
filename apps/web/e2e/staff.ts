// Getting into the dashboard, for the tests that work in it.
import { expect, type Page } from '@playwright/test';
import { field, main, ready } from './ordering';

// The account start-e2e-api.mjs makes for each run.
export const ADMIN = {
  email: 'an.administrator.with.a.long.address@example.com',
  password: 'browser-tests-only-password',
};

type Lang = 'en' | 'ar';

/** `scripts: false` for a page that runs without JavaScript, which never takes over the form. */
export async function logInAsAdmin(page: Page, lang: Lang = 'en', { scripts = true } = {}) {
  await page.goto(`/${lang}/admin/login`);
  if (scripts) await ready(page);
  await field(page, 'email').fill(ADMIN.email);
  await field(page, 'password').fill(ADMIN.password);
  await main(page).locator('form').first().getByRole('button').click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/admin$`));
}

export async function lookAround(page: Page, lang: Lang = 'en') {
  await page.goto(`/${lang}/admin/login`);
  await ready(page);
  await main(page).locator('section form').getByRole('button').click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/admin$`));
}
