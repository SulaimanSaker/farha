import type { Metadata } from 'next';
import { lang as rootLang } from 'next/root-params';
import { DocumentTitle } from '../../../components/document-title';
import { DEFAULT_LOCALE, hasLocale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import type { Dictionary } from '../../../i18n/dictionaries/en';

const tabTitle = (text: Dictionary) => `${text.notFoundTitle} · ${text.brand}`;

async function currentLocale() {
  const lang = (await rootLang()) ?? DEFAULT_LOCALE;
  return hasLocale(lang) ? lang : DEFAULT_LOCALE;
}

export async function generateMetadata(): Promise<Metadata> {
  const text = getDictionary(await currentLocale());
  return { title: tabTitle(text) };
}

export default async function NotFound() {
  const locale = await currentLocale();
  const text = getDictionary(locale);

  return (
    <div className="py-24 text-center">
      <DocumentTitle title={tabTitle(text)} />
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
