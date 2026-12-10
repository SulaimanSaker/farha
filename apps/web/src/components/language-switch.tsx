'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { type Locale, localizedPath } from '../i18n/config';

interface Props {
  target: Locale;
  label: string;
}

/** A full page load on purpose, so the document's language and direction start fresh. */
function SwitchLink({ target, label, search }: Props & { search: string }) {
  const pathname = usePathname();

  return (
    <a
      href={`${localizedPath(pathname, target)}${search && `?${search}`}`}
      hrefLang={target}
      lang={target}
      className="border-plum hover:bg-sunny inline-flex min-h-11 items-center rounded-full border-2 px-3 font-bold max-[359px]:px-2 sm:px-5"
    >
      {label}
    </a>
  );
}

// Keeps the shop's filters, which are in the query string.
function KeepingQuery(props: Props) {
  return <SwitchLink {...props} search={useSearchParams().toString()} />;
}

export function LanguageSwitch(props: Props) {
  // Pages built in advance have no query to read, and show the plain link.
  return (
    <Suspense fallback={<SwitchLink {...props} search="" />}>
      <KeepingQuery {...props} />
    </Suspense>
  );
}
