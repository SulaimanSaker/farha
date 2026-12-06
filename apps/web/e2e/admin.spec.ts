// Getting into the dashboard and out of it, as staff and as a visitor.
import { expect, type Page, test } from '@playwright/test';
import { asNewVisitor, field, heading, main, overflow, ready, said } from './ordering';

test.beforeEach(async ({ context }) => asNewVisitor(context));

// The account start-e2e-api.mjs makes for each run.
const ADMIN = {
  email: 'an.administrator.with.a.long.address@example.com',
  password: 'browser-tests-only-password',
};

const text = {
  en: {
    footer: 'Admin dashboard',
    look: 'Look around',
    logIn: 'Log in',
    logOut: 'Log out',
    demo: 'You are looking around. Nothing can be changed.',
    overview: 'Overview',
    login: 'Staff login',
    wrong: 'Wrong email or password.',
    loggedIn: 'Logged in as',
  },
  ar: {
    footer: 'لوحة التحكم',
    look: 'ألقِ نظرة',
    logIn: 'تسجيل الدخول',
    logOut: 'تسجيل الخروج',
    demo: 'أنت تتصفح للاطلاع فقط. لا يمكن تغيير أي شيء.',
    overview: 'نظرة عامة',
    login: 'دخول الموظفين',
    wrong: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    loggedIn: 'تم تسجيل الدخول بالحساب',
  },
};
const LANGUAGES = ['en', 'ar'] as const;
type Lang = (typeof LANGUAGES)[number];

const button = (page: Page, name: string) => main(page).getByRole('button', { name, exact: true });
const loginUrl = (lang: Lang) => new RegExp(`/${lang}/admin/login$`);
const dashboardUrl = (lang: Lang) => new RegExp(`/${lang}/admin$`);
const sessionCookie = async (page: Page) =>
  (await page.context().cookies()).find((cookie) => cookie.name === 'farha_staff');

async function logIn(page: Page, lang: Lang, password = ADMIN.password) {
  await field(page, 'email').fill(ADMIN.email);
  await field(page, 'password').fill(password);
  await button(page, text[lang].logIn).click();
}

