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
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-5 sm:gap-4 sm:px-6">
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
          className="inline-flex min-h-11 items-center px-2 text-lg font-bold underline-offset-4 hover:underline"
        >
          <LinkPending>{text.navShop}</LinkPending>
        </Link>
        <BoxLink locale={locale} />
        <LanguageSwitch target={other} label={text.languageSwitch} />
      </div>
    </header>
  );
}
