import Link from 'next/link';
import { type Locale, otherLocale } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import { BoxLink } from './cart/box-link';
import { LanguageSwitch } from './language-switch';
import { LinkPending } from './link-pending';

export function SiteHeader({ locale }: { locale: Locale }) {
  const text = getDictionary(locale);
  const other = otherLocale(locale);

  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-5 max-[359px]:px-3 sm:gap-4 sm:px-6">
      <a
        href={`/${locale}`}
        className="font-display flex min-h-11 items-center text-2xl font-extrabold sm:text-3xl"
      >
        {text.brand}
        {/* Left out only where the header would not fit. */}
        <span lang={other} className="text-grape ms-2 max-[359px]:hidden">
          {text.brandInOtherScript}
        </span>
      </a>
      <div className="flex items-center gap-1 sm:gap-3">
        <Link
          href={`/${locale}/shop`}
          // Narrower on the smallest screens, where the header only just fits.
          className="inline-flex min-h-11 items-center px-2 text-lg max-[359px]:px-1 font-bold underline-offset-4 hover:underline"
        >
          <LinkPending>{text.navShop}</LinkPending>
        </Link>
        <Link
          href={`/${locale}/farfoor`}
          className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 text-lg font-bold underline-offset-4 hover:underline"
        >
          <LinkPending>
            {/* On narrow screens a picture stands for the words, as for the gift box. */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
              // A speech bubble's tail is on the side the text starts from.
              className="inline size-6 sm:hidden rtl:-scale-x-100"
            >
              <path d="M4 5h16v11H9l-5 4z" />
              <path d="M8 10h.01M12 10h.01M16 10h.01" strokeLinecap="round" strokeWidth="3" />
            </svg>
            <span className="max-sm:sr-only">{text.navFarfoor}</span>
          </LinkPending>
        </Link>
        <BoxLink locale={locale} />
        <LanguageSwitch target={other} label={text.languageSwitch} />
      </div>
    </header>
  );
}