for (const lang of LANGUAGES) {
  test(
    `looks around from the footer and leaves in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      await page.goto(`/${lang}`);
      await page.getByRole('contentinfo').getByRole('link', { name: text[lang].footer }).click();
      await expect(page).toHaveURL(loginUrl(lang));
      await ready(page);

      await button(page, text[lang].look).click();

      await expect(page).toHaveURL(dashboardUrl(lang));
      await expect(heading(page)).toHaveText(text[lang].overview);
      await expect(main(page)).toContainText(text[lang].demo);
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      // The dashboard has a frame of its own, without the shop's header and footer.
      await expect(page.getByRole('banner')).toHaveCount(0);
      await expect(page.getByRole('contentinfo')).toHaveCount(0);

      await button(page, text[lang].logOut).click();

      await expect(page).toHaveURL(loginUrl(lang));
      expect(await sessionCookie(page)).toBeUndefined();
      await page.goto(`/${lang}/admin`);
      await expect(page).toHaveURL(loginUrl(lang));
    },
  );

  test(`logs an admin in after a wrong password in /${lang}`, async ({ page }) => {
    await page.goto(`/${lang}/admin`);
    await expect(page).toHaveURL(loginUrl(lang));
    await ready(page);

    await logIn(page, lang, 'not the password at all');

    await expect(said(page)).toHaveText(text[lang].wrong);
    await expect(field(page, 'email')).toHaveValue(ADMIN.email);
    expect(await sessionCookie(page)).toBeUndefined();

    await logIn(page, lang);

    await expect(page).toHaveURL(dashboardUrl(lang));
    await expect(main(page)).toContainText(`${text[lang].loggedIn} ${ADMIN.email}`);
    await expect(main(page)).not.toContainText(text[lang].demo);
  });

  test(
    `fits a 320px screen through the dashboard in /${lang}`,
    { tag: '@phone' },
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(`/${lang}/admin/login`);
      await ready(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);

      await logIn(page, lang);

      await expect(page).toHaveURL(dashboardUrl(lang));
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    },
  );
}

test('keeps the session where scripts and other sites cannot use it', async ({ page }) => {
  await page.goto('/en/admin/login');
  await ready(page);
  await logIn(page, 'en');
  await expect(page).toHaveURL(dashboardUrl('en'));

  const cookie = await sessionCookie(page);

  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict', path: '/' });
  expect(await page.evaluate(() => document.cookie)).not.toContain('farha_staff');
  // 8 hours from now.
  const hours = ((cookie?.expires ?? 0) - Date.now() / 1000) / 3600;
  expect(hours).toBeGreaterThan(7.9);
  expect(hours).toBeLessThanOrEqual(8);
});

// As after 8 hours, or a logout from elsewhere: the browser still has its cookie.
test('asks someone whose session has ended to log in again', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'farha_staff', value: 'a'.repeat(43), url: baseURL ?? '' }]);

  await page.goto('/en/admin');

  await expect(page).toHaveURL(loginUrl('en'));
  await expect(button(page, text.en.logIn)).toBeVisible();
});

test('does not bring the dashboard back with the Back button after logout', async ({ page }) => {
  await page.goto('/en/admin/login');
  await ready(page);
  await logIn(page, 'en');
  await expect(page).toHaveURL(dashboardUrl('en'));
  await ready(page);
  await button(page, text.en.logOut).click();
  await expect(page).toHaveURL(loginUrl('en'));

  await page.goBack();

  await expect(button(page, text.en.logIn)).toBeVisible();
  await expect(main(page)).not.toContainText(ADMIN.email);
});

test('shows the dashboard, not the login page, to someone already in', async ({ page }) => {
  await page.goto('/en/admin/login');
  await ready(page);
  await button(page, text.en.look).click();
  await expect(page).toHaveURL(dashboardUrl('en'));

  await page.goto('/en/admin/login');

  await expect(page).toHaveURL(dashboardUrl('en'));
});

test('keeps the session when the language changes', async ({ page }) => {
  await page.goto('/en/admin/login');
  await ready(page);
  await button(page, text.en.look).click();
  await expect(page).toHaveURL(dashboardUrl('en'));

  await main(page).getByRole('link', { name: 'عربي' }).click();

  await expect(page).toHaveURL(dashboardUrl('ar'));
  await expect(heading(page)).toHaveText(text.ar.overview);
});

test('can be used with the keyboard', async ({ page }) => {
  await page.goto('/en/admin/login');
  await ready(page);
  await field(page, 'email').focus();
  await page.keyboard.type(ADMIN.email);
  await page.keyboard.press('Tab');
  await page.keyboard.type(ADMIN.password);
  await page.keyboard.press('Tab');
  await expect(button(page, text.en.logIn)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(dashboardUrl('en'));
  await ready(page);

  await button(page, text.en.logOut).focus();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(loginUrl('en'));
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const lang of LANGUAGES) {
    test(`logs in, out and looks around in /${lang}`, async ({ page }) => {
      await page.goto(`/${lang}/admin/login`);
      await logIn(page, lang, 'not the password at all');
      await expect(main(page)).toContainText(text[lang].wrong);
      await expect(field(page, 'email')).toHaveValue(ADMIN.email);
      await expect(field(page, 'password')).toHaveValue('');

      await logIn(page, lang);
      await expect(page).toHaveURL(dashboardUrl(lang));
      await button(page, text[lang].logOut).click();
      await expect(page).toHaveURL(loginUrl(lang));
      await button(page, text[lang].look).click();

      await expect(page).toHaveURL(dashboardUrl(lang));
      await expect(heading(page)).toHaveText(text[lang].overview);
      await expect(main(page)).toContainText(text[lang].demo);
    });
  }
});
