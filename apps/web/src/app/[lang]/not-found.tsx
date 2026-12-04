import { lang as rootLang } from 'next/root-params';
import { DEFAULT_LOCALE, hasLocale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';

export default async function NotFound() {
  const lang = (await rootLang()) ?? DEFAULT_LOCALE;
  const locale = hasLocale(lang) ? lang : DEFAULT_LOCALE;
  const text = getDictionary(locale);

  return (
    <div className="py-24 text-center">
      <h1 className="font-display text-4xl font-extrabold">{text.notFoundTitle}</h1>
      <a
        href={`/${locale}`}
        className="bg-grape mt-8 inline-flex min-h-11 items-center rounded-full px-8 font-bold text-white"
      >
        {text.backHome}
      </a>
    </div>
  );
}
