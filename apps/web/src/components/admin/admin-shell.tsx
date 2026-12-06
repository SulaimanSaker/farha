import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Staff } from '../../api/auth';
import { type Locale, otherLocale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { LanguageSwitch } from '../language-switch';
import { LinkPending } from '../link-pending';
import { LogoutButton } from './logout-button';

// The grape focus ring does not show on plum.
const SIDE_LINK =
  'flex min-h-12 items-center rounded-2xl px-4 font-medium focus-visible:outline-sunny';

/** The dashboard's frame: its menu, the page's title, and who is logged in. */
export function AdminShell({
  locale,
  title,
  staff,
  children,
}: {
  locale: Locale;
  title: string;
  staff: Staff;
  children: ReactNode;
}) {
  const text = getDictionary(locale);
  const [before, after] = text.loggedInAs.split('{email}');
  // The accented word comes after the other in both languages: which one is the shop's
  // name differs.
  const [brand] = text.adminBrand.split('{accent}');

  return (
    <div className="bg-mist flex grow flex-col md:flex-row">
      <div className="bg-plum text-cream flex flex-col gap-2 px-4 py-6 md:w-60 md:shrink-0">
        <p className="font-display px-4 pb-3 text-2xl font-extrabold">
          {brand}
          <span className="text-sunny">{text.adminBrandAccent}</span>
        </p>
        <nav aria-label={text.adminMenuLabel}>
          <ul>
            <li>
              <Link
                href={`/${locale}/admin`}
                aria-current="page"
                className={`${SIDE_LINK} bg-sunny text-plum`}
              >
                <LinkPending>{text.adminOverview}</LinkPending>
              </Link>
            </li>
          </ul>
        </nav>
        <a href={`/${locale}`} className={`${SIDE_LINK} underline`}>
          {text.adminViewStore}
        </a>
      </div>

      <main className="flex min-w-0 grow flex-col gap-6 p-4 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="font-display text-4xl font-extrabold">{title}</h1>
          <div className="flex flex-wrap items-start gap-3">
            <LanguageSwitch target={otherLocale(locale)} label={text.languageSwitch} />
            <LogoutButton locale={locale} />
          </div>
        </div>
        {staff.role === 'DEMO' ? (
          <p className="bg-sunny rounded-2xl px-4 py-3 font-medium">{text.demoRole}</p>
        ) : (
          <p className="text-muted wrap-anywhere">
            {before}
            <bdi dir="ltr">{staff.email}</bdi>
            {after}
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
