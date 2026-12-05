// What server actions read from a posted form and its request. Server only, and not a
// "use server" file: nothing here may be called from the browser.
import { headers } from 'next/headers';
import { DEFAULT_LOCALE, hasLocale, type Locale } from '../i18n/config';
import { visitorAddress } from './visitor';

export const formField = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};

export function formLocale(form: FormData): Locale {
  const lang = formField(form, 'lang');
  return hasLocale(lang) ? lang : DEFAULT_LOCALE;
}

export async function currentVisitor(): Promise<string | null> {
  return visitorAddress(
    (await headers()).get('x-forwarded-for'),
    process.env['WEB_BEHIND_PROXY'] === 'true',
  );
}
