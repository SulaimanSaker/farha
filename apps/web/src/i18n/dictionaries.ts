import type { Locale } from './config';
import { ar } from './dictionaries/ar';
import { type Dictionary, en } from './dictionaries/en';

const dictionaries: Record<Locale, Dictionary> = { en, ar };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
