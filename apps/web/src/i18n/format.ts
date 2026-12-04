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

/** The wordings a language needs for different counts. Arabic has six, English two. */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export function formatCount(forms: PluralForms, count: number, locale: Locale): string {
  const form = forms[new Intl.PluralRules(INTL_LOCALE[locale]).select(count)] ?? forms.other;
  return form.replace('{count}', formatNumber(count, locale));
}
