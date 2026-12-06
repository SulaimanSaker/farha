import type { Locale } from './config';

// Arabic pages use Western digits (25), as decided for phase 2.
const INTL_LOCALE: Record<Locale, string> = { en: 'en-AE', ar: 'ar-AE-u-nu-latn' };

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale]).format(value);
}

/** Shows a price held in fils. The division is for display only. */
export function formatPrice(fils: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    style: 'currency',
    currency: 'AED',
    trailingZeroDisplay: 'stripIfInteger',
  }).format(fils / 100);
}

/** The time of day in the UAE, where the shop is, whatever the visitor's clock says. */
export function formatTime(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Dubai',
  }).format(new Date(iso));
}

const LIST_SEPARATOR: Record<Locale, string> = { en: ', ', ar: '، ' };

/** Several short things in one line, with the language's comma. */
export const joinList = (parts: string[], locale: Locale): string =>
  parts.join(LIST_SEPARATOR[locale]);

/** The wordings a language needs for different counts. Arabic has six, English two. */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export function formatCount(forms: PluralForms, count: number, locale: Locale): string {
  const form = forms[new Intl.PluralRules(INTL_LOCALE[locale]).select(count)] ?? forms.other;
  return form.replace('{count}', formatNumber(count, locale));
}

/** A date and time in the UAE, where the shop is, whatever the visitor's clock says. */
export function formatDateTime(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Dubai',
  }).format(new Date(iso));
}

/**
 * A day of the shop, from `YYYY-MM-DD`, as its weekday and date. The day is read at noon in
 * the shop's time, so that no time zone can move it to another day.
 */
export function formatShopDay(date: string, locale: Locale, long = false): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    weekday: 'short',
    day: 'numeric',
    ...(long && { month: 'short' }),
    timeZone: 'Asia/Dubai',
  }).format(new Date(`${date}T12:00:00+04:00`));
}

/** Only the day of the month, for a label that has to fit under a narrow bar. */
export function formatShopDayNumber(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: 'numeric',
    timeZone: 'Asia/Dubai',
  }).format(new Date(`${date}T12:00:00+04:00`));
}
