import { type Locale, otherLocale } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import { LanguageSwitch } from './language-switch';

export function SiteHeader({ locale }: { locale: Locale }) {
  const text = getDictionary(locale);
  const other = otherLocale(locale);

  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-5">
      <a
        href={`/${locale}`}
        className="font-display flex min-h-11 items-center text-3xl font-extrabold"
      >
        {text.brand}
        <span lang={other} className="text-grape ms-2">
          {text.brandInOtherScript}
        </span>
      </a>
      <LanguageSwitch target={other} label={text.languageSwitch} />
    </header>
  );
}
