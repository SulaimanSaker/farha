'use server';

// The login and logout forms post here. These are public endpoints, so the fields are
// treated as anything at all; the API checks them. Nothing typed is logged or put in an
// address.
import { redirect } from 'next/navigation';
import { STAFF_TOKEN_HEADER } from '../api/auth';
import { sendChange } from '../api/change';
import { currentVisitor, formField, formLocale } from '../cart/form-request';
import { DEFAULT_LOCALE, type Locale } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import type { LoginError, LoginState, LogoutState } from './state';
import { forgetStaffToken, readStaffToken, saveStaffToken } from './token';

const isLoginError = (code: string): code is LoginError =>
  Object.hasOwn(getDictionary(DEFAULT_LOCALE).loginErrors, code);

/** Opens the dashboard with the session the API started, or says why it did not. */
async function startSession(
  locale: Locale,
  path: '/auth/login' | '/auth/demo',
  body?: object,
): Promise<LoginError> {
  const result = await sendChange<unknown>({
    method: 'POST',
    path,
    locale,
    token: null,
    tokenHeader: STAFF_TOKEN_HEADER,
    visitor: await currentVisitor(),
    body,
  });
  if (result.ok && result.newToken) {
    await saveStaffToken(result.newToken);
    redirect(`/${locale}/admin`);
  }
  const code = result.ok ? 'UNAVAILABLE' : result.code;
  return isLoginError(code) ? code : 'UNAVAILABLE';
}

export async function logIn(_previous: LoginState, form: FormData): Promise<LoginState> {
  const email = formField(form, 'email');
  const password = formField(form, 'password');
  const error = await startSession(formLocale(form), '/auth/login', { email, password });
  return { email, error };
}

export async function lookAround(_previous: LoginState, form: FormData): Promise<LoginState> {
  return { email: '', error: await startSession(formLocale(form), '/auth/demo') };
}

export async function logOut(_previous: LogoutState, form: FormData): Promise<LogoutState> {
  const locale = formLocale(form);
  const token = await readStaffToken();
  if (token) {
    const result = await sendChange<unknown>({
      method: 'POST',
      path: '/auth/logout',
      locale,
      token,
      tokenHeader: STAFF_TOKEN_HEADER,
      visitor: await currentVisitor(),
    });
    // The cookie is kept: forgetting it would only look like logging out, while the
    // session lived on.
    if (!result.ok) return { failed: true };
  }
  await forgetStaffToken();
  redirect(`/${locale}/admin/login`);
}
