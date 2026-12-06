'use client';

import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { DEFAULT_LOCALE, hasLocale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';

/** Shown when a page fails in a way it did not plan for. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const { lang } = useParams<{ lang: string }>();
  const locale = hasLocale(lang) ? lang : DEFAULT_LOCALE;
  const text = getDictionary(locale);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="flex flex-col items-center gap-6 py-24 text-center">
      <h1 className="font-display text-4xl font-extrabold">{text.errorTitle}</h1>
      <p className="text-lg">{text.errorText}</p>
      <button
        type="button"
        onClick={() => retry()}
        className="bg-grape min-h-11 cursor-pointer rounded-full px-8 font-bold text-white"
      >
        {text.retry}
      </button>
      <a href={`/${locale}`} className="inline-flex min-h-11 items-center underline">
        {text.backHome}
      </a>
    </div>
  );
}
