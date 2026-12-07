// The tab title of a dashboard page, so that tabs and screen readers can tell them apart.
import type { Metadata } from 'next';
import { hasLocale } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import type { Dictionary } from '../i18n/dictionaries/en';

export function pageTitle(lang: string, name: (text: Dictionary) => string): Metadata {
  if (!hasLocale(lang)) return {};
  const text = getDictionary(lang);
  return { title: `${name(text)} · ${text.brand}` };
}
