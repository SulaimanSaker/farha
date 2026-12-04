'use client';

import { usePathname } from 'next/navigation';
import { type Locale, localizedPath } from '../i18n/config';

/** A full page load on purpose, so the document's language and direction start fresh. */
export function LanguageSwitch({ target, label }: { target: Locale; label: string }) {
  const pathname = usePathname();

  return (
    <a
      href={localizedPath(pathname, target)}
      hrefLang={target}
      lang={target}
      className="border-plum hover:bg-sunny inline-flex min-h-11 items-center rounded-full border-2 px-5 font-bold"
    >
      {label}
    </a>
  );
}
